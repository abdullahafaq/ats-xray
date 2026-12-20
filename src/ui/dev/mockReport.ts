/**
 * Development fixture: a rich, realistic Report for a two-column graduate CV.
 * Used only when the engine is unavailable in development, or when mock mode is
 * forced (see src/ui/state/engine.ts). Never shipped as a real result.
 */
import type {
  AutofillField,
  BulletAnalysis,
  ExtractedDocument,
  Issue,
  KeywordMatch,
  Line,
  MatchResult,
  Report,
  Section,
  SectionKind,
} from '../../engine/types'

interface Item {
  text: string
  col: -1 | 0 | 1
  kind: SectionKind
  size?: number
  bold?: boolean
  bullet?: boolean
  gapBefore?: number
}

const H = (text: string, col: 0 | 1, kind: SectionKind): Item => ({ text, col, kind, size: 10.5, bold: true, gapBefore: 14 })
const T = (text: string, col: 0 | 1, kind: SectionKind, extra: Partial<Item> = {}): Item => ({ text, col, kind, size: 9.5, ...extra })
const B = (text: string, kind: SectionKind = 'experience'): Item => ({ text: `• ${text}`, col: 1, kind, size: 9.5, bullet: true })

const HEADER: Item[] = [
  { text: 'AISHA RAHMAN', col: -1, kind: 'contact', size: 22, bold: true },
  { text: 'Junior Data Engineer · Python · SQL · Cloud', col: -1, kind: 'contact', size: 11 },
]

const LEFT: Item[] = [
  H('CONTACT', 0, 'contact'),
  T('aisha.rahman@example.com', 0, 'contact'),
  T('07700 900 123', 0, 'contact'),
  T('Manchester, UK', 0, 'contact'),
  T('linkedin.com/in/aisha-rahman', 0, 'contact'),
  T('github.com/aisharahman', 0, 'contact'),
  H('TECHNICAL TOOLKIT', 0, 'skills'),
  T('Python, SQL, PostgreSQL', 0, 'skills'),
  T('Pandas, NumPy, DBT', 0, 'skills'),
  T('Amazon Web Services (S3, Lambda)', 0, 'skills'),
  T('Docker, Git, Linux', 0, 'skills'),
  T('Power BI, Excel', 0, 'skills'),
  T('Team player, synergy-driven', 0, 'skills'),
  H('EDUCATION', 0, 'education'),
  T('BSc Computer Science', 0, 'education', { bold: true }),
  T('University of Manchester', 0, 'education'),
  T('2022 – 2025', 0, 'education'),
  T('First Class Honours', 0, 'education'),
  T('Dissertation: streaming ETL', 0, 'education'),
  H('LANGUAGES', 0, 'languages'),
  T('English (native), Urdu (fluent)', 0, 'languages'),
  H('INTERESTS', 0, 'interests'),
  T('Bouldering, chess, data viz', 0, 'interests'),
]

