import { createContext, useContext, type ReactNode } from 'react'
import { usePdfDocument, type PdfState } from '../hooks/usePdfDocument'

const PdfCtx = createContext<PdfState>({ status: 'unavailable', reason: 'no-provider' })

/** Loads the PDF once per scan and shares it with every view that renders pages. */
export function PdfProvider({ data, isPdf, children }: { data: ArrayBuffer; isPdf: boolean; children: ReactNode }) {
  const state = usePdfDocument(data, isPdf)
  return <PdfCtx.Provider value={state}>{children}</PdfCtx.Provider>
}

export function usePdf(): PdfState {
  return useContext(PdfCtx)
}
