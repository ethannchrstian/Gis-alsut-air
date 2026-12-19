import * as RSelect from '@radix-ui/react-select'
import * as RSlider from '@radix-ui/react-slider'
import * as RSwitch from '@radix-ui/react-switch'
import * as RToggle from '@radix-ui/react-toggle-group'
import clsx from 'clsx'
import type { ReactNode } from 'react'

export function Field({ label, children, hint, id }: { label: ReactNode; children: ReactNode; hint?: ReactNode; id?: string }) {
  return (
    <div className="space-y-2">
      <div className="ui flex items-center gap-1.5 text-[13px] font-semibold text-ink" id={id}>
        {label}
      </div>
      {children}
      {hint && <div className="ui text-xs leading-snug text-ink-3">{hint}</div>}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode; title?: string }[]
  label: string
}) {
  return (
    <RToggle.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
      className="ui grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-haze p-1"
    >
      {options.map((o) => (
        <RToggle.Item
          key={o.value}
          value={o.value}
          title={o.title}
          className="min-h-9 rounded-lg px-2 text-[13px] font-medium text-ink-2 transition-colors duration-200 hover:text-ink data-[state=on]:bg-white data-[state=on]:font-semibold data-[state=on]:text-ink data-[state=on]:shadow-[0_1px_2px_rgb(20_22_28/0.14)]"
        >
          {o.label}
        </RToggle.Item>
      ))}
    </RToggle.Root>
  )
}

export function Slider({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  marks,
  valueText,
}: {
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step?: number
  label: string
  marks?: { value: number; label: string; flagged?: boolean; title?: string }[]
  valueText?: string
}) {
  return (
    <div>
      <RSlider.Root
        className="relative flex h-6 w-full touch-none select-none items-center"
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
        aria-label={label}
      >
        <RSlider.Track className="relative h-1.5 grow rounded-full bg-rule">
          <RSlider.Range className="absolute h-full rounded-full bg-ink" />
        </RSlider.Track>
        <RSlider.Thumb
          aria-valuetext={valueText}
          className="block size-5 rounded-full border-2 border-ink bg-white shadow-[0_1px_3px_rgb(20_22_28/0.25)] transition-transform duration-150 hover:scale-110 focus-visible:outline-offset-4"
        />
      </RSlider.Root>
      {marks && (
        <div className="ui relative mt-1 h-5 text-[11px] text-ink-2 tnum">
          {marks.map((m) => (
            <button
              type="button"
              key={m.value}
              title={m.title}
              onClick={() => onChange(m.value)}
              className={clsx(
                'absolute -translate-x-1/2 rounded px-0.5 hover:text-ink',
                m.value === value && 'font-bold text-ink',
                m.flagged && 'underline decoration-dotted decoration-ink-3 underline-offset-2',
              )}
              style={{ left: `calc(${((m.value - min) / (max - min)) * 100}% * (1 - 20px / 100%) + 10px)` }}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; group?: string; swatch?: string }[]
  label: string
}) {
  const groups = [...new Set(options.map((o) => o.group ?? ''))]
  return (
    <RSelect.Root value={value} onValueChange={(v) => onChange(v as T)}>
      <RSelect.Trigger
        aria-label={label}
        className="ui flex min-h-10 w-full items-center justify-between gap-2 rounded-xl bg-white px-3 text-[14px] font-medium text-ink ring-1 ring-ink/15 transition-shadow hover:ring-ink/30 data-[placeholder]:text-ink-3"
      >
        <RSelect.Value />
        <RSelect.Icon className="text-ink-2">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </RSelect.Icon>
      </RSelect.Trigger>
      <RSelect.Portal>
        <RSelect.Content
          position="popper"
          sideOffset={6}
          className="ui z-[var(--z-modal)] max-h-[min(var(--radix-select-content-available-height),420px)] w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl bg-white p-1 shadow-[0_8px_28px_rgb(20_22_28/0.18)] ring-1 ring-ink/10"
        >
          <RSelect.Viewport>
            {groups.map((g) => (
              <RSelect.Group key={g}>
                {g && <RSelect.Label className="px-2.5 pb-1 pt-2 text-[11px] font-semibold text-ink-3">{g}</RSelect.Label>}
                {options
                  .filter((o) => (o.group ?? '') === g)
                  .map((o) => (
                    <RSelect.Item
                      key={o.value}
                      value={o.value}
                      className="flex min-h-9 cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 text-[14px] text-ink outline-none data-[highlighted]:bg-haze data-[state=checked]:font-semibold"
                    >
                      {o.swatch && <span className="size-2.5 rounded-full" style={{ background: o.swatch }} />}
                      <RSelect.ItemText>{o.label}</RSelect.ItemText>
                    </RSelect.Item>
                  ))}
              </RSelect.Group>
            ))}
          </RSelect.Viewport>
        </RSelect.Content>
      </RSelect.Portal>
    </RSelect.Root>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="ui flex cursor-pointer items-center justify-between gap-3 text-[13px] font-semibold text-ink">
      {label}
      <RSwitch.Root
        checked={checked}
        onCheckedChange={onChange}
        className="relative h-6 w-10 shrink-0 rounded-full bg-rule transition-colors duration-200 data-[state=checked]:bg-ink"
      >
        <RSwitch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform duration-200 data-[state=checked]:translate-x-[18px]" />
      </RSwitch.Root>
    </label>
  )
}

export function IconButton({ onClick, label, children, pressed }: { onClick: () => void; label: string; children: ReactNode; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-white transition-transform duration-150 hover:scale-105 active:scale-95"
    >
      {children}
    </button>
  )
}
