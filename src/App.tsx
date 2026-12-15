import { lazy, Suspense, useEffect } from 'react'

import { Cursor } from './components/Cursor'
import { ErrorPage } from './components/ErrorPage'
import { match, useLocation } from './lib/router'
import { installExternalLinkHandler } from './lib/external'
import { installUpdateCheck } from './lib/updates'
import { errorPageFor } from './lib/errors'

const Landing = lazy(() => import('./pages/Landing').then((module) => ({ default: module.Landing })))
const Dashboard = lazy(() => import('./pages/Dashboard').then((module) => ({ default: module.Dashboard })))
const MobileApp = lazy(() => import('./pages/Dashboard').then((module) => ({ default: () => <module.Dashboard mobile /> })))

export function App() {
  const { path } = useLocation()
  const isDashboard = Boolean(match('/app', path))
  const isMobileApp = Boolean(match('/m', path))
  const isLanding = path === '/'
  const error = errorPageFor(path)

  useEffect(() => {
    document.title = error
      ? `Error ${error.info.code} · SIT Intelligence`
      : isMobileApp
        ? 'SIT Intelligence · phone app'
        : isDashboard
          ? 'Command deck · SIT Intelligence'
          : isLanding
            ? 'SIT Intelligence — Moodle attendance & academic suite'
            : 'SIT Intelligence'
  }, [error, isDashboard, isLanding, isMobileApp])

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
        {error ? (
          <ErrorPage
            info={error.info}
            mobile={error.mobile}
            onReload={
              error.info.code === '500' || error.info.code === '503' ? () => window.location.reload() : undefined
            }
          />
        ) : (
          <Suspense fallback={<div className="min-h-screen bg-void" />}>
            {isLanding ? <Landing /> : isMobileApp ? <MobileApp /> : isDashboard ? <Dashboard /> : null}
          </Suspense>
        )}
      </div>
    </>
  )
}
