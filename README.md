<img src="docs/logo.png" alt="Alsut Air Watch" width="450">

# Alsut Air Watch: the air over Alam Sutera, 2019–2025

A web GIS data story and explorer: has air pollution over Alam Sutera (Tangerang, Banten) changed since 2019, how does
it compare with Jakarta, four neighbouring townships, Tangerang City and a rural reference, and does it follow
development? All satellite processing is done in Google Earth Engine.

**Live site: https://alsut-air-watch.vercel.app** · Code: https://github.com/ethannchrstian/Gis-alsut-air

**Finding:** NO₂ over Alam Sutera is falling slowly (about −2.2 µmol/m² per year after adjusting for rainfall), at the
same pace as Jakarta. The change is regional, driven by weather and region-wide traffic, not by construction inside the
township. Full write-up: [`analysis/FINDINGS.md`](analysis/FINDINGS.md).

## What's inside

```
analysis/              Python + Earth Engine pipeline
  config.py            project id, years, datasets, paths
  gee.py               collections, QA masks, monthly composites, areas
  aoi/                 boundaries (build_aoi.py, SOURCES.md, raw OSM/geoBoundaries files)
  extract_timeseries.py  monthly means + valid-observation counts per area (CSV)
  export_rasters.py    yearly / change / built-up PNG map layers on fixed colour scales
  build_web_data.py    statistics (Mann-Kendall, Sen's slope, rain-adjusted trend) + web JSON
  FINDINGS.md          conclusion and limitations
web/                   React + Vite + TypeScript site (MapLibre, ECharts, Tailwind)
  public/data/         generated data the site reads (do not hand-edit)
```

## Rebuild the data

```bash
python -m venv .venv && .venv/Scripts/pip install -r analysis/requirements.txt
earthengine authenticate            # once
cd analysis
../.venv/Scripts/python aoi/build_aoi.py
../.venv/Scripts/python extract_timeseries.py
../.venv/Scripts/python export_rasters.py
../.venv/Scripts/python build_web_data.py
```

## Run the site

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in web/dist
```

## Deploy (free, Vercel)

The Vercel project is connected to this GitHub repository (root directory `web`): **every push to `main` redeploys the
live site**. A manual deploy from the repo root also works: `npx vercel deploy --prod`.

1. Push this repo to GitHub.
2. On vercel.com, "Add New Project", import the repo, and set **Root Directory** to `web`. Vercel detects Vite
   automatically (build `npm run build`, output `dist`).
3. Deploy. Every push to the main branch redeploys.

## Data credits

Copernicus Sentinel-5P (ESA/EU), NASA MODIS MAIAC, ECMWF ERA5-Land, Google Dynamic World, JRC GHSL,
OpenStreetMap contributors (ODbL), geoBoundaries, OpenFreeMap basemap.

## Optional spatial analyses

`analysis/spatial_extras.py` adds three analyses on top of the core pipeline. They write only to
`web/public/data/extras/` and the site loads them as an optional extra:

- **Trend layer**: every pixel's own 2019–2025 trend (Sen's slope, Mann-Kendall test, 2020 left out),
  with **Getis-Ord Gi\*** hotspot clusters of improving or worsening trends.
- **Wind tab**: daily satellite NO₂ and CO per area paired with ERA5-Land wind at the overpass,
  showing which wind directions bring dirtier air than usual for the month.

To turn either off, set it to `false` in `web/src/features.ts`.
