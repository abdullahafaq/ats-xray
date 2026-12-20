// OWNER: content agent. Orchestrates every layer into a Report and scores it.
import type { ExtractedDocument, Report } from './types'

/** Pure: same document + same job description => same report (except createdAt). */
export function analyze(_doc: ExtractedDocument, _jobDescription?: string): Report {
  throw new Error('not implemented')
}
