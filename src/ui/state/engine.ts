/**
 * Bridge between the UI and the analysis engine.
 *
 * Mock switch:
 *   - VITE_ATS_MOCK=1 (env) or `?mock` in the URL during development forces the
 *     demo report from src/ui/dev/mockReport.ts.
 *   - In development only, if the engine throws something other than an
 *     ExtractError (e.g. "not implemented"), the mock is used so the UI stays
 *     usable. Production builds never fall back: a failure is shown as an error.
 */
import { analyze, analyzeFile, ExtractError } from '../../engine'
import type { ExtractedDocument, Report } from '../../engine/types'

type MockModule = typeof import('../dev/mockReport')
let mockModule: MockModule | null = null

/** The demo report lives in its own chunk so it never weighs down real scans. */
async function loadMock(): Promise<MockModule> {
  mockModule ??= await import('../dev/mockReport')
  return mockModule
}

const DEV = import.meta.env.DEV

function forcedMock(): boolean {
  if (import.meta.env.VITE_ATS_MOCK === '1') return true
  if (!DEV) return false
  try {
    return new URLSearchParams(window.location.search).has('mock')
  } catch {
    return false
  }
}

export interface AnalysisOutcome {
  report: Report
  /** True when the report is demo data rather than the user's real CV. */
  mock: boolean
}

export async function runAnalysis(file: File, jobDescription?: string): Promise<AnalysisOutcome> {
  if (forcedMock()) return { report: (await loadMock()).mockAnalyze(file.name, jobDescription), mock: true }
  try {
    return { report: await analyzeFile(file, jobDescription), mock: false }
  } catch (err) {
    if (err instanceof ExtractError || !DEV) throw err
    console.warn('[ats-xray] engine unavailable, using demo report:', err)
    return { report: (await loadMock()).mockAnalyze(file.name, jobDescription), mock: true }
  }
}

/** Re-run analysis on an already extracted document (used when the job ad changes). */
export function reanalyze(doc: ExtractedDocument, jobDescription: string | undefined, mock: boolean): Report {
  if (mock && mockModule) return mockModule.mockAnalyze(doc.fileName, jobDescription)
  return analyze(doc, jobDescription)
}

/** Turn any thrown value into a user-facing message and a hint. */
export function describeError(err: unknown): { title: string; message: string; hint: string } {
  if (err instanceof ExtractError) {
    return {
      title: 'We couldn’t read that file',
      message: err.message,
      hint: 'Export your CV again as a PDF (File → Save as PDF or Export → PDF) or as a .docx, then try once more.',
    }
  }
  return {
    title: 'Something went wrong while scanning',
    message: err instanceof Error ? err.message : 'Unknown error.',
    hint: 'Try again, or try exporting your CV to a fresh PDF. Nothing was uploaded: the scan runs only on this device.',
  }
}
