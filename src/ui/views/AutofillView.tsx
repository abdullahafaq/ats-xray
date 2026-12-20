import { useId } from 'react'
import { CircleAlert, CircleCheck, Lock, ScanLine, TriangleAlert } from 'lucide-react'
import type { AutofillField, Report } from '../../engine/types'
import { Card, Stat, ViewHeader } from '../components/Card'
import { cn } from '../lib/cn'

const LOW = 0.7

type FieldState = 'ok' | 'low' | 'missing'

function stateOf(f: AutofillField): FieldState {
  if (f.value === null || f.value.trim() === '') return 'missing'
  return f.confidence < LOW ? 'low' : 'ok'
}

const GROUPS: { title: string; keys: AutofillField['key'][] }[] = [
  { title: 'Personal information', keys: ['firstName', 'lastName', 'email', 'phone', 'location'] },
  { title: 'Links', keys: ['linkedin', 'website'] },
  { title: 'Most recent job', keys: ['currentTitle', 'currentCompany'] },
  { title: 'Education', keys: ['school', 'degree', 'graduationDate'] },
]

export function AutofillView({ report, onShowLine }: { report: Report; onShowLine: (line: number) => void }) {
  const fields = report.autofill
  const byKey = new Map(fields.map((f) => [f.key, f]))
  const ok = fields.filter((f) => stateOf(f) === 'ok').length
  const low = fields.filter((f) => stateOf(f) === 'low').length
  const missing = fields.filter((f) => stateOf(f) === 'missing').length
  const known = new Set(GROUPS.flatMap((g) => g.keys))
  const extra = fields.filter((f) => !known.has(f.key))

  return (
    <div>
      <ViewHeader
        title="Autofill Preview"
        description="When you click “Apply with CV”, the ATS parses your file and pre-fills a form like this. Anything it gets wrong, you retype. Anything it misses, a recruiter may never see."
      />

      <Card className="mb-5 grid grid-cols-3 gap-5 p-5">
        <Stat label="Filled correctly" value={ok} tone="text-pass" hint="high confidence" />
        <Stat label="Check these" value={low} tone={low ? 'text-warning' : 'text-ink'} hint="may be wrong" />
        <Stat label="Typed by hand" value={missing} tone={missing ? 'text-critical' : 'text-ink'} hint="not found" />
      </Card>

      <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_30px_80px_-40px_rgb(0_0_0/0.7)]">
        {/* faux browser chrome, deliberately generic */}
        <div className="flex items-center gap-3 border-b border-line bg-raised px-4 py-2.5">
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-ink-3/40" />
            <span className="size-2.5 rounded-full bg-ink-3/40" />
            <span className="size-2.5 rounded-full bg-ink-3/40" />
          </div>
          <div className="flex h-7 flex-1 items-center gap-2 rounded-md border border-line bg-sunken px-3 font-mono text-[11.5px] text-ink-3">
            <Lock className="size-3" aria-hidden="true" />
            careers.example-employer.com/apply
          </div>
        </div>
        <div className="px-6 py-6 sm:px-8">
          <div className="text-[11.5px] font-medium tracking-wide text-ink-3 uppercase">Typical ATS application form</div>
          <h3 className="mt-1 text-[20px] font-semibold tracking-tight text-ink">My Information</h3>
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-raised px-3 py-2 text-[12.5px] text-ink-2">
            <ScanLine className="size-4 text-accent" aria-hidden="true" />
            Autofilled from <span className="truncate font-mono text-ink">{report.doc.fileName}</span>
          </div>

          <form className="mt-6 space-y-7" onSubmit={(e) => e.preventDefault()} aria-label="Simulated application form">
            {GROUPS.map((g) => {
              const groupFields = g.keys.map((k) => byKey.get(k)).filter((f): f is AutofillField => f !== undefined)
              if (groupFields.length === 0) return null
              return (
                <fieldset key={g.title}>
                  <legend className="mb-3 text-[13px] font-semibold text-ink">{g.title}</legend>
                  <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    {groupFields.map((f) => (
                      <FormField key={f.key} field={f} onShowLine={onShowLine} />
                    ))}
                  </div>
                </fieldset>
              )
            })}
            {extra.length > 0 && (
              <fieldset>
                <legend className="mb-3 text-[13px] font-semibold text-ink">Other</legend>
                <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                  {extra.map((f) => (
                    <FormField key={f.key} field={f} onShowLine={onShowLine} />
                  ))}
                </div>
              </fieldset>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}

function FormField({ field, onShowLine }: { field: AutofillField; onShowLine: (line: number) => void }) {
  const id = useId()
  const noteId = `${id}-note`
  const state = stateOf(field)
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px] font-medium text-ink-2">
        <span>{field.label}</span>
        {state !== 'missing' && (
          <span className={cn('font-mono text-[11px] tabular-nums', state === 'low' ? 'text-warning' : 'text-ink-3')}>
            {Math.round(field.confidence * 100)}% sure
          </span>
        )}
      </label>
      <div className="relative">
        <input
          id={id}
          readOnly
          value={field.value ?? ''}
          placeholder={state === 'missing' ? 'Empty' : undefined}
          aria-describedby={state !== 'ok' ? noteId : undefined}
          aria-invalid={state === 'missing' || undefined}
          className={cn(
            'h-10 w-full rounded-lg border bg-sunken px-3 pr-9 text-[14px] text-ink placeholder:text-critical/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            state === 'ok' && 'border-line-strong',
            state === 'low' && 'border-warning/70 bg-[color-mix(in_oklab,var(--color-warning)_6%,var(--color-sunken))]',
            state === 'missing' && 'border-critical/70 bg-[color-mix(in_oklab,var(--color-critical)_6%,var(--color-sunken))]',
          )}
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" aria-hidden="true">
          {state === 'ok' && <CircleCheck className="size-4 text-pass" />}
          {state === 'low' && <TriangleAlert className="size-4 text-warning" />}
          {state === 'missing' && <CircleAlert className="size-4 text-critical" />}
        </span>
      </div>
      {state === 'missing' && (
        <p id={noteId} className="mt-1.5 text-[12px] leading-snug text-critical">
          You’d have to type this by hand: the ATS couldn’t find it.
        </p>
      )}
      {state === 'low' && (
        <p id={noteId} className="mt-1.5 text-[12px] leading-snug text-warning">
          Low confidence: check it’s right.{' '}
          {field.line !== undefined && (
            <button type="button" className="underline decoration-dotted underline-offset-2 hover:text-ink" onClick={() => onShowLine(field.line ?? 0)}>
              See where it came from
            </button>
          )}
        </p>
      )}
    </div>
  )
}
