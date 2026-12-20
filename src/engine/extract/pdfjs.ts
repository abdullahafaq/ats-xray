// OWNER: extract agent. Single place that loads pdf.js and wires its worker,
// shared by extraction and the UI page renderer.
import type * as PdfJs from 'pdfjs-dist'

export type PdfJsLib = typeof PdfJs

/** Load pdf.js once (browser build, local worker, eval disabled at call sites). */
export async function loadPdfjs(): Promise<PdfJsLib> {
  throw new Error('not implemented')
}