const RIGHT: Item[] = [
  H('PROFILE', 1, 'summary'),
  T('Hard-working graduate passionate about data. I am a team player who', 1, 'summary'),
  T('loves building pipelines and turning messy data into decisions that', 1, 'summary'),
  T('matter for the business.', 1, 'summary'),
  H('WHERE I’VE WORKED', 1, 'experience'),
  T('Junior Data Engineer — Brightpath Analytics', 1, 'experience', { bold: true }),
  T('Sep 2025 – Present', 1, 'experience'),
  B('Built 14 Airflow-style batch jobs in Python moving 2.3M rows a day into PostgreSQL'),
  B('Cut nightly warehouse load time by 38% by rewriting joins and adding indexes'),
  B('Responsible for data quality checks across the reporting layer'),
  B('Helped the team with various dashboards and ad-hoc requests from stakeholders'),
  T('Software Engineering Intern — Northwind Labs', 1, 'experience', { bold: true, gapBefore: 6 }),
  T('06/2024 – 09/2024', 1, 'experience'),
  B('Automated invoice reconciliation with a Python service, saving ~6 hours per week'),
  B('Was involved in migrating 3 services to Docker and a shared CI pipeline'),
  B('Worked on bugs'),
  T('Bookseller (part-time) — Harbour Street Books', 1, 'experience', { bold: true, gapBefore: 6 }),
  T('2022 – 2023', 1, 'experience'),
  B('Led weekly stock counts for a team of 5 and reduced shrinkage by 12%'),
  B('Provided excellent customer service to a wide range of customers on a daily basis in a fast-paced environment'),
  H('PROJECTS', 1, 'projects'),
  T('Live Transit Tracker', 1, 'projects', { bold: true }),
  B('Streamed 40k bus positions/hour through Kafka into a map dashboard', 'projects'),
  B('I designed the data model and wrote the API', 'projects'),
  T('Budget Buddy', 1, 'projects', { bold: true }),
  B('Analysed 18 months of spending data with Pandas to forecast monthly costs', 'projects'),
]

const PAGE_W = 595
const PAGE_H = 842

function buildLines(): Line[] {
  const placed: Omit<Line, 'index' | 'atsOrder'>[] = []
  const place = (items: Item[], x: number, maxW: number, startY: number) => {
    let y = startY
    for (const it of items) {
      const size = it.size ?? 9.5
      y += it.gapBefore ?? 0
      const h = size * 1.2
      const width = Math.min(maxW, it.text.length * size * (it.bold ? 0.53 : 0.49))
      placed.push({
        text: it.text,
        page: 0,
        x: it.bullet ? x : x,
        y,
        width,
        height: h,
        fontSize: size,
        bold: it.bold ?? false,
        column: it.col === 1 ? 1 : 0,
        bullet: it.bullet ?? false,
      })
      y += size * 1.48
    }
  }
  place(HEADER, 40, 515, 40)
  place(LEFT, 40, 160, 104)
  place(RIGHT, 222, 335, 104)
  // Visual order: header, left column, right column.
  const withIndex = placed.map((l, index) => ({ ...l, index, atsOrder: 0 }))
  // A naive parser reads row by row across both columns.
  const ats = [...withIndex].sort((a, b) => Math.round(a.y / 4) - Math.round(b.y / 4) || a.x - b.x)
  ats.forEach((l, rank) => {
    const target = withIndex[l.index]
    if (target) target.atsOrder = rank
  })
  return withIndex
}

const ALL_ITEMS = [...HEADER, ...LEFT, ...RIGHT]

function find(lines: Line[], needle: string): number {
  return lines.find((l) => l.text.includes(needle))?.index ?? 0
}

function buildSections(lines: Line[]): Section[] {
  const out: Section[] = []
  let cur: { kind: SectionKind; start: number } | null = null
  const push = (end: number) => {
    if (!cur) return
    const first = lines[cur.start]
    const heading = cur.kind === 'contact' && cur.start === 0 ? '' : (first?.text ?? '')
    out.push({
      kind: cur.kind,
      heading,
      standardHeading: !['TECHNICAL TOOLKIT', 'WHERE I’VE WORKED'].includes(heading),
      startLine: cur.start,
      endLine: end,
      text: lines.slice(cur.start, end + 1).map((l) => l.text).join('\n'),
    })
  }
  ALL_ITEMS.forEach((it, i) => {
    const isHeading = it.bold === true && it.gapBefore === 14
    if (cur === null || cur.kind !== it.kind || isHeading) {
      push(i - 1)
      cur = { kind: it.kind, start: i }
    }
  })
  push(lines.length - 1)
  return out
}

