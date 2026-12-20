import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { SAMPLE_JOB_AD } from '../lib/samples'
import { cn } from '../lib/cn'

const PAID = [
  ['The raw text an ATS pulls from your file', 'Paid plans'],
  ['A match score against a real job ad', 'Capped on free tiers'],
  ['Feedback on every bullet point', 'Paid plans'],
  ['Unlimited rescans, kept in history', 'Paid plans'],
] as const

export function LandingView({
  onFile,
  onSample,
  jobDescription,
  onJobDescription,
  error,
}: {
  onFile: (file: File) => void
  onSample: () => void
  jobDescription: string
  onJobDescription: (v: string) => void
  error?: { title: string; message: string; hint: string } | null
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [jdOpen, setJdOpen] = useState(jobDescription.length > 0)
  const jdId = useId()

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) onFile(file)
  }
  const browse = () => inputRef.current?.click()

  return (
    <div>
      {/* The sheet: head on paper at left, the ultramarine field holding the drop at right, bleeding off the page. */}
      <section className="hero-sheet relative">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 lg:grid-cols-12">
          <div className="px-6 pt-12 pb-14 lg:col-span-7 lg:pt-20 lg:pr-12 lg:pb-24">
            <h1 className="max-w-[11ch] text-[clamp(3.25rem,7.4vw,6.5rem)] leading-[0.92] tracking-[-0.045em] text-ink">
              See your CV like the robots do
            </h1>
            <p className="mt-8 max-w-[34ch] text-[19px] leading-[1.5] text-ink-2">
              Free and private. Your file never leaves this browser tab.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
              <button
                type="button"
                onClick={onSample}
                className="press h-[52px] bg-ink px-6 text-[16px] font-medium text-canvas hover:bg-ink-2"
              >
                Try a sample CV
              </button>
              <button
                type="button"
                onClick={() => setJdOpen((o) => !o)}
                aria-expanded={jdOpen}
                aria-controls={jdId}
                className="press text-[16px] font-medium text-ink underline decoration-1 underline-offset-[0.32em] hover:text-[var(--color-mark)]"
              >
                {jobDescription ? 'Job ad added' : 'Add a job ad'}
              </button>
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label="Upload your CV: drop a PDF or Word file here, or press Enter to browse"
            onClick={browse}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                browse()
              }
            }}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              'field group relative flex min-h-[360px] flex-col justify-between px-6 py-10 outline-offset-[-6px] lg:col-span-5 lg:min-h-0 lg:px-10 lg:py-20',
              'focus-visible:outline-2 focus-visible:outline-[var(--color-accent-ink)]',
              dragging && 'bg-[var(--color-mark)]',
            )}
          >
            <span className="text-[15px] font-medium opacity-80">{dragging ? 'Let go to scan' : 'Nothing is uploaded'}</span>
            <div>
              <p className="font-display text-[clamp(2.5rem,4.4vw,4rem)] leading-[0.95] font-bold tracking-[-0.04em]">
                Drop your CV here
              </p>
              <div className="mt-6 border-b border-[color-mix(in_oklab,var(--color-accent-ink)_55%,transparent)] pb-3 text-[16px]">
                PDF or Word, up to 15 MB
              </div>
              <span className="mt-6 inline-flex h-[52px] items-center bg-[var(--color-accent-ink)] px-6 text-[16px] font-medium text-[var(--color-accent)] transition-colors group-hover:bg-ink group-hover:text-canvas">
                Choose a file
              </span>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onFile(file)
                e.target.value = ''
              }}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1280px] px-6">
        {error && (
          <div role="alert" className="mt-10 max-w-3xl border-l-4 border-[var(--color-mark)] bg-raised px-5 py-4">
            <p className="font-medium text-ink">{error.title}</p>
            <p className="mt-1 text-[15px] text-ink-2">{error.message}</p>
            <p className="mt-1 text-[14px] text-ink-3">{error.hint}</p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {jdOpen && (
            <motion.div
              id={jdId}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="mt-10 grid gap-6 lg:grid-cols-12"
            >
              <div className="lg:col-span-4">
                <h2 className="text-[28px]">The job ad</h2>
                <p className="mt-3 text-[16px] leading-relaxed text-ink-2">Paste it before you scan to get a match score. You can also add it later.</p>
                {!jobDescription && (
                  <button type="button" onClick={() => onJobDescription(SAMPLE_JOB_AD)} className="mt-4 text-[15px] font-medium text-ink underline decoration-1 underline-offset-[0.32em] hover:text-[var(--color-mark)]">
                    Use an example ad
                  </button>
                )}
              </div>
              <label className="block lg:col-span-8">
                <span className="sr-only">Job description</span>
                <textarea
                  value={jobDescription}
                  onChange={(e) => onJobDescription(e.target.value)}
                  rows={8}
                  placeholder="Title, responsibilities and requirements"
                  className="w-full resize-y border-0 border-b border-ink-3 bg-raised p-4 text-[16px] leading-relaxed text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
                />
              </label>
            </motion.div>
          )}
        </AnimatePresence>

        <section className="grid gap-10 py-24 lg:grid-cols-12">
          <h2 className="max-w-[14ch] text-[clamp(2rem,3.2vw,2.75rem)] tracking-[-0.035em] lg:col-span-4">What other checkers charge for</h2>
          <table className="w-full border-collapse text-[17px] lg:col-span-8">
            <caption className="sr-only">Features that paid CV checkers charge for, all free here</caption>
            <thead>
              <tr className="text-left text-[14px] text-ink-3">
                <th scope="col" className="pb-3 font-medium">Feature</th>
                <th scope="col" className="pb-3 font-medium">Elsewhere</th>
                <th scope="col" className="pb-3 text-right font-medium">Here</th>
              </tr>
            </thead>
            <tbody>
              {PAID.map(([feature, paid]) => (
                <tr key={feature} className="border-t border-line">
                  <td className="py-4 pr-4 text-ink">{feature}</td>
                  <td className="py-4 pr-4 text-ink-3">{paid}</td>
                  <td className="py-4 text-right font-medium text-ink">Free</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="grid pb-24 lg:grid-cols-12">
          <p className="font-display text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.15] font-normal tracking-[-0.02em] text-ink lg:col-span-8 lg:col-start-4">
            Every check is{' '}
            <a href="https://github.com/abdullahafaq/ats-xray" target="_blank" rel="noopener noreferrer" className="underline decoration-1 underline-offset-[0.2em] hover:text-[var(--color-mark)]">
              open source
            </a>
            . There is no server, no account and nothing to cancel.
          </p>
        </section>
      </div>
    </div>
  )
}
