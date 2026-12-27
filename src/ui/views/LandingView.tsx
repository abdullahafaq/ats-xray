import { AnimatePresence, motion } from 'motion/react'
import { Briefcase, Check, ChevronDown, ClipboardCheck, FileUp, Lock, ScanLine, Stethoscope, Target } from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'
import { SAMPLE_JOB_AD } from '../lib/samples'
import { cn } from '../lib/cn'

const ANSWERS = [
  { icon: ScanLine, title: 'What the ATS actually reads', body: 'Your CV next to the plain text a robot pulls out of it, so you can spot anything lost or jumbled.' },
  { icon: ClipboardCheck, title: 'A to-do list, worst first', body: 'Every problem in plain words, with the fix. Tick them off as you go.' },
  { icon: Target, title: 'How well you match the job', body: 'Paste a job ad to see which skills it asks for and which your CV is missing.' },
  { icon: Stethoscope, title: 'Stronger bullet points', body: 'Each bullet scored for a clear action, a result and a number.' },
] as const

const PAID = [
  ['See the raw text an ATS extracts', 'Paid plans'],
  ['Match score against a job ad', 'Limited on free tiers'],
  ['Feedback on every bullet point', 'Paid plans'],
  ['Unlimited rescans and history', 'Paid plans'],
] as const