function bullets(lines: Line[]): BulletAnalysis[] {
  const mk = (
    needle: string,
    section: SectionKind,
    score: number,
    flags: BulletAnalysis['flags'],
    tips: string[],
    verb?: string,
    hasMetric = false,
  ): BulletAnalysis => {
    const idx = find(lines, needle)
    const text = (lines[idx]?.text ?? needle).replace(/^•\s*/, '')
    return { text, line: idx, section, verb, hasMetric, wordCount: text.split(/\s+/).length, flags, score, tips }
  }
  return [
    mk('Built 14 Airflow', 'experience', 94, [], ['Strong: verb, scope and a number. Keep it.'], 'Built', true),
    mk('Cut nightly', 'experience', 96, [], ['Great result-first bullet.'], 'Cut', true),
    mk('Responsible for data quality', 'experience', 41, ['weak-opener', 'no-metric'], [
      "Swap 'Responsible for' for what you did: Designed, Ran, Enforced.",
      'Add scale: how many checks, tables or incidents caught?',
    ]),
    mk('Helped the team', 'experience', 28, ['weak-opener', 'no-metric', 'filler'], [
      "Swap 'Helped' for a verb like Built, Delivered or Shipped.",
      "Cut 'various' and 'ad-hoc'; name one dashboard and who used it.",
      'Add a number: dashboards shipped, users, hours saved.',
    ], 'Helped'),
    mk('Automated invoice', 'experience', 91, [], ['Clear impact with a time saving. Keep it.'], 'Automated', true),
    mk('Was involved in migrating', 'experience', 52, ['passive-voice', 'weak-opener'], [
      "Lead with your part: 'Migrated 3 services to Docker…'.",
    ], undefined, true),
    mk('Worked on bugs', 'experience', 12, ['too-short', 'no-metric', 'weak-opener'], [
      'Say which bugs and the result: "Fixed 23 bugs in the billing API, cutting support tickets by 15%".',
    ], 'Worked'),
    mk('Led weekly stock', 'experience', 88, [], ['Leadership plus a metric. Good.'], 'Led', true),
    mk('Provided excellent customer', 'experience', 34, ['too-long', 'buzzword', 'no-metric', 'filler'], [
      "Trim to 20 words; 'fast-paced environment' is a buzzword ATSs and recruiters skip.",
      'Add one number: customers a day, rating, sales.',
    ], 'Provided'),
    mk('Streamed 40k', 'projects', 92, [], ['Specific tech and throughput. Keep it.'], 'Streamed', true),
    mk('I designed the data model', 'projects', 47, ['first-person', 'no-metric'], [
      "Drop 'I'. Start with the verb: 'Designed the data model…'.",
      'Mention the stack (FastAPI? Postgres?) so keyword filters catch it.',
    ]),
    mk('Analysed 18 months', 'projects', 83, ['tense-mismatch'], ['Good. Keep tense consistent with the rest of the section.'], 'Analysed', true),
  ]
}

