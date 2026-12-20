/**
 * Parsing and formatting checks that need nothing but the extracted document.
 * Every check emits either a problem or a `pass`, so the UI can show a checklist.
 */
import type { Evidence, ExtractedDocument, Issue } from '../types'
import { TEXT_BOX_WARNING_PREFIX } from './docx'
import { describeCharacter } from './text'

const MIN_BODY_PT = 9
const MAX_FONT_FAMILIES = 3
const MAX_PAGES = 2
const MAX_FILE_BYTES = 2 * 1024 * 1024
/** Anchor text that hides the real URL from a text-only parser. */
const VAGUE_ANCHOR = /^(linkedin|github|portfolio|website|my website|link|here|click here|profile|gitlab|behance|dribbble)$/i

/**
 * Share of visually adjacent line pairs that a stream-order reader visits out of order.
 * 0 = reads exactly like a human, ~0.5 = badly scrambled.
 */
export function readingDisorder(doc: ExtractedDocument): { ratio: number; jumps: number[] } {
  const jumps: number[] = []
  for (let i = 1; i < doc.lines.length; i++) {
    const prev = doc.lines[i - 1]
    const cur = doc.lines[i]
    if (prev && cur && cur.atsOrder < prev.atsOrder) jumps.push(i)
  }
  return { ratio: doc.lines.length > 1 ? jumps.length / (doc.lines.length - 1) : 0, jumps }
}

function evidence(doc: ExtractedDocument, lineIndices: number[], max = 4): Evidence[] {
  return lineIndices.slice(0, max).flatMap((i) => {
    const line = doc.lines[i]
    return line ? [{ text: line.text, line: i }] : []
  })
}

function check(
  ok: boolean,
  pass: Pick<Issue, 'id' | 'category' | 'title' | 'detail'>,
  fail: () => Omit<Issue, 'id' | 'category'>,
): Issue {
  return ok ? { ...pass, severity: 'pass' } : { id: pass.id, category: pass.category, ...fail() }
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 0
}

