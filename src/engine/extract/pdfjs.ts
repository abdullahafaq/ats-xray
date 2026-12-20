/**
 * The single place that loads pdf.js and wires its worker. Shared by the
 * extractor and the UI page renderer, so the library is fetched once.
 *
 * The worker URL is resolved by Vite at build time
 * (`new URL('pdfjs-dist/...', import.meta.url)`), which emits the worker as a
 * local hashed asset: nothing is ever loaded from a CDN.
 */
import type * as PdfJs from 'pdfjs-dist'

export type PdfJsLib = typeof PdfJs
type DocumentParams = NonNullable<Parameters<PdfJsLib['getDocument']>[0]>

let pdfjsPromise: Promise<PdfJsLib> | undefined

/** Load pdf.js once (browser build, local worker). Later calls reuse the same module. */
export function loadPdfjs(): Promise<PdfJsLib> {
  pdfjsPromise ??= import('pdfjs-dist')
    .then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
      return lib
    })
    .catch((error: unknown) => {
      pdfjsPromise = undefined // allow a retry after a failed chunk load
      throw error
    })
  return pdfjsPromise
}

/**
 * Locked-down getDocument parameters for in-memory bytes.
 *
 * - The bytes are copied: pdf.js transfers (detaches) the buffer it is given.
 * - No URL-based resources (cMaps, standard fonts, wasm), so it never fetches.
 * - XFA forms and scripting stay off. pdf.js 6 no longer compiles fonts with
 *   eval, so there is no `isEvalSupported` switch left to turn off.
 * - `fontExtraProperties` exposes real font names ("Calibri-Bold") on the
 *   page's commonObjs, which the extractor needs for font checks.
 *
 * Pass `{ render: true }` from the UI page renderer so fonts load as real font
 * faces for crisp canvas output.
 */
export function pdfDocumentParams(bytes: Uint8Array, options: { render?: boolean } = {}): DocumentParams {
  return {
    data: bytes.slice(),
    enableXfa: false,
    fontExtraProperties: true,
    disableFontFace: !options.render,
    useSystemFonts: false,
    useWorkerFetch: false,
    stopAtErrors: false,
    verbosity: 0,
  }
}