function issues(lines: Line[]): Issue[] {
  const ev = (needle: string) => ({ text: lines[find(lines, needle)]?.text ?? needle, line: find(lines, needle) })
  const list: Issue[] = [
    {
      id: 'multi-column-layout',
      category: 'parsing',
      severity: 'critical',
      title: 'Two-column layout scrambles your reading order',
      detail:
        'Many ATSs read straight across the page, so your sidebar and main column get interleaved: your phone number ends up in the middle of your profile, and skills mix with job titles.',
      fix: 'Use a single column. Move contact details into a header line and skills into their own section below experience.',
      evidence: [ev('07700'), ev('Hard-working graduate'), ev('Pandas, NumPy')],
    },
    {
      id: 'nonstandard-headings',
      category: 'sections',
      severity: 'critical',
      title: 'Two section headings an ATS won’t recognise',
      detail: '“WHERE I’VE WORKED” and “TECHNICAL TOOLKIT” are creative, but parsers file sections by matching standard names. Your jobs may not land in the Experience field.',
      fix: 'Rename to “Experience” and “Skills”.',
      evidence: [ev('WHERE I'), ev('TECHNICAL TOOLKIT')],
    },
    {
      id: 'date-format-mixed',
      category: 'experience',
      severity: 'warning',
      title: 'Three different date formats',
      detail: 'You use “Sep 2025”, “06/2024” and “2022”. Inconsistent dates make it harder for an ATS to compute your experience, and year-only dates hide gaps badly.',
      fix: 'Use “Mon YYYY – Mon YYYY” everywhere.',
      evidence: [ev('Sep 2025'), ev('06/2024'), ev('2022 – 2023')],
    },
    {
      id: 'gap-detected',
      category: 'experience',
      severity: 'info',
      title: '12-month gap between Sep 2024 and Sep 2025',
      detail: 'That was your final year of study, which is normal, but an ATS can’t tell. A short note avoids questions.',
      fix: 'Add “Final year, BSc Computer Science” to the timeline, or put education dates next to it.',
    },
    {
      id: 'contact-in-sidebar',
      category: 'contact',
      severity: 'warning',
      title: 'Contact details sit in a sidebar',
      detail: 'Several ATSs only look for contact details at the top of page one. Yours are in a narrow side column, which some parsers skip.',
      fix: 'Put email, phone, city and LinkedIn on one line under your name.',
      evidence: [ev('aisha.rahman@')],
    },
    {
      id: 'phone-format',
      category: 'contact',
      severity: 'info',
      title: 'Phone number has no country code',
      detail: 'Fine for UK roles. For international applications add +44 so autofill parses it correctly.',
      fix: 'Write it as +44 7700 900 123.',
      evidence: [ev('07700')],
    },
    {
      id: 'email-found',
      category: 'contact',
      severity: 'pass',
      title: 'Professional email found',
      detail: 'Your email is readable and professional.',
    },
    {
      id: 'linkedin-found',
      category: 'contact',
      severity: 'pass',
      title: 'LinkedIn URL is plain text',
      detail: 'Parsers can read it, and recruiters can copy it.',
    },
    {
      id: 'weak-bullets',
      category: 'content',
      severity: 'warning',
      title: '5 bullets start weak or say nothing measurable',
      detail: '“Helped the team…”, “Worked on bugs”, “Responsible for…” describe duties, not results. Recruiters skim for verbs and numbers.',
      fix: 'Open with an action verb and end with a number. See the Bullet points page for rewrites.',
      evidence: [ev('Helped the team'), ev('Worked on bugs'), ev('Responsible for')],
    },
    {
      id: 'first-person',
      category: 'content',
      severity: 'warning',
      title: 'First person in your profile and projects',
      detail: 'CV convention is to drop “I”, “my” and “me”. It reads tighter and more confident.',
      fix: 'Rewrite “I am a team player who loves…” as a single sentence starting with your title.',
      evidence: [ev('Hard-working graduate'), ev('I designed')],
    },
    {
      id: 'buzzwords',
      category: 'content',
      severity: 'warning',
      title: 'Buzzwords: “team player”, “synergy”, “hard-working”',
      detail: 'Recruiters ignore these and they take space a keyword could use.',
      fix: 'Replace with evidence: “Led weekly stock counts for a team of 5” already shows teamwork.',
      evidence: [ev('Team player, synergy'), ev('Hard-working')],
    },
    {
      id: 'quantified-ratio',
      category: 'content',
      severity: 'info',
      title: '58% of bullets have a number',
      detail: 'Strong CVs usually land at 60% or more. You are close.',
      fix: 'Add one metric to two more bullets.',
    },
    {
      id: 'summary-length',
      category: 'content',
      severity: 'pass',
      title: 'Profile is a good length',
      detail: 'Three lines is ideal for a graduate CV.',
    },
    {
      id: 'skills-in-sidebar',
      category: 'sections',
      severity: 'info',
      title: 'Skills mix tools with soft traits',
      detail: '“Team player, synergy-driven” sits next to Python and SQL. Keyword matchers weight a clean skills list higher.',
      fix: 'Keep the skills section to tools, languages and platforms.',
      evidence: [ev('Team player, synergy')],
    },
    {
      id: 'sections-present',
      category: 'sections',
      severity: 'pass',
      title: 'Education and experience both present',
      detail: 'The two sections every graduate ATS profile needs.',
    },
    {
      id: 'font-ok',
      category: 'formatting',
      severity: 'pass',
      title: 'Standard, embedded fonts',
      detail: 'Text is selectable and fonts are embedded, so characters map correctly.',
    },
    {
      id: 'bullet-glyphs',
      category: 'formatting',
      severity: 'pass',
      title: 'Bullets use a standard glyph',
      detail: '“•” is read correctly by every ATS we know of.',
    },
    {
      id: 'en-dash-dates',
      category: 'formatting',
      severity: 'info',
      title: 'En dashes in date ranges',
      detail: 'Most modern parsers handle “–”, but a few older ones read it as an unknown character.',
      fix: 'Optional: use a plain hyphen with spaces, “Sep 2025 - Present”.',
      evidence: [ev('Sep 2025')],
    },
    {
      id: 'text-selectable',
      category: 'parsing',
      severity: 'pass',
      title: 'All text is real text, not an image',
      detail: 'Every word on the page is extractable.',
    },
    {
      id: 'no-header-footer',
      category: 'parsing',
      severity: 'pass',
      title: 'Nothing important in headers or footers',
      detail: 'Some ATSs drop header and footer text entirely. Yours is safe.',
    },
    {
      id: 'one-page',
      category: 'formatting',
      severity: 'pass',
      title: 'One page',
      detail: 'Ideal length for a graduate.',
    },
    {
      id: 'email-hyperlink',
      category: 'parsing',
      severity: 'info',
      title: 'Links are plain text',
      detail: 'Recruiters reading the PDF can’t click them. Harmless for an ATS.',
      fix: 'Optional: make LinkedIn and GitHub clickable in your editor before exporting.',
    },
    {
      id: 'reading-ease',
      category: 'content',
      severity: 'pass',
      title: 'Reading ease is fine',
      detail: 'A score of 48 is typical for technical CVs.',
    },
    {
      id: 'tense-mismatch',
      category: 'content',
      severity: 'info',
      title: 'Tense switches inside Projects',
      detail: 'Mixing present and past tense reads as unpolished.',
      fix: 'Use past tense for finished work.',
      evidence: [ev('Analysed 18 months')],
    },
  ]
  return list
}

