import { lazy, Suspense, useEffect } from 'react'

import { Cursor } from './components/Cursor'
import { match, useLocation } from './lib/router'
import { installExternalLinkHandler } from './lib/external'
import { installUpdateCheck } from './lib/updates'

const Landing = lazy(() => import('./pages/Landing').then((module) => ({ default: module.Landing })))
const Dashboard = lazy(() => import('./pages/Dashboard').then((module) => ({ default: module.Dashboard })))
const MobileApp = lazy(() => import('./pages/Dashboard').then((module) => ({ default: () => <module.Dashboard mobile /> })))

function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-void px-6">
      <div className="text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-faint">404</p>
        <h1 className="mt-4 font-display text-[42px] italic text-ink">This page is not on the timetable.</h1>
        <a href="/" className="mt-6 inline-flex h-11 items-center rounded-full border border-white/20 px-5 text-[13px] text-body hover:text-ink">
          Back to the landing page
        </a>
      </div>
    </div>
  )
}

export function App() {
  const { path } = useLocation()
  const isDashboard = Boolean(match('/app', path))
  const isMobileApp = Boolean(match('/m', path))
  const isLanding = path === '/'

  useEffect(() => {
    document.title = isMobileApp
      ? 'SIT Intelligence · phone app'
      : isDashboard
        ? 'Command deck · SIT Intelligence'
        : isLanding
        ? 'SIT Intelligence — Moodle attendance & academic suite'
        : 'Not found · SIT Intelligence'
  }, [isDashboard, isLanding, isMobileApp])

  useEffect(() => installExternalLinkHandler(), [])
  useEffect(() => installUpdateCheck(), [])

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:inline-flex focus:h-10 focus:items-center focus:rounded-full focus:bg-white focus:px-4 focus:text-[13px] focus:text-black"
      >
        Skip to content
      </a>
      <Cursor />
      <div id="main">
        <Suspense fallback={<div className="min-h-screen bg-void" />}>
          {isLanding ? <Landing /> : isMobileApp ? <MobileApp /> : isDashboard ? <Dashboard /> : <NotFound />}
        </Suspense>
      </div>
    </>
  )
}
