/**
 * Word lists for telling job titles, organisations and places apart. These
 * drive the title/company split on experience lines and the location field.
 */
import { normalizeToken, tokens } from './text'

const TITLE_WORDS = new Set([
  'engineer', 'developer', 'intern', 'internship', 'assistant', 'manager', 'analyst', 'associate', 'officer', 'lead',
  'consultant', 'director', 'coordinator', 'co-ordinator', 'representative', 'specialist', 'designer', 'scientist',
  'researcher', 'tutor', 'teacher', 'ambassador', 'volunteer', 'president', 'vice-president', 'treasurer',
  'secretary', 'founder', 'co-founder', 'cofounder', 'head', 'executive', 'administrator', 'technician', 'advisor',
  'adviser', 'mentor', 'barista', 'cashier', 'crew', 'staff', 'worker', 'server', 'waiter', 'waitress', 'sales',
  'retail', 'supervisor', 'trainee', 'apprentice', 'placement', 'fellow', 'editor', 'writer', 'captain', 'chair',
  'chairperson', 'organiser', 'organizer', 'programmer', 'architect', 'accountant', 'auditor',
  'nurse', 'pharmacist', 'paralegal', 'clerk', 'receptionist', 'operator', 'agent', 'leader', 'committee',
  'demonstrator', 'marshal', 'steward', 'host', 'hostess', 'bartender', 'chef', 'lifeguard', 'coach', 'instructor',
  'counsellor', 'counselor', 'carer', 'support', 'helper', 'freelance', 'freelancer', 'contractor', 'partner',
  'principal', 'senior', 'junior', 'graduate', 'student', 'member', 'tester', 'strategist', 'planner', 'producer',
  'photographer', 'journalist', 'reporter', 'marketer', 'recruiter', 'buyer', 'merchandiser', 'stocker', 'picker',
  'driver', 'courier', 'invigilator', 'mentee', 'scholar', 'ta', 'swe', 'sde', 'pm',
])

const COMPANY_WORDS = new Set([
  'ltd', 'limited', 'inc', 'llc', 'llp', 'plc', 'group', 'university', 'college', 'school', 'academy', 'bank',
  'corp', 'corporation', 'co', 'company', 'technologies', 'solutions', 'labs', 'laboratories', 'partners',
  'society', 'council', 'nhs', 'trust', 'foundation', 'agency', 'studio', 'studios', 'capital', 'consulting',
  'services', 'systems', 'ventures', 'holdings', 'hospital', 'ministry', 'institute', 'centre', 'center', 'club',
  'union', 'charity', 'stores', 'store', 'restaurant', 'cafe', 'café', 'hotel', 'pharmaceuticals', 'media',
  'games', 'networks', 'global', 'international', 'industries', 'enterprises', 'associates', 'bros', 'gmbh',
  'ag', 'sa', 'bv', 'pty', 'department', 'office', 'museum', 'library', 'supermarket', 'airways', 'airlines',
  'energy', 'insurance', 'motors', 'retailers', 'pharmacy', 'clinic', 'surgery', 'firm', 'chambers',
  'authority', 'commission', 'startup', 'start-up',
])

const COMPANY_NAMES = new Set([
  'google', 'amazon', 'microsoft', 'apple', 'meta', 'facebook', 'netflix', 'deloitte', 'pwc', 'kpmg', 'ey',
  'accenture', 'ibm', 'jpmorgan', 'barclays', 'hsbc', 'lloyds', 'natwest', 'santander', 'tesco', "sainsbury's",
  'sainsburys', 'asda', 'aldi', 'lidl', 'waitrose', 'mcdonalds', "mcdonald's", 'starbucks', 'costa', 'pret',
  "nando's", 'nandos', 'boots', 'primark', 'deliveroo', 'uber', 'bp', 'shell', 'unilever',
  'gsk', 'astrazeneca', 'bloomberg', 'goldman', 'citi', 'citigroup', 'revolut', 'monzo',
  'ocado', 'bbc', 'vodafone', 'jaguar', 'rolls-royce', 'bae', 'dyson',
])

/** Countries, nations and regions that commonly follow a city ("London, UK"). */
const REGIONS = new Set([
  'uk', 'u.k.', 'united kingdom', 'england', 'scotland', 'wales', 'northern ireland', 'gb', 'great britain',
  'usa', 'us', 'u.s.', 'u.s.a.', 'united states', 'canada', 'ireland', 'australia', 'new zealand', 'india',
  'pakistan', 'bangladesh', 'sri lanka', 'nigeria', 'kenya', 'ghana', 'south africa', 'germany', 'france', 'spain',
  'italy', 'netherlands', 'belgium', 'switzerland', 'sweden', 'norway', 'denmark', 'finland', 'portugal', 'poland',
  'austria', 'greece', 'romania', 'uae', 'saudi arabia', 'qatar', 'singapore', 'malaysia', 'china', 'hong kong',
  'japan', 'south korea', 'egypt', 'turkey', 'brazil', 'mexico', 'greater london', 'greater manchester',
  'west midlands', 'yorkshire', 'west yorkshire', 'kent', 'surrey', 'essex', 'middlesex', 'hertfordshire',
  'berkshire', 'lancashire', 'merseyside', 'tyne and wear', 'devon', 'cornwall', 'oxfordshire', 'cambridgeshire',
])

