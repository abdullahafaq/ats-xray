import type { Report } from '../../engine/types'
import { CATEGORY_LABEL, SEVERITY_LABEL } from '../lib/palette'
import { formatDateTime } from '../lib/format'

/** Light, paginated report. Hidden on screen; it's the only thing printed (see index.css @media print). */
export function PrintReport({ report }: { report: Report }) {
  const problems = report.issues.filter((i) => i.severity !== 'pass')
  const s = report.score
  return (
    <div className="print-report hidden print:block">
      <h1 style={{ fontSize: 22, fontWeight: 700 }}>ATS X-Ray report: {report.doc.fileName}</h1>
      <p>{formatDateTime(report.createdAt)} · Overall {s.overall}/100 · Parsing {s.parsing} · Formatting {s.formatting} · Sections {s.sections} · Content {s.content}{s.match !== undefined ? ` · Job match ${s.match}` : ''}</p>
      <h2>Fixes ({problems.length})</h2>
      {problems.map((i) => (
        <div key={i.id} className="avoid-break" style={{ margin: '10px 0' }}>
          <h3>[{SEVERITY_LABEL[i.severity]}] {i.title} <span style={{ fontWeight: 400 }}>({CATEGORY_LABEL[i.category]})</span></h3>
          <p>{i.detail}</p>
          {i.fix && <p><strong>Fix:</strong> {i.fix}</p>}
        </div>
      ))}
      {report.match && (
        <>
          <h2>Job match: {report.match.score}/100</h2>
          <p><strong>Matched:</strong> {report.match.keywords.filter((k) => k.matched).map((k) => k.term).join(', ') || 'none'}</p>
          <p><strong>Missing:</strong> {report.match.keywords.filter((k) => !k.matched).map((k) => k.term).join(', ') || 'none'}</p>
        </>
      )}
      <h2>Weakest bullets</h2>
      {[...report.bullets].sort((a, b) => a.score - b.score).slice(0, 6).map((b) => (
        <div key={b.line} className="avoid-break" style={{ margin: '8px 0' }}>
          <p>“{b.text}” ({b.score}/100)</p>
          {b.tips.length > 0 && <p>→ {b.tips.join(' ')}</p>}
        </div>
      ))}
      <p style={{ marginTop: 24, fontSize: 11 }}>Generated locally by ATS X-Ray (github.com/abdullahafaq/ats-xray). Your CV was never uploaded.</p>
    </div>
  )
}
