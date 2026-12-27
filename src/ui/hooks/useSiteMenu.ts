import { useEffect, useRef, useState } from 'react'

/**
 * A site that hosts this app next to others may add its own Cmd+K menu to the page (tools.iabd.dev does). The app then offers
 * its actions to that menu and shows a button for it. It is only an exchange of events inside the page: no menu, no button,
 * no difference. See "Living inside another site" in docs/ARCHITECTURE.md.
 */
export interface SiteAction {
  label: string
  run: () => void
  /** Other words people may type for it. */
  words?: string
}

/** Fills in what can be done right now, each time the menu opens. */
export function useSiteActions(actions: SiteAction[]): void {
  const latest = useRef(actions)
  useEffect(() => {
    latest.current = actions
  })
  useEffect(() => {
    const fill = (e: Event) => {
      const list: unknown = (e as CustomEvent).detail
      if (Array.isArray(list)) list.push(...latest.current)
    }
    window.addEventListener('tools:actions', fill)
    return () => window.removeEventListener('tools:actions', fill)
  }, [])
}

/** The menu's shortcut, such as "⌘K", or null where there is no menu. */
export function useSiteMenu(): string | null {
  const read = () => document.documentElement.dataset.toolsMenu ?? null
  const [keys, setKeys] = useState(read)
  useEffect(() => {
    const ready = () => setKeys(read())
    ready()
    window.addEventListener('tools:ready', ready)
    return () => window.removeEventListener('tools:ready', ready)
  }, [])
  return keys
}
