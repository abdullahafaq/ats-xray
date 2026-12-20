/**
 * Language lists for bullet coaching: strong action verbs grouped by theme,
 * weak openers with better alternatives, buzzwords and filler.
 */

export type VerbTheme =
  | 'leadership'
  | 'building'
  | 'analysis'
  | 'communication'
  | 'improvement'
  | 'operations'
  | 'people'
  | 'growth'
  | 'finance'
  | 'creative'

/** Strong action verbs (base form), grouped by what they show. */
export const ACTION_VERBS: Record<VerbTheme, readonly string[]> = {
  leadership: [
    'lead', 'direct', 'head', 'chair', 'captain', 'coordinate', 'oversee', 'spearhead', 'champion', 'mentor',
    'coach', 'guide', 'delegate', 'mobilise', 'mobilize', 'recruit', 'hire', 'onboard', 'train', 'empower', 'unite',
    'steer', 'orchestrate', 'supervise', 'manage', 'run', 'own', 'establish', 'pioneer', 'inspire', 'rally',
    'convene', 'host', 'organise', 'organize', 'represent', 'co-found', 'initiate',
  ],
  building: [
    'build', 'create', 'design', 'develop', 'engineer', 'architect', 'code', 'program', 'prototype', 'launch',
    'ship', 'deploy', 'implement', 'integrate', 'automate', 'configure', 'construct', 'craft', 'assemble',
    'install', 'migrate', 'refactor', 'rebuild', 'rewrite', 'write', 'publish', 'release', 'produce', 'fabricate',
    'script', 'containerise', 'containerize', 'debug', 'test', 'maintain', 'scale', 'invent', 'devise', 'compose',
    'patent',
  ],
  analysis: [
    'analyse', 'analyze', 'assess', 'audit', 'benchmark', 'calculate', 'compute', 'quantify', 'evaluate', 'examine',
    'forecast', 'identify', 'investigate', 'map', 'measure', 'monitor', 'research', 'review', 'survey', 'track',
    'validate', 'verify', 'diagnose', 'model', 'interpret', 'synthesise', 'synthesize', 'explore', 'discover',
    'uncover', 'detect', 'estimate', 'profile', 'query', 'mine', 'visualise', 'visualize', 'compare',
  ],
  communication: [
    'present', 'pitch', 'persuade', 'negotiate', 'advocate', 'articulate', 'author', 'draft', 'edit', 'brief',
    'communicate', 'consult', 'correspond', 'convey', 'demonstrate', 'explain', 'facilitate', 'inform',
    'interview', 'lecture', 'liaise', 'moderate', 'promote', 'publicise', 'publicize', 'report', 'speak',
    'translate', 'document', 'broadcast', 'campaign', 'influence', 'collaborate', 'partner', 'co-author',
  ],
  improvement: [
    'improve', 'increase', 'boost', 'accelerate', 'enhance', 'optimise', 'optimize', 'streamline', 'simplify',
    'reduce', 'cut', 'decrease', 'lower', 'eliminate', 'minimise', 'minimize', 'maximise', 'maximize', 'expand',
    'grow', 'strengthen', 'upgrade', 'modernise', 'modernize', 'overhaul', 'transform', 'revamp', 'restructure',
    'consolidate', 'standardise', 'standardize', 'refine', 'revitalise', 'revitalize', 'double', 'triple', 'halve',
    'save', 'resolve', 'fix', 'redesign', 'reinvent',
  ],
  operations: [
    'administer', 'allocate', 'arrange', 'budget', 'catalogue', 'catalog', 'centralise', 'centralize', 'compile',
    'execute', 'deliver', 'fulfil', 'fulfill', 'operate', 'plan', 'prioritise', 'prioritize', 'process', 'procure',
    'schedule', 'secure', 'source', 'complete', 'achieve', 'attain', 'exceed', 'surpass', 'earn', 'win', 'control',
    'dispatch', 'inspect', 'log', 'triage',
  ],
  people: [
    'advise', 'support', 'counsel', 'educate', 'teach', 'tutor', 'instruct', 'enable', 'encourage', 'foster',
    'nurture', 'welcome', 'serve', 'volunteer', 'safeguard',
  ],
  growth: [
    'acquire', 'attract', 'close', 'convert', 'generate', 'market', 'monetise', 'monetize', 'retain', 'sell',
    'upsell', 'capture', 'drive', 'fundraise', 'raise', 'sponsor', 'engage',
  ],
  finance: ['account', 'appraise', 'balance', 'reconcile', 'invest', 'price', 'value', 'underwrite'],
  creative: [
    'conceptualise', 'conceptualize', 'illustrate', 'film', 'photograph', 'shape', 'brand', 'curate', 'storyboard',
    'animate', 'style', 'perform', 'choreograph',
  ],
}

