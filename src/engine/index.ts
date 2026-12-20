// Public engine entry point used by the UI.
export * from './types'
export { extractDocument, ExtractError } from './extract'
export { analyze } from './analyze'

import { extractDocument } from './extract'
import { analyze } from './analyze'
import type { Report } from './types'

/** Read a File, extract it and analyse it, optionally against a job description. Never leaves the device. */
export async function analyzeFile(file: File, jobDescription?: string): Promise<Report> {
  const data = await file.arrayBuffer()
  const doc = await extractDocument(data, file.name)
  return analyze(doc, jobDescription)
}
