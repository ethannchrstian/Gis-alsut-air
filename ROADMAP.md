# Roadmap: Alam Sutera Air Pollution Web GIS

Milestones are ordered by dependency. Each has a goal, tasks, and a "done when" check. Milestones 1–5 are the analysis side; 6–13 are the web side. The web side can start in parallel from Milestone 6 using mock data that follows the data contract.

---

## Data contract

The web app reads only these files from `/web/public/data`. Analysis must produce exactly this shape.

```
/web/public/data
  aoi.geojson                      All comparison areas in one FeatureCollection
  meta.json                        Pollutants, years, color scales, raster bounds
  timeseries.json                  Monthly values per area per pollutant
  summary.json                     Headline stats for the stat cards (plus annual, seasonal, vsJakartaPct,
                                   rain-adjusted trend, crossTownship and weather correlations)
  weather.json                     Monthly ERA5-Land rain and wind for Alam Sutera, Jakarta, rural
  rasters/{pollutant}/{year}.png   Annual mean, fixed color scale
  rasters/{pollutant}/diff_{y1}_{y2}.png   Difference maps
  landuse/builtup_{year}.png       Built-up extent
  landuse/builtup_new_{y1}_{y2}.png  New built-up land between the two years
```

`aoi.geojson` feature properties:
```json
{ "id": "alam_sutera", "name": "Alam Sutera", "type": "study" }
```
`type` is one of `study`, `township`, `urban`, `rural`.

`meta.json`:
```json
{
  "years": [2019, 2020, 2021, 2022, 2023, 2024, 2025],
  "flaggedYears": { "2020": "reduced_activity" },
  "bounds": [[west, south], [east, north]],
  "pollutants": [
    {
      "id": "no2",
      "label": "Nitrogen dioxide (NO2)",
      "unit": "µmol/m²",
      "source": "Sentinel-5P TROPOMI",
      "min": 0, "max": 0,
      "colormap": ["#hex", "#hex", "..."],
      "description": "Mostly from traffic and industry."
    }
  ]
}
```

`timeseries.json`:
```json
{
  "no2": {
    "alam_sutera": [
      { "date": "2019-01", "mean": 0.0, "validObs": 0 }
    ]
  }
}
```

`summary.json`:
```json
{
  "no2": {
    "alam_sutera": {
      "changePct": 0.0,
      "senSlopePerYear": 0.0,
      "trendPValue": 0.0,
      "trend": "increasing | decreasing | no significant trend",
      "peakMonth": "08",
      "builtupChangePct": 0.0
    }
  },
  "crossTownship": {
    "aod": { "pearsonR": 0.0, "pValue": 0.0, "n": 0 }
  }
}
```

---

## Milestone 0: Repo setup

Goal: a working skeleton both sides can build on.

- [x] Create the repo layout from CLAUDE.md
- [x] `analysis/requirements.txt`: earthengine-api, geemap, pandas, numpy, rasterio, matplotlib, pymannkendall, jupyter
- [x] `.gitignore` for Python, Node, notebook checkpoints, raw GeoTIFFs
- [x] `analysis/config.py` holding the Earth Engine project id, year range, AOI paths, dataset ids, and output paths in one place
- [x] Authenticate Earth Engine and run a smoke test that prints one image's band names

Done when: `python analysis/smoke_test.py` prints Sentinel-5P band names.

Note: the Python environment is in `.venv` at the repo root (`.venv/Scripts/python`). `scipy` was added to requirements for the Pearson test.

---

## Milestone 1: Areas of interest

Goal: defensible boundaries for every comparison area.

