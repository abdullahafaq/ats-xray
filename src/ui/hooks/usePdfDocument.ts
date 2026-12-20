import { useEffect, useState } from 'react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'
import { loadPdfjs, pdfDocumentParams } from '../../engine/extract/pdfjs'

export type PdfState =
  | { status: 'loading' }
  | { status: 'ready'; pdf: PDFDocumentProxy }
  | { status: 'unavailable'; reason: string }

/**
 * Load a PDF for rendering. pdf.js detaches the buffer it is given, so a fresh
 * copy is passed every time and the caller's ArrayBuffer stays usable.
 */
export function usePdfDocument(data: ArrayBuffer | null, enabled: boolean): PdfState {
  const [state, setState] = useState<PdfState>(enabled ? { status: 'loading' } : { status: 'unavailable', reason: 'not-pdf' })

  useEffect(() => {
    if (!enabled || !data) {
      setState({ status: 'unavailable', reason: 'not-pdf' })
      return
    }
    let cancelled = false
    let task: PDFDocumentLoadingTask | null = null
    setState({ status: 'loading' })
    ;(async () => {
      try {
        const pdfjs = await loadPdfjs()
        if (cancelled) return
        task = pdfjs.getDocument(pdfDocumentParams(new Uint8Array(data.slice(0)), { render: true }))
        const doc = await task.promise
        if (!cancelled) setState({ status: 'ready', pdf: doc })
      } catch (err) {
        if (!cancelled) setState({ status: 'unavailable', reason: err instanceof Error ? err.message : 'render failed' })
      }
    })()
    return () => {
      cancelled = true
      if (task) void task.destroy()
    }
  }, [data, enabled])

  return state
}
