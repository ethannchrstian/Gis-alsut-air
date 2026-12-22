/**
 * Optional analyses. Set one to false to remove everything that belongs to it from the site
 * (map layer, chart tab, legend, method notes). The data lives in public/data/extras/ and is
 * produced by analysis/spatial_extras.py.
 */
export const FEATURES = {
  /** "Trend" map layer: per-pixel Sen's slope + Mann-Kendall, with Getis-Ord Gi* hotspots. */
  trendMap: true,
  /** "Wind" chart tab: which wind directions bring dirtier air (ERA5-Land wind x daily satellite data). */
  wind: true,
}
