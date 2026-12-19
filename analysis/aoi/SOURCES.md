# AOI sources and decisions

Built by `aoi/build_aoi.py` from the files in `aoi/raw/`. Checked visually with `aoi/check_map.py`
(`output/aoi_check.png`, `output/aoi_check.html`).

| id | Source | Area |
|---|---|---|
| alam_sutera | OpenStreetMap relation 19557906 (place=suburb), downloaded via Nominatim 2026-12-19 | 7.2 km² |
| alam_sutera_10km | 10 km circle around the Alam Sutera centroid (main NO2 analysis area) | 314 km² |
| bsd_city | OSM relation 10759331 | 44.4 km² |
| gading_serpong | OSM relation 6543247 | 17.2 km² |
| lippo_karawaci | OSM relation 6434544 ("Lippo Village", the Lippo Karawaci township core) | 7.0 km² |
| bintaro_jaya | OSM relation 11936685 | 13.4 km² |
| jakarta | geoBoundaries gbOpen IDN ADM1 (from OSM, ODbL), mainland part only. The OSM relation (6362934) was not used because it includes sea area and Kepulauan Seribu (6,590 km²). | 644 km² |
| tangerang_city | OSM relation 7641583 (Kota Tangerang, administrative) | 178 km² |
| rural_lebak | 10 km circle centred at 106.12 E, 6.72 S (rural Lebak, Banten). 100% land. | 314 km² |

All geometries are simplified to 10 m tolerance. Data © OpenStreetMap contributors, ODbL.

## Choosing the rural reference

Six candidate 10 km circles in South Banten were compared (NO2 = mean 2021–2024 tropospheric column, µmol/m²;
built = share of Dynamic World 2023 "built" pixels):

| Candidate | NO2 | Built | Mean elevation |
|---|---|---|---|
| Alam Sutera 10 km (for scale) | 105.1 | 0.87 | 25 m |
| A (106.05, -6.55) | 27.3 | 0.045 | 126 m |
| B (106.20, -6.65) | 25.5 | 0.019 | 422 m |
| C (106.10, -6.75) | 19.6 | 0.035 | 285 m |
| D (106.30, -6.80) | 20.9 | 0.016 | 569 m |
| E (105.95, -6.85) | 18.4 | 0.034 | mostly sea, rejected |
| F (106.35, -6.60) | 31.3 | 0.046 | 466 m |

C was chosen (lowest NO2 on land, low built-up, moderate elevation), then moved 3 km inland to (106.12, -6.72) so it
contains no sea. Final NO2 = 20.4 µmol/m², about 1/5 of Alam Sutera.

## Wind check (ERA5-Land monthly, 2019–2024)

Monthly mean 10 m wind at Jakarta blows FROM the west in Dec–Mar (rainy-season monsoon) and FROM the east/north-east in
May–Oct (dry season, ~55–100°). The rural site lies about 95 km WSW of Jakarta (bearing ~233°), so in Aug–Oct it
is roughly downwind. Mean wind speeds then are low (<0.9 m/s monthly vector mean) and NO2 has a lifetime of hours, and
the site's NO2 is ~5× lower than Alam Sutera, so Jakarta's influence is small. No area within reach of Jakarta avoids both
monsoon directions. This is listed as a limitation, and Milestone 3 should check whether the rural site's NO2 rises in
Aug–Oct.

Side finding for the analysis: Alam Sutera is WSW of central Jakarta too, so in the dry season it is downwind of Jakarta.

## Known limitations
- Townships are developer-branded areas, not administrative units; OSM outlines are volunteer-drawn.
- BSD City and Gading Serpong share a border (no area overlap).
- 10 km buffers around neighbouring townships would overlap almost completely, so they are only used for NO2.
