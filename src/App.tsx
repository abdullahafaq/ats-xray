import { useCallback, useEffect, useState } from 'react'
import { GithubIcon, Logo } from './ui/components/Logo'
import { IconButton } from './ui/components/Button'
import { SiteMenuButton } from './ui/components/SiteMenuButton'
import { Moon, Sun } from 'lucide-react'
import { clearHash } from './ui/hooks/useHashRoute'
import { useSiteActions } from './ui/hooks/useSiteMenu'
import { useTheme } from './ui/hooks/useTheme'
import { HANDOVER_HASH, takeHandover } from './ui/lib/handover'
import { useScan } from './ui/state/scan'
import { LandingView } from './ui/views/LandingView'
import { ResultsView } from './ui/views/ResultsView'
import { ScanningView } from './ui/views/ScanningView'

const SAMPLE_URL = './samples/sample-cv.pdf'

const HANDOVER_LOST = {
  title: 'Your CV didn’t come across',
  message: 'It waits for two minutes and opens once, then it’s deleted.',
  hint: 'Go back and press the button again, or download your CV and choose it here.',
}

export default function App() {
  const { state, scan, reset, replaceReport } = useScan()
  const { theme, toggle } = useTheme()
  const [jobDescription, setJobDescription] = useState('')
  const [handoverLost, setHandoverLost] = useState(false)

  const onFile = useCallback((file: File) => void scan(file, jobDescription), [scan, jobDescription])
  const onSample = useCallback(async () => {
    const res = await fetch(SAMPLE_URL)
    const blob = await res.blob()
    void scan(new File([blob], 'Alex-Morgan-CV.pdf', { type: 'application/pdf' }), jobDescription)
  }, [scan, jobDescription])
  // A CV made by another page of this site, waiting in this browser.
  useEffect(() => {
    if (window.location.hash !== HANDOVER_HASH) return
    clearHash() // First, so a reload or Back never asks for it again.
    void takeHandover().then((h) => {
      if (!h) return setHandoverLost(true)
      setJobDescription(h.job)
      void scan(h.file, h.job)
    })
  }, [scan])
  const onReset = useCallback(() => {
    clearHash()
    setHandoverLost(false)
    reset()
  }, [reset])

  useSiteActions(
    state.status === 'results' || state.status === 'scanning'
      ? []
      : [
          { label: 'Choose a CV to check', words: 'upload open pdf word resume', run: () => document.querySelector<HTMLInputElement>('input[type="file"]')?.click() },
          { label: 'Try a sample CV', words: 'example demo', run: () => void onSample() },
          { label: theme === 'dark' ? 'Use light mode' : 'Use dark mode', words: 'theme', run: toggle },
        ],
  )

  if (state.status === 'results') {
    return <ResultsView result={state.result} onReset={onReset} onReport={replaceReport} theme={theme} onToggleTheme={toggle} />
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="chrome sticky top-0 z-30">
        <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-1">
          <a href="https://github.com/abdullahafaq/ats-xray" target="_blank" rel="noopener noreferrer" aria-label="Source code on GitHub" className="press grid size-10 place-items-center rounded-full text-ink-2 hover:bg-sunken/70 hover:text-ink">
            <GithubIcon className="size-5" />
          </a>
          <IconButton label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggle}>
            {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </IconButton>
          <SiteMenuButton />
        </div>
        </div>
      </header>
      <main className="flex-1">
        {state.status === 'scanning' ? (
          <ScanningView fileName={state.fileName} step={state.step} withJob={state.withJob} />
        ) : (
          <LandingView
            onFile={onFile}
            onSample={onSample}
            jobDescription={jobDescription}
            onJobDescription={setJobDescription}
            error={state.status === 'error' ? state : handoverLost && state.status === 'idle' ? HANDOVER_LOST : null}
          />
        )}
      </main>
      <footer className="mt-16 border-t border-line">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-4 py-8 text-[13px] text-ink-3 sm:px-6">
          <span>ATS X-Ray is free and open source under the MIT licence. Your CV is processed only in this browser tab.</span>
          <a href="https://github.com/abdullahafaq/ats-xray" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-ink">
            <GithubIcon className="size-4" /> View source on GitHub
          </a>
        </div>
      </footer>
    </div>
  )
}
