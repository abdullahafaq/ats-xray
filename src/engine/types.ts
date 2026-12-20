/**
 * ATS X-Ray engine contracts.
 *
 * Every module in `src/engine` and every component in `src/ui` builds against
 * these types. The engine is pure and synchronous after extraction: it never
 * touches the network, the DOM or storage. That is what lets the whole app run
 * offline with zero uploads.
 */

/* ------------------------------------------------------------------------ */
/* Extraction                                                                */
/* ------------------------------------------------------------------------ */

export type FileKind = 'pdf' | 'docx'

export interface PageInfo {
  /** 0-based page index. */
  index: number
  /** Page size in PDF points (1/72 inch). DOCX pages use A4/Letter estimates. */
  width: number
  height: number
}

/** A single run of text with its position on the page (PDF points, origin top-left). */
export interface TextRun {
  text: string
  page: number
  x: number
  y: number
  width: number
  height: number
  fontName: string
  fontSize: number
  bold: boolean
  italic: boolean
}

/** A visual line of text, built by joining runs that share a baseline. */
export interface Line {
  /** Position of this line in human (visual) reading order across the whole document. */
  index: number
  text: string
  page: number
  x: number
  y: number
  width: number
  height: number
  fontSize: number
  bold: boolean
  /** 0-based column on its page (0 for single-column layouts). */
  column: number
  /** Line begins with a bullet glyph or list marker (•, ▪, -, *, ►, 1., …). The glyph is kept in `text`. */
  bullet: boolean
  /** Position of this line's first character in the naive ATS stream order (see ExtractedDocument.atsText). */
  atsOrder: number
}

export interface LinkInfo {
  url: string
  /** Visible anchor text, when it can be recovered. */
  text?: string
  page: number
}

export interface FontUsage {
  name: string
  /** Human family name with subset prefixes stripped (e.g. "ABCDEF+Calibri-Bold" -> "Calibri"). */
  family: string
  runs: number
}

export interface LayoutInfo {
  /** Max number of text columns detected on any page. */
  columns: number
  columnsPerPage: number[]
  /** Table-like grid structures detected (DOCX <w:tbl>, or aligned cell grids in PDFs). */
  hasTables: boolean
  /** Text found inside page headers/footers (DOCX) or repeated top/bottom bands (PDF). Many ATSs drop this. */
  headerFooterText: string[]
  imageCount: number
  /** True when a page has images but little or no extractable text, i.e. likely a scan or text-as-image. */
  textInImagesSuspected: boolean
  /** Characters that commonly break ATS parsers (private-use glyphs, icon fonts, ligatures). */
  unusualCharacters: string[]
}

export interface DocMetadata {
  title?: string
  author?: string
  creator?: string
  producer?: string
  pageCount: number
}

export interface ExtractedDocument {
  fileName: string
  fileKind: FileKind
  fileSize: number
  pages: PageInfo[]
  /**
   * Text in the raw content-stream order: what a simple ATS parser reads.
   * Multi-column or table layouts come out scrambled here, which is the point.
   */
  atsText: string
  /** Text in human (visual) reading order, columns read top-to-bottom one at a time. */
  visualText: string
  /** Lines in visual reading order. `lines[i].index === i`. */
  lines: Line[]
  runs: TextRun[]
  links: LinkInfo[]
  fonts: FontUsage[]
  layout: LayoutInfo
  metadata: DocMetadata
  /** Non-fatal extraction problems worth showing the user. */
  warnings: string[]
}

/* ------------------------------------------------------------------------ */
/* Findings                                                                  */
/* ------------------------------------------------------------------------ */

export type Severity = 'critical' | 'warning' | 'info' | 'pass'

export type IssueCategory =
  | 'parsing'
  | 'formatting'
  | 'sections'
  | 'contact'
  | 'content'
  | 'experience'
  | 'keywords'

export interface Evidence {
  text: string
  /** Index into ExtractedDocument.lines, so the UI can highlight the line on the page. */
  line?: number
}

export interface Issue {
  /** Stable kebab-case id, e.g. "multi-column-layout". Unique within a report. */
  id: string
  category: IssueCategory
  severity: Severity
  title: string
  /** Plain-English explanation of why this matters to an ATS or a recruiter. */
  detail: string
  /** Concrete fix the user can apply. */
  fix?: string
  evidence?: Evidence[]
}

/* ------------------------------------------------------------------------ */
/* Structure: sections, contact, experience                                  */
/* ------------------------------------------------------------------------ */

export type SectionKind =
  | 'contact'
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'certifications'
  | 'awards'
  | 'publications'
  | 'volunteering'
  | 'languages'
  | 'interests'
  | 'references'
  | 'other'

export interface Section {
  kind: SectionKind
  /** Heading exactly as written ("" for the implicit contact block at the top). */
  heading: string
  /** True when the heading is a standard name an ATS will recognise. */
  standardHeading: boolean
  /** Inclusive line range in ExtractedDocument.lines. */
  startLine: number
  endLine: number
  text: string
}

export interface ContactInfo {
  name?: string
  email?: string
  phone?: string
  location?: string
  linkedin?: string
  github?: string
  website?: string
}

