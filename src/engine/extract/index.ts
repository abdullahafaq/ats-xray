/**
 * Public API of the extraction layer: bytes in, ExtractedDocument out.
 * Everything happens in memory on the user's device.
 */
import type { ExtractedDocument } from '../types'
import { extractDocx } from './docx'
import { extractPdf } from './pdf'
import { loadPdfjs } from './pdfjs'
import { assertFileSize, detectFileKind } from './sniff'

export { ExtractError } from './errors'
export { extractionIssues } from './issues'

/** Parse a PDF or DOCX file entirely in memory. Throws `ExtractError` with a user-facing message on failure. */
export async function extractDocument(data: ArrayBuffer, fileName: string): Promise<ExtractedDocument> {
  assertFileSize(data.byteLength)
  const bytes = new Uint8Array(data)
  const kind = detectFileKind(bytes, fileName)
  if (kind === 'pdf') return extractPdf({ bytes, fileName, pdfjs: await loadPdfjs() })
  return extractDocx(bytes, fileName)
}
