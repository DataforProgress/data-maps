# Data maps

For development:

```
$ yarn run dev
```

To deploy:

```
$ yarn run deploy
```

To embed a new sheet:

Copy the link for the [map](https://dataforprogress.github.io/data-maps) and add to the url link ?sheeet-id=SHEETKEY
Where the sheet key is the code after /d/ in the google sheet you want to reference.

# Setting up the Google Sheet

In order for this to work, you need to set up your Google Sheet in a particular way.

### Settings

The first tab should be a settings tab. The following columns are required:

- `Issue`: This is a key that will be used to link content from the content tab, e.g. `avr`.
- `Issue label`: The longform version of the issue or data set, e.g. `Automatic voter registration`.
- `Dataset`: One of `State`, `County`, `House`, or `NY State House`
- `Tab`: The tab with the data on it.
-

These are optional columns that you can have for extra configuration:

- `Title`: The title that will be displayed at the top of the map. If empty, it will default to `Support for [issue label]`.
- `Legend label`: Override the label on the legend.
- `Min`: A decimal between 0 and 1. If empty, it will be 0.
- `Max`: A decimal between 0 and 1. If empty, it will be 1.
- `Scale`: The type of scale to use. Options:
  - `red`: Linear scale from light red to dark red.
  - `blue`: Linear scale from light blue to dark blue.
  - `red-to-blue`: Divergent scale from red to blue. Must be an odd number; middle is automatically set to gray.
  - `blue-to-red`: Divergent scale from blue to red. Must be an odd number; middle is automatically set to gray.
  - `red-inverted`: Linear scale from dark red to light red.
  - `blue-inverted`: Linear scale from dark blue to light blue.
  - `dynamic`: If min is at or above .5, light blue to dark blue. If max is at or below .5, dark red to light red. Otherwise dark red to dark blue.
  - `dynamic-inverted`: If min is at or above .5, light blue to dark blue. If max is at or below .5, dark red to light red. Otherwise dark blue to dark red.
  - `qualitative`: Red, yellow and green. Used for evaluating quality of policies.
- `Buckets`: The number of buckets to divide the scale into. Defaults to 7. Options:
  - `red` and `blue`: A number between 3 and 8.
  - `red-to-blue` and `blue-to-red`: A number between 2 and 10.

### Content

The second tab of the sheet contains the content below the map. This tab should have these columns:

- `Issue`: One of the keys from the settings `Issue` column.
- `Content`: Markdown text.

## Data sheets

Every other sheet should correspond to a single dataset, where the number of the tab corresponds to the `Tab` value in the settings column.

These sheets have the following required columns:

- `Code`: This is what links data to a state or district. States use their FIPS code and districts use the state FIPS + district number. e.g. Arkansas 2nd district is `502` because Arkansas is `5` and district is `02`.
- `Label`: This will be displayed. It can be a state abbreviation, full name, or whatever.

Every other column on the sheet will be treated as a filter. It should have a decimal between 0 and 1 to show the percentage support for the issue.

In order for a column label to show up as multiple words, use dashes: e.g. `independent-voters`.

The sheet can have an optional `content` column that will be displayed in the details pane. Markdown is supported.


## Creating TopoJSON Files

Each map is a TopoJSON file in `public/`. There are two ways to make one:

- **Script (recommended for districts and counties).** `build-district-map.js` runs the steps below for you (see the recipes after this section). See [Updating district maps for a new Congress](#updating-district-maps-for-a-new-congress) and [Adding a county map](#adding-a-county-map).
- **By hand (any other geography).** Get a shapefile or GeoJSON (for congressional districts, [simplemaps](https://simplemaps.com/data/congress)). Use [mapshaper](https://mapshaper.org/) to convert it to TopoJSON, and try to compress further with [toposimplify](https://github.com/topojson/topojson-simplify) if possible. Use the standard (unprojected) shapefile and not the Albers one. We do projection mapping on the frontend, so it isn't needed as a processing step. Then add the required fields with `node process-topojson.js <input.topojson> <output.json> [district|county]` (see the script header for the properties it expects).

Each TopoJSON file must have the following characteristics:

 * The shapes which are to be mapped must be under the `features` key under `objects`.
 * Each geometry needs an `id` which will be joined to the `Code` column in the spreadsheet (a number, e.g. `5301`).
 * Run `process-topojson.js` to add the necessary fields (`id` and the `Code`/`District` or `Code`/`County`/`State` properties). It does not add `config`.
 * The top level `config` can be added to affect the projection, rotation, scale, and zoomScaler when the features are loaded. If it is absent, the map uses `geoAlbersUsa`, which is what the district, county and state maps use. Add `config` by hand for maps that need something else, as in the example below.

```json
{
  "type": "Topology",
  "arcs": [
    // TopoJSON Stuff
  ],
  "config" : {
    "projection": "geoTransverseMercator",
    "rotate": [76.583, -40],
    "scale": 3000,
    "zoomScaler": 500
  },
  "objects": {
    "features": {
      "type":"GeometryCollection",
      "geometries":[
        {
          "type": "Polygon",
          "id": "some-id" // must match the code column in the spreadsheet
        }
      ]
    }
  }
}

## Updating district maps for a new Congress

Maps are loaded by name from `public/`, using the sheet's `Dataset` value (e.g. `house-119th` loads `public/house-119th.json`). A new Congress needs a new file, `public/house-<N>th.json`, and no code changes in `src/`.

1. **Download the district shapefile** from [simplemaps](https://simplemaps.com/data/congress). Use the standard (unprojected) file, not the Albers projection one. Each feature needs a `GEOID` property, or a `fips` property in the same form (state FIPS + 2-digit district, e.g. `5301` for Washington's 1st).
2. **Build the map** (needs Node 18+). For a county map, see [Adding a county map](#adding-a-county-map).

   ```
   $ node build-district-map.js path/to/districts.shp public/house-120th.json
   ```

   [build-district-map.js](build-district-map.js) does the following:
   - Simplifies and converts the file to TopoJSON with [mapshaper](https://mapshaper.org/) (run through `npx`, with the layer named `features` as the app expects). This replaces the manual mapshaper website and toposimplify steps in [Creating TopoJSON Files](#creating-topojson-files). If a file is still too large, run toposimplify on the output.
   - Runs [process-topojson.js](process-topojson.js), which sets each geometry's numeric `id` (state FIPS + 2-digit district, which joins to the `Code` column in the sheet) plus `properties.Code` (e.g. `WA-01`) and `properties.District` (e.g. `Washington 01st`). At-large districts (`00` in the source) become `01`. DC's delegate seat keeps `98` (id `1198`).

   To adjust the amount of simplification, edit the `-simplify` value in the script. The output follows the [TopoJSON requirements](#creating-topojson-files) above, except it has no `config`. Geometry is simplified to keep files small, so the maps are for display and are not suitable for precise geographic analysis.
3. **Check the output.**
   - Every geometry has a unique `id`, and the count matches the expected number of districts (435 plus DC).
   - Compare against the previous Congress's file. Only states that redistricted should have changed shapes.
   - Load the app locally (`yarn run dev`) with a test sheet whose `Dataset` is the new map name, and confirm every district colors in.
4. Commit the new JSON file. Leave the older files in `public/` so existing sheets that reference them keep working.

## Adding a county map

`public/county.json` is the county map. A sheet uses it with `County` in the settings `Dataset` column, and its data tab uses the 5-digit county FIPS code as `Code` (e.g. King County, WA is `53033`; Alabama's counties start with `01`, and the leading zero is optional in the sheet).

To rebuild it, download the cartographic boundary county shapefile from the [Census Bureau](https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html) (e.g. `cb_2024_us_county_20m.zip` from `https://www2.census.gov/geo/tiger/GENZ2024/shp/`), unzip it, and run:

```
$ node build-district-map.js path/to/cb_2024_us_county_20m.shp public/county.json county
```

The `county` argument tells the script to keep the 50 states and DC (dropping Puerto Rico and other territories) and to set each feature's numeric `id` from `GEOID`. Features also get `properties.Code` (e.g. `53033`), `County` (e.g. `King County`) and `State` (e.g. `WA`). Use the 20m (1:20,000,000) file: it is already generalized, and the result is about 0.8 MB with 3,144 counties.
