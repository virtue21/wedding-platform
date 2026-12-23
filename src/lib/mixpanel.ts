import type { OverridedMixpanel } from 'mixpanel-browser'

// Loaded on its own after the page, not bundled into it: the library is
// bigger than the landing page's own code, and most guests are on mobile data.
let loading: Promise<OverridedMixpanel | null> | null = null

function load(): Promise<OverridedMixpanel | null> {
  if (loading) return loading
  const token = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN
  if (typeof window === 'undefined' || !token || token === 'YOUR_TOKEN_HERE') return Promise.resolve(null)
  loading = import('mixpanel-browser')
    .then(({ default: mixpanel }) => {
      mixpanel.init(token, {
        debug: process.env.NODE_ENV === 'development',
        track_pageview: false,
        persistence: 'localStorage',
      })
      return mixpanel
    })
    .catch(() => { loading = null; return null })
  return loading
}

/** Calls wait for the library and run in order. Failures stay silent. */
function run(fn: (m: OverridedMixpanel) => void) {
  load().then(m => { if (m) fn(m) }).catch(() => {})
}

export function initMixpanel() {
  void load()
}

export function track(event: string, properties?: Record<string, unknown>) {
  // A click that leaves the page would otherwise cancel the request
  run(m => m.track(event, properties, { transport: 'sendBeacon' }))
}

export function identify(userId: string) {
  run(m => m.identify(userId))
}

export function setUserProperties(properties: Record<string, unknown>) {
  run(m => m.people.set(properties))
}
