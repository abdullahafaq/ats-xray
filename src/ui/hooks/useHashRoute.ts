import { useCallback, useEffect, useState } from 'react'

export const VIEWS = ['overview', 'xray', 'fixes', 'match', 'bullets', 'autofill', 'skim', 'timeline', 'history'] as const
export type ViewId = (typeof VIEWS)[number]

export interface Route {
  view: ViewId
  params: URLSearchParams
}

function parse(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '')
  const [path = '', query = ''] = raw.split('?')
  const view = (VIEWS as readonly string[]).includes(path) ? (path as ViewId) : 'overview'
  return { view, params: new URLSearchParams(query) }
}

/** Tiny hash router: #/fixes, #/xray?line=12. */
export function useHashRoute() {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash))

  useEffect(() => {
    const onHash = () => setRoute(parse(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = useCallback((view: ViewId, params?: Record<string, string | number>) => {
    const q = params ? new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString() : ''
    const next = `#/${view}${q ? `?${q}` : ''}`
    if (window.location.hash !== next) window.location.hash = next
    else setRoute(parse(next))
  }, [])

  return { route, navigate }
}

export function clearHash(): void {
  if (window.location.hash) history.replaceState(null, '', window.location.pathname + window.location.search)
}
