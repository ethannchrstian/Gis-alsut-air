import * as Accordion from '@radix-ui/react-accordion'
import * as Dialog from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import type { Dataset } from '../../types/data'
import { LIMITS, METHOD_STEPS, SOURCES } from '../Method'
import { FEATURES } from '../../features'

function Section({ value, title, sub, children }: { value: string; title: string; sub: string; children: ReactNode }) {
  return (
    <Accordion.Item value={value} className="border-b border-rule">
      <Accordion.Header>
        <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 py-4 text-left">
          <span>
            <span className="block text-[1.12rem] font-bold">{title}</span>
            <span className="ui mt-0.5 block text-[13px] text-ink-2">{sub}</span>
          </span>
          <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden className="shrink-0 text-ink-2 transition-transform duration-300 group-data-[state=open]:rotate-180">
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Content className="overflow-hidden data-[state=closed]:animate-[acc-up_220ms_var(--ease-out-quart)] data-[state=open]:animate-[acc-down_260ms_var(--ease-out-quart)]">
        <div className="pb-6">{children}</div>
      </Accordion.Content>
    </Accordion.Item>
  )
}

const FILES = [
  ['summary.json', 'Trends, statistics and yearly averages for every place'],
  ['timeseries.json', 'Monthly averages and observation counts, 2019 to 2025'],
  ['weather.json', 'Monthly rainfall and wind (ERA5-Land)'],
  ['aoi.geojson', 'Outlines of every area compared'],
]