/** One field of a simulated Workday/Greenhouse-style application form, as an ATS would auto-fill it. */
export interface AutofillField {
  key:
    | 'firstName'
    | 'lastName'
    | 'email'
    | 'phone'
    | 'location'
    | 'linkedin'
    | 'website'
    | 'currentTitle'
    | 'currentCompany'
    | 'school'
    | 'degree'
    | 'graduationDate'
  label: string
  value: string | null
  /** 0..1 confidence that the value is right. */
  confidence: number
  /** Line the value came from. */
  line?: number
}

export interface YearMonth {
  year: number
  /** 1..12. Missing month in the CV defaults to 1 and sets `monthKnown` false. */
  month: number
  monthKnown: boolean
}

export interface Position {
  title?: string
  company?: string
  start?: YearMonth
  /** Undefined when current ("Present", "Now", "Current"). */
  end?: YearMonth
  current: boolean
  months: number
  /** Raw date text as written in the CV. */
  dateText: string
  line: number
}

export interface Gap {
  from: YearMonth
  to: YearMonth
  months: number
}

export interface ExperienceSummary {
  positions: Position[]
  /** Total months of experience with overlapping positions merged. */
  totalMonths: number
  gaps: Gap[]
  /** Distinct date formats seen, e.g. ["Jan 2023", "01/2023", "2023"]. More than one is inconsistent. */
  dateFormats: string[]
}

/* ------------------------------------------------------------------------ */
/* Content quality                                                           */
/* ------------------------------------------------------------------------ */

export type BulletFlag =
  | 'weak-opener'
  | 'no-metric'
  | 'too-long'
  | 'too-short'
  | 'first-person'
  | 'passive-voice'
  | 'buzzword'
  | 'filler'
  | 'repeated-verb'
  | 'tense-mismatch'

export interface BulletAnalysis {
  /** Full bullet text with wrapped continuation lines joined. */
  text: string
  /** First line of the bullet in ExtractedDocument.lines. */
  line: number
  section: SectionKind
  /** First word if it is an action verb, else undefined. */
  verb?: string
  hasMetric: boolean
  wordCount: number
  flags: BulletFlag[]
  /** 0..100 quality score for this bullet. */
  score: number
  /** Short, concrete, non-AI rewrite hints, e.g. "Swap 'Helped with' for a verb like Led, Built or Delivered". */
  tips: string[]
}

export interface ContentStats {
  wordCount: number
  pageCount: number
  bulletCount: number
  /** 0..1 share of bullets with a number, %, £/$ or other metric. */
  quantifiedRatio: number
  /** Action verbs used to open bullets, with counts, most used first. */
  verbs: { verb: string; count: number }[]
  buzzwords: { term: string; count: number }[]
  /** Flesch reading ease of the prose (0..100, higher is easier). */
  readingEase: number
}

/* ------------------------------------------------------------------------ */
/* Job match                                                                 */
/* ------------------------------------------------------------------------ */

export type KeywordKind = 'hard' | 'tool' | 'soft' | 'certification' | 'degree' | 'title' | 'domain'

export interface KeywordMatch {
  /** Canonical name, e.g. "JavaScript". */
  term: string
  kind: KeywordKind
  /** Relative importance 0..1 derived from JD frequency, position and "required" wording. */
  weight: number
  required: boolean
  jdCount: number
  cvCount: number
  matched: boolean
  /** The alias the CV actually used when it differs from the JD wording, e.g. JD says "JS", CV says "JavaScript". */
  matchedVia?: string
  /** Where in the CV it appears. */
  foundIn: SectionKind[]
  /** Lines in the CV that mention it. */
  lines: number[]
}

export type DegreeLevel = 'none' | 'associate' | 'bachelor' | 'master' | 'phd'

export interface RequirementCheck {
  id: string
  label: string
  /** What the JD asks for, e.g. "3+ years". */
  required: string
  /** What the CV shows, e.g. "1 yr 8 mo". */
  found: string
  status: 'met' | 'partial' | 'missing' | 'unknown'
}

export interface JobProfile {
  title?: string
  company?: string
  minYears?: number
  degree?: DegreeLevel
  seniority?: 'intern' | 'graduate' | 'junior' | 'mid' | 'senior' | 'lead'
  keywords: { term: string; kind: KeywordKind; weight: number; required: boolean; count: number }[]
}

export interface MatchResult {
  /** 0..100 overall match. */
  score: number
  hardSkillScore: number
  softSkillScore: number
  job: JobProfile
  keywords: KeywordMatch[]
  requirements: RequirementCheck[]
  /** Title match: does the CV mention the JD job title (or a close variant)? */
  titleMatch: boolean
  issues: Issue[]
}

/* ------------------------------------------------------------------------ */
/* Report                                                                    */
/* ------------------------------------------------------------------------ */

export interface ScoreBreakdown {
  /** 0..100. Weighted blend of the parts below (match included only when a JD is given). */
  overall: number
  parsing: number
  formatting: number
  sections: number
  content: number
  match?: number
}

/** What a recruiter's eye lands on in a ~6 second skim. */
export interface SkimZone {
  line: number
  /** 0..1 attention weight. */
  weight: number
  /** e.g. "name", "current-title", "company", "school", "heading". */
  role: string
}

export interface Report {
  doc: ExtractedDocument
  score: ScoreBreakdown
  /** All issues, most severe first. */
  issues: Issue[]
  sections: Section[]
  contact: ContactInfo
  autofill: AutofillField[]
  experience: ExperienceSummary
  bullets: BulletAnalysis[]
  stats: ContentStats
  skim: SkimZone[]
  match?: MatchResult
  /** ISO timestamp. */
  createdAt: string
}
