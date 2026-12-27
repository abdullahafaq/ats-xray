import { SiteMenuButton } from '../components/SiteMenuButton'
import { useSiteActions } from '../hooks/useSiteMenu'
import { Download, Moon, Plus, Printer, Sun, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Report } from '../../engine/types'
import { Button, IconButton } from '../components/Button'
import { GithubIcon, Logo } from '../components/Logo'
import { PdfProvider } from '../components/PdfContext'
import { ScoreRing } from '../components/ScoreRing'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useHashRoute } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'
import { downloadText } from '../lib/download'
import { baseName } from '../lib/format'
import { NAV_GROUPS, NAV_ITEMS } from '../lib/nav'
import { scoreVerdict } from '../lib/palette'
import { reanalyze } from '../state/engine'
import { entryFromReport, loadHistory, updateHistory, type HistoryEntry } from '../state/history'
import type { ScanResult } from '../state/scan'
import { AutofillView } from './AutofillView'
import { BulletsView } from './BulletsView'
import { FixesView } from './FixesView'
import { HistoryView } from './HistoryView'
import { MatchView } from './MatchView'
import { OverviewView } from './OverviewView'
import { PrintReport } from './PrintReport'
import { SkimView } from './SkimView'
import { TimelineView } from './TimelineView'
import { XRayView } from './XRayView'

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
      case 'overview': return <OverviewView report={report} onNavigate={(v) => navigate(v)} onShowLine={showLine} />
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

  const savePlainText = () => downloadText(`${baseName(report.doc.fileName)}-ats-text.txt`, report.doc.visualText)
  useSiteActions([
    { label: 'Check another CV', words: 'new scan upload start again', run: onReset },
    { label: 'Print or save the report as PDF', words: 'download export', run: () => window.print() },
    { label: 'Download the plain text', words: 'export txt what the ats reads', run: savePlainText },
    ...NAV_ITEMS.filter((n) => n.id !== route.view).map((n) => ({ label: `Go to ${n.label}`, run: () => navigate(n.id) })),
    { label: theme === 'dark' ? 'Use light mode' : 'Use dark mode', words: 'theme', run: onToggleTheme },
  ])

  const s = report.score
  return (
    <PdfProvider data={result.data} isPdf={report.doc.fileKind === 'pdf'}>
      <div className="flex min-h-dvh flex-col print:hidden">
        <header className="chrome sticky top-0 z-30 border-b border-line">
          <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-3 px-4 sm:px-6">
            <button type="button" onClick={onReset} className="press shrink-0 rounded-lg" aria-label="ATS X-Ray, start again">
              <Logo />
            </button>
            <span className="hidden min-w-0 truncate text-[14px] text-ink-3 md:block">{report.doc.fileName}</span>
            {result.mock && <span className="shrink-0 rounded-full bg-warning/15 px-2.5 py-0.5 text-[12px] text-warning">Demo data</span>}
            <div className="ml-auto flex items-center gap-1">
              <IconButton label="Print or save the report as PDF" onClick={() => window.print()} className="max-md:hidden">
                <Printer className="size-[18px]" />
              </IconButton>
              <IconButton
                label="Download the plain text the ATS reads"
                onClick={savePlainText}
                className="max-md:hidden"
              >
                <Download className="size-[18px]" />
              </IconButton>
              <IconButton label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={onToggleTheme}>
                {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
              </IconButton>
              <SiteMenuButton />
              <Button variant="primary" size="sm" icon={<Plus className="size-4" aria-hidden />} onClick={onReset} className="ml-1">
                New scan
              </Button>
            </div>
          </div>
        </header>

        <div className="mx-auto grid w-full max-w-[1320px] flex-1 grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8 lg:py-8">
          <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <button
              type="button"
              onClick={() => navigate('overview')}
              className={cn('panel press mb-5 hidden w-full items-center gap-4 p-4 text-left hover:bg-raised', route.view !== 'overview' && 'lg:flex')}
            >
              <ScoreRing score={s.overall} size={64} stroke={7} label="ATS score" />
              <span className="min-w-0">
                <span className="block text-[13px] text-ink-3">ATS score</span>
                <span className="block text-[16px] font-semibold text-ink">{scoreVerdict(s.overall)}</span>
              </span>
            </button>
            <nav aria-label="Report sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:block lg:space-y-5 lg:overflow-visible lg:px-0">
              {NAV_GROUPS.map((g) => (
                <div key={g.id} className="flex gap-2 lg:block">
                  {g.label && <p className="hidden px-3 pb-1.5 text-[13px] font-medium text-ink-3 lg:block">{g.label}</p>}
                  <ul className="flex gap-2 lg:block lg:space-y-0.5">
                    {NAV_ITEMS.filter((n) => n.group === g.id).map(({ id, label, icon: Icon, count }) => {
                      const active = route.view === id
                      const n = count?.(report)
                      return (
                        <li key={id}>
                          <button
                            type="button"
                            onClick={() => navigate(id)}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                              'press flex shrink-0 items-center gap-3 rounded-full px-3.5 py-2 text-left text-[15px] whitespace-nowrap lg:w-full lg:rounded-xl',
                              active ? 'bg-accent text-accent-ink' : 'bg-surface text-ink hover:bg-sunken/60 lg:bg-transparent',
                            )}
                          >
                            <Icon className={cn('size-[18px] shrink-0', active ? 'text-accent-ink' : 'text-accent')} />
                            <span className="flex-1">{label}</span>
                            {n !== undefined && (
                              <span className={cn('text-[13px] tabular-nums', active ? 'text-accent-ink/80' : 'text-ink-3')}>{n}</span>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          <main ref={mainRef} className="min-w-0" id="main">
            {view}
          </main>
        </div>

        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-6 text-[13px] text-ink-3 sm:px-6">
            <span>Free and open source. Your CV never leaves this browser tab.</span>
            <a href="https://github.com/abdullahafaq/ats-xray" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-ink">
              <GithubIcon className="size-4" /> View source on GitHub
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
