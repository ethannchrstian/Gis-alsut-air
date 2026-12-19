import type { Dataset } from '../types/data'

export const SOURCES = [
  ['Nitrogen dioxide (NO₂)', 'Copernicus Sentinel-5P TROPOMI, OFFL L3', 'COPERNICUS/S5P/OFFL/L3_NO2', '~5.5 × 3.5 km, daily', 'Tropospheric column; pixels with QA below 75% already removed'],
  ['Haze (AOD 550 nm)', 'NASA MODIS MAIAC, Terra + Aqua', 'MODIS/061/MCD19A2_GRANULES', '1 km, up to 4 passes a day', 'Clear-sky, best-quality retrievals only (AOD_QA)'],
  ['Carbon monoxide (CO)', 'Copernicus Sentinel-5P TROPOMI, OFFL L3', 'COPERNICUS/S5P/OFFL/L3_CO', '~7 × 5.5 km, daily', 'Total column; QA below 50% removed'],
  ['Rain and wind', 'ECMWF ERA5-Land, monthly', 'ECMWF/ERA5_LAND/MONTHLY_AGGR', '~11 km, monthly', 'Total precipitation, 10 m wind'],
  ['Built-up land', 'Google Dynamic World V1', 'GOOGLE/DYNAMICWORLD/V1', '10 m, every Sentinel-2 pass', 'Share of the year labelled "built"; GHSL 2015–2025 as a cross-check'],
  ['Boundaries', 'OpenStreetMap, geoBoundaries', 'analysis/aoi', 'Vector', 'Township outlines from OSM; Jakarta land area from geoBoundaries'],
]

export const METHOD_STEPS = [
  'Filter each satellite collection to 2019–2025 and to clean, cloud-free observations.',
  'Build monthly composites in Earth Engine: a mean image plus a count of valid observations per pixel.',
  'Average each month over every area: township outlines for haze, 10 km circles for the coarse gas data.',
  'Drop months with too few clear observations (shown as gaps, never as zero) and flag 2020.',
  'Test for trends with the seasonal Mann-Kendall test and Sen\'s slope, then refit with rainfall as a second factor so wet and dry years don\'t masquerade as trends.',
  'Render yearly maps on one fixed colour scale per pollutant (2nd to 98th percentile across all years), so the same colour means the same value in every year.',
]

export const LIMITS = [
  ['Pixels are bigger than townships.', 'One Sentinel-5P pixel is larger than Alam Sutera itself, and neighbouring 10 km circles overlap. Gas results describe the surrounding area, not the streets inside one township.'],
  ['Satellites see the whole column of air.', 'NO₂ and CO are measured from the ground up to the top of the atmosphere. They track what people breathe, but they are not ground-level concentrations. AOD is related to PM2.5 but is not PM2.5.'],
  ['Pollution travels.', 'Jakarta\'s air and the plumes of the coastal power plants drift across the study area, especially on dry-season east winds. The satellite cannot tell local from imported pollution.'],
  ['Clouds hide the rainy season.', 'Haze retrievals are rare from November to March, so yearly haze averages lean towards the dry season.'],
  ['Seven years is short.', 'With 2020 left out there are six usable years, so most trends are suggestive (p between 0.05 and 0.1) rather than certain.'],
  ['Land cover is noisy.', 'Dynamic World labels change by a few percentage points from year to year, about the same size as the real change in these already built-up townships.'],
  ['No ground stations.', 'Results are not checked against ground monitoring data.'],
]

export function Method({ data }: { data: Dataset }) {
  return (
    <section id="method" aria-labelledby="method-title" className="border-t border-rule bg-haze">
      <div className="mx-auto max-w-[1240px] px-5 py-20 lg:px-10 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 id="method-title" className="text-[clamp(2rem,3.6vw,3rem)] font-bold">
              How this was made
            </h2>
            <p className="mt-4 max-w-[52ch] text-ink/85">
              Everything heavy happens in Google Earth Engine, driven from Python. The scripts reduce millions of satellite pixels to the
              small files this page reads, so the site itself needs no server. Every number in the story is computed, not typed in.
            </p>
            <ol className="ui mt-8 space-y-4 text-[15px] leading-snug">
              {METHOD_STEPS.map((s, i) => (
                <li key={i} className="grid grid-cols-[2rem_1fr] gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-ink text-[12px] font-bold text-white tnum">{i + 1}</span>
                  <span className="pt-0.5 text-ink/90">{s}</span>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="text-[1.3rem] font-bold">Data sources</h3>
            <div className="mt-4 overflow-x-auto rounded-xl bg-white ring-1 ring-rule">
              <table className="ui w-full min-w-[640px] text-left text-[13px]">
                <thead className="text-ink-2">
                  <tr className="border-b border-rule">
                    <th className="px-4 py-2.5 font-semibold">Measures</th>
                    <th className="px-4 py-2.5 font-semibold">Source</th>
                    <th className="px-4 py-2.5 font-semibold">Resolution</th>
                    <th className="px-4 py-2.5 font-semibold">Quality filter</th>
                  </tr>
                </thead>
                <tbody>
                  {SOURCES.map(([m, src, id, res, q]) => (
                    <tr key={m} className="border-b border-rule/70 align-top last:border-0">
                      <td className="px-4 py-2.5 font-semibold text-ink">{m}</td>
                      <td className="px-4 py-2.5 text-ink/85">
                        {src}
                        <div className="mt-0.5 break-all text-[12px] text-ink-3">{id}</div>
                      </td>
                      <td className="px-4 py-2.5 text-ink/85">{res}</td>
                      <td className="px-4 py-2.5 text-ink/85">{q}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className="mt-14 text-[1.3rem] font-bold">What this can and can't tell you</h3>
            <dl className="mt-4 space-y-4">
              {LIMITS.map(([t, d]) => (
                <div key={t} className="max-w-[68ch]">
                  <dt className="ui font-semibold text-ink">{t}</dt>
                  <dd className="mt-0.5 text-[0.98rem] text-ink/80">{d}</dd>
                </div>
              ))}
            </dl>

            <h3 className="mt-14 text-[1.3rem] font-bold">Areas compared</h3>
            <p className="mt-2 max-w-[68ch] text-[0.98rem] text-ink/80">
              Alam Sutera (study area), BSD City, Gading Serpong, Lippo Karawaci and Bintaro Jaya (townships), Jakarta and Tangerang City
              (cities), and a 10 km circle in rural Lebak, chosen from six candidates for the lowest NO₂ and almost no buildings.
            </p>
          </div>
        </div>
      </div>
      <footer className="ui border-t border-rule">
        <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-4 px-5 py-8 text-[12.5px] text-ink-2 lg:px-10">
          <p className="max-w-[80ch]">
            Contains modified Copernicus Sentinel data (2019–2025). MODIS MAIAC courtesy of NASA LP DAAC. ERA5-Land © ECMWF / Copernicus
            Climate Change Service. Dynamic World © Google and World Resources Institute. Boundaries © OpenStreetMap contributors (ODbL),
            geoBoundaries. Basemap © OpenFreeMap, OpenMapTiles, OpenStreetMap contributors.
          </p>
          <p>Data processed {data.meta.generated} · GIS final project, BINUS University</p>
        </div>
      </footer>
    </section>
  )
}
