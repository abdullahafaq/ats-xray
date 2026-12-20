import { useCallback, useEffect, useState } from 'react'
import { readJSON, STORAGE_KEYS, writeJSON } from '../lib/storage'

export type Theme = 'light' | 'dark'

const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark'

/** Paper is the default stock; dark is an explicit choice or the OS asking for it. */
function systemTheme(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Respects the OS preference until the user picks a theme, then remembers it. */
export function useTheme() {
  const [stored, setStored] = useState<Theme | null>(() => readJSON<Theme | null>(STORAGE_KEYS.theme, null, (v): v is Theme | null => v === null || isTheme(v)))
  const [system, setSystem] = useState<Theme>(systemTheme)
  const theme = stored ?? system

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return
    const on = () => setSystem(mq.matches ? 'dark' : 'light')
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim() || '#f7f6f2')
  }, [theme])

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setStored(next)
    writeJSON(STORAGE_KEYS.theme, next)
  }, [theme])

  return { theme, toggle }
}
