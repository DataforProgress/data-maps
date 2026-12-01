// Builds a map for public/ from a local shapefile or GeoJSON.
//
// Usage: node build-district-map.js <input.shp|input.geojson> <output.json> [district|county]
//   e.g. node build-district-map.js ~/Downloads/districts.shp public/house-120th.json
//        node build-district-map.js ~/Downloads/cb_2024_us_county_20m.shp public/county.json county
//
// district (default): each feature needs a GEOID property (state FIPS + 2-digit
//   district), or a `fips` property in the same form (e.g. from simplemaps).
// county: each feature needs GEOID (5-digit county FIPS), NAMELSAD and STUSPS, as
//   in the Census cartographic boundary county files. Territories are dropped.
//
// Use the standard (unprojected) file, not the Albers one: the projection is
// applied in the frontend.
//
// Steps: simplify and convert to TopoJSON with mapshaper (via npx), then add
// id/Code/District fields with process-topojson.js.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const [inputFile, outputPath, type = 'district'] = process.argv.slice(2);
if (!inputFile || !outputPath || !['district', 'county'].includes(type)) {
  console.error('Usage: node build-district-map.js <input.shp|input.geojson> <output.json> [district|county]');
  process.exit(1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'district-map-'));
const topojson = path.join(tmp, 'districts.topojson');
try {
  execFileSync('npx', ['--yes', 'mapshaper@0.6.100', path.resolve(inputFile),
    // counties: keep the 50 states and DC (state FIPS 01-56)
    ...(type === 'county' ? ['-filter', 'STATEFP <= "56"'] : []),
    '-simplify', '30%', 'keep-shapes',
    '-rename-layers', 'features',
    '-o', 'format=topojson', 'quantization=100000', topojson], { stdio: 'inherit' });
  execFileSync('node', [path.join(__dirname, 'process-topojson.js'), topojson, outputPath, type], { stdio: 'inherit' });
} finally {
  fs.rmSync(tmp, { recursive: true });
}
