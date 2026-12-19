import { fmtSigned } from '../lib/format'
import type { Dataset, Pollutant } from '../types/data'
import { PollutionStripes } from './PollutionStripes'

export function Hero({ data }: { data: Dataset }) {
  const no2 = data.meta.pollutants.find((p) => p.id === 'no2') as Pollutant
  const as = data.summary.no2.alam_sutera
  const jak = data.summary.no2.jakarta
  const pts = data.timeseries.no2.alam_sutera

  return (
    <header className="relative overflow-hidden">
      <nav aria-label="Sections" className="ui mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-5 py-5 text-[13px] lg:px-10">
        <span className="font-semibold text-ink">
          Alam Sutera air <span className="font-normal text-ink-2">· a GIS project, BINUS University</span>
        </span>
        <ul className="hidden gap-5 font-medium text-ink-2 sm:flex">
          <li><a className="hover:text-ink" href="#story">Story</a></li>
          <li><a className="hover:text-ink" href="#explore">Explore</a></li>
          <li><a className="hover:text-ink" href="#method">Method</a></li>
        </ul>
      </nav>

      <div className="mx-auto grid max-w-[1400px] gap-8 px-5 pb-10 pt-[clamp(2rem,7vh,6rem)] lg:grid-cols-[1.15fr_1fr] lg:items-end lg:gap-14 lg:px-10">
        <h1 className="max-w-[15ch] text-[clamp(2.75rem,7.2vw,5.75rem)] font-[750] leading-[0.95] tracking-[-0.035em] [animation:rise_1s_var(--ease-out-expo)_backwards]">
          Is the air over Alam Sutera getting cleaner?
        </h1>
        <div>
          <p className="max-w-[54ch] text-[clamp(1.1rem,1.45vw,1.28rem)] leading-[1.55] text-ink/85 [animation:rise_1s_120ms_var(--ease-out-expo)_backwards]">
            Seven years of satellite measurements, processed in Google Earth Engine, comparing this Tangerang township with Jakarta,
            four neighbouring townships and the countryside of Lebak. <strong className="text-ink">Short answer: yes, slowly</strong>, by
            about {fmtSigned(as.rainAdjustedSlopePerYear, 1)} µmol/m² of nitrogen dioxide a year once rainfall is accounted for. Jakarta
            improved just as fast ({fmtSigned(jak.rainAdjustedSlopePerYear, 1)}), so the change is regional.
          </p>
        </div>
      </div>

      <div className="px-0">
        <PollutionStripes
          points={pts}
          pollutant={no2}
          height="clamp(150px, 24vh, 260px)"
          label="Monthly nitrogen dioxide over Alam Sutera, January 2019 to December 2025, one stripe per month. Darker stripes mean more pollution."
        />
      </div>
      <div className="ui mx-auto flex max-w-[1400px] flex-wrap items-baseline justify-between gap-x-8 gap-y-2 px-5 pt-3 pb-12 text-[13px] text-ink-2 lg:px-10">
        <p className="max-w-[70ch]">
          <span className="font-semibold text-ink">Each stripe is one month</span> of NO₂ above Alam Sutera, 2019 to 2025. Dark stripes are
          the dry seasons; the pale stretch in early 2020 is the pandemic. Hover for values.
        </p>
        <a href="#story" className="inline-flex items-center gap-2 font-semibold text-ink hover:text-alam-ink">
          Scroll to read the story
          <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden>
            <path d="M6 1v11M1.5 7.5 6 12l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
      <style>{`@keyframes rise { from { opacity: 0; transform: translateY(18px); filter: blur(6px) } to { opacity: 1; transform: none; filter: none } }`}</style>
    </header>
  )
}
