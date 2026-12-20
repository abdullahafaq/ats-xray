import type { Report } from '../../engine/types'
import { readJSON, removeKey, STORAGE_KEYS, writeJSON } from '../lib/storage'

/** Only summary numbers are stored. Never the CV text. */
export interface HistoryEntry {
  id: string
  fileName: string
  date: string
  overall: number
  match?: number
  jobTitle?: string
  critical: number
}

const MAX = 50

function isEntry(v: unknown): v is HistoryEntry {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return typeof o.id === 'string' && typeof o.fileName === 'string' && typeof o.date === 'string' && typeof o.overall === 'number'
}

function isEntryList(v: unknown): v is HistoryEntry[] {
  return Array.isArray(v) && v.every(isEntry)
}

export function loadHistory(): HistoryEntry[] {
  return readJSON<HistoryEntry[]>(STORAGE_KEYS.history, [], isEntryList)
}

export function entryFromReport(report: Report): HistoryEntry {
  return {
    id: `${report.createdAt}-${report.doc.fileName}`,
    fileName: report.doc.fileName.slice(0, 120),
    date: report.createdAt,
    overall: Math.round(report.score.overall),
    match: report.score.match === undefined ? undefined : Math.round(report.score.match),
    jobTitle: report.match?.job.title?.slice(0, 120),
    critical: report.issues.filter((i) => i.severity === 'critical').length,
  }
}

export function saveToHistory(entry: HistoryEntry): HistoryEntry[] {
  const list = loadHistory().filter((e) => e.id !== entry.id)
  const next = [entry, ...list].slice(0, MAX)
  writeJSON(STORAGE_KEYS.history, next)
  return next
}

/** Replace the most recent entry for the same scan (e.g. after the job ad changes). */
export function updateHistory(entry: HistoryEntry): HistoryEntry[] {
  const list = loadHistory()
  const i = list.findIndex((e) => e.id === entry.id)
  if (i === -1) return saveToHistory(entry)
  const next = [...list]
  next[i] = entry
  writeJSON(STORAGE_KEYS.history, next)
  return next
}

export function clearHistory(): void {
  removeKey(STORAGE_KEYS.history)
}
