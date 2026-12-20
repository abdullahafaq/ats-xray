import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, FileUp, Lock, ShieldCheck, Sparkles, TriangleAlert, WifiOff } from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { Button } from '../components/Button'
import { SAMPLE_JOB_AD } from '../lib/samples'
import { cn } from '../lib/cn'

const PAID = [
  ['See the raw text an ATS extracts', 'Paid plans'],
  ['Job-ad keyword match report', 'Capped on free tiers'],
  ['Bullet-by-bullet feedback', 'Paid plans'],
  ['Unlimited re-scans and history', 'Paid plans'],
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

  return (
    <div className="mx-auto w-full max-w-5xl px-5 pt-14 pb-20 sm:pt-20">
      <div className="mx-auto max-w-3xl text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3 py-1 text-[12.5px] text-ink-2">
          <Lock className="size-3.5 text-accent" aria-hidden />
          Free and open source. Your CV never leaves this device.
        </div>
        <h1 className="mt-6 text-[40px] leading-[1.05] font-semibold tracking-[-0.03em] text-balance text-ink sm:text-[58px]">
          See your CV the way <span className="text-accent">the robots</span> do.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-pretty text-ink-2">
          Most applications are read by an applicant tracking system before a person ever sees them. ATS X-Ray shows you
          exactly what it reads, what it gets wrong, and how to fix it.
        </p>
      </div>

      {error && (
        <div role="alert" className="panel mx-auto mt-10 flex max-w-3xl gap-3 border-critical/40 p-4">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-critical" aria-hidden />
          <div>
            <p className="font-medium text-ink">{error.title}</p>
            <p className="mt-1 text-[14px] text-ink-2">{error.message}</p>
            <p className="mt-1 text-[13px] text-ink-3">{error.hint}</p>
          </div>
        </div>
      )}

      <div className="mx-auto mt-10 max-w-3xl">
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload your CV: drop a PDF or Word file here, or press Enter to browse"
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'lightbox-grid group relative cursor-pointer overflow-hidden rounded-2xl border border-dashed px-6 py-14 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent',
            dragging ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface hover:border-accent/60',
          )}
        >
          <div className="scan-beam pointer-events-none" aria-hidden />
          <div className="mx-auto flex size-14 items-center justify-center rounded-xl border border-line-strong bg-raised text-accent shadow-[0_0_30px_-6px_var(--color-accent)]">
            <FileUp className="size-6" aria-hidden />
          </div>
          <p className="mt-5 text-[18px] font-medium text-ink">{dragging ? 'Drop it to scan' : 'Drop your CV here'}</p>
          <p className="mt-1 text-[14px] text-ink-3">PDF or Word (.docx), up to 15 MB · or click to browse</p>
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

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setJdOpen((o) => !o)}
            aria-expanded={jdOpen}
            aria-controls={jdId}
            className="press inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[14px] text-ink-2 hover:text-ink"
          >
            <ChevronDown className={cn('size-4 transition-transform', jdOpen && 'rotate-180')} aria-hidden />
            {jobDescription ? 'Job ad added' : 'Add a job ad'} <span className="text-ink-3">(optional, for a match score)</span>
          </button>
          <Button variant="secondary" icon={<Sparkles className="size-4" aria-hidden />} onClick={onSample}>
            Try a sample CV
          </Button>
        </div>

        <AnimatePresence initial={false}>
          {jdOpen && (
            <motion.div
              id={jdId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              className="overflow-hidden"
            >
              <label className="mt-3 block">
                <span className="sr-only">Job description</span>
                <textarea
                  value={jobDescription}
                  onChange={(e) => onJobDescription(e.target.value)}
                  rows={7}
                  placeholder="Paste the full job ad here: title, responsibilities and requirements."
                  className="w-full resize-y rounded-xl border border-line-strong bg-sunken p-4 text-[14px] leading-relaxed text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
                />
              </label>
              {!jobDescription && (
                <button type="button" onClick={() => onJobDescription(SAMPLE_JOB_AD)} className="mt-1 text-[13px] text-accent hover:underline">
                  Use an example job ad
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mx-auto mt-16 grid max-w-4xl gap-4 sm:grid-cols-3">
        {[
          { icon: ShieldCheck, title: '0 bytes uploaded', body: 'Your CV is read by code running in this tab. There’s no server to send it to.' },
          { icon: WifiOff, title: 'No account, no limits', body: 'Scan as many versions as you like. Nothing to sign up for, nothing to cancel.' },
          { icon: Lock, title: 'Open source', body: 'Every check is in public code you can read, run yourself, or improve.' },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="panel p-5">
            <Icon className="size-5 text-accent" aria-hidden />
            <p className="mt-3 font-medium text-ink">{title}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{body}</p>
          </div>
        ))}
      </div>

      <div className="panel mx-auto mt-4 max-w-4xl overflow-hidden">
        <div className="border-b border-line px-5 py-3 text-[13px] font-medium tracking-wide text-ink-3 uppercase">What CV checkers usually charge for</div>
        <ul>
          {PAID.map(([feature, paid]) => (
            <li key={feature} className="flex items-center justify-between gap-4 border-b border-line px-5 py-3 text-[14px] last:border-b-0">
              <span className="text-ink">{feature}</span>
              <span className="flex shrink-0 items-center gap-4">
                <span className="text-ink-3 line-through decoration-ink-3/50">{paid}</span>
                <span className="font-mono text-[13px] font-semibold text-pass">Free</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