let LINES_CACHE: Line[] | null = null
function mockLines(): Line[] {
  LINES_CACHE ??= buildLines()
  return LINES_CACHE
}

const MOCK_KEYWORDS: KeywordMatch[] = [
  kw('Python', 'hard', 0.95, true, 4, 3, true, undefined, ['experience', 'skills'], ['Built 14', 'Python, SQL', 'Automated invoice']),
  kw('SQL', 'hard', 0.9, true, 3, 1, true, undefined, ['skills'], ['Python, SQL']),
  kw('Airflow', 'tool', 0.82, true, 2, 1, false, undefined, ['experience'], []),
  kw('ETL', 'hard', 0.75, true, 3, 1, true, undefined, ['education'], ['streaming ETL']),
  kw('AWS', 'tool', 0.72, false, 2, 1, true, 'Amazon Web Services', ['skills'], ['Amazon Web Services']),
  kw('Data Engineer', 'title', 0.8, false, 3, 2, true, undefined, ['contact', 'experience'], ['Junior Data Engineer']),
  kw('Spark', 'tool', 0.66, false, 2, 0, false, undefined, [], []),
  kw('dbt', 'tool', 0.6, false, 1, 1, true, 'DBT', ['skills'], ['Pandas, NumPy, DBT']),
  kw('Data modelling', 'hard', 0.58, false, 1, 1, true, 'data model', ['projects'], ['I designed the data model']),
  kw('Docker', 'tool', 0.5, false, 1, 2, true, undefined, ['skills', 'experience'], ['Docker, Git', 'migrating 3 services']),
  kw("Bachelor's degree", 'degree', 0.5, true, 1, 1, true, 'BSc', ['education'], ['BSc Computer Science']),
  kw('Kubernetes', 'tool', 0.4, false, 1, 0, false, undefined, [], []),
  kw('CI/CD', 'hard', 0.36, false, 1, 0, false, undefined, [], []),
  kw('Stakeholder management', 'soft', 0.35, false, 2, 0, false, undefined, [], []),
  kw('Communication', 'soft', 0.3, false, 2, 0, false, undefined, [], []),
  kw('Git', 'tool', 0.3, false, 1, 1, true, undefined, ['skills'], ['Docker, Git']),
  kw('Tableau', 'tool', 0.28, false, 1, 0, false, undefined, [], []),
  kw('GCP', 'tool', 0.25, false, 1, 0, false, undefined, [], []),
  kw('Healthcare', 'domain', 0.22, false, 2, 0, false, undefined, [], []),
]

