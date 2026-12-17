/* Made By Aditya Singh */
import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

import { ERROR_PAGES, isMobilePath } from '../lib/errors'
import { ErrorPage } from './ErrorPage'

/*
  If a screen throws while it draws, show the themed 500 page instead of a
  blank white window. Reload resets the state and tries again.
*/
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep the error visible in the console for debugging; nothing private is sent.
    console.error('SIT Zine screen error:', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    const mobile = typeof window !== 'undefined' && isMobilePath(window.location.pathname)
    return (
      <ErrorPage
        info={ERROR_PAGES['500']}
        mobile={mobile}
        onReload={() => window.location.reload()}
      />
    )
  }
}
