/** Issues about sections, contact details, experience dates and writing quality. */
import type { BulletAnalysis, BulletFlag, ContactInfo, ContentStats, Evidence, ExperienceSummary, ExtractedDocument, Issue, Section } from '../types'
import { formatDuration, formatYearMonth } from './dates'
import type { LocatedContact } from './contact'
import { suggestedHeading } from './headings'

export interface ContentIssueInput {
  doc: ExtractedDocument
  sections: Section[]
  contact: ContactInfo
  experience: ExperienceSummary
  bullets: BulletAnalysis[]
  stats: ContentStats
  located?: LocatedContact
}

function ev(doc: ExtractedDocument, lines: number[], max = 5): Evidence[] {
  return lines.slice(0, max).flatMap((i) => (doc.lines[i] ? [{ text: doc.lines[i]!.text, line: i }] : []))
}

const pass = (id: string, category: Issue['category'], title: string, detail: string): Issue => ({ id, category, severity: 'pass', title, detail })

function flagged(bullets: BulletAnalysis[], flag: BulletFlag): BulletAnalysis[] {
  return bullets.filter((b) => b.flags.includes(flag))
}

export function contentIssues(input: ContentIssueInput): Issue[] {
  const { doc, sections, contact, experience, bullets, stats, located } = input
  const out: Issue[] = []
  const kinds = new Set(sections.map((s) => s.kind))

  // ---- Sections ----
  const core: [Section['kind'], Issue['severity']][] = [['experience', 'warning'], ['education', 'critical'], ['skills', 'warning']]
  for (const [kind, severity] of core) {
    const name = suggestedHeading(kind)
    out.push(
      kinds.has(kind)
        ? pass(`section-${kind}`, 'sections', `"${name}" section found`, 'An ATS can file this information in the right place.')
        : {
            id: `section-${kind}`,
            category: 'sections',
            severity: kind === 'experience' && kinds.has('projects') ? 'info' : severity,
            title: `No "${name}" section found`,
            detail: `ATSs sort your CV into fields by looking for standard headings. Without a clear "${name}" heading, that information may not be picked up at all.`,
            fix: `Add a heading that says exactly "${name}".`,
          },
    )
  }
  const odd = sections.filter((s) => s.heading && !s.standardHeading)
  out.push(
    odd.length === 0
      ? pass('heading-names', 'sections', 'Standard section headings', 'Every heading uses a name an ATS recognises.')
      : {
          id: 'heading-names',
          category: 'sections',
          severity: 'warning',
          title: `${odd.length} creative heading${odd.length === 1 ? '' : 's'} an ATS may not recognise`,
          detail: `Headings like ${odd.slice(0, 3).map((s) => `"${s.heading}"`).join(', ')} read well to people, but parsers look for standard names, so the content underneath can be misfiled or skipped.`,
          fix: odd.slice(0, 4).map((s) => `"${s.heading}" → "${suggestedHeading(s.kind === 'other' ? 'skills' : s.kind)}"`).join(', '),
          evidence: ev(doc, odd.map((s) => s.startLine)),
        },
  )

  // ---- Contact ----
  out.push(
    contact.email
      ? located?.sources.email === 'header'
        ? { id: 'contact-email', category: 'contact', severity: 'critical', title: 'Email is only in the page header', detail: 'Many ATSs ignore headers and footers, so your email may never reach the application.', fix: 'Put your email in the main body, right under your name.' }
        : pass('contact-email', 'contact', 'Email found', contact.email)
      : { id: 'contact-email', category: 'contact', severity: 'critical', title: 'No email address found', detail: 'Without an email the recruiter has no easy way to reach you, and the application form stays blank.', fix: 'Add a professional email at the top, e.g. firstname.lastname@gmail.com.' },
  )
  out.push(
    contact.phone
      ? pass('contact-phone', 'contact', 'Phone number found', contact.phone)
      : { id: 'contact-phone', category: 'contact', severity: 'warning', title: 'No phone number found', detail: 'Recruiters often call to arrange interviews. Many forms make phone mandatory.', fix: 'Add your mobile number with the country code, e.g. +44 7700 900123.' },
  )
  out.push(
    contact.linkedin
      ? located?.sources.linkedin === 'link'
        ? { id: 'contact-linkedin', category: 'contact', severity: 'info', title: 'LinkedIn URL is hidden in a link', detail: 'Your LinkedIn address is only stored inside a hyperlink, so a text-only ATS never sees it.', fix: `Write it out: ${contact.linkedin.replace(/^https?:\/\/(www\.)?/, '')}` }
        : pass('contact-linkedin', 'contact', 'LinkedIn profile found', contact.linkedin)
      : { id: 'contact-linkedin', category: 'contact', severity: 'info', title: 'No LinkedIn profile', detail: 'Most recruiters check LinkedIn. A profile link makes that one click.', fix: 'Add linkedin.com/in/your-name next to your email.' },
  )
  if (contact.email && /\d{3,}|xx|69|420|lol|baby|princess|gamer|_{2,}/i.test(contact.email.split('@')[0] ?? '')) {
    out.push({ id: 'contact-email-style', category: 'contact', severity: 'info', title: 'Email could look more professional', detail: `"${contact.email}" may look casual to a recruiter.`, fix: 'Use a plain name-based address for applications.' })
  }
  if (!contact.name) {
    out.push({ id: 'contact-name', category: 'contact', severity: 'warning', title: 'Couldn’t find your name', detail: 'The ATS couldn’t tell which line is your name, so the form’s name fields stay empty.', fix: 'Put your full name alone on the first line, in the largest text on the page.' })
  }

  // ---- Experience ----
  if (experience.positions.length > 0) {
    const undated = experience.positions.filter((p) => !p.start)
    if (undated.length) {
      out.push({ id: 'experience-dates-missing', category: 'experience', severity: 'warning', title: 'Roles without dates', detail: 'ATSs calculate your experience from dates. Undated roles count as zero.', fix: 'Add a start and end month to every role, e.g. "Jun 2024 – Aug 2024".', evidence: ev(doc, undated.map((p) => p.line)) })
    }
    out.push(
      experience.dateFormats.length <= 1
        ? pass('date-format', 'experience', 'Consistent date format', experience.dateFormats[0] ? `Every date looks like "${experience.dateFormats[0]}".` : 'Dates are consistent.')
        : { id: 'date-format', category: 'experience', severity: 'info', title: 'Mixed date formats', detail: `Your CV mixes ${experience.dateFormats.map((f) => `"${f}"`).join(', ')}. Some parsers misread less common formats, and it looks inconsistent to a person.`, fix: 'Pick one format, like "Jan 2024 – Jun 2024", and use it everywhere.' },
    )
    for (const [i, gap] of experience.gaps.entries()) {
      out.push({
        id: `experience-gap-${i}`,
        category: 'experience',
        severity: 'info',
        title: `${formatDuration(gap.months)} gap: ${formatYearMonth(gap.from)} – ${formatYearMonth(gap.to)}`,
        detail: 'Gaps are normal, especially around study, but some ATSs flag them automatically and recruiters wonder about them.',
        fix: 'If there’s a reason (exams, travel, a course, caring, a project), add a one-line entry for it.',
      })
    }
  }

  // ---- Writing quality ----
  if (bullets.length > 0) {
    const pct = Math.round(stats.quantifiedRatio * 100)
    const noMetric = flagged(bullets, 'no-metric')
    out.push(
      stats.quantifiedRatio >= 0.4
        ? pass('quantified', 'content', `${pct}% of bullets have numbers`, 'Numbers make impact concrete. Nice.')
        : { id: 'quantified', category: 'content', severity: 'warning', title: `Only ${pct}% of bullets have a number`, detail: 'Recruiters skim for results. "Improved the process" says little; "cut processing time by 30%" sticks. Aim for at least 40%.', fix: 'Add a number to your best bullets: how many people, how much time or money, what percentage, how often.', evidence: ev(doc, noMetric.map((b) => b.line)) },
    )
    const bulletRules: [BulletFlag, string, Issue['severity'], string, string, string][] = [
      ['weak-opener', 'weak-openers', 'warning', 'Bullets that start weak', 'Phrases like "Responsible for" and "Helped with" describe duties, not achievements, and hide what you actually did.', 'Start each bullet with a strong past-tense verb: Built, Led, Cut, Launched, Analysed.'],
      ['first-person', 'first-person', 'info', 'First person ("I", "my") in bullets', 'CV convention drops "I": it saves words and reads more confidently.', 'Delete the "I": "I managed the rota" → "Managed the rota".'],
      ['passive-voice', 'passive-voice', 'info', 'Passive voice', '"Was awarded" or "were handled by me" hides who did the work.', 'Rewrite with you as the subject: "Won", "Handled".'],
      ['filler', 'filler-words', 'info', 'Filler words', 'Words like "various", "etc." and "successfully" take space without adding information.', 'Cut them or replace them with specifics.'],
      ['too-long', 'long-bullets', 'info', 'Bullets that run too long', 'Bullets over about 30 words get skimmed past.', 'Split into two bullets or cut to the result and how you got it.'],
      ['repeated-verb', 'repeated-verbs', 'info', 'Same opening verb used again and again', 'Repeating one verb makes different achievements blur together.', 'Vary your verbs. The Bullet points page suggests alternatives for each one.'],
      ['tense-mismatch', 'tense', 'info', 'Mixed tenses', 'Current roles read best in present tense, past roles in past tense.', 'Use present tense for your current role and past tense for everything else.'],
    ]
    for (const [flag, id, severity, title, detail, fix] of bulletRules) {
      const hits = flagged(bullets, flag)
      if (hits.length) out.push({ id, category: 'content', severity, title: `${title} (${hits.length})`, detail, fix, evidence: ev(doc, hits.map((b) => b.line)) })
    }
    if (!flagged(bullets, 'weak-opener').length) out.push(pass('weak-openers', 'content', 'Bullets open with action verbs', 'No "Responsible for" or "Helped with" in sight.'))
  } else {
    out.push({ id: 'no-bullets', category: 'content', severity: 'warning', title: 'No bullet points found', detail: 'Short bullets are how recruiters skim experience. Long paragraphs get skipped.', fix: 'Break each role into 2–5 bullets that start with an action verb and end with a result.' })
  }
  if (stats.buzzwords.length) {
    out.push({ id: 'buzzwords', category: 'content', severity: 'info', title: `Buzzwords: ${stats.buzzwords.slice(0, 4).map((b) => `"${b.term}"`).join(', ')}`, detail: 'Every CV says "hard-working team player", so recruiters stop reading those words. Showing beats telling.', fix: 'Replace each claim with evidence: instead of "team player", describe a team result you contributed to.' })
  }
  out.push(
    stats.wordCount < 250
      ? { id: 'word-count', category: 'content', severity: 'warning', title: `Only ${stats.wordCount} words`, detail: 'Your CV is thin, which gives an ATS few keywords to match and a recruiter little to go on.', fix: 'Add projects, modules, societies, part-time work and what you achieved in each.' }
      : stats.wordCount > 900
        ? { id: 'word-count', category: 'content', severity: 'info', title: `${stats.wordCount} words is a lot`, detail: 'For a student or graduate, 400–800 words is the sweet spot.', fix: 'Cut the weakest bullets and anything older than school-leaving age.' }
        : pass('word-count', 'content', `${stats.wordCount} words`, 'A healthy length.'),
  )
  return out
}
