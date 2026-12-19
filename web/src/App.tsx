import type { ReactNode } from 'react'
import { Dashboard } from './components/dashboard/Dashboard'
import { useDataset } from './lib/data'

function Status({ children }: { children: ReactNode }) {
  return <div className="ui grid min-h-[100svh] place-items-center px-6 text-center">{children}</div>
}

export default function App() {
  const state = useDataset()

  if (state.status === 'loading')
    return (
      <div className="flex h-[100svh] flex-col" aria-busy="true" aria-label="Loading seven years of satellite data">
        <div className="flex items-center gap-3 border-b border-rule px-5 py-3">
          <div className="skel size-7 rounded-lg" />
          <div className="skel h-4 w-40 rounded" />
          <div className="ml-auto flex gap-2">
            <div className="skel h-9 w-32 rounded-full" />
            <div className="skel h-9 w-24 rounded-full" />
          </div>
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="relative flex-1 bg-[#f3f4f6]">
            <div className="skel absolute left-3 top-3 h-[60%] w-[292px] rounded-2xl" />
            <div className="skel absolute inset-x-2.5 bottom-0 h-40 rounded-t-[20px]" />
            <p className="ui absolute left-1/2 top-[38%] -translate-x-1/2 text-sm text-ink-2">Loading seven years of satellite data…</p>
          </div>
          <div className="hidden w-[340px] space-y-3 border-l border-rule p-5 lg:block">
            <div className="skel h-8 w-2/3 rounded" />
            <div className="skel h-28 rounded-2xl" />
            <div className="skel h-20 rounded-xl" />
            <div className="skel h-48 rounded-xl" />
          </div>
        </div>
      </div>
    )

  if (state.status === 'error')
    return (
      <Status>
        <div className="max-w-md">
          <h1 className="text-2xl font-bold">The data didn't load</h1>
          <p className="mt-2 text-ink-2">{state.message}. Check your connection and try again.</p>
          <button type="button" onClick={state.retry} className="mt-5 min-h-10 rounded-full bg-ink px-5 text-sm font-semibold text-white">
            Try loading again
          </button>
        </div>
      </Status>
    )

  return (
    <>
      <a
        href="#main"
        className="ui sr-only z-[var(--z-modal)] rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to the dashboard
      </a>
      <Dashboard data={state.data} />
    </>
  )
}
