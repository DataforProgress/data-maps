const fs = require('fs');

var state_to_fips = {
  "AK": "02",
  "AL": "01",
  "AR": "05",
  "AS": "60",
  "AZ": "04",
  "CA": "06",
  "CO": "08",
  "CT": "09",
  "DC": "11",
  "DE": "10",
  "FL": "12",
  "GA": "13",
  "GU": "66",
  "HI": "15",
  "IA": "19",
  "ID": "16",
  "IL": "17",
  "IN": "18",
  "KS": "20",
  "KY": "21",
  "LA": "22",
  "MA": "25",
  "MD": "24",
  "ME": "23",
  "MI": "26",
  "MN": "27",
  "MO": "29",
  "MS": "28",
  "MT": "30",
  "NC": "37",
  "ND": "38",
  "NE": "31",
  "NH": "33",
  "NJ": "34",
  "NM": "35",
  "NV": "32",
  "NY": "36",
  "OH": "39",
  "OK": "40",
  "OR": "41",
  "PA": "42",
  "PR": "72",
  "RI": "44",
  "SC": "45",
  "SD": "46",
  "TN": "47",
  "TX": "48",
  "UT": "49",
  "VA": "51",
  "VI": "78",
  "VT": "50",
  "WA": "53",
  "WI": "55",
  "WV": "54",
  "WY": "56"
}
var state_full_to_fips = {
  "Alabama": "01",
  "Alaska": "02",
  "Arizona": "04",
  "Arkansas": "05",
  "California": "06",
  "Colorado": "08",
  "Connecticut": "09",
  "Delaware": "10",
  "District of Columbia": "11",
  "Florida": "12",
  "Geogia": "13",
  "Hawaii": "15",
  "Idaho": "16",
  "Illinois": "17",
  "Indiana": "18",
  "Iowa": "19",
  "Kansas": "20",
  "Kentucky": "21",
  "Louisiana": "22",
  "Maine": "23",
  "Maryland": "24",
  "Massachusetts": "25",
  "Michigan": "26",
  "Minnesota": "27",
  "Mississippi": "28",
  "Missouri": "29",
  "Montana": "30",
  "Nebraska": "31",
  "Nevada": "32",
  "New Hampshire": "33",
  "New Jersey": "34",
  "New Mexico": "35",
  "New York": "36",
  "North Carolina": "37",
  "North Dakota": "38",
  "Ohio": "39",
  "Oklahoma": "40",
  "Oregon": "41",
  "Pennsylvania": "42",
  "Rhode Island": "44",
  "South Carolina": "45",
  "South Dakota": "46",
  "Tennessee": "47",
  "Texas": "48",
  "Utah": "49",
  "Vermont": "50",
  "Virginia": "51",
  "Washington": "53",
  "West Virginia": "54",
  "Wisconsin": "55",
  "Wyoming": "56"
}
const f = obj => Object.fromEntries(Object.entries(obj).map(a => a.reverse()))

var fips_to_state = f(state_to_fips)
var fips_to_state_full = f(state_full_to_fips)

const nth = (d) => {
  if (d == "AL") return "At-Large"
  if (d > 3 && d < 21) return d + 'th';
  switch (d % 10) {
    case 1: return d + "st";
    case 2: return d + "nd";
    case 3: return d + "rd";
    default: return d + "th";
  }
};

// Usage: node process-topojson.js <input.topojson> <output.json> [district|county]
// district (default): geometries need a GEOID property (state FIPS + 2-digit
//   district), or a `fips` property in the same form (simplemaps).
// county: geometries need a GEOID property (5-digit county FIPS), plus NAMELSAD
//   and STUSPS as in the Census cartographic boundary county files.
const [inputPath, outputPath, type = 'district'] = process.argv.slice(2);
if (!inputPath || !outputPath || !['district', 'county'].includes(type)) {
  console.error('Usage: node process-topojson.js <input.topojson> <output.json> [district|county]');
  process.exit(1);
}

const rawGeoid = geo => String(geo.properties.GEOID || geo.properties.fips);

const recodeGEOID = geoid => {
  const stateFips = geoid.substr(0, 2);
  let districtID = geoid.substr(2);
  // at-large districts are coded 00; the sheets use 01
  districtID = districtID == "00" ? "01" : districtID;
  return [`${stateFips}${districtID}`, fips_to_state[stateFips], stateFips, districtID];
};

const processDistrict = geo => {
  const [id, stateCode, stateFips, districtID] = recodeGEOID(rawGeoid(geo));
  geo.id = Number(id);
  geo.properties = {
    id: stateCode + (districtID == "01" && rawGeoid(geo).substr(2) == "00" ? "00" : districtID),
    fips: id,
    Code: stateCode + "-" + districtID,
    District: fips_to_state_full[stateFips] + " " + nth(districtID),
  };
  return geo;
};

// County ids are the numeric 5-digit FIPS (e.g. 01001 -> 1001), the same way the
// app parses the sheet's Code column. Code keeps the zero-padded string.
const processCounty = geo => {
  const geoid = String(geo.properties.GEOID);
  geo.id = Number(geoid);
  geo.properties = {
    fips: geoid,
    Code: geoid,
    County: geo.properties.NAMELSAD,
    State: geo.properties.STUSPS,
  };
  return geo;
};

const topo = JSON.parse(fs.readFileSync(inputPath));
topo.objects.features.geometries = topo.objects.features.geometries.map(
  type === 'county' ? processCounty : processDistrict
);

fs.writeFileSync(outputPath, JSON.stringify(topo));
console.log(`Wrote ${topo.objects.features.geometries.length} ${type} features to ${outputPath}`);