- [x] Alam Sutera boundary. It is a township, not an administrative unit, and spans parts of Tangerang City and South Tangerang. Digitize it from the developer's master plan or OpenStreetMap, and document the source.
- [x] Alam Sutera 10 km buffer. This is the main analysis area, because Sentinel-5P pixels (about 5.5 × 3.5 km) are close to the township's size.
- [x] Jakarta: DKI Jakarta province boundary (geoBoundaries or BIG/Indonesia Geospatial Portal).
- [x] Tangerang City: administrative boundary.
- [x] Comparison townships (`type: township`): BSD City, Gading Serpong, Lippo Karawaci, Bintaro Jaya. Digitize from OSM like Alam Sutera. These townships sit next to each other, so 10 km buffers would overlap almost completely: use the township polygons themselves for AOD (1 km pixels are fine), and use buffers only for NO2, noting the overlap as a limitation.
- [x] Rural reference: a low-emission area of similar size (start with Lebak or Pandeglang, South Banten). Check with ERA5 winds that it is not directly downwind of Jakarta or the Lontar power plant.
- [x] Merge into `analysis/aoi/aoi.geojson` with the properties from the data contract
- [x] Upload to Earth Engine as a FeatureCollection asset, or load the GeoJSON in Python

Done when: all areas display correctly together in a geemap map.

Status: done. Sources and the rural-site decision are in `analysis/aoi/SOURCES.md`. geemap's folium module fails to import with the installed versions, so the check map uses folium directly. AOIs are loaded from the GeoJSON in Python (no EE asset).

---

## Milestone 2: Earth Engine data pipeline

Goal: clean monthly image collections for every variable. Verify every dataset id and band name in the Earth Engine catalog before use.

- [x] NO2: `COPERNICUS/S5P/OFFL/L3_NO2`, band `tropospheric_NO2_column_number_density`
- [x] Aerosol optical depth: `MODIS/061/MCD19A2_GRANULES`, band `Optical_Depth_055` (1 km, the main township-scale variable)
- [x] Stretch goal only: CO, `COPERNICUS/S5P/OFFL/L3_CO`, band `CO_column_number_density` (very coarse, regional context). The aerosol index was dropped: it mostly detects smoke and dust and is unreliable over cloudy tropical skies.
- [x] Weather: `ECMWF/ERA5_LAND/MONTHLY_AGGR` for precipitation and u/v wind
- [x] Built-up land: `GOOGLE/DYNAMICWORLD/V1`, built class, annual mode or mean probability
- [x] Built-up cross-check: `JRC/GHSL/P2023A/GHS_BUILT_S` (epochs 2015/2020/2025), since Dynamic World's built class is noisy year to year
- [x] Check what quality filtering the L3 collections already apply, and document it
- [x] Function `monthly_composite(collection, band, year, month)` returning a mean image plus a valid-pixel count band
- [x] Convert Sentinel-5P mol/m² to µmol/m² for display

Done when: a notebook shows monthly NO2 maps for any chosen month, with an observation count.


Status: done (`analysis/gee.py`). Aerosol index dropped; CO kept as the stretch goal. AOD uses MAIAC cloud-mask=clear + best-quality QA.
---

## Milestone 3: Time series and zonal statistics

Goal: produce `timeseries.json`.

- [x] For every pollutant × area × month from 2019-01 to 2025-12, compute the mean and valid observation count using `reduceRegion`, with a scale matched to the dataset
- [x] Batch requests per year to stay within Earth Engine limits
- [x] Save the raw output to `analysis/output/timeseries.csv`
- [x] Mark months with too few valid observations (threshold set in config) as `null` rather than unreliable values
- [x] Write `export_timeseries.py` to convert the CSV into the `timeseries.json` contract shape

Done when: `timeseries.json` validates against the contract and a quick matplotlib plot looks sensible, with a visible dry-season vs rainy-season cycle.


Status: done (`analysis/extract_timeseries.py`, then `build_web_data.py` writes the JSON). Minimum valid observations: NO2/CO 3, AOD 2.
---

## Milestone 4: Map rasters

Goal: produce the PNG layers and `meta.json`.

