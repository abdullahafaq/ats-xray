// OWNER: extract agent. Public API of the extraction layer. Keep these signatures.
import type { ExtractedDocument, Issue } from '../types'

/** Parse a PDF or DOCX file entirely in memory. Throws `ExtractError` with a user-facing message on failure. */
export async function extractDocument(_data: ArrayBuffer, _fileName: string): Promise<ExtractedDocument> {
  throw new Error('not implemented')
}

/** Parsing + formatting issues derived purely from the extracted document (columns, tables, fonts, images, headers/footers, ...). */
export function extractionIssues(_doc: ExtractedDocument): Issue[] {
  return []
}

export class ExtractError extends Error {}
