import { useCallback, useState } from 'react'
import { readJSON, writeJSON } from '../lib/storage'

/** State persisted to localStorage under the app namespace. */
export function useLocalStorage<T>(key: string, initial: T, validate?: (v: unknown) => v is T) {
  const [value, setValue] = useState<T>(() => readJSON(key, initial, validate))
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
        writeJSON(key, resolved)
        return resolved
      })
    },
    [key],
  )
  return [value, set] as const
}
