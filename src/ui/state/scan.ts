import { useCallback, useReducer, useRef } from 'react'
import type { Report } from '../../engine/types'
import { describeError, runAnalysis } from './engine'
import { entryFromReport, saveToHistory } from './history'

export const SCAN_STEPS = [
  'Reading file',
  'Rebuilding layout',
  'Reading like an ATS',
  'Checking content',
  'Matching job',
] as const

export interface ScanResult {
  report: Report
  /** Raw file bytes, kept in memory only, used to render PDF pages. */
  data: ArrayBuffer
  mock: boolean
  jobDescription: string
  /** History entry for this scan, updated when the job ad changes. */
  historyId: string
}

export type ScanState =
  | { status: 'idle' }
  | { status: 'scanning'; fileName: string; step: number; withJob: boolean }
  | { status: 'results'; result: ScanResult }
  | { status: 'error'; fileName: string; title: string; message: string; hint: string }

type Action =
  | { type: 'start'; fileName: string; withJob: boolean }
  | { type: 'step'; step: number }
  | { type: 'done'; result: ScanResult }
  | { type: 'fail'; fileName: string; title: string; message: string; hint: string }
  | { type: 'report'; report: Report; jobDescription: string }
  | { type: 'reset' }

function reducer(state: ScanState, action: Action): ScanState {
  switch (action.type) {
    case 'start':
      return { status: 'scanning', fileName: action.fileName, step: 0, withJob: action.withJob }
    case 'step':
      return state.status === 'scanning' ? { ...state, step: Math.max(state.step, action.step) } : state
    case 'done':
      return { status: 'results', result: action.result }
    case 'fail':
      return { status: 'error', fileName: action.fileName, title: action.title, message: action.message, hint: action.hint }
    case 'report':
      return state.status === 'results'
        ? { status: 'results', result: { ...state.result, report: action.report, jobDescription: action.jobDescription } }
        : state
    case 'reset':
      return { status: 'idle' }
  }
}

const MAX_FILE_BYTES = 15 * 1024 * 1024
const ACCEPTED = /\.(pdf|docx)$/i

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

export function validateFile(file: File): string | null {
  if (!ACCEPTED.test(file.name)) return 'That file type isn’t supported. Upload a PDF or a Word .docx file.'
  if (file.size === 0) return 'That file is empty.'
  if (file.size > MAX_FILE_BYTES) return 'That file is over 15 MB. CVs are usually under 1 MB: try exporting it again without embedded images.'
  return null
}

/** Scan state machine: idle → scanning → results | error. */
export function useScan() {
  const [state, dispatch] = useReducer(reducer, { status: 'idle' })
  const runId = useRef(0)

  const scan = useCallback(async (file: File, jobDescription: string) => {
    const id = ++runId.current
    const jd = jobDescription.trim()
    const invalid = validateFile(file)
    if (invalid) {
      dispatch({ type: 'fail', fileName: file.name, title: 'We can’t scan that file', message: invalid, hint: 'Drop a PDF or .docx version of your CV.' })
      return
    }
    dispatch({ type: 'start', fileName: file.name, withJob: jd.length > 0 })

    // Step labels advance on a gentle schedule; the real work runs in parallel.
    const stepCount = jd.length > 0 ? SCAN_STEPS.length : SCAN_STEPS.length - 1
    const stepMs = prefersReducedMotion() ? 120 : 420
    const ticker = (async () => {
      for (let s = 1; s < stepCount; s++) {
        await wait(stepMs)
        if (runId.current !== id) return
        dispatch({ type: 'step', step: s })
      }
    })()

    try {
      const [data, outcome] = await Promise.all([file.arrayBuffer(), runAnalysis(file, jd || undefined)])
      await ticker
      await wait(prefersReducedMotion() ? 80 : 360)
      if (runId.current !== id) return
      const entry = entryFromReport(outcome.report)
      saveToHistory(entry)
      dispatch({ type: 'done', result: { report: outcome.report, data, mock: outcome.mock, jobDescription: jd, historyId: entry.id } })
    } catch (err) {
      if (runId.current !== id) return
      const e = describeError(err)
      dispatch({ type: 'fail', fileName: file.name, ...e })
    }
  }, [])

  const reset = useCallback(() => {
    runId.current++
    dispatch({ type: 'reset' })
  }, [])

  const replaceReport = useCallback((report: Report, jobDescription: string) => {
    dispatch({ type: 'report', report, jobDescription })
  }, [])

  return { state, scan, reset, replaceReport }
}