export function extractionIssues(doc: ExtractedDocument): Issue[] {
  const issues: Issue[] = []
  const { layout, lines } = doc
  const textChars = doc.visualText.replace(/\s/g, '').length

  // Text layer
  issues.push(
    check(
      !layout.textInImagesSuspected && textChars > 200,
      { id: 'text-layer', category: 'parsing', title: 'Text is selectable', detail: 'An ATS can read the words in your file.' },
      () => ({
        severity: 'critical',
        title: textChars === 0 ? 'No readable text: this looks like a scan or an image' : 'Some of your CV is an image, not text',
        detail:
          'An ATS reads text, not pictures. Anything inside an image or a scanned page is invisible to it, so your CV can reach a recruiter as a blank page.',
        fix: 'Export the CV straight from Word, Google Docs or your CV builder using "Save as PDF", instead of scanning, screenshotting or exporting as an image.',
      }),
    ),
  )

  // Reading order / columns
  const disorder = readingDisorder(doc)
  const multi = layout.columns > 1
  issues.push(
    check(
      !multi,
      { id: 'reading-order', category: 'parsing', title: 'Single-column layout', detail: 'Every ATS reads your CV in the same order a person does.' },
      () => {
        const scrambled = disorder.ratio > 0.04
        return {
          severity: scrambled ? 'critical' : 'warning',
          title: scrambled ? `${layout.columns}-column layout scrambles your reading order` : `${layout.columns}-column layout is risky`,
          detail: scrambled
            ? `The text inside your file is stored out of order: a simple ATS jumps around ${disorder.jumps.length} times while reading it, so skills, dates and job titles can end up glued to the wrong sections.`
            : 'Your columns are stored in a sensible order, but many ATSs read straight across the page, line by line, which mixes the sidebar into your main content.',
          fix: 'Use a single-column layout. Put contact details at the top and skills in their own section instead of a sidebar.',
          evidence: evidence(doc, disorder.jumps),
        }
      },
    ),
  )

  // Tables
  issues.push(
    check(
      !layout.hasTables,
      { id: 'tables', category: 'formatting', title: 'No tables', detail: 'Content is plain paragraphs and lists, which every ATS handles.' },
      () => ({
        severity: 'warning',
        title: 'Your CV uses a table',
        detail: 'Many ATSs read tables cell by cell, row by row, which mixes up dates, job titles and descriptions.',
        fix: 'Replace the table with plain lines, using tab stops or right-aligned dates for layout.',
      }),
    ),
  )

  // Text boxes (DOCX)
  const textBoxWarning = doc.warnings.find((w) => w.startsWith(TEXT_BOX_WARNING_PREFIX))
  issues.push(
    check(
      !textBoxWarning,
      { id: 'text-boxes', category: 'formatting', title: 'No text boxes', detail: 'All of your text sits in the main body of the document.' },
      () => ({
        severity: 'critical',
        title: 'Text inside text boxes',
        detail: 'Many ATSs skip text boxes entirely, so whatever is inside them never reaches the recruiter.',
        fix: 'Move the content out of text boxes into normal paragraphs.',
      }),
    ),
  )

  // Header / footer
  const hf = layout.headerFooterText.filter((t) => !/^(page\s*)?\d+(\s*(of|\/)\s*\d+)?$/i.test(t.trim()))
  issues.push(
    check(
      hf.length === 0,
      { id: 'header-footer', category: 'formatting', title: 'Nothing important in headers or footers', detail: 'Headers and footers are empty or only hold page numbers.' },
      () => ({
        severity: 'warning',
        title: 'Text in the page header or footer',
        detail: 'Some ATSs ignore headers and footers completely. If your name or contact details live there, they can be lost.',
        fix: 'Move anything important from the header or footer into the main body at the top of page one.',
        evidence: hf.slice(0, 4).map((text) => ({ text })),
      }),
    ),
  )

  // Unusual characters / icon fonts
  const iconFonts = doc.fonts.filter((f) => /awesome|icon|symbol|wingding|dingbat|material/i.test(f.name))
  issues.push(
    check(
      layout.unusualCharacters.length === 0 && iconFonts.length === 0,
      { id: 'characters', category: 'parsing', title: 'Clean characters', detail: 'No icon glyphs or odd symbols that turn into gibberish.' },
      () => ({
        severity: 'warning',
        title: 'Icons or special characters that become gibberish',
        detail: `Icon fonts and special glyphs (${layout.unusualCharacters.slice(0, 5).map(describeCharacter).join(', ') || iconFonts.map((f) => f.family).join(', ')}) often come out as boxes or random letters, sometimes right next to your phone number or email.`,
        fix: 'Replace icons with plain words ("Email:", "Phone:") and use standard bullets (•).',
      }),
    ),
  )

  // Images
  issues.push(
    check(
      layout.imageCount === 0,
      { id: 'images', category: 'formatting', title: 'No images or graphics', detail: 'No photos, logos or skill bars that an ATS can’t read.' },
      () => ({
        severity: 'info',
        title: `${layout.imageCount} image${layout.imageCount === 1 ? '' : 's'} or graphic${layout.imageCount === 1 ? '' : 's'}`,
        detail: 'An ATS ignores images. Skill bars, star ratings and logos carry no information for it, and in the UK and US a photo is usually unnecessary.',
        fix: 'Swap skill bars for plain text like "Python (advanced)" and drop the photo unless the role asks for one.',
      }),
    ),
  )

  // Fonts
  const families = new Set(doc.fonts.filter((f) => !iconFonts.includes(f)).map((f) => f.family))
  issues.push(
    check(
      families.size <= MAX_FONT_FAMILIES,
      { id: 'font-count', category: 'formatting', title: 'Consistent fonts', detail: `${families.size || 1} font famil${families.size === 1 ? 'y' : 'ies'}: clean and consistent.` },
      () => ({
        severity: 'info',
        title: `${families.size} different fonts`,
        detail: `Your CV mixes ${[...families].slice(0, 5).join(', ')}. More than two or three fonts looks messy to a recruiter.`,
        fix: 'Pick one font for everything (Calibri, Arial, Garamond, Inter) and use size and bold for hierarchy.',
      }),
    ),
  )

  // Font size
  if (doc.fileKind === 'pdf' && lines.length > 0) {
    const body = median(lines.map((l) => l.fontSize))
    const tiny = lines.filter((l) => l.fontSize > 0 && l.fontSize < MIN_BODY_PT - 0.5).map((l) => l.index)
    issues.push(
      check(
        body >= MIN_BODY_PT && tiny.length <= Math.max(2, lines.length * 0.1),
        { id: 'font-size', category: 'formatting', title: 'Readable text size', detail: `Body text is about ${body.toFixed(1)}pt.` },
        () => ({
          severity: 'warning',
          title: 'Text is too small',
          detail: `${tiny.length} lines are under ${MIN_BODY_PT}pt. Small text is hard for recruiters to read and is a sign you’re squeezing too much onto the page.`,
          fix: 'Keep body text at 10–12pt. Cut content instead of shrinking it.',
          evidence: evidence(doc, tiny),
        }),
      ),
    )
  }

  // Length
  issues.push(
    check(
      doc.metadata.pageCount <= MAX_PAGES,
      { id: 'page-count', category: 'formatting', title: `${doc.metadata.pageCount} page${doc.metadata.pageCount === 1 ? '' : 's'}`, detail: 'A good length for a student or graduate CV.' },
      () => ({
        severity: 'warning',
        title: `${doc.metadata.pageCount} pages is too long`,
        detail: 'For students and graduates, recruiters expect one page (US) or up to two (UK). Extra pages usually get skimmed or skipped.',
        fix: 'Cut older or less relevant items and merge similar bullets until it fits on two pages at most.',
      }),
    ),
  )

  // Hidden hyperlinks
  const hidden = doc.links.filter((l) => l.text && VAGUE_ANCHOR.test(l.text.trim()))
  issues.push(
    check(
      hidden.length === 0,
      { id: 'hidden-links', category: 'parsing', title: 'Links are written out', detail: 'Any links are visible as text, so an ATS can read them.' },
      () => ({
        severity: 'warning',
        title: 'Links hidden behind words',
        detail: `Your CV says "${hidden[0]?.text}" but the actual address is only inside the link. An ATS reads the text, not the link, so it never sees your profile URL.`,
        fix: 'Write the address out in full, e.g. linkedin.com/in/your-name.',
        evidence: hidden.slice(0, 4).map((l) => ({ text: `${l.text} → ${l.url}` })),
      }),
    ),
  )

  // File name
  const base = doc.fileName.replace(/\.[^.]+$/, '')
  const messy = /final|copy|draft|new|v\d|\(\d+\)|untitled|document\d*|^cv$|^resume$/i.test(base) || /\s{2,}|_{2,}/.test(base)
  issues.push(
    check(
      !messy,
      { id: 'file-name', category: 'formatting', title: 'Professional file name', detail: `"${doc.fileName}" is clear and easy to find.` },
      () => ({
        severity: 'info',
        title: 'File name looks like a draft',
        detail: `Recruiters see "${doc.fileName}". Names with "final", "copy" or version numbers look unpolished and are hard to find later.`,
        fix: `Rename it to Firstname-Lastname-CV.${doc.fileKind}.`,
      }),
    ),
  )

  // File size
  issues.push(
    check(
      doc.fileSize <= MAX_FILE_BYTES,
      { id: 'file-size', category: 'formatting', title: 'Small file size', detail: 'Uploads quickly to any application portal.' },
      () => ({
        severity: 'info',
        title: 'Large file',
        detail: `The file is ${(doc.fileSize / 1024 / 1024).toFixed(1)} MB. Some portals reject files over 2 MB, and size usually comes from images.`,
        fix: 'Remove images or export with "Optimise for size" / "Minimum size".',
      }),
    ),
  )

  return issues
}
