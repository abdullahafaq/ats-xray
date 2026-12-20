import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import type { Line, PageInfo } from '../../engine/types'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useElementWidth, useInViewOnce } from '../hooks/useElementSize'
import { cn } from '../lib/cn'
import { usePdf } from './PdfContext'

/**
 * One CV page: the real PDF rendered to canvas (devicePixelRatio aware, lazy),
 * or a faithful reconstruction from extracted lines when rendering isn't possible.
 * Children are drawn in an SVG whose coordinates are PDF points, top-left origin.
 */
export function PageView({
  page,
  lines,
  overlay,
  above,
  className,
  label,
}: {
  page: PageInfo
  lines: Line[]
  overlay?: ReactNode
  /** HTML layer above the SVG overlay (e.g. the X-ray wipe), sized to the page. */
  above?: ReactNode
  className?: string
  label?: string
}) {
  const pdf = usePdf()
  const ref = useRef<HTMLDivElement>(null)
  const visible = useInViewOnce(ref)
  const width = useElementWidth(ref)
  const settledWidth = useDebouncedValue(width, 120)
  const [rendered, setRendered] = useState(false)

  return (
    <div
      ref={ref}
      className={cn('relative w-full overflow-hidden rounded-[6px] bg-paper shadow-[0_1px_0_rgb(255_255_255/0.04)_inset,0_24px_60px_-24px_rgb(0_0_0/0.6),0_0_0_1px_var(--color-line)]', className)}
      style={{ aspectRatio: `${page.width} / ${page.height}` }}
      role="img"
      aria-label={label ?? `Page ${page.index + 1}`}
    >
      {pdf.status === 'ready' && visible && settledWidth > 0 ? (
        <PdfCanvas pdf={pdf.pdf} pageIndex={page.index} cssWidth={settledWidth} onRendered={() => setRendered(true)} />
      ) : null}
      {(pdf.status !== 'ready' || !rendered) && <SyntheticPage page={page} lines={lines} faded={pdf.status === 'loading'} />}
      {overlay && (
        <svg
          className="absolute inset-0 size-full"
          viewBox={`0 0 ${page.width} ${page.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {overlay}
        </svg>
      )}
      {above}
    </div>
  )
}

function PdfCanvas({
  pdf,
  pageIndex,
  cssWidth,
  onRendered,
}: {
  pdf: PDFDocumentProxy
  pageIndex: number
  cssWidth: number
  onRendered: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const onRenderedRef = useRef(onRendered)
  onRenderedRef.current = onRendered
  useEffect(() => {
    let task: RenderTask | null = null
    let cancelled = false
    ;(async () => {
      const page = await pdf.getPage(pageIndex + 1)
      if (cancelled) return
      const base = page.getViewport({ scale: 1 })
      const dpr = Math.min(window.devicePixelRatio || 1, 3)
      const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr })
      const canvas = canvasRef.current
      if (!canvas) return
      // Render offscreen first so the old frame stays visible while re-rendering.
      const off = document.createElement('canvas')
      off.width = Math.floor(viewport.width)
      off.height = Math.floor(viewport.height)
      task = page.render({ canvas: off, viewport })
      await task.promise
      if (cancelled) return
      canvas.width = off.width
      canvas.height = off.height
      canvas.getContext('2d')?.drawImage(off, 0, 0)
      onRenderedRef.current()
    })().catch(() => {
      /* cancelled renders reject; the synthetic page stays as a fallback */
    })
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [pdf, pageIndex, cssWidth])
  return <canvas ref={canvasRef} className="page-film absolute inset-0 size-full" />
}

/** Draws the extracted lines at their exact positions: a text-only "rebuild" of the page. */
export function SyntheticPage({ page, lines, faded }: { page: PageInfo; lines: Line[]; faded?: boolean }) {
  const onPage = lines.filter((l) => l.page === page.index)
  return (
    <svg
      className={cn('page-film absolute inset-0 size-full transition-opacity duration-300', faded && 'opacity-40')}
      viewBox={`0 0 ${page.width} ${page.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect width={page.width} height={page.height} fill="#ffffff" />
      {onPage.map((l) => (
        <text
          key={l.index}
          x={l.x}
          y={l.y + l.height * 0.8}
          fontSize={l.fontSize}
          fontWeight={l.bold ? 700 : 400}
          fill="#1b2430"
          fontFamily="Inter Variable, Helvetica, Arial, sans-serif"
          textLength={l.width > 4 ? l.width : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {l.text}
        </text>
      ))}
    </svg>
  )
}