const IRREGULAR_PAST: Record<string, string> = {
  lead: 'led', oversee: 'oversaw', run: 'ran', write: 'wrote', rewrite: 'rewrote', build: 'built', rebuild: 'rebuilt',
  teach: 'taught', sell: 'sold', upsell: 'upsold', win: 'won', drive: 'drove', cut: 'cut', speak: 'spoke',
  broadcast: 'broadcast', forecast: 'forecast', underwrite: 'underwrote',
}
/** Verbs that double their final consonant: plan -> planned. */
const DOUBLES = new Set(['plan', 'ship', 'map', 'program', 'control', 'log', 'model', 'fulfil', 'refer', 'run', 'win', 'cut'])
/** Forms that read the same in past and present ("cut", "forecast"), so they never signal tense. */
const AMBIGUOUS = new Set(['cut', 'broadcast', 'forecast'])

export type VerbTense = 'past' | 'present' | 'ambiguous'

export interface VerbInfo {
  base: string
  theme: VerbTheme
  tense: VerbTense
}

function pastOfBase(base: string): string {
  const irregular = IRREGULAR_PAST[base]
  if (irregular) return irregular
  if (DOUBLES.has(base)) return `${base}${base.slice(-1)}ed`
  if (base.endsWith('e')) return `${base}d`
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ied`
  return `${base}ed`
}

function presentForms(base: string): string[] {
  const s = /(?:s|sh|ch|x|z|o)$/.test(base) ? `${base}es` : /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ies` : `${base}s`
  let ing: string
  if (DOUBLES.has(base)) ing = `${base}${base.slice(-1)}ing`
  else if (base.endsWith('ie')) ing = `${base.slice(0, -2)}ying`
  else if (/[^aeo]e$/.test(base)) ing = `${base.slice(0, -1)}ing`
  else ing = `${base}ing`
  return [base, s, ing]
}

const FORMS = new Map<string, VerbInfo>()
const THEME_OF = new Map<string, VerbTheme>()
for (const [theme, verbs] of Object.entries(ACTION_VERBS) as [VerbTheme, readonly string[]][]) {
  for (const base of verbs) {
    if (THEME_OF.has(base)) continue
    THEME_OF.set(base, theme)
    const past = pastOfBase(base)
    if (!FORMS.has(past)) FORMS.set(past, { base, theme, tense: AMBIGUOUS.has(base) ? 'ambiguous' : 'past' })
    if (base === 'model') FORMS.set('modeled', { base, theme, tense: 'past' })
    if (base === 'catalog') FORMS.set('catalogued', { base, theme, tense: 'past' })
    for (const form of presentForms(base)) {
      if (!FORMS.has(form)) FORMS.set(form, { base, theme, tense: AMBIGUOUS.has(base) ? 'ambiguous' : 'present' })
    }
  }
}

/** Look up an opening word ("Led", "building", "optimises") as an action verb. */
export function verbInfo(word: string): VerbInfo | undefined {
  return FORMS.get(word.toLowerCase())
}

/** Past tense of a verb, capitalised: "lead" -> "Led". */
export function pastTense(base: string): string {
  const past = pastOfBase(base)
  return past.charAt(0).toUpperCase() + past.slice(1)
}

/** Present tense (base form), capitalised: "lead" -> "Lead". */
export function presentTense(base: string): string {
  return base.charAt(0).toUpperCase() + base.slice(1)
}

/** US spellings that duplicate a UK entry ("optimize" beside "optimise"); never suggested. */
function isUsSpelling(base: string): boolean {
  if (base.endsWith('ize')) return THEME_OF.has(`${base.slice(0, -3)}ise`)
  return base === 'analyze' || base === 'catalog' || base === 'fulfill'
}

/** Up to `n` alternative verbs from the same theme, skipping any in `avoid` (base forms). */
export function alternativeVerbs(base: string, n = 3, avoid: ReadonlySet<string> = new Set()): string[] {
  const theme = THEME_OF.get(base)
  if (!theme) return []
  return ACTION_VERBS[theme]
    .filter((v) => v !== base && !avoid.has(v) && !isUsSpelling(v))
    .slice(0, n)
    .map(pastTense)
}

