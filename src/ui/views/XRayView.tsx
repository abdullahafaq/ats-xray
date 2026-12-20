import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { Columns2, Eye, FileText, Layers, ListOrdered, MoveHorizontal, ScanLine } from 'lucide-react'
import type { Line, Report, SectionKind } from '../../engine/types'
import { Badge } from '../components/Badge'
import { Card, ViewHeader } from '../components/Card'
import { PageView } from '../components/PageView'
import { Segmented, Switch } from '../components/Segmented'
import { cn } from '../lib/cn'
import { pct } from '../lib/format'
import { SECTION_COLOR, SECTION_LABEL } from '../lib/palette'
import { readingOrder, type OrderInfo } from '../lib/readingOrder'
import { readJSON, STORAGE_KEYS, writeJSON } from '../lib/storage'

type OverlayMode = 'sections' | 'order' | 'off'
type TextMode = 'ats' | 'human' | 'raw'

export function sectionKindByLine(report: Report): SectionKind[] {
  const kinds: SectionKind[] = report.doc.lines.map(() => 'other')
  for (const s of report.sections) {
    for (let i = s.startLine; i <= s.endLine && i < kinds.length; i++) kinds[i] = s.kind
  }
  return kinds
}

export function XRayView({ report, focusLine }: { report: Report; focusLine: number | null }) {
  const { doc } = report
  const order = useMemo(() => readingOrder(doc.lines), [doc.lines])
  const kinds = useMemo(() => sectionKindByLine(report), [report])
  const [mode, setMode] = useState<OverlayMode>(order.scramble > 0.1 ? 'order' : 'sections')
  const [textMode, setTextMode] = useState<TextMode>('ats')
  const [film, setFilm] = useState<boolean>(() =>
    readJSON<boolean>(STORAGE_KEYS.film, document.documentElement.dataset.theme !== 'light', (v): v is boolean => typeof v === 'boolean'),
  )
  const [hovered, setHovered] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(focusLine)
  const pageRefs = useRef(new Map<number, HTMLDivElement>())
  const listRef = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()

  const active = hovered ?? selected
  const isDocx = doc.fileKind === 'docx'

  const scrollPageTo = useCallback(
    (lineIndex: number) => {
      const line = doc.lines[lineIndex]
      const el = line ? pageRefs.current.get(line.page) : undefined
      const page = line ? doc.pages[line.page] : undefined
      if (!line || !el || !page) return
      const rect = el.getBoundingClientRect()
      const y = window.scrollY + rect.top + (line.y / page.height) * rect.height - window.innerHeight * 0.35
      window.scrollTo({ top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth' })
    },
    [doc.lines, doc.pages, reduce],
  )

  const scrollListTo = useCallback((lineIndex: number) => {
    const row = listRef.current?.querySelector<HTMLElement>(`[data-line="${lineIndex}"]`)
    const box = listRef.current
    if (!row || !box) return
    const top = row.offsetTop - box.clientHeight / 2 + row.clientHeight / 2
    box.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }, [])

  // Deep link: #/xray?line=12
  useEffect(() => {
    if (focusLine === null) return
    setSelected(focusLine)
    const t = window.setTimeout(() => {
      scrollPageTo(focusLine)
      scrollListTo(focusLine)
    }, 80)
    return () => window.clearTimeout(t)
  }, [focusLine, scrollPageTo, scrollListTo])

  const selectFromPage = (i: number) => {
    setSelected(i)
    scrollListTo(i)
  }
  const selectFromList = (i: number) => {
    setSelected(i)
    scrollPageTo(i)
  }

  const presentKinds = useMemo(() => [...new Set(kinds)], [kinds])
  const scrambled = order.scramble > 0.12

  return (
    <div>
      <ViewHeader
        title="X-Ray"
        description={
          isDocx
            ? 'Word files have no fixed page, so here is the structure an ATS pulls out of your document, in the order it reads it.'
            : 'Left: your real page. Right: the text stream an applicant tracking system extracts. Drag the scan line across the page to see through it.'
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <InsightTile
          icon={<Columns2 className="size-4" />}
          label="Columns detected"
          value={String(doc.layout.columns)}
          tone={doc.layout.columns > 1 ? 'warning' : 'pass'}
        />
        <InsightTile
          icon={<ListOrdered className="size-4" />}
          label="Lines read out of order"
          value={pct(order.scramble)}
          tone={scrambled ? 'critical' : order.scramble > 0.03 ? 'warning' : 'pass'}
        />
        <InsightTile icon={<FileText className="size-4" />} label="Lines extracted" value={String(doc.lines.length)} tone="neutral" />
      </div>

      <p className={cn('mb-5 rounded-xl border px-4 py-3 text-[14px] leading-relaxed', scrambled ? 'border-[color-mix(in_oklab,var(--color-critical)_30%,transparent)] bg-[color-mix(in_oklab,var(--color-critical)_7%,transparent)] text-ink' : doc.layout.columns > 1 ? 'border-[color-mix(in_oklab,var(--color-warning)_30%,transparent)] bg-[color-mix(in_oklab,var(--color-warning)_6%,transparent)] text-ink-2' : 'border-line bg-surface text-ink-2')}>
        {scrambled ? (
          <>
            <strong className="font-semibold text-critical">The ATS reads your columns as one jumbled stream.</strong>{' '}
            Turn on <em className="not-italic text-ink">Reading order</em> and follow the numbers: every red segment is a jump a parser makes across your layout.
          </>
        ) : doc.layout.columns > 1 ? (
          <>
            <strong className="font-semibold text-warning">Stored in order, but still risky.</strong> This file keeps its columns in sequence, yet many ATSs read
            straight across the page line by line, which would splice your sidebar into your main content.
          </>
        ) : (
          <>
            <strong className="font-semibold text-pass">Clean reading order.</strong> An ATS reads this file top to bottom the way a person would.
          </>
        )}
      </p>

      {isDocx ? (
        <DocxStructure report={report} kinds={kinds} active={active} onHover={setHovered} onSelect={selectFromList} />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Segmented<OverlayMode>
                label="Overlay"
                size="sm"
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'sections', label: 'Sections', icon: <Layers className="size-3.5" /> },
                  { value: 'order', label: 'Reading order', icon: <ListOrdered className="size-3.5" /> },
                  { value: 'off', label: 'Clean', icon: <Eye className="size-3.5" /> },
                ]}
              />
              <Switch
                checked={film}
                onChange={(v) => {
                  setFilm(v)
                  writeJSON(STORAGE_KEYS.film, v)
                }}
                label="Film negative"
                className="ml-auto"
              />
            </div>
            <XRayStage
              report={report}
              order={order}
              kinds={kinds}
              mode={mode}
              film={film}
              active={active}
              selected={selected}
              onHover={setHovered}
              onSelect={selectFromPage}
              pageRefs={pageRefs.current}
            />
            {mode === 'sections' && (
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Section colours">
                {presentKinds.map((k) => (
                  <li key={k} className="inline-flex items-center gap-1.5 text-[12px] text-ink-2">
                    <span className="size-2.5 rounded-[3px]" style={{ background: SECTION_COLOR[k] }} />
                    {SECTION_LABEL[k]}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Card className="lg:sticky lg:top-[76px]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div>
                <h3 className="text-[14px] font-semibold text-ink">What the ATS reads</h3>
                <p className="text-[12px] text-ink-3">{textMode === 'human' ? 'How a person reads your page' : textMode === 'raw' ? 'Exact extracted text, untouched' : 'Line by line, in parser order'}</p>
              </div>
              <Segmented<TextMode>
                label="Reading order"
                size="sm"
                value={textMode}
                onChange={setTextMode}
                options={[
                  { value: 'ats', label: 'ATS' },
                  { value: 'human', label: 'Human' },
                  { value: 'raw', label: 'Raw' },
                ]}
              />
            </div>
            {textMode === 'raw' ? (
              <pre className="scroll-thin max-h-[min(70dvh,760px)] overflow-auto p-4 font-mono text-[12px] leading-[1.7] whitespace-pre-wrap text-ink-2">
                {doc.atsText || '(no text extracted)'}
              </pre>
            ) : (
              <div ref={listRef} className="scroll-thin relative max-h-[min(70dvh,760px)] overflow-auto py-2" role="list" aria-label="Extracted lines">
                {(textMode === 'ats' ? order.atsSequence : doc.lines).map((line, i) => (
                  <TextRow
                    key={line.index}
                    line={line}
                    position={i}
                    kind={kinds[line.index] ?? 'other'}
                    jump={textMode === 'ats' && order.jumps.has(line.index)}
                    prevIndex={textMode === 'ats' ? order.atsSequence[i - 1]?.index : undefined}
                    active={active === line.index}
                    onHover={setHovered}
                    onSelect={selectFromList}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}

function InsightTile({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string; tone: 'critical' | 'warning' | 'pass' | 'neutral' }) {
  const color = tone === 'neutral' ? 'text-ink' : tone === 'critical' ? 'text-critical' : tone === 'warning' ? 'text-warning' : 'text-pass'
  return (
    <Card className="flex items-center gap-3 px-4 py-3">
      <span className="grid size-8 place-items-center rounded-lg border border-line bg-raised text-ink-2">{icon}</span>
      <div className="min-w-0">
        <div className="text-[12px] text-ink-3">{label}</div>
        <div className={cn('font-mono text-[18px] font-semibold tabular-nums', color)}>{value}</div>
      </div>
    </Card>
  )
}

function TextRow({
  line,
  position,
  kind,
  jump,
  prevIndex,
  active,
  onHover,
  onSelect,
}: {
  line: Line
  position: number
  kind: SectionKind
  jump: boolean
  prevIndex: number | undefined
  active: boolean
  onHover: (i: number | null) => void
  onSelect: (i: number) => void
}) {
  return (
    <div role="listitem" data-line={line.index}>
      <button
        type="button"
        onMouseEnter={() => onHover(line.index)}
        onMouseLeave={() => onHover(null)}
        onFocus={() => onHover(line.index)}
        onBlur={() => onHover(null)}
        onClick={() => onSelect(line.index)}
        title={jump && prevIndex !== undefined ? `Jumped here from line ${prevIndex + 1}` : undefined}
        className={cn(
          'group relative flex w-full items-start gap-3 border-l-2 py-[3px] pr-4 pl-3 text-left transition-colors duration-100',
          jump ? 'border-critical bg-[color-mix(in_oklab,var(--color-critical)_7%,transparent)]' : 'border-transparent',
          active && 'bg-accent-soft',
        )}
      >
        <span className="w-7 shrink-0 pt-px text-right font-mono text-[11px] text-ink-3 tabular-nums">{position + 1}</span>
        <span className="mt-[7px] size-1.5 shrink-0 rounded-full" style={{ background: SECTION_COLOR[kind] }} aria-hidden="true" />
        <span className={cn('min-w-0 font-mono text-[12.5px] leading-[1.6] break-words', active ? 'text-ink' : 'text-ink-2', line.bold && 'font-semibold')}>
          {line.text}
        </span>
        {jump && (
          <span className="ml-auto shrink-0 pt-px font-mono text-[10.5px] text-critical" aria-label="Read out of order">
            ↯
          </span>
        )}
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------------ */
/* Page stage with overlays and the X-ray wipe                               */
/* ------------------------------------------------------------------------ */

function XRayStage({
  report,
  order,
  kinds,
  mode,
  film,
  active,
  selected,
  onHover,
  onSelect,
  pageRefs,
}: {
  report: Report
  order: OrderInfo
  kinds: SectionKind[]
  mode: OverlayMode
  film: boolean
  active: number | null
  selected: number | null
  onHover: (i: number | null) => void
  onSelect: (i: number) => void
  pageRefs: Map<number, HTMLDivElement>
}) {
  const { doc } = report
  const stageRef = useRef<HTMLDivElement>(null)
  const wipeRef = useRef(0)
  const [wipeValue, setWipeValue] = useState(0)
  const reduce = useReducedMotion()

  const setWipe = useCallback((v: number, commit = true) => {
    const clamped = Math.min(1, Math.max(0, v))
    wipeRef.current = clamped
    stageRef.current?.style.setProperty('--wipe', `${(clamped * 100).toFixed(2)}%`)
    if (commit) setWipeValue(clamped)
  }, [])

  // Intro: sweep the scan line in once so people discover it.
  useEffect(() => {
    if (reduce) {
      setWipe(0.35)
      return
    }
    const controls = animate(0, 0.38, {
      duration: 1.2,
      delay: 0.35,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (v) => setWipe(v, false),
      onComplete: () => setWipe(0.38),
    })
    return () => controls.stop()
  }, [reduce, setWipe])

  const linesByPage = useMemo(() => {
    const map = new Map<number, Line[]>()
    for (const l of doc.lines) {
      const arr = map.get(l.page)
      if (arr) arr.push(l)
      else map.set(l.page, [l])
    }
    return map
  }, [doc.lines])

  return (
    <div ref={stageRef} data-film={film ? 'on' : 'off'} className="flex flex-col gap-5" style={{ ['--wipe' as string]: '0%' }}>
      {doc.pages.map((page) => {
        const lines = linesByPage.get(page.index) ?? []
        return (
          <div
            key={page.index}
            ref={(el) => {
              if (el) pageRefs.set(page.index, el)
              else pageRefs.delete(page.index)
            }}
          >
            {doc.pages.length > 1 && <div className="mb-1.5 font-mono text-[11px] text-ink-3">PAGE {page.index + 1}</div>}
            <PageView
              page={page}
              lines={doc.lines}
              label={`Page ${page.index + 1} of your CV with ${mode === 'order' ? 'reading order' : 'section'} overlay`}
              overlay={
                <PageOverlay
                  lines={lines}
                  order={order}
                  kinds={kinds}
                  mode={mode}
                  active={active}
                  selected={selected}
                  onHover={onHover}
                  onSelect={onSelect}
                />
              }
              above={
                <RobotLayer
                  pageWidth={page.width}
                  pageHeight={page.height}
                  lines={lines}
                  order={order}
                  wipe={wipeValue}
                  setWipe={setWipe}
                  getWipe={() => wipeRef.current}
                />
              }
            />
          </div>
        )
      })}
    </div>
  )
}

function PageOverlay({
  lines,
  order,
  kinds,
  mode,
  active,
  selected,
  onHover,
  onSelect,
}: {
  lines: Line[]
  order: OrderInfo
  kinds: SectionKind[]
  mode: OverlayMode
  active: number | null
  selected: number | null
  onHover: (i: number | null) => void
  onSelect: (i: number) => void
}) {
  const sequence = useMemo(
    () => [...lines].sort((a, b) => (order.rankByIndex.get(a.index) ?? 0) - (order.rankByIndex.get(b.index) ?? 0)),
    [lines, order],
  )
  const showBoxes = mode !== 'off'
  return (
    <g>
      {lines.map((l) => {
        const color = SECTION_COLOR[kinds[l.index] ?? 'other']
        const isActive = active === l.index || selected === l.index
        return (
          <rect
            key={l.index}
            x={l.x - 2}
            y={l.y - 1}
            width={Math.max(6, l.width + 4)}
            height={l.height + 2}
            rx={1.5}
            fill={isActive ? 'var(--color-accent)' : color}
            fillOpacity={isActive ? 0.28 : showBoxes ? (mode === 'order' ? 0.06 : 0.14) : 0}
            stroke={isActive ? 'var(--color-accent)' : color}
            strokeOpacity={isActive ? 1 : showBoxes ? (mode === 'order' ? 0.25 : 0.7) : 0}
            strokeWidth={isActive ? 1.2 : 0.6}
            style={{ cursor: 'pointer', transition: 'fill-opacity 120ms ease, stroke-opacity 120ms ease' }}
            onMouseEnter={() => onHover(l.index)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onSelect(l.index)}
          />
        )
      })}
      {mode === 'order' && (
        <g pointerEvents="none">
          {sequence.slice(1).map((l, i) => {
            const prev = sequence[i]
            if (!prev) return null
            const jump = order.jumps.has(l.index)
            return (
              <line
                key={`p-${l.index}`}
                x1={prev.x - 9}
                y1={prev.y + prev.height / 2}
                x2={l.x - 9}
                y2={l.y + l.height / 2}
                stroke={jump ? 'var(--color-critical)' : 'var(--color-accent)'}
                strokeOpacity={jump ? 0.85 : 0.55}
                strokeWidth={jump ? 1.1 : 0.8}
                strokeDasharray={jump ? '3 2' : undefined}
              />
            )
          })}
          {sequence.map((l) => {
            const rank = (order.rankByIndex.get(l.index) ?? 0) + 1
            const jump = order.jumps.has(l.index)
            const isActive = active === l.index
            const r = rank > 99 ? 6.4 : 5.4
            return (
              <g key={`m-${l.index}`} transform={`translate(${l.x - 9} ${l.y + l.height / 2})`}>
                <circle r={isActive ? r + 1.2 : r} fill={jump ? 'var(--color-critical)' : '#0b121b'} stroke={jump ? 'none' : 'var(--color-accent)'} strokeWidth={0.7} />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={rank > 99 ? 4.6 : 5.4}
                  fontFamily="JetBrains Mono Variable, monospace"
                  fontWeight={700}
                  fill={jump ? '#fff' : '#7df9ff'}
                >
                  {rank}
                </text>
              </g>
            )
          })}
        </g>
      )}
    </g>
  )
}

/**
 * The signature moment: a draggable scan line. Left of it, the page is replaced
 * by exactly what the parser extracted, drawn where it came from.
 */
function RobotLayer({
  pageWidth,
  pageHeight,
  lines,
  order,
  wipe,
  setWipe,
  getWipe,
}: {
  pageWidth: number
  pageHeight: number
  lines: Line[]
  order: OrderInfo
  wipe: number
  setWipe: (v: number, commit?: boolean) => void
  getWipe: () => number
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const fromPointer = (e: ReactPointerEvent) => {
    const rect = boxRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    setWipe((e.clientX - rect.left) / rect.width, false)
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging.current || e.button !== 0) return
    dragging.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    fromPointer(e)
  }
  const onPointerMove = (e: ReactPointerEvent) => {
    if (dragging.current) fromPointer(e)
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    dragging.current = false
    e.currentTarget.releasePointerCapture(e.pointerId)
    setWipe(getWipe())
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.2 : 0.05
    const map: Record<string, number> = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }
    if (e.key in map) {
      e.preventDefault()
      setWipe(getWipe() + (map[e.key] ?? 0))
    } else if (e.key === 'Home') {
      e.preventDefault()
      setWipe(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      setWipe(1)
    }
  }

  return (
    <div ref={boxRef} className="pointer-events-none absolute inset-0">
      {/* robot view, clipped to the left of the scan line */}
      <div
        className="lightbox-grid absolute inset-0 bg-[#03070c]/[0.97]"
        style={{ clipPath: 'inset(0 calc(100% - var(--wipe)) 0 0)' }}
        aria-hidden="true"
      >
        <svg className="absolute inset-0 size-full" viewBox={`0 0 ${pageWidth} ${pageHeight}`} preserveAspectRatio="none">
          {lines.map((l) => {
            const jump = order.jumps.has(l.index)
            return (
              <g key={l.index}>
                <text
                  x={l.x - 3}
                  y={l.y + l.height * 0.78}
                  textAnchor="end"
                  fontSize={4.2}
                  fontFamily="JetBrains Mono Variable, monospace"
                  fill={jump ? '#ff5d6c' : '#3f6b78'}
                >
                  {(order.rankByIndex.get(l.index) ?? 0) + 1}
                </text>
                <text
                  x={l.x}
                  y={l.y + l.height * 0.78}
                  fontSize={Math.max(5, l.height * 0.78)}
                  fontFamily="JetBrains Mono Variable, monospace"
                  fill={jump ? '#ff8a95' : '#7df9ff'}
                  fillOpacity={0.92}
                  textLength={l.width > 4 ? l.width : undefined}
                  lengthAdjust="spacingAndGlyphs"
                >
                  {l.text}
                </text>
              </g>
            )
          })}
        </svg>
        <div className="absolute top-2 left-2 rounded bg-[#7df9ff]/10 px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-[#7df9ff]">ATS VIEW</div>
      </div>

      {/* scan line + handle */}
      <div
        className="pointer-events-auto absolute inset-y-0 -ml-3 w-6 cursor-ew-resize touch-none"
        style={{ left: 'var(--wipe)' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="scan-beam absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 !h-auto" />
        <div
          role="slider"
          tabIndex={0}
          aria-label="X-ray scan line: drag to reveal what the ATS extracts"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(wipe * 100)}
          aria-valuetext={`${Math.round(wipe * 100)}% of the page shown as extracted text`}
          onKeyDown={onKeyDown}
          className="absolute top-1/2 left-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-[#7df9ff]/60 bg-[#05080d] text-[#7df9ff] shadow-[0_0_0_4px_rgb(125_249_255/0.12),0_0_24px_rgb(125_249_255/0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7df9ff]"
        >
          <MoveHorizontal className="size-4" aria-hidden="true" />
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------------ */
/* DOCX: structure view                                                     */
/* ------------------------------------------------------------------------ */

function DocxStructure({
  report,
  kinds,
  active,
  onHover,
  onSelect,
}: {
  report: Report
  kinds: SectionKind[]
  active: number | null
  onHover: (i: number | null) => void
  onSelect: (i: number) => void
}) {
  const { doc } = report
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <ScanLine className="size-4 text-accent" />
          <h3 className="text-[14px] font-semibold text-ink">Structure the ATS extracts</h3>
        </div>
        <div className="divide-y divide-line">
          {report.sections.map((s) => (
            <section key={`${s.kind}-${s.startLine}`} className="px-4 py-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="size-2.5 rounded-[3px]" style={{ background: SECTION_COLOR[s.kind] }} />
                <span className="text-[12px] font-semibold tracking-wide text-ink uppercase">{SECTION_LABEL[s.kind]}</span>
                {s.heading && <span className="truncate font-mono text-[12px] text-ink-3">“{s.heading}”</span>}
                {!s.standardHeading && s.heading && <Badge tone="warning">Non-standard heading</Badge>}
              </div>
              <div className="space-y-0.5">
                {doc.lines.slice(s.startLine, s.endLine + 1).map((l) => (
                  <button
                    key={l.index}
                    type="button"
                    data-line={l.index}
                    onMouseEnter={() => onHover(l.index)}
                    onMouseLeave={() => onHover(null)}
                    onClick={() => onSelect(l.index)}
                    className={cn(
                      'block w-full rounded px-2 py-0.5 text-left font-mono text-[12.5px] leading-[1.6] text-ink-2 hover:bg-raised',
                      active === l.index && 'bg-accent-soft text-ink',
                      l.bold && 'font-semibold',
                    )}
                    style={{ borderLeft: `2px solid ${SECTION_COLOR[kinds[l.index] ?? 'other']}` }}
                  >
                    {l.text}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </Card>
      <Card className="p-5 text-[13.5px] leading-relaxed text-ink-2 lg:sticky lg:top-[76px]">
        <h3 className="mb-2 text-[14px] font-semibold text-ink">Why no page preview?</h3>
        <p>
          A .docx is a bundle of XML, not a printed page. ATSs read it as structured text, which is usually safer than PDF, but tables, text boxes and
          headers or footers can still be skipped.
        </p>
        <ul className="mt-3 space-y-1.5">
          <li>Tables found: <span className="text-ink">{doc.layout.hasTables ? 'yes' : 'no'}</span></li>
          <li>Header/footer text: <span className="text-ink">{doc.layout.headerFooterText.length ? `${doc.layout.headerFooterText.length} item(s)` : 'none'}</span></li>
          <li>Images: <span className="text-ink">{doc.layout.imageCount}</span></li>
        </ul>
      </Card>
    </div>
  )
}
