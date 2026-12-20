import { useCallback, useState } from 'react'
import { GithubIcon, Logo } from './ui/components/Logo'
import { IconButton } from './ui/components/Button'
import { Moon, Sun } from 'lucide-react'
import { clearHash } from './ui/hooks/useHashRoute'
import { useTheme } from './ui/hooks/useTheme'
import { useScan } from './ui/state/scan'
import { LandingView } from './ui/views/LandingView'
import { ResultsView } from './ui/views/ResultsView'
import { ScanningView } from './ui/views/ScanningView'

const SAMPLE_URL = './samples/sample-cv.pdf'

export default function App() {
  const { state, scan, reset, replaceReport } = useScan()
  const { theme, toggle } = useTheme()
  const [jobDescription, setJobDescription] = useState('')

  const onFile = useCallback((file: File) => void scan(file, jobDescription), [scan, jobDescription])
  const onSample = useCallback(async () => {
    const res = await fetch(SAMPLE_URL)
    const blob = await res.blob()
    void scan(new File([blob], 'Alex-Morgan-CV.pdf', { type: 'application/pdf' }), jobDescription)
  }, [scan, jobDescription])
  const onReset = useCallback(() => {
    clearHash()
    reset()
  }, [reset])

  if (state.status === 'results') {
    return <ResultsView result={state.result} onReset={onReset} onReport={replaceReport} theme={theme} onToggleTheme={toggle} />
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-20 w-full max-w-[1280px] items-center justify-between px-6">
        <Logo />
        <div className="flex items-center gap-1">
          <a href="https://github.com/abdullahafaq/ats-xray" target="_blank" rel="noopener noreferrer" aria-label="Source code on GitHub" className="press rounded-lg p-2 text-ink-2 hover:text-ink">
            <GithubIcon className="size-5" />
          </a>
          <IconButton label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggle}>
            {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </IconButton>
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
            error={state.status === 'error' ? state : null}
          />
        )}
      </main>
      <footer className="mx-auto w-full max-w-[1280px] px-6 py-8 text-[14px] text-ink-3">
        ATS X-Ray is free and open source (MIT). No tracking. Your CV is processed only in this browser tab.
      </footer>
    </div>
  )
}
