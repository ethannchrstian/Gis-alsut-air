import * as Popover from '@radix-ui/react-popover'
import { Info } from 'lucide-react'
import type { ReactNode } from 'react'

/** A small ⓘ that opens a one-sentence explanation. Click or tap (works on phones, unlike hover tooltips). */
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`What is ${label}?`}
        className="inline-grid size-5 shrink-0 place-items-center rounded-full align-middle text-ink-3 transition-colors hover:bg-haze hover:text-ink data-[state=open]:bg-ink data-[state=open]:text-white"
      >
        <Info size={13} strokeWidth={2.2} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="center"
          sideOffset={6}
          collisionPadding={12}
          className="ui z-[var(--z-tooltip)] w-[280px] rounded-xl bg-ink p-3.5 text-[13px] leading-snug text-white shadow-[0_10px_30px_rgb(20_22_28/0.3)] outline-none motion-safe:animate-[tour-in_260ms_var(--ease-out-expo)]"
        >
          <p className="mb-1 font-bold">{label}</p>
          <p className="text-white/85">{children}</p>
          <Popover.Arrow className="fill-ink" width={12} height={6} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** Three dots + a word, for how sure a result is. */
export function ConfidenceMeter({ level, word, color = '#14161c' }: { level: number; word: string; color?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-flex gap-[3px]" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span key={i} className="size-[7px] rounded-full" style={{ background: i <= level ? color : 'rgb(20 22 28 / .15)' }} />
        ))}
      </span>
      <span>{word}</span>
    </span>
  )
}
