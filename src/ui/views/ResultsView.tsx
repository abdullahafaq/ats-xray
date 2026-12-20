import { Briefcase, ClipboardList, Download, FileText, Flame, History, Moon, Printer, RotateCcw, ScanLine, Stethoscope, Sun, Target, Timer, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import type { Report } from '../../engine/types'
import { Button, IconButton } from '../components/Button'
import { GithubIcon, Logo } from '../components/Logo'
import { PdfProvider } from '../components/PdfContext'
import { ScoreBar, ScoreRing } from '../components/ScoreRing'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useHashRoute, type ViewId } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'
import { downloadText } from '../lib/download'
import { baseName } from '../lib/format'
import { scoreVerdict } from '../lib/palette'
import { reanalyze } from '../state/engine'
import { entryFromReport, loadHistory, updateHistory, type HistoryEntry } from '../state/history'
import type { ScanResult } from '../state/scan'
import { AutofillView } from './AutofillView'
import { BulletsView } from './BulletsView'
import { FixesView } from './FixesView'
import { HistoryView } from './HistoryView'
import { MatchView } from './MatchView'
import { PrintReport } from './PrintReport'
import { SkimView } from './SkimView'
import { TimelineView } from './TimelineView'
import { XRayView } from './XRayView'

const NAV: { id: ViewId; label: string; icon: ComponentType<{ className?: string }>; count?: (r: Report) => number | undefined }[] = [
  { id: 'xray', label: 'X-Ray', icon: ScanLine },
  { id: 'fixes', label: 'Fixes', icon: ClipboardList, count: (r) => r.issues.filter((i) => i.severity === 'critical' || i.severity === 'warning').length },
  { id: 'match', label: 'Job Match', icon: Target, count: (r) => r.match?.score },
  { id: 'bullets', label: 'Bullet Doctor', icon: Stethoscope, count: (r) => r.bullets.filter((b) => b.flags.length > 0).length },
  { id: 'autofill', label: 'Autofill Preview', icon: FileText },
  { id: 'skim', label: '6-Second Skim', icon: Flame },
  { id: 'timeline', label: 'Timeline', icon: Timer },
  { id: 'history', label: 'History', icon: History },
]