/** On a phone the message is below the upload box, so bring it into view. */
const showOnScreen = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'center' })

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
    <div className="px-4 sm:px-6">
      {/* Opening: the offer in one line, then the one thing to do. */}
      <section className="mx-auto max-w-[760px] pt-8 text-center sm:pt-12">
        <h1 className="text-[clamp(2.4rem,5.6vw,4.25rem)] leading-[1.04] tracking-[-0.035em] text-balance text-ink">
          Check your CV before a robot rejects it
        </h1>
        <p className="mx-auto mt-5 max-w-[56ch] text-[clamp(1.05rem,1.6vw,1.25rem)] leading-relaxed text-ink-2">
          Most employers run CVs through software called an ATS before a person reads them. See what it reads in yours, and fix what it gets wrong.
        </p>
      </section>

      <section className="mx-auto mt-8 max-w-[680px]" aria-label="Upload your CV">
        <div className="panel p-2.5 shadow-[0_12px_40px_-16px_rgb(0_0_0/0.18)]">
          <div
            role="button"
            tabIndex={0}
            aria-label="Choose your CV: a PDF or Word file. You can also drop it here."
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
              'group flex flex-col items-center rounded-[16px] border-2 border-dashed px-6 py-9 text-center transition-colors sm:py-10',
              dragging ? 'border-accent bg-accent-soft' : 'border-line-strong hover:border-accent/60 hover:bg-raised',
            )}
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent">
              <FileUp className="size-7" aria-hidden />
            </span>
            <p className="mt-4 text-[20px] font-semibold text-ink">{dragging ? 'Let go to check it' : (<><span className="sm:hidden">Upload your CV</span><span className="hidden sm:inline">Drop your CV here</span></>)}</p>
            <p className="mt-1 text-[15px] text-ink-3">PDF or Word (.docx), up to 15 MB</p>
            <span className="press mt-6 inline-flex h-12 items-center rounded-full bg-accent px-7 text-[16px] font-medium text-accent-ink group-hover:bg-accent-hover">
              Choose your CV
            </span>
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

          {/* Optional second input, clearly marked as optional. */}
          <button
            type="button"
            onClick={() => setJdOpen((o) => !o)}
            aria-expanded={jdOpen}
            aria-controls={jdId}
            className="press mt-2.5 flex w-full items-center gap-3 rounded-[14px] px-4 py-3 text-left hover:bg-raised"
          >
            <Briefcase className="size-5 shrink-0 text-accent" aria-hidden />
            <span className="flex-1 text-[15px] text-ink">
              {jobDescription ? (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Check className="size-4 text-pass" aria-hidden /> Job ad added
                </span>
              ) : (
                <>
                  <span className="font-medium">Applying for a specific job?</span>{' '}
                  <span className="text-ink-3">Add the job ad for a match score (optional)</span>
                </>
              )}
            </span>
            <ChevronDown className={cn('size-4 text-ink-3 transition-transform', jdOpen && 'rotate-180')} aria-hidden />
          </button>
          <AnimatePresence initial={false}>
            {jdOpen && (
              <motion.div
                id={jdId}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
                className="overflow-hidden"
              >
                <div className="px-2 pt-1 pb-2">
                  <label className="block">
                    <span className="sr-only">Job ad</span>
                    <textarea
                      value={jobDescription}
                      onChange={(e) => onJobDescription(e.target.value)}
                      rows={6}
                      placeholder="Paste the job title, responsibilities and requirements"
                      className="w-full resize-y rounded-[14px] border border-line-strong bg-surface p-4 text-[15px] leading-relaxed text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
                    />
                  </label>
                  {!jobDescription && (
                    <button type="button" onClick={() => onJobDescription(SAMPLE_JOB_AD)} className="mt-2 px-1 text-[14px] font-medium text-accent hover:underline">
                      Use an example job ad
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {error && (
          <div ref={showOnScreen} role="alert" className="mt-4 rounded-2xl bg-critical/10 px-5 py-4">
            <p className="font-semibold text-ink">{error.title}</p>
            <p className="mt-1 text-[15px] text-ink-2">{error.message}</p>
            <p className="mt-1 text-[14px] text-ink-3">{error.hint}</p>
          </div>
        )}

        <div className="mt-5 flex flex-col items-center gap-2 text-center text-[15px] sm:flex-row sm:justify-between sm:text-left">
          <p className="inline-flex items-center gap-2 text-ink-3">
            <Lock className="size-4" aria-hidden /> Your CV stays on your device. Nothing is uploaded.
          </p>
          <button type="button" onClick={onSample} className="press font-medium text-accent hover:underline">
            No CV to hand? Try a sample
          </button>
        </div>
      </section>

      {/* What you get: the real product, then the four questions it answers. */}
      <section className="mx-auto mt-24 max-w-[1120px] sm:mt-32">
        <h2 className="mx-auto max-w-[20ch] text-center text-[clamp(1.9rem,3.6vw,2.75rem)] tracking-[-0.03em] text-ink">
          One scan answers four questions
        </h2>
        <div className="mt-10 overflow-hidden rounded-[22px] border border-line bg-surface">
          <img
            src="./preview-light.png"
            alt="An example report: an ATS score of 74 out of 100, the top problems to fix, and how the score is made"
            width={1800}
            height={1088}
            loading="lazy"
            className="block h-auto w-full dark:hidden"
          />
          <img
            src="./preview-dark.png"
            alt="An example report: an ATS score of 74 out of 100, the top problems to fix, and how the score is made"
            width={1800}
            height={1088}
            loading="lazy"
            className="hidden h-auto w-full dark:block"
          />
        </div>
        <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {ANSWERS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-[18px] text-ink">{title}</h3>
                <p className="mt-1 text-[16px] text-ink-2">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Why free matters: what the paid checkers lock away. */}
      <section className="mx-auto mt-24 max-w-[760px] sm:mt-32">
        <h2 className="text-center text-[clamp(1.9rem,3.6vw,2.75rem)] tracking-[-0.03em] text-ink">Free, where others charge</h2>
        <p className="mx-auto mt-3 max-w-[48ch] text-center text-[17px] text-ink-2">
          Popular CV checkers keep these behind a subscription. Here they are free, with no account and no limit.
        </p>
        <div className="panel mt-8 overflow-hidden">
          <table className="w-full border-collapse text-[16px]">
            <caption className="sr-only">Features that paid CV checkers charge for, all free here</caption>
            <thead>
              <tr className="text-left text-[14px] text-ink-3">
                <th scope="col" className="px-6 pt-5 pb-3 font-medium">Feature</th>
                <th scope="col" className="hidden px-4 pt-5 pb-3 font-medium sm:table-cell">Elsewhere</th>
                <th scope="col" className="px-6 pt-5 pb-3 text-right font-medium">ATS X-Ray</th>
              </tr>
            </thead>
            <tbody>
              {PAID.map(([feature, paid]) => (
                <tr key={feature} className="border-t border-line">
                  <td className="px-6 py-4 text-ink">{feature}</td>
                  <td className="hidden px-4 py-4 text-ink-3 sm:table-cell">{paid}</td>
                  <td className="px-6 py-4 text-right">
                    <span className="inline-flex items-center gap-1.5 font-medium text-pass">
                      <Check className="size-4" aria-hidden /> Free
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto mt-24 mb-8 max-w-[680px] text-center sm:mt-32">
        <h2 className="text-[clamp(1.6rem,3vw,2.25rem)] tracking-[-0.03em] text-ink">Private by design</h2>
        <p className="mt-3 text-[17px] text-ink-2">
          Everything runs inside this browser tab. There is no server, no account and no tracking, and the code is{' '}
          <a href="https://github.com/abdullahafaq/ats-xray" target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">
            open source
          </a>{' '}
          for anyone to check.
        </p>
      </section>
    </div>
  )
}
