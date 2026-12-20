/**
 * Section heading dictionary: which words an ATS recognises as section names,
 * the creative alternatives people use instead, and how to classify anything else.
 */
import type { SectionKind } from '../types'

/** Headings every mainstream ATS parser (Workday, Taleo, Greenhouse, Lever, iCIMS) recognises. */
const STANDARD: Record<SectionKind, string[]> = {
  contact: ['Contact', 'Contact Information', 'Contact Details', 'Contact Info', 'Personal Details', 'Personal Information'],
  summary: [
    'Summary', 'Professional Summary', 'Career Summary', 'Profile', 'Personal Profile', 'Professional Profile',
    'Personal Statement', 'Objective', 'Career Objective', 'Executive Summary', 'Summary of Qualifications',
  ],
  experience: [
    'Experience', 'Work Experience', 'Professional Experience', 'Employment', 'Employment History', 'Work History',
    'Relevant Experience', 'Career History', 'Internships', 'Internship Experience', 'Industry Experience',
    'Experience and Internships', 'Professional Background', 'Technical Experience', 'Research Experience',
    'Teaching Experience', 'Additional Experience', 'Other Experience', 'Relevant Work Experience',
    'Employment Experience', 'Work and Leadership Experience', 'Professional History', 'Placements',
  ],
  education: [
    'Education', 'Academic Background', 'Qualifications', 'Academic Qualifications', 'Education and Qualifications',
    'Education and Training', 'Academic History', 'Academics', 'Education History', 'Academic Profile',
    'Relevant Coursework', 'Coursework', 'Modules', 'Key Modules', 'Academic Achievements',
  ],
  skills: [
    'Skills', 'Technical Skills', 'Key Skills', 'Core Skills', 'Core Competencies', 'Competencies', 'Skill Set',
    'Skills and Interests', 'Technologies', 'Technical Proficiencies', 'Skills Summary', 'Areas of Expertise',
    'Expertise', 'Tools and Technologies', 'Programming Languages', 'Skills and Tools', 'Relevant Skills',
    'Additional Skills', 'Hard Skills', 'Soft Skills', 'Transferable Skills', 'IT Skills', 'Computer Skills',
    'Skills and Abilities', 'Skills and Competencies', 'Technical Expertise',
  ],
  projects: [
    'Projects', 'Personal Projects', 'Academic Projects', 'Key Projects', 'Selected Projects', 'Technical Projects',
    'Side Projects', 'University Projects', 'Relevant Projects', 'Portfolio', 'Project Experience', 'Research Projects',
  ],
  certifications: [
    'Certifications', 'Certificates', 'Licenses and Certifications', 'Licences and Certifications',
    'Certifications and Training', 'Courses', 'Training', 'Professional Development', 'Accreditations',
    'Online Courses', 'Professional Qualifications',
  ],
  awards: [
    'Awards', 'Honours', 'Honors', 'Achievements', 'Awards and Achievements', 'Honours and Awards',
    'Honors and Awards', 'Scholarships', 'Accomplishments', 'Prizes', 'Awards and Honours', 'Key Achievements',
  ],
  publications: ['Publications', 'Research', 'Papers', 'Conference Papers', 'Presentations', 'Publications and Presentations'],
  volunteering: [
    'Volunteering', 'Volunteer Experience', 'Volunteer Work', 'Leadership', 'Leadership Experience',
    'Extracurricular Activities', 'Extra Curricular Activities', 'Extracurriculars', 'Activities',
    'Positions of Responsibility', 'Community Involvement', 'Leadership and Activities', 'Societies',
    'Leadership and Volunteering', 'Volunteering and Leadership', 'Community Service',
  ],
  languages: ['Languages', 'Language Skills', 'Spoken Languages'],
  interests: [
    'Interests', 'Hobbies', 'Hobbies and Interests', 'Interests and Hobbies', 'Personal Interests',
    'Outside Interests', 'Activities and Interests', 'Interests and Activities',
  ],
  references: ['References', 'Referees'],
  other: ['Additional Information', 'Other', 'Miscellaneous', 'Other Information'],
}

/** Creative headings: humans get them, parsers often don't. */
const CREATIVE: Partial<Record<SectionKind, string[]>> = {
  contact: ['Get in Touch', 'Find Me', 'Say Hello', 'Reach Me', "Let's Talk", 'Where to Find Me'],
  summary: [
    'What I Bring', 'About Me', 'About', 'Who I Am', 'My Story', 'In a Nutshell', 'Elevator Pitch', 'Intro',
    'Introduction', 'Hello', 'Hi', 'A Bit About Me', 'Me in Brief',
  ],
  experience: [
    'My Journey', "Where I've Been", "Where I've Worked", 'Career Journey', 'My Experience', "What I've Done",
    'Work Life', 'Professional Journey', 'Career Highlights', 'Experience Highlights', 'The Work', 'Track Record',
    'Jobs', 'Roles', 'Work',
  ],
  education: ['Where I Studied', 'Learning', 'My Education', 'Academic Journey', 'Schooling', 'Study'],
  skills: [
    'Toolbox', 'My Toolbox', 'Toolkit', 'My Toolkit', 'Tech Stack', 'Stack', 'What I Know', 'Superpowers',
    'My Skills', 'Arsenal', 'What I Do', 'Strengths', 'Capabilities',
  ],
  projects: ["Things I've Built", "What I've Built", "Stuff I've Made", 'My Work', 'Selected Work', 'Builds', 'Side Quests'],
  awards: ['Wins', 'Highlights', 'Proud Moments', 'Recognition'],
  interests: ['Beyond Work', 'Outside of Work', "When I'm Not Working", 'Fun Facts', 'Life Outside Work', 'Passions', 'Off the Clock'],
  volunteering: ['Giving Back', 'Community'],
}