export function ResultsView({
  result,
  onReset,
  onReport,
  theme,
  onToggleTheme,
}: {
  result: ScanResult
  onReset: () => void
  onReport: (report: Report, jobDescription: string) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}) {
  const { report } = result
  const { route, navigate } = useHashRoute()
  const [draft, setDraft] = useState(result.jobDescription)
  const debounced = useDebouncedValue(draft, 350)
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory)
  const mainRef = useRef<HTMLElement>(null)

  // Re-match live when the job ad changes: no re-upload, no re-extraction.
  useEffect(() => {
    if (debounced.trim() === result.jobDescription.trim()) return
    const next = reanalyze(report.doc, debounced.trim() || undefined, result.mock)
    onReport(next, debounced.trim())
    setHistory(updateHistory({ ...entryFromReport(next), id: result.historyId }))
  }, [debounced, report.doc, result.jobDescription, result.mock, result.historyId, onReport])

  const focusLine = useMemo(() => {
    const raw = route.params.get('line')
    const n = raw === null ? NaN : Number(raw)
    return Number.isInteger(n) ? n : null
  }, [route.params])

  const showLine = (line: number) => navigate('xray', { line })
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [route.view])

  const view = (() => {
    switch (route.view) {
      case 'xray': return <XRayView report={report} focusLine={focusLine} />
      case 'fixes': return <FixesView report={report} onShowLine={showLine} />
      case 'match': return <MatchView report={report} draft={draft} onDraftChange={setDraft} pending={draft !== debounced} onShowLine={showLine} />
      case 'bullets': return <BulletsView report={report} onShowLine={showLine} />
      case 'autofill': return <AutofillView report={report} onShowLine={showLine} />
      case 'skim': return <SkimView report={report} />
      case 'timeline': return <TimelineView report={report} onShowLine={showLine} />
      case 'history': return <HistoryView entries={history} currentId={result.historyId} onCleared={() => setHistory([])} />
    }
  })()

  const s = report.score
  return (
    <PdfProvider data={result.data} isPdf={report.doc.fileKind === 'pdf'}>
      <div className="flex min-h-dvh flex-col print:hidden">
        <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4">
            <button type="button" onClick={onReset} className="press shrink-0" aria-label="ATS X-Ray home">
              <Logo />
            </button>
            <span className="hidden truncate font-mono text-[12.5px] text-ink-3 sm:block">/ {report.doc.fileName}</span>
            {result.mock && <span className="rounded bg-warning/15 px-2 py-0.5 text-[12px] text-warning">Demo data</span>}
            <div className="ml-auto flex items-center gap-1.5">
              <Button variant="ghost" size="sm" icon={<Printer className="size-4" aria-hidden />} onClick={() => window.print()} className="hidden md:inline-flex">
                Report
              </Button>
              <Button variant="ghost" size="sm" icon={<Download className="size-4" aria-hidden />} onClick={() => downloadText(`${baseName(report.doc.fileName)}-ats-text.txt`, report.doc.visualText)} className="hidden md:inline-flex">
                ATS-safe text
              </Button>
              <IconButton label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={onToggleTheme}>
                {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </IconButton>
              <Button variant="secondary" size="sm" icon={<RotateCcw className="size-4" aria-hidden />} onClick={onReset}>
                Scan another
              </Button>
            </div>
          </div>
        </header>

        <div className="mx-auto grid w-full max-w-[1400px] flex-1 gap-6 px-4 py-6 lg:grid-cols-[248px_1fr]">
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <div className="panel flex items-center gap-4 p-4 lg:flex-col lg:items-stretch">
              <ScoreRing score={s.overall} size={112} label="ATS score" sublabel={scoreVerdict(s.overall)} className="shrink-0 lg:mx-auto" />
              <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-1">
                <ScoreBar label="Parsing" score={s.parsing} />
                <ScoreBar label="Formatting" score={s.formatting} />
                <ScoreBar label="Sections" score={s.sections} />
                <ScoreBar label="Content" score={s.content} />
                <ScoreBar label="Job match" score={s.match} muted="Add a job ad" />
              </div>
            </div>
            <nav aria-label="Report views" className="mt-4 flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {NAV.map(({ id, label, icon: Icon, count }) => {
                const active = route.view === id
                const n = count?.(report)
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigate(id)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'press flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[14px] transition-colors',
                      active ? 'bg-raised text-ink shadow-[inset_2px_0_0_var(--color-accent)]' : 'text-ink-2 hover:bg-surface hover:text-ink',
                    )}
                  >
                    <Icon className={cn('size-4', active ? 'text-accent' : 'text-ink-3')} />
                    <span className="flex-1 whitespace-nowrap">{label}</span>
                    {n !== undefined && <span className="font-mono text-[12px] text-ink-3 tabular-nums">{n}</span>}
                  </button>
                )
              })}
            </nav>
            {!report.match && route.view !== 'match' && (
              <button type="button" onClick={() => navigate('match')} className="panel press mt-4 hidden w-full items-center gap-3 p-3 text-left text-[13px] text-ink-2 hover:text-ink lg:flex">
                <Briefcase className="size-4 text-accent" aria-hidden />
                Paste a job ad to get a match score
              </button>
            )}
          </aside>

          <main ref={mainRef} className="min-w-0" id="main">
            {view}
          </main>
        </div>

        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-[12.5px] text-ink-3">
            <span>ATS X-Ray · MIT licensed · No tracking, no uploads</span>
            <a href="https://github.com/abdullahafaq/ats-xray" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-ink">
              <GithubIcon className="size-4" /> Source on GitHub
            </a>
          </div>
        </footer>
      </div>
      <PrintReport report={report} />
      {result.mock && (
        <button type="button" onClick={onReset} className="sr-only" aria-label="Close demo">
          <X />
        </button>
      )}
    </PdfProvider>
  )
}
