import { readFile } from 'node:fs/promises'
import { analyze } from './analyze'
import { extractPdf } from './extract/pdf'
import type { PdfJsLib } from './extract/pdfjs'
import { docFromText } from './testing'

const JD = `Graduate Software Engineer
Join Brightline as a Graduate Software Engineer building data products.

Requirements
- A degree in Computer Science or a related subject
- Experience with Python and SQL
- Familiarity with React and TypeScript
- Experience with Docker and CI/CD
- Strong communication and teamwork

Nice to have
- AWS
- Kubernetes

Benefits
- Free gym membership and Python workshops`

async function sampleDoc() {
  const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfJsLib
  const bytes = new Uint8Array(await readFile(new URL('../../public/samples/sample-cv.pdf', import.meta.url)))
  return extractPdf({ bytes, fileName: 'sample-cv.pdf', pdfjs })
}

describe('analyze: sample CV end to end', () => {
  it('extracts a two-column layout and flags the scrambled reading order', async () => {
    const report = analyze(await sampleDoc(), JD, new Date('2026-12-01'))
    expect(report.doc.layout.columns).toBe(2)
    const order = report.issues.find((i) => i.id === 'reading-order')
    expect(order?.severity).not.toBe('pass')
    expect(report.contact.email).toBe('alex.morgan.dev@gmail.com')
    expect(report.sections.map((s) => s.kind)).toEqual(expect.arrayContaining(['education', 'experience', 'skills', 'projects']))
    expect(report.bullets.length).toBeGreaterThanOrEqual(6)
    expect(report.bullets.some((b) => b.flags.includes('weak-opener'))).toBe(true)
    expect(report.experience.positions.length).toBeGreaterThanOrEqual(2)
    expect(report.score.overall).toBeGreaterThan(20)
    expect(report.score.overall).toBeLessThan(85)
  })

  it('matches the job ad: required, preferred and ignored keywords', async () => {
    const m = analyze(await sampleDoc(), JD, new Date('2026-12-01')).match!
    const kw = (t: string) => m.keywords.find((k) => k.term === t)
    expect(kw('Python')?.matched).toBe(true)
    expect(kw('Python')?.required).toBe(true)
    expect(kw('TypeScript')?.matched).toBe(false)
    expect(kw('Docker')?.matched).toBe(true)
    expect(kw('AWS')?.required).toBe(false)
    expect(m.job.degree).toBe('bachelor')
    expect(m.score).toBeGreaterThan(20)
    expect(m.score).toBeLessThan(95)
  })
})

describe('analyze: text documents', () => {
  const cv = `Sam Patel
sam.patel@outlook.com | +44 7700 900456 | London, UK
**EDUCATION**
BSc Economics, University of Leeds
Sep 2022 – Jun 2025
**WORK EXPERIENCE**
Finance Intern, Barclays
Jun 2024 – Aug 2024
• Built an Excel model that cut month-end reconciliation time by 30%
• Analysed 1,200 transactions using SQL and Power BI
**SKILLS**
Excel, SQL, Power BI, Python`

  it('produces a sane report and unique issue ids', () => {
    const r = analyze(docFromText(cv), undefined, new Date('2026-12-01'))
    expect(new Set(r.issues.map((i) => i.id)).size).toBe(r.issues.length)
    expect(r.autofill.find((f) => f.key === 'firstName')?.value).toBe('Sam')
    expect(r.stats.quantifiedRatio).toBe(1)
    expect(r.match).toBeUndefined()
  })

  it('does not read "excel at" as the Excel skill', () => {
    const r = analyze(docFromText('Jo Bloggs\njo@x.com\n**SKILLS**\nI excel at teamwork'), 'Data Analyst\nRequirements\nAdvanced Excel and SQL required for this data role.', new Date('2026-12-01'))
    expect(r.match!.keywords.find((k) => k.term === 'Excel')?.matched).toBe(false)
  })

  it('adding a missing keyword raises the match score', () => {
    const jd = 'Data Analyst\nRequirements\nYou must have SQL, Tableau and Python. Experience with Excel.'
    const a = analyze(docFromText(cv), jd).match!.score
    const b = analyze(docFromText(`${cv}, Tableau`), jd).match!.score
    expect(b).toBeGreaterThan(a)
  })
})