- [x] Compute annual mean images for each pollutant for 2019–2025, clipped to the overall bounds
- [x] Choose a fixed min and max per pollutant using the 2nd and 98th percentiles across all years combined. Store them in `meta.json`.
- [x] Export as GeoTIFF, then render to PNG with the shared colormap and transparent no-data, or use `getThumbURL` with fixed visualization parameters
- [x] Difference maps for 2019 → 2025 and 2019 → 2023 using a diverging colormap centered on zero
- [x] Built-up extent PNGs for 2019 and 2025
- [x] Write `bounds` in `meta.json` exactly matching the raster extents, since MapLibre image sources need the four corners

Done when: the PNGs for two different years overlay correctly on a basemap, and identical colors mean identical values.


Status: done (`analysis/export_rasters.py`). Thumbnails are rendered by Earth Engine in EPSG:3857 with bilinear smoothing at native resolution.
---

## Milestone 5: Analysis and findings

Goal: produce `summary.json` and the written conclusion.

- [x] Percent change, 2019 vs 2025 annual mean, per area and pollutant
- [x] Mann-Kendall trend test and Sen's slope on the monthly series, deseasonalized or using the seasonal variant, excluding 2020
- [x] Seasonal profile: average value per calendar month per area
- [x] Spatial comparison: does Alam Sutera's trend track Jakarta's (correlation of the monthly series) or behave independently?
- [x] Relationship with development: across all townships, built-up change vs AOD and NO2 change (scatter plot + Pearson r, written to `summary.json` `crossTownship`)
- [x] Weather check: compare dry-year vs wet-year values to show that rainfall is not driving the trend
- [x] Write the `summary.json` contract
- [x] Write `analysis/FINDINGS.md`: the main conclusion in 3–5 sentences, plus a limitations list

Done when: FINDINGS.md has a clear, data-backed conclusion and every number in it appears in `summary.json`.


Status: done. Added a rain-adjusted trend (OLS on deseasonalized anomalies with rainfall as a covariate), because 2019 was dry and 2025 wet. See `analysis/FINDINGS.md`.
---

## Milestone 6: Web scaffold

Goal: a running app with all libraries wired up.

- [x] `npm create vite@latest web -- --template react-ts`
- [x] Install and configure Tailwind CSS, then initialize shadcn/ui
- [x] Install `maplibre-gl`, `echarts`, `echarts-for-react`, `@maplibre/maplibre-gl-compare`
- [x] Add shadcn components: slider, toggle-group, select, card, dialog, tooltip, switch
- [x] Create `src/types/data.ts` mirroring the data contract
- [x] Create `src/lib/data.ts` with loaders for each JSON file
- [x] Put mock data in `public/data` that follows the contract, so UI work doesn't wait on analysis
- [x] Global state for selected pollutant, year, area and compare mode, using React context or Zustand

Done when: the dev server runs and the loaders return typed mock data.


Status: done. Built data-first, so the app reads the real exports instead of mock data. Radix primitives styled in Tailwind stand in for shadcn/ui.
---

## Milestone 7: Design direction

Goal: a deliberate visual identity before building components. Read the frontend-design skill first.

- [x] Write `web/DESIGN.md` with 4–6 named hex colors, typeface choices, a layout wireframe and principles
- [x] Ground it in the subject: atmosphere, haze, satellite observation, Indonesian urban fringe. Avoid generic dashboard defaults such as dark mode with a single neon accent, or identical rounded cards everywhere.
- [x] Choose a perceptually uniform colormap per pollutant that is readable for color-blind users, and record it in `meta.json`
- [x] Choose a basemap style (MapTiler or OpenFreeMap) muted enough that the pollution layer is the strongest visual element
- [x] Set Tailwind theme tokens from DESIGN.md

Done when: DESIGN.md is written and the tokens are applied to a blank layout shell.


Status: done. Design brief is in the root `DESIGN.md` and `PRODUCT.md`; tokens in `web/src/index.css`. Basemap: OpenFreeMap Positron.
---

## Milestone 8: Core map

Goal: pollution layers on an interactive map.