/** "How this was made": a slide-over sheet with collapsible sections. */
export function MethodSheet({ data, open, onOpenChange }: { data: Dataset; open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-ink/35 data-[state=open]:animate-[fade_200ms_ease-out]" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-[var(--z-modal)] flex w-[min(640px,100vw)] flex-col bg-white shadow-2xl outline-none data-[state=open]:animate-[sheet-in_380ms_var(--ease-out-expo)]">
          <div className="flex items-start justify-between gap-4 border-b border-rule px-6 pb-4 pt-5">
            <div>
              <Dialog.Title className="text-[1.6rem] font-bold">How this was made</Dialog.Title>
              <Dialog.Description className="mt-1 max-w-[52ch] text-[0.97rem] leading-relaxed text-ink-2">
                Everything heavy runs in Google Earth Engine, driven from Python. The scripts reduce millions of satellite pixels to the small
                files this page reads, and every number on it is computed, not typed in.
              </Dialog.Description>
            </div>
            <Dialog.Close className="ui min-h-9 shrink-0 rounded-full px-4 text-[13px] font-semibold ring-1 ring-ink/20 hover:bg-haze">Close</Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6">
            <Accordion.Root type="multiple" defaultValue={['steps']}>
              <Section value="steps" title="The method, in six steps" sub="From raw satellite passes to a trend">
                <ol className="ui space-y-3.5 text-[14.5px] leading-snug">
                  {METHOD_STEPS.map((s, i) => (
                    <li key={i} className="grid grid-cols-[2rem_1fr] gap-2">
                      <span className="grid size-7 place-items-center rounded-full bg-ink text-[12px] font-bold text-white tnum">{i + 1}</span>
                      <span className="pt-0.5 text-ink/90">{s}</span>
                    </li>
                  ))}
                </ol>
              </Section>

              <Section value="sources" title="Data sources" sub="Five Earth Engine collections plus outlines">
                <ul className="ui divide-y divide-rule rounded-xl ring-1 ring-rule">
                  {SOURCES.map(([m, src, id, res, q]) => (
                    <li key={m} className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                      <p className="text-[14px] font-semibold">{m}</p>
                      <div className="text-[13.5px] leading-snug text-ink/85">
                        <p>
                          {src} · {res}
                        </p>
                        <p className="mt-0.5 text-ink-2">{q}</p>
                        <code className="mt-1 block break-all text-[12px] text-ink-3">{id}</code>
                      </div>
                    </li>
                  ))}
                </ul>
              </Section>

              <Section value="limits" title="What this can and can't tell you" sub={`${LIMITS.length} limits worth knowing before quoting a number`}>
                <dl className="space-y-4">
                  {LIMITS.map(([t, d]) => (
                    <div key={t}>
                      <dt className="ui text-[14.5px] font-semibold">{t}</dt>
                      <dd className="mt-0.5 text-[0.95rem] leading-relaxed text-ink/80">{d}</dd>
                    </div>
                  ))}
                </dl>
              </Section>

              {(FEATURES.trendMap || FEATURES.wind) && (
                <Section value="spatial" title="Spatial analysis" sub="Per-pixel trends, hotspot clusters and wind">
                  <dl className="space-y-4">
                    {FEATURES.trendMap && (
                      <>
                        <div>
                          <dt className="ui text-[14.5px] font-semibold">Per-pixel trend (Trend layer)</dt>
                          <dd className="mt-0.5 text-[0.95rem] leading-relaxed text-ink/80">
                            For every satellite pixel, each month's value minus that calendar month's average gives a deseasonalised series
                            (2020 left out). Sen's slope measures its trend, expressed as % of the pixel's mean per year, and the Mann-Kendall
                            test (normal approximation) asks whether it is real. Pixels with p ≥ 0.05 are faded; pixels with fewer than 30 clear
                            months are left blank. The trend is not rain-adjusted, unlike the headline numbers.
                          </dd>
                        </div>
                        <div>
                          <dt className="ui text-[14.5px] font-semibold">Hotspot clusters (Getis-Ord Gi*)</dt>
                          <dd className="mt-0.5 text-[0.95rem] leading-relaxed text-ink/80">
                            Gi* compares each pixel's 5 × 5 neighbourhood with the whole map. A high z-score marks a cluster of worsening
                            trends, a low one a cluster of improving trends, at 90, 95 and 99% confidence. Satellite fields are smooth, so
                            neighbouring pixels are not independent; read the clusters as "where change concentrates", not as proof.
                          </dd>
                        </div>
                      </>
                    )}
                    {FEATURES.wind && (
                      <div>
                        <dt className="ui text-[14.5px] font-semibold">Wind and pollution (Wind tab)</dt>
                        <dd className="mt-0.5 text-[0.95rem] leading-relaxed text-ink/80">
                          Every day's satellite average for each place (kept when at least half the area was clear) is paired with ERA5-Land
                          10 m wind at 06:00 UTC, close to Sentinel-5P's 13:30 local overpass. Each day is compared with the average for its
                          calendar month, then grouped into eight wind directions; whiskers are 95% confidence intervals. Days under 1.5 m/s
                          count as calm. NO₂ and CO only: daily haze (AOD) data is too sparse.
                        </dd>
                      </div>
                    )}
                  </dl>
                </Section>
              )}

              <Section value="areas" title="Places compared" sub="Nine areas, from one township to a rural reference">
                <p className="text-[0.97rem] leading-relaxed text-ink/85">
                  Alam Sutera (study area); BSD City, Gading Serpong, Lippo Karawaci and Bintaro Jaya (neighbouring townships); Jakarta and
                  Tangerang City (cities); and a 10 km circle in rural Lebak, chosen from six candidates for the lowest NO₂ and almost no
                  buildings. Township outlines come from OpenStreetMap and are smoothed on the map for display; the analysis uses the exact
                  shapes.
                </p>
              </Section>

              <Section value="data" title="Download the data" sub="The processed files behind every chart">
                <ul className="ui grid gap-2 sm:grid-cols-2">
                  {FILES.map(([f, d]) => (
                    <li key={f}>
                      <a
                        href={`${import.meta.env.BASE_URL}data/${f}`}
                        download
                        className="flex h-full flex-col rounded-xl px-4 py-3 ring-1 ring-rule transition-colors hover:bg-haze hover:ring-ink/20"
                      >
                        <span className="text-[14px] font-semibold">{f} ↓</span>
                        <span className="mt-0.5 text-[12.5px] leading-snug text-ink-2">{d}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Section>

              <Section value="credits" title="Credits" sub="Data licences and attribution">
                <p className="ui text-[13px] leading-relaxed text-ink-2">
                  Contains modified Copernicus Sentinel data (2019–2025). MODIS MAIAC courtesy of NASA LP DAAC. ERA5-Land © ECMWF / Copernicus
                  Climate Change Service. Dynamic World © Google and World Resources Institute. Boundaries © OpenStreetMap contributors (ODbL),
                  geoBoundaries. Basemap © OpenFreeMap, OpenMapTiles, OpenStreetMap contributors.
                </p>
                <p className="ui mt-3 text-[13px] text-ink-2">Data processed {data.meta.generated} · GIS final project, BINUS University</p>
              </Section>
            </Accordion.Root>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
