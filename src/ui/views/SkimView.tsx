import { useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { CircleCheck, Eye, Play, RotateCcw, TriangleAlert } from 'lucide-react'
import type { Line, PageInfo, Report, SkimZone } from '../../engine/types'
import { Button } from '../components/Button'
import { Card, ViewHeader } from '../components/Card'
import { PageView } from '../components/PageView'
import { cn } from '../lib/cn'

const SKIM_MS = 6000

const ROLE_LABEL: Record<string, string> = {
  name: 'Your name',
  headline: 'Your headline',
  'current-title': 'Current job title',
  title: 'A job title',
  company: 'A company name',
  school: 'Your university',
  degree: 'Your degree',
  heading: 'A section heading',
  dates: 'Dates',
  bullet: 'A bullet point',
  contact: 'Contact details',
  skills: 'Skills',
}

function roleLabel(role: string): string {
  return ROLE_LABEL[role] ?? role.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

interface ZoneGeom extends SkimZone {
  l: Line
}

export function SkimView({ report }: { report: Report }) {
  const page = report.doc.pages[0]
  const reduce = useReducedMotion()
  const zones = useMemo<ZoneGeom[]>(
    () =>
      report.skim
        .map((z) => ({ ...z, l: report.doc.lines[z.line] }))
        .filter((z): z is ZoneGeom => z.l !== undefined && z.l.page === 0)
        .sort((a, b) => b.weight - a.weight),
    [report],
  )

  // Playback: 0..SKIM_MS. Starts "finished" so the full heatmap shows by default.
  const [elapsed, setElapsed] = useState(SKIM_MS)
  const [playing, setPlaying] = useState(false)
  const raf = useRef(0)

  useEffect(() => {
    if (!playing) return
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(SKIM_MS, now - start)
      setElapsed(t)
      if (t < SKIM_MS) raf.current = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [playing])

  const step = zones.length ? SKIM_MS / zones.length : SKIM_MS
  const revealed = playing ? Math.min(zones.length, Math.floor(elapsed / step) + 1) : zones.length
  const focus = playing ? zones[revealed - 1] : undefined

  const verdict = useMemo(() => skimVerdict(zones), [zones])

  if (!page) return null

  return (
    <div>
      <ViewHeader
        title="6-Second Skim"
        description="Recruiters decide whether to keep reading in about six seconds, scanning in an F-shape: top band, then down the left edge. Here’s where their eyes land on your first page."
        actions={
          <Button
            variant="primary"
            icon={playing ? <RotateCcw className="size-4" /> : <Play className="size-4" />}
            onClick={() => {
              if (reduce) return
              cancelAnimationFrame(raf.current)
              setElapsed(0)
              setPlaying(false)
              requestAnimationFrame(() => setPlaying(true))
            }}
            disabled={reduce === true || zones.length === 0}
            title={reduce ? 'Playback is off because reduced motion is on' : undefined}
          >
            {playing ? 'Restart' : 'Play the 6 seconds'}
          </Button>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="relative mx-auto w-full max-w-[640px]">
          <div data-film="off">
            <PageView
              page={page}
              lines={report.doc.lines}
              label="Your first page with a recruiter attention heatmap"
              overlay={<Heatmap page={page} zones={zones.slice(0, revealed)} focus={focus} />}
            />
          </div>
          {playing && (
            <div className="absolute top-3 right-3 rounded-lg bg-ink px-2.5 py-1.5 font-mono text-[13px] text-canvas tabular-nums" role="timer" aria-live="off">
              {((SKIM_MS - elapsed) / 1000).toFixed(1)}s
            </div>
          )}
        </div>

        <div className="space-y-5">
          <Card className={cn('p-5', verdict.good ? '' : 'border-[color-mix(in_oklab,var(--color-warning)_35%,transparent)]')}>
            <div className="flex items-start gap-3">
              {verdict.good ? <CircleCheck className="mt-0.5 size-5 text-pass" /> : <TriangleAlert className="mt-0.5 size-5 text-warning" />}
              <div>
                <h3 className="text-[16px] font-semibold text-ink">{verdict.title}</h3>
                <p className="mt-1 text-[13.5px] leading-relaxed text-ink-2">{verdict.detail}</p>
                {verdict.missing.length > 0 && (
                  <ul className="mt-3 space-y-1 text-[13px] text-ink-2">
                    {verdict.missing.map((m) => (
                      <li key={m} className="flex gap-2">
                        <span className="text-warning" aria-hidden="true">→</span>
                        {m}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2 text-[14px] font-semibold text-ink">
              <Eye className="size-4 text-accent" aria-hidden="true" /> In 6 seconds a recruiter sees:
            </h3>
            {zones.length === 0 ? (
              <p className="text-[13px] text-ink-3">Nothing stood out strongly enough to measure.</p>
            ) : (
              <ol className="space-y-2.5">
                {zones.map((z, i) => (
                  <li key={`${z.line}-${i}`} className={cn('flex items-center gap-3 transition-opacity duration-200', i >= revealed && 'opacity-30')}>
                    <span className="w-5 shrink-0 text-right font-mono text-[11px] text-ink-3">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] text-ink-3">{roleLabel(z.role)}</div>
                      <div className="truncate text-[13.5px] text-ink">{z.l.text}</div>
                    </div>
                    <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-sunken" aria-label={`Attention ${Math.round(z.weight * 100)}%`} role="img">
                      <span className="block h-full rounded-full bg-gradient-to-r from-warning to-critical" style={{ width: `${z.weight * 100}%` }} />
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

function Heatmap({ page, zones, focus }: { page: PageInfo; zones: ZoneGeom[]; focus: ZoneGeom | undefined }) {
  const W = page.width
  const H = page.height
  return (
    <g>
      <defs>
        <radialGradient id="skim-heat">
          <stop offset="0%" stopColor="#ff3b4e" stopOpacity="0.75" />
          <stop offset="40%" stopColor="#ff8a3d" stopOpacity="0.45" />
          <stop offset="75%" stopColor="#ffd23d" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#ffd23d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} style={{ fill: 'var(--color-ink)' }} opacity={0.18} />
      {/* F-pattern baseline */}
      <ellipse cx={W * 0.42} cy={H * 0.08} rx={W * 0.48} ry={H * 0.07} fill="url(#skim-heat)" opacity={0.5} />
      <ellipse cx={W * 0.32} cy={H * 0.25} rx={W * 0.34} ry={H * 0.05} fill="url(#skim-heat)" opacity={0.3} />
      <ellipse cx={W * 0.13} cy={H * 0.55} rx={W * 0.13} ry={H * 0.36} fill="url(#skim-heat)" opacity={0.22} />
      {zones.map((z, i) => {
        const cx = z.l.x + Math.min(z.l.width, W * 0.5) / 2
        const cy = z.l.y + z.l.height / 2
        const rx = (Math.min(z.l.width, W * 0.5) / 2 + 26) * (0.7 + z.weight * 0.5)
        const ry = (z.l.height + 22) * (0.8 + z.weight * 0.7)
        return <ellipse key={`${z.line}-${i}`} cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#skim-heat)" opacity={0.35 + z.weight * 0.65} />
      })}
      {focus && (
        <g style={{ transform: `translate(${focus.l.x + Math.min(focus.l.width, W * 0.5) / 2}px, ${focus.l.y + focus.l.height / 2}px)`, transition: 'transform 260ms cubic-bezier(0.23, 1, 0.32, 1)' }}>
          <circle r={16} fill="none" style={{ stroke: 'var(--color-accent)' }} strokeWidth={1.4} />
          <circle r={2.4} style={{ fill: 'var(--color-accent)' }} />
        </g>
      )}
    </g>
  )
}

function skimVerdict(zones: ZoneGeom[]): { good: boolean; title: string; detail: string; missing: string[] } {
  const strong = zones.filter((z) => z.weight >= 0.4).map((z) => z.role)
  const has = (...roles: string[]) => roles.some((r) => strong.includes(r))
  const missing: string[] = []
  if (!has('name')) missing.push('Make your name the largest text on the page.')
  if (!has('current-title', 'title', 'headline')) missing.push('Put your current or target job title right under your name, or bold it in Experience.')
  if (!has('company')) missing.push('Company names should be easy to spot: bold them or put them on their own line.')
  if (!has('school', 'degree')) missing.push('Graduates: keep your university and degree in the top half of page one.')
  const score = 4 - missing.length
  if (score >= 4)
    return { good: true, title: 'Passes the skim', detail: 'Name, role, companies and education all stand out at a glance. A recruiter gets your story in six seconds.', missing }
  if (score >= 3)
    return { good: true, title: 'Mostly clear at a glance', detail: 'The essentials stand out, with one thing that could pop more.', missing }
  return { good: false, title: 'Key facts get lost in the skim', detail: 'In six seconds a recruiter may not see who you are and what you do. Make these stand out:', missing }
}
