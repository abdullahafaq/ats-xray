import { useCallback, useEffect, useState } from 'react'
import { readJSON, STORAGE_KEYS, writeJSON } from '../lib/storage'

export type Theme = 'light' | 'dark'

const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark'

function systemTheme(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

/** Respects the OS preference until the user picks a theme, then remembers it. */
export function useTheme() {
  const [stored, setStored] = useState<Theme | null>(() => readJSON<Theme | null>(STORAGE_KEYS.theme, null, (v): v is Theme | null => v === null || isTheme(v)))
  const [system, setSystem] = useState<Theme>(systemTheme)
  const theme = stored ?? system

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: light)')
    if (!mq) return
    const on = () => setSystem(mq.matches ? 'light' : 'dark')
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', theme === 'dark' ? '#05080d' : '#f4f6f9')
  }, [theme])

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setStored(next)
    writeJSON(STORAGE_KEYS.theme, next)
  }, [theme])

  return { theme, toggle }
}
