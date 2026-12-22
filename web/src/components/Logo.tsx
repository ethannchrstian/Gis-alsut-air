import { useId } from 'react'

const IRIS = ['#fcd9b8', '#f7a26b', '#d9480f', '#9c3410', '#e8743b']

/** Alsut Air Watch mark: an eye whose iris is a strip of pollution stripes. Same drawing as /favicon.svg. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  const clip = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={className}>
      <defs>
        <clipPath id={clip}>
          <circle cx="32" cy="32" r="12.5" />
        </clipPath>
      </defs>
      <rect width="64" height="64" rx="15" fill="#14161c" />
      <path d="M5 32C13 14.5 51 14.5 59 32 51 49.5 13 49.5 5 32Z" fill="#fff" />
      <circle cx="32" cy="32" r="14.5" fill="#14161c" />
      <g clipPath={`url(#${clip})`}>
        {IRIS.map((c, i) => (
          <rect key={c} x={19 + i * 5.2} y="19" width="5.2" height="26" fill={c} />
        ))}
      </g>
    </svg>
  )
}