/** Number of distinct action verbs in the library (used by tests and the docs). */
export function actionVerbCount(): number {
  return THEME_OF.size
}

export interface WeakOpener {
  /** Lowercase phrase as it appears at the start of a bullet. */
  phrase: string
  /** Stronger verbs to suggest. */
  suggest: string[]
}

/** Openers that describe presence rather than impact. Longest phrases first. */
export const WEAK_OPENERS: readonly WeakOpener[] = (
  [
    ['was responsible for', ['Led', 'Ran', 'Owned']],
    ['responsible for', ['Led', 'Ran', 'Owned']],
    ['duties included', ['Delivered', 'Managed', 'Ran']],
    ['duties include', ['Deliver', 'Manage', 'Run']],
    ['tasks included', ['Delivered', 'Managed', 'Ran']],
    ['role involved', ['Delivered', 'Managed', 'Ran']],
    ['my role', ['Led', 'Delivered', 'Owned']],
    ['tasked with', ['Delivered', 'Executed', 'Drove']],
    ['was involved in', ['Delivered', 'Co-led', 'Built']],
    ['involved in', ['Delivered', 'Co-led', 'Built']],
    ['participated in', ['Contributed', 'Competed in', 'Delivered']],
    ['took part in', ['Competed in', 'Delivered', 'Represented']],
    ['in charge of', ['Led', 'Managed', 'Directed']],
    ['worked on', ['Built', 'Developed', 'Delivered']],
    ['working on', ['Building', 'Developing', 'Delivering']],
    ['work on', ['Build', 'Develop', 'Deliver']],
    ['worked with', ['Partnered with', 'Collaborated with', 'Advised']],
    ['contributed to', ['Delivered', 'Built', 'Shaped']],
    ['dealt with', ['Resolved', 'Managed', 'Processed']],
    ['helped', ['Supported', 'Enabled', 'Delivered']],
    ['helping', ['Supporting', 'Enabling', 'Delivering']],
    ['help', ['Support', 'Enable', 'Deliver']],
    ['assisted', ['Supported', 'Enabled', 'Co-delivered']],
    ['assisting', ['Supporting', 'Enabling', 'Co-delivering']],
    ['assist', ['Support', 'Enable', 'Co-deliver']],
    ['handled', ['Managed', 'Resolved', 'Processed']],
    ['attended', ['Completed', 'Represented', 'Presented at']],
    ['learned', ['Mastered', 'Applied', 'Adopted']],
    ['learnt', ['Mastered', 'Applied', 'Adopted']],
    ['gained', ['Developed', 'Built', 'Applied']],
    ['did', ['Delivered', 'Completed', 'Ran']],
    ['tried', ['Tested', 'Piloted', 'Trialled']],
  ] as const
).map(([phrase, suggest]) => ({ phrase, suggest: [...suggest] }))

/** Clichés that recruiters skim past. Show the quality with a fact instead. */
export const BUZZWORDS: readonly string[] = [
  'synergy', 'synergies', 'go-getter', 'team player', 'hard-working', 'hardworking', 'hard worker',
  'detail-oriented', 'detail oriented', 'self-starter', 'results-driven', 'results-oriented', 'think outside the box',
  'outside the box', 'out of the box', 'dynamic', 'passionate', 'highly motivated', 'self-motivated', 'motivated',
  'proactive', 'best of breed', 'guru', 'ninja', 'rockstar', 'rock star', 'thought leader', 'value add',
  'value-added', 'cutting-edge', 'world-class', 'strategic thinker', 'excellent communication skills',
  'fast learner', 'quick learner', 'proven track record', 'people person', 'wheelhouse', 'move the needle',
  'game changer', 'game-changer', 'disruptive', 'innovative', 'enthusiastic', 'perfectionist', 'go-to person',
  'leverage', 'leveraged', 'leveraging', 'seasoned', 'visionary', 'driven individual', 'eager to learn',
]

/** Words that add length without meaning. */
export const FILLER: readonly string[] = [
  'various', 'etc', 'successfully', 'effectively', 'efficiently', 'very', 'really', 'basically', 'actually',
  'a lot of', 'lots of', 'numerous', 'many different', 'things', 'stuff', 'and more', 'and so on', 'in order to',
]