/** Single words that are only headings when they look like one (bold, caps, bigger, or followed by a colon). */
const WEAK = new Set([
  'research', 'leadership', 'training', 'activities', 'languages', 'portfolio', 'other', 'profile', 'about',
  'courses', 'expertise', 'technologies', 'achievements', 'modules', 'coursework', 'papers', 'presentations',
  'objective', 'employment', 'qualifications', 'societies', 'competencies', 'hello', 'hi', 'intro', 'learning',
  'study', 'stack', 'work', 'jobs', 'roles', 'wins', 'highlights', 'recognition', 'passions', 'strengths',
  'capabilities', 'community', 'builds', 'placements', 'prizes', 'scholarships', 'accomplishments',
])

/** The heading to suggest when a section uses a non-standard name. */
const SUGGESTED: Record<SectionKind, string> = {
  contact: 'Contact',
  summary: 'Profile',
  experience: 'Experience',
  education: 'Education',
  skills: 'Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  awards: 'Awards',
  publications: 'Publications',
  volunteering: 'Volunteering',
  languages: 'Languages',
  interests: 'Interests',
  references: 'References',
  other: 'Additional Information',
}

/** Keyword stems used to guess the kind of an unrecognised heading, checked in order. */
const GUESSES: [RegExp, SectionKind][] = [
  [/\b(?:volunteer|leadership|extra ?curricular|societ|community|responsibilit)/, 'volunteering'],
  [/\b(?:experience|employ|career|journey|work|job|role|been|internship|placement)/, 'experience'],
  [/\b(?:educat|stud|academ|school|universit|learn|degree|qualification|module|coursework)/, 'education'],
  [/\b(?:skill|tool|tech|stack|know|competenc|abilit|expertise|proficienc|strength)/, 'skills'],
  [/\b(?:project|built|build|portfolio|made|creat)/, 'projects'],
  [/\b(?:certif|licen[cs]e|course|training|accredit)/, 'certifications'],
  [/\b(?:award|honou?r|achiev|prize|scholarship|win|recogni)/, 'awards'],
  [/\b(?:publication|paper|research)/, 'publications'],
  [/\b(?:language)/, 'languages'],
  [/\b(?:interest|hobb|passion|outside|beyond|fun)/, 'interests'],
  [/\b(?:referee|reference)/, 'references'],
  [/\b(?:about|profile|summary|objective|bring|story|intro|who i am)/, 'summary'],
  [/\b(?:contact|reach|touch|find me)/, 'contact'],
]

export interface HeadingMatch {
  kind: SectionKind
  /** An ATS will recognise this heading as-is. */
  standard: boolean
  /** Found in the standard or creative dictionary (as opposed to guessed from keywords). */
  known: boolean
  /** Needs visual emphasis before we treat it as a heading. */
  weak: boolean
}

/** Lowercase, "&"/"+" -> "and", punctuation stripped, letter-spaced text ("E X P E R I E N C E") collapsed. */
export function normalizeHeading(text: string): string {
  let t = text.trim()
  if (/^(?:\p{L}\s){2,}\p{L}$/u.test(t)) t = t.replace(/\s/g, '')
  return t
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/&|\+/g, ' and ')
    .replace(/'/g, '')
    .replace(/[^\p{L}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const LOOKUP = new Map<string, HeadingMatch>()
for (const [kind, names] of Object.entries(STANDARD) as [SectionKind, string[]][]) {
  for (const name of names) {
    const key = normalizeHeading(name)
    LOOKUP.set(key, { kind, standard: true, known: true, weak: WEAK.has(key) })
  }
}
for (const [kind, names] of Object.entries(CREATIVE) as [SectionKind, string[]][]) {
  for (const name of names) {
    const key = normalizeHeading(name)
    if (!LOOKUP.has(key)) LOOKUP.set(key, { kind, standard: false, known: true, weak: WEAK.has(key) })
  }
}

/** Look a heading up in the dictionaries, falling back to a keyword guess (`known: false`). */
export function classifyHeading(text: string): HeadingMatch {
  const key = normalizeHeading(text)
  const exact = LOOKUP.get(key)
  if (exact) return exact
  // "My Projects", "The Experience": recognisable to a person, but not the exact label a parser keys on.
  const prefixed = LOOKUP.get(key.replace(/^(?:my|the|our)\s+/, ''))
  if (prefixed) return { ...prefixed, standard: false }
  const guess = GUESSES.find(([re]) => re.test(key))
  return { kind: guess ? guess[1] : 'other', standard: false, known: false, weak: false }
}

/** The standard heading to recommend for a section kind. */
export function suggestedHeading(kind: SectionKind): string {
  return SUGGESTED[kind]
}
