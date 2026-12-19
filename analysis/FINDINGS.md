# Findings: air pollution over Alam Sutera, 2019–2025

All numbers come from `output/stats.json` / `web/public/data/summary.json` (built by `build_web_data.py`).
Trends use monthly data with 2020 excluded. NO2 values are tropospheric column densities (µmol/m²), not
ground-level concentrations. AOD is a haze measure, not PM2.5.

## Main conclusion

Alam Sutera's air is **slowly getting cleaner, at the same pace as the rest of Greater Jakarta, and not because
of anything happening inside the township**. NO2 over Alam Sutera fell by about 2.2–2.8 µmol/m² per year
(roughly 2–3% a year; Sen's slope −2.84, rain-adjusted −2.24), but the trend is only borderline significant
(p = 0.06–0.07). Over the whole period, Alam Sutera stays at about 80–95% of Jakarta's NO2 level (86% in 2019,
83% in 2025), and the ratio shows no significant trend. Its month-to-month ups and downs move closely with Jakarta's
(r = 0.79 after removing the seasonal cycle), so its pollution is mostly regional. The townships barely grew
between 2019 and 2025 (built-up share +1.2 percentage points in Alam Sutera), and the townships that grew more did not
see worse trends (r = 0.22, p = 0.72, n = 5). Weather matters more than development: rainy months and rainy
years are much cleaner, and the dry season (May–October) roughly doubles NO2 compared with January.

## Supporting results

**Comparison with the surrounding areas (NO2, µmol/m² per year)**

| Area | Sen's slope | p | Rain-adjusted slope | p | 2025 level vs Jakarta |
|---|---|---|---|---|---|
| Alam Sutera (10 km) | −2.84 | 0.062 | −2.24 | 0.073 | 83% |
| BSD City | −2.54 | **0.013** | −2.55 | **0.038** | 62% |
| Gading Serpong | −2.00 | 0.082 | −2.16 | 0.075 | 74% |
| Lippo Karawaci | −1.65 | 0.262 | −1.84 | 0.099 | 77% |
| Bintaro Jaya | −3.85 | **0.006** | −2.87 | 0.050 | 82% |
| Jakarta | −2.41 | 0.077 | −2.76 | **0.015** | 100% |
| Tangerang City | −1.67 | 0.146 | −2.23 | **0.039** | 89% |
| Rural reference (Lebak) | −0.13 | 1.000 | +0.27 | 0.341 | 19% |

Every urban area trends downward by a similar amount; the rural reference stays flat at about one fifth of
Jakarta. Alam Sutera is neither improving faster nor slower than its neighbours.

**Why the simple "2019 vs 2025" change is misleading.** NO2 at Alam Sutera fell 18% from 2019 to 2025, but 2019
was a dry year (1,678 mm rain) and 2025 a wet one (2,446 mm). Across years, annual NO2 and annual rainfall are
strongly linked (r = −0.83, p = 0.04, n = 6). The dry El Niño year 2023 (1,409 mm) had the highest NO2 since 2019.
That is why the website leads with the rain-adjusted trend instead of the raw percentage.

**Seasonal cycle.** NO2 over Alam Sutera peaks in July (130 µmol/m²) and is lowest in January (47), a factor of
2.8. In the dry season the prevailing wind blows from the east/north-east (ERA5), which puts Alam Sutera downwind
of central Jakarta, while rain is scarce. Both push concentrations up.

**Haze (AOD).** Aerosol optical depth shows no significant trend in any area. Alam Sutera's haze is close to
Jakarta's level (90–104% in most years), while the rural reference is about half. Haze is a regional,
weather-driven signal at this scale.

**Carbon monoxide.** CO fell significantly everywhere (about −0.35 to −0.46 mmol/m² per year in the townships,
p < 0.05) and moves almost identically across all urban areas (r ≥ 0.96 with Jakarta), confirming it reflects the
whole region rather than local sources.

**Development.** Dynamic World built-up share, 2019 → 2025: Alam Sutera 86% → 87%, BSD City 55% → 57%,
Gading Serpong 70% → 79% (the largest growth), Lippo Karawaci 76% → 75%, Bintaro Jaya 92% → 93%. GHSL confirms
very small changes. Gading Serpong, which grew the most, has an average NO2 trend. There is no detectable link
between new development and pollution change over this period.

## Limitations

- **Pixel size vs township size.** One Sentinel-5P pixel (~5.5 × 3.5 km) is larger than Alam Sutera (7.2 km²),
  so NO2 and CO are averaged over 10 km circles that overlap between neighbouring townships. AOD (1 km) uses the
  township outlines, but small areas have few pixels.
- **Column, not ground level.** Satellites measure the total amount in the air column, which is related to, but not
  the same as, what people breathe.
- **Regional transport.** Pollution from Jakarta and the coastal power plants drifts across the study area; the
  satellite cannot separate local from imported pollution.
- **Cloud gaps.** Tropical clouds block many observations, especially for AOD in the rainy season. Months with too few
  valid observations are left out (NO2/CO: fewer than 3 per pixel; AOD: fewer than 2), which can bias AOD annual
  means toward dry-season values.
- **Short record.** Six usable years (2020 excluded) is short for trends; most p-values are borderline.
- **Development is measured coarsely.** Dynamic World labels vary from year to year by a few percentage points,
  which is similar in size to the real change in these already-built townships.
- **Rural reference downwind in the dry season.** The Lebak site is WSW of Jakarta, but its NO2 is low and barely
  correlated with Jakarta (r = 0.23), so the influence is small.
- **No ground validation.** No ground monitoring station data was used.