function kw(
  term: string,
  kind: KeywordMatch['kind'],
  weight: number,
  required: boolean,
  jdCount: number,
  cvCount: number,
  matched: boolean,
  matchedVia: string | undefined,
  foundIn: SectionKind[],
  needles: string[],
): KeywordMatch {
  const lines = mockLines()
  return {
    term,
    kind,
    weight,
    required,
    jdCount,
    cvCount,
    matched,
    matchedVia,
    foundIn,
    lines: needles.map((n) => find(lines, n)),
  }
}

function buildMatch(jd: string): MatchResult {
  const lower = jd.toLowerCase()
  const mentioned = MOCK_KEYWORDS.filter((k) => lower.includes(k.term.toLowerCase().split(' ')[0] ?? ''))
  const keywords = mentioned.length >= 4 ? mentioned : MOCK_KEYWORDS
  const total = keywords.reduce((s, k) => s + k.weight * (k.required ? 1.5 : 1), 0)
  const got = keywords.filter((k) => k.matched).reduce((s, k) => s + k.weight * (k.required ? 1.5 : 1), 0)
  const score = total > 0 ? Math.round((got / total) * 100) : 0
  const firstLine = jd.split('\n').map((l) => l.trim()).find(Boolean) ?? ''
  const title = firstLine.length > 0 && firstLine.length < 70 ? firstLine : 'Graduate Data Engineer'
  const missingRequired = keywords.filter((k) => k.required && !k.matched)
  return {
    score,
    hardSkillScore: Math.min(100, score + 4),
    softSkillScore: 35,
    job: {
      title,
      company: 'Fenwick Health',
      minYears: 1,
      degree: 'bachelor',
      seniority: 'graduate',
      keywords: keywords.map((k) => ({ term: k.term, kind: k.kind, weight: k.weight, required: k.required, count: k.jdCount })),
    },
    keywords,
    requirements: [
      { id: 'years', label: 'Experience', required: '1+ years', found: '2 yrs 11 mo', status: 'met' },
      { id: 'degree', label: 'Degree', required: "Bachelor's in a STEM subject", found: 'BSc Computer Science', status: 'met' },
      { id: 'title', label: 'Job title', required: 'Data Engineer', found: 'Junior Data Engineer', status: 'partial' },
      { id: 'location', label: 'Location', required: 'Leeds (hybrid)', found: 'Manchester, UK', status: 'unknown' },
    ],
    titleMatch: true,
    issues: missingRequired.map((k) => ({
      id: `missing-${k.term.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      category: 'keywords' as const,
      severity: 'critical' as const,
      title: `Required keyword missing: ${k.term}`,
      detail: `The job ad lists ${k.term} as a requirement ${k.jdCount}× and your CV never mentions it. Keyword filters rank you lower or drop you.`,
      fix: `If you have used ${k.term}, add it to a bullet that shows how, and to your skills list.`,
    })),
  }
}

export function mockAnalyze(fileName = 'aisha-rahman-cv.pdf', jobDescription?: string): Report {
  const lines = mockLines()
  const atsText = [...lines].sort((a, b) => a.atsOrder - b.atsOrder).map((l) => l.text).join('\n')
  const visualText = lines.map((l) => l.text).join('\n')
  const doc: ExtractedDocument = {
    fileName,
    fileKind: fileName.toLowerCase().endsWith('.docx') ? 'docx' : 'pdf',
    fileSize: 84_213,
    pages: [{ index: 0, width: PAGE_W, height: PAGE_H }],
    atsText,
    visualText,
    lines,
    runs: [],
    links: [
      { url: 'https://linkedin.com/in/aisha-rahman', text: 'linkedin.com/in/aisha-rahman', page: 0 },
      { url: 'https://github.com/aisharahman', text: 'github.com/aisharahman', page: 0 },
    ],
    fonts: [
      { name: 'ABCDEF+Lato-Bold', family: 'Lato', runs: 38 },
      { name: 'ABCDEF+Lato-Regular', family: 'Lato', runs: 112 },
    ],
    layout: {
      columns: 2,
      columnsPerPage: [2],
      hasTables: false,
      headerFooterText: [],
      imageCount: 0,
      textInImagesSuspected: false,
      unusualCharacters: [],
    },
    metadata: { title: 'CV', author: 'Aisha Rahman', creator: 'Canva', producer: 'Canva', pageCount: 1 },
    warnings: [],
  }

  const match = jobDescription && jobDescription.trim().length > 0 ? buildMatch(jobDescription) : undefined
  const allIssues = [...(match?.issues ?? []), ...issues(lines)]
  const order = { critical: 0, warning: 1, info: 2, pass: 3 } as const
  allIssues.sort((a, b) => order[a.severity] - order[b.severity])

  const parts = { parsing: 52, formatting: 84, sections: 61, content: 66 }
  const overallBase = parts.parsing * 0.3 + parts.formatting * 0.15 + parts.sections * 0.2 + parts.content * 0.35
  const overall = match ? Math.round(overallBase * 0.7 + match.score * 0.3) : Math.round(overallBase)

  const autofill: AutofillField[] = [
    { key: 'firstName', label: 'First name', value: 'Aisha', confidence: 0.96, line: 0 },
    { key: 'lastName', label: 'Last name', value: 'Rahman', confidence: 0.96, line: 0 },
    { key: 'email', label: 'Email', value: 'aisha.rahman@example.com', confidence: 0.99, line: find(lines, '@example') },
    { key: 'phone', label: 'Phone', value: '07700 900 123', confidence: 0.62, line: find(lines, '07700') },
    { key: 'location', label: 'Location', value: 'Manchester, UK', confidence: 0.55, line: find(lines, 'Manchester, UK') },
    { key: 'linkedin', label: 'LinkedIn', value: 'linkedin.com/in/aisha-rahman', confidence: 0.92, line: find(lines, 'linkedin.com') },
    { key: 'website', label: 'Website / portfolio', value: null, confidence: 0 },
    { key: 'currentTitle', label: 'Current job title', value: 'Junior Data Engineer', confidence: 0.58, line: find(lines, 'Junior Data Engineer —') },
    { key: 'currentCompany', label: 'Current company', value: null, confidence: 0 },
    { key: 'school', label: 'School / university', value: 'University of Manchester', confidence: 0.88, line: find(lines, 'University of Manchester') },
    { key: 'degree', label: 'Degree', value: 'BSc Computer Science', confidence: 0.84, line: find(lines, 'BSc Computer') },
    { key: 'graduationDate', label: 'Graduation date', value: '2025', confidence: 0.41, line: find(lines, '2022 – 2025') },
  ]

  const b = bullets(lines)
  return {
    doc,
    score: { overall, ...parts, match: match?.score },
    issues: allIssues,
    sections: buildSections(lines),
    contact: {
      name: 'Aisha Rahman',
      email: 'aisha.rahman@example.com',
      phone: '07700 900 123',
      location: 'Manchester, UK',
      linkedin: 'linkedin.com/in/aisha-rahman',
      github: 'github.com/aisharahman',
    },
    autofill,
    experience: {
      positions: [
        {
          title: 'Junior Data Engineer',
          company: 'Brightpath Analytics',
          start: { year: 2025, month: 9, monthKnown: true },
          current: true,
          months: 15,
          dateText: 'Sep 2025 – Present',
          line: find(lines, 'Sep 2025'),
        },
        {
          title: 'Software Engineering Intern',
          company: 'Northwind Labs',
          start: { year: 2024, month: 6, monthKnown: true },
          end: { year: 2024, month: 9, monthKnown: true },
          current: false,
          months: 4,
          dateText: '06/2024 – 09/2024',
          line: find(lines, '06/2024'),
        },
        {
          title: 'Bookseller (part-time)',
          company: 'Harbour Street Books',
          start: { year: 2022, month: 1, monthKnown: false },
          end: { year: 2023, month: 1, monthKnown: false },
          current: false,
          months: 13,
          dateText: '2022 – 2023',
          line: find(lines, '2022 – 2023'),
        },
      ],
      totalMonths: 32,
      gaps: [
        { from: { year: 2023, month: 2, monthKnown: false }, to: { year: 2024, month: 5, monthKnown: true }, months: 16 },
        { from: { year: 2024, month: 10, monthKnown: true }, to: { year: 2025, month: 8, monthKnown: true }, months: 11 },
      ],
      dateFormats: ['Sep 2025', '06/2024', '2022'],
    },
    bullets: b,
    stats: {
      wordCount: 386,
      pageCount: 1,
      bulletCount: b.length,
      quantifiedRatio: b.filter((x) => x.hasMetric).length / b.length,
      verbs: [
        { verb: 'Built', count: 1 },
        { verb: 'Cut', count: 1 },
        { verb: 'Automated', count: 1 },
        { verb: 'Led', count: 1 },
        { verb: 'Streamed', count: 1 },
        { verb: 'Analysed', count: 1 },
        { verb: 'Helped', count: 1 },
      ],
      buzzwords: [
        { term: 'team player', count: 2 },
        { term: 'hard-working', count: 1 },
        { term: 'synergy', count: 1 },
        { term: 'fast-paced environment', count: 1 },
      ],
      readingEase: 48,
    },
    skim: [
      { line: 0, weight: 1, role: 'name' },
      { line: 1, weight: 0.8, role: 'headline' },
      { line: find(lines, 'Junior Data Engineer —'), weight: 0.85, role: 'current-title' },
      { line: find(lines, 'Sep 2025'), weight: 0.5, role: 'dates' },
      { line: find(lines, 'Software Engineering Intern'), weight: 0.6, role: 'company' },
      { line: find(lines, 'PROFILE'), weight: 0.45, role: 'heading' },
      { line: find(lines, 'Built 14'), weight: 0.55, role: 'bullet' },
      { line: find(lines, 'BSc Computer'), weight: 0.6, role: 'school' },
      { line: find(lines, 'University of Manchester'), weight: 0.5, role: 'school' },
      { line: find(lines, 'TECHNICAL TOOLKIT'), weight: 0.35, role: 'heading' },
      { line: find(lines, 'Bookseller'), weight: 0.3, role: 'company' },
    ],
    match,
    createdAt: new Date().toISOString(),
  }
}

export { SAMPLE_JOB_AD } from '../lib/samples'
