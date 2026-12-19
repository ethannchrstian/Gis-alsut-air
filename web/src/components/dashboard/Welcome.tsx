import * as Dialog from '@radix-ui/react-dialog'
import { fmtP, fmtSigned } from '../../lib/format'
import type { Dataset } from '../../types/data'
import { PollutionStripes } from '../PollutionStripes'

/** First-visit card: the question, the short answer, and two ways in. */
export function Welcome({ data, open, onTour, onClose }: { data: Dataset; open: boolean; onTour: () => void; onClose: () => void }) {
  const no2 = data.meta.pollutants.find((p) => p.id === 'no2')!
  const as = data.summary.no2.alam_sutera
  const jak = data.summary.no2.jakarta
  const pctYr = Math.abs((100 * as.rainAdjustedSlopePerYear) / (as.annual['2019'] ?? 100)).toFixed(0)

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-ink/45 backdrop-blur-[2px] data-[state=open]:animate-[fade_240ms_ease-out]" />
        <Dialog.Content data-welcome className="fixed left-1/2 top-1/2 z-[var(--z-modal)] max-h-[94svh] w-[min(620px,94vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-white shadow-2xl outline-none data-[state=open]:animate-[pop_420ms_var(--ease-out-expo)]">
          <div className="px-6 pb-2 pt-6 sm:px-8 sm:pt-8">
            <p className="ui text-[13px] font-semibold text-alam-ink">Satellite air-quality study · 2019 to 2025</p>
            <Dialog.Title className="mt-2 text-balance text-[clamp(1.8rem,4vw,2.4rem)] font-bold leading-[1.08]">
              Is the air over Alam Sutera getting better?
            </Dialog.Title>
            <Dialog.Description className="mt-3 text-[1.02rem] leading-relaxed text-ink/85">
              <b>Yes, slowly.</b> After adjusting for rainfall, nitrogen dioxide falls about {pctYr}% a year ({fmtSigned(as.rainAdjustedSlopePerYear, 1)}{' '}
              µmol/m², {fmtP(as.rainAdjustedPValue)}), at the same pace as Jakarta ({fmtSigned(jak.rainAdjustedSlopePerYear, 1)}). The cause is
              regional, not local: the neighbouring townships move together, and new construction doesn't explain the differences.
            </Dialog.Description>
          </div>

          <div className="px-6 sm:px-8">
            <PollutionStripes points={data.timeseries.no2.alam_sutera} pollutant={no2} height={88} label="Monthly NO₂ over Alam Sutera, 2019 to 2025" />
          </div>

          <div className="flex flex-col-reverse gap-2 px-6 pb-6 pt-5 sm:flex-row sm:items-center sm:justify-end sm:px-8 sm:pb-8">
            <button
              type="button"
              onClick={onClose}
              className="ui min-h-11 rounded-full px-5 text-[14px] font-semibold text-ink ring-1 ring-ink/20 transition-colors hover:bg-haze"
            >
              Explore on my own
            </button>
            <button
              type="button"
              onClick={onTour}
              autoFocus
              className="ui inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-alam px-5 text-[14px] font-semibold text-white transition-colors hover:bg-alam-ink"
            >
              <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden>
                <path d="M3.5 2.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L4.4 1.7a.6.6 0 0 0-.9.5Z" fill="currentColor" />
              </svg>
              Take the 1-minute tour
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