const CITIES = new Set([
  'london', 'manchester', 'birmingham', 'leeds', 'liverpool', 'bristol', 'sheffield', 'newcastle', 'nottingham',
  'leicester', 'coventry', 'bradford', 'glasgow', 'edinburgh', 'aberdeen', 'dundee', 'cardiff', 'swansea',
  'belfast', 'oxford', 'cambridge', 'brighton', 'southampton', 'portsmouth', 'reading', 'york', 'bath', 'exeter',
  'norwich', 'durham', 'lancaster', 'warwick', 'loughborough', 'canterbury', 'guildford', 'milton keynes', 'luton',
  'slough', 'hull', 'plymouth', 'stoke-on-trent', 'derby', 'wolverhampton', 'sunderland', 'leamington spa',
  'st andrews', 'stirling', 'bournemouth', 'colchester', 'chelmsford', 'watford', 'croydon', 'ipswich',
  'huddersfield', 'preston', 'bolton', 'salford', 'middlesbrough', 'cheltenham', 'gloucester', 'winchester',
  'new york', 'san francisco', 'los angeles', 'chicago', 'boston', 'seattle', 'austin', 'toronto', 'vancouver',
  'montreal', 'dublin', 'paris', 'berlin', 'amsterdam', 'madrid', 'barcelona', 'lisbon', 'munich', 'zurich',
  'stockholm', 'copenhagen', 'singapore', 'hong kong', 'dubai', 'abu dhabi', 'mumbai', 'delhi', 'new delhi',
  'bangalore', 'bengaluru', 'hyderabad', 'chennai', 'karachi', 'lahore', 'islamabad', 'dhaka', 'lagos', 'nairobi',
  'accra', 'johannesburg', 'cape town', 'sydney', 'melbourne', 'tokyo', 'shanghai', 'beijing', 'riyadh', 'doha',
  'cairo', 'istanbul', 'kuala lumpur',
])

const UK_POSTCODE_RE = /\b(?:GIR ?0AA|[A-PR-UWYZ][A-HK-Y]?\d[A-Z\d]? ?\d[ABD-HJLNP-UW-Z]{2})\b/
const WORK_MODE_RE = /^(?:remote|hybrid|on-?site|in-?person|remote\s*\([^)]*\)|fully remote)$/i
const CITY_REGION_RE =
  /\b(\p{Lu}[\p{L}.'-]+(?:[\s-]\p{Lu}[\p{L}.'-]+){0,2}),\s*(\p{Lu}[\p{L}.]*(?:\s\p{Lu}[\p{L}.]*){0,2})(?![\p{L}])/gu

function words(text: string): string[] {
  return tokens(text).map(normalizeToken)
}

/** How strongly a phrase reads like a job title (0 = no signal). */
export function titleScore(text: string): number {
  return words(text).filter((w) => TITLE_WORDS.has(w)).length
}

/** How strongly a phrase reads like an organisation name (0 = no signal). */
export function companyScore(text: string): number {
  const ws = words(text)
  let score = ws.filter((w) => COMPANY_WORDS.has(w) || COMPANY_NAMES.has(w)).length
  if (/&\s*co\b|\bof\b.*\b(?:university|london|technology)\b/i.test(text)) score += 1
  return score
}

/** A known city on its own, a region/country, "Remote", or a UK postcode. */
export function isLocationLike(text: string): boolean {
  const t = text.trim().toLowerCase().replace(/[.]$/, '')
  if (t.length === 0) return false
  if (WORK_MODE_RE.test(t) || REGIONS.has(t) || CITIES.has(t)) return true
  if (/^[A-Z]{2}$/.test(text.trim())) return true // US state code
  return UK_POSTCODE_RE.test(text.toUpperCase()) && t.split(/\s+/).length <= 4
}

/** Find a location in a piece of contact text: "London, UK", "Leeds LS2 9JT", "Manchester" or "Remote". */
export function findLocation(text: string): string | undefined {
  const cleaned = text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ')
    .replace(/(?:https?:\/\/)?(?:www\.)?[\w-]+(?:\.[\w-]+)+\/\S*/g, ' ')
  for (const m of cleaned.matchAll(CITY_REGION_RE)) {
    const city = m[1] ?? ''
    const region = m[2] ?? ''
    if (REGIONS.has(region.toLowerCase()) || /^[A-Z]{2}$/.test(region) || CITIES.has(city.toLowerCase())) {
      return `${city}, ${region}`
    }
  }
  const postcode = UK_POSTCODE_RE.exec(cleaned.toUpperCase())
  if (postcode) {
    const at = postcode.index
    const before = cleaned.slice(Math.max(0, at - 40), at).split(/[|•·,\n]/).pop()?.trim() ?? ''
    const original = cleaned.slice(at, at + postcode[0].length)
    return before && /\p{L}/u.test(before) && before.split(/\s+/).length <= 3 ? `${before} ${original}` : original
  }
  for (const segment of cleaned.split(/\s*[|•·◦▪,\n\uE000-\uF8FF]\s*|\s{2,}/u)) {
    const s = segment.replace(/^(?:based in|located in|location:?)\s+/i, '').trim()
    if (CITIES.has(s.toLowerCase()) || WORK_MODE_RE.test(s)) return s
  }
  return undefined
}
