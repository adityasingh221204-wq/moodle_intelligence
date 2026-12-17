/* Made By Aditya Singh */
import { lazy, Suspense, useEffect } from 'react'

import { Cursor } from './components/Cursor'
import { ErrorPage } from './components/ErrorPage'
import { match, useLocation } from './lib/router'
import { installExternalLinkHandler } from './lib/external'
import { installUpdateCheck } from './lib/updates'
import { errorPageFor } from './lib/errors'
import { APP_VERSION_LABEL } from './lib/version'
import { APP_NAME } from './lib/brand'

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
      ? `Error ${error.info.code} · ${APP_NAME}`
      : isMobileApp
        ? `${APP_NAME} · phone app`
        : isDashboard
          ? `Command deck · ${APP_NAME}`
          : isLanding
            ? `${APP_NAME} — Ink edition ${APP_VERSION_LABEL}`
            : APP_NAME
  }, [error, isDashboard, isLanding, isMobileApp])

  useEffect(() => installExternalLinkHandler(), [])
  useEffect(() => installUpdateCheck(), [])

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:inline-flex focus:h-10 focus:items-center focus:border-2 focus:border-[#0a0a0a] focus:bg-[#e03131] focus:px-4 focus:font-mono focus:text-[11px] focus:uppercase focus:tracking-[0.14em] focus:text-[#f2efe8]"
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
          <div key={path} className="route-in">
            <Suspense fallback={<div className="grid min-h-screen place-items-center bg-[#0a0a0a] font-mono text-[11px] uppercase tracking-[0.24em] text-[#9b968b]">Printing the ink…</div>}>
              {isLanding ? <Landing /> : isMobileApp ? <MobileApp /> : isDashboard ? <Dashboard /> : null}
            </Suspense>
          </div>
        )}
      </div>
    </>
  )
}