- [x] `MapView` component: MapLibre map centered on Alam Sutera, with bounds limited to the study region
- [x] Load the basemap and AOI outlines, styled by `type`, with Alam Sutera emphasized
- [x] Add the pollution raster as an image source using `meta.json` bounds; swap the image URL when the year or pollutant changes
- [x] Opacity control for the raster layer
- [x] Legend component built from `meta.json` (colormap, min, max, unit)
- [x] Hover and click on an area shows its name and selects it

Done when: changing the year in state visibly changes the map, and the legend matches.

---

## Milestone 9: Controls

Goal: users can explore time, pollutants and areas.

- [x] Year slider with play/pause autoplay that steps through the years
- [x] A marker on 2020 in the slider, with a tooltip explaining the flag
- [x] Pollutant toggle (NO2, AOD, plus CO if the stretch goal is done)
- [x] Area selector, kept in sync with map clicks
- [x] Layer switch: annual mean / difference map / built-up land
- [x] Encode state in the URL query string so views can be shared

Done when: every control updates the map and the URL, and reloading the URL restores the view.

---

## Milestone 10: Charts and stat cards

Goal: the numbers behind the map.

- [x] Time-series chart (ECharts): the selected area's monthly values, with other areas as faint comparison lines, and the 2020 range shaded
- [x] Seasonal chart: average by calendar month
- [x] Comparison chart: annual means for all areas side by side
- [x] Optional dual-axis overlay of precipitation from ERA5
- [x] Township scatter: built-up change vs pollution change, one dot per township, Alam Sutera highlighted
- [x] Stat cards from `summary.json`: percent change, trend direction with significance, peak month, built-up change
- [x] Show missing months as gaps, never as zero

Done when: selecting an area updates all charts and cards together.

---

## Milestone 11: Swipe comparison

Goal: compare two years side by side.

- [x] Compare mode using maplibre-gl-compare with two synchronized maps
- [x] Separate year pickers for the left and right sides
- [x] The legend stays shared, which works because the color scale is fixed

Done when: dragging the divider reveals the two years cleanly, with no layer flicker.


Status: done with a custom two-map swipe (clip-path + synced cameras) instead of maplibre-gl-compare.
---

## Milestone 12: Story and methodology

Goal: guide visitors to the finding and show rigor.

- [x] Intro view: the research question in one or two sentences and the main finding from FINDINGS.md
- [x] Optional guided tour: 3–5 steps that move the map and set controls to illustrate the finding
- [x] Methodology panel: data sources, processing steps, years, areas
- [x] Limitations panel: pixel size vs township size, column vs ground level, regional transport, cloud gaps, 2020 flag, no ground validation (if applicable)
- [x] Credits and data attributions (Copernicus, NASA MODIS, ECMWF, Google Dynamic World, basemap provider)

Done when: someone new to the project can understand the finding without a presenter.


Status: done. The six-step scrolling story is the guided tour.
---

## Milestone 13: Polish

Goal: presentation quality.

- [x] Responsive layout: panels collapse into a bottom sheet on mobile
- [x] Loading and error states for every data fetch, with clear messages
- [x] Keyboard access for all controls, visible focus, `prefers-reduced-motion` respected
- [x] Performance: preload adjacent years' rasters for smooth autoplay
- [x] Page title, favicon, social preview image
- [x] Self-review: screenshot every view, compare against DESIGN.md, remove one unnecessary decorative element

Done when: the app works on a phone and a laptop with no console errors.


Status: done, except: on phones the control panel sits below the map rather than in a bottom sheet.
---

## Milestone 14: Swap in real data and deploy

Goal: the final site live.

- [x] Replace the mock data with the real exports from Milestones 3–5
- [x] Re-check the legends, bounds and stat cards against FINDINGS.md
- [x] Deploy to Vercel (2026-12-19): https://alam-sutera-air.vercel.app, connected to GitHub (ethannchrstian/alam-sutera-air), root directory `web`, auto-deploys on push to main
- [x] Test the live URL (desktop checked; files and data load)
- [ ] Add the live link (done) and screenshots to the README

Done when: the public URL shows real data and the findings match the report.
