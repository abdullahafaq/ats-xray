/**
 * Generates the demo CV served at public/samples/sample-cv.pdf.
 * It is a fictional student with a two-column sidebar layout, deliberately mixing
 * strong and weak bullets so every part of the app has something to show.
 *
 * Usage: npm run fixtures
 */
import { writeFile, mkdir } from 'node:fs/promises'
import { PDFDocument, PDFName, PDFString, StandardFonts, rgb } from 'pdf-lib'

const OUT = new URL('../public/samples/sample-cv.pdf', import.meta.url)

const doc = await PDFDocument.create()
doc.setTitle('Alex Morgan CV')
doc.setAuthor('Alex Morgan')
const page = doc.addPage([595.28, 841.89])
const regular = await doc.embedFont(StandardFonts.Helvetica)
const bold = await doc.embedFont(StandardFonts.HelveticaBold)
const H = page.getHeight()
const ink = rgb(0.1, 0.12, 0.16)
const muted = rgb(0.35, 0.38, 0.44)

/** Draw text with y measured from the top of the page. */
function text(str, x, top, { size = 9.5, font = regular, color = ink } = {}) {
  page.drawText(str, { x, y: H - top - size, size, font, color })
}

/** Word-wrap `str` to `width` and draw it; returns the next top position. */
function para(str, x, top, width, { size = 9.5, font = regular, indent = 0, bullet = false } = {}) {
  const words = str.split(' ')
  let line = ''
  let first = true
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(next, size) > width - indent && line) {
      text(first && bullet ? `•  ${line}` : line, first && bullet ? x : x + indent, top, { size, font })
      top += size + 3.2
      line = word
      first = false
    } else line = next
  }
  text(first && bullet ? `•  ${line}` : line, first && bullet ? x : x + indent, top, { size, font })
  return top + size + 3.2
}

// Sidebar background
page.drawRectangle({ x: 0, y: 0, width: 190, height: H, color: rgb(0.93, 0.95, 0.97) })

// ---- Sidebar (left column) ----
let s = 40
text('ALEX MORGAN', 24, s, { size: 17, font: bold })
s += 24
text('Computer Science Student', 24, s, { size: 10, color: muted })
s += 30
text('CONTACT', 24, s, { size: 10, font: bold })
s += 16
for (const line of ['alex.morgan.dev@gmail.com', '+44 7700 900123', 'Manchester, UK']) {
  text(line, 24, s); s += 14
}
const linkTop = s
text('LinkedIn', 24, s); s += 14
text('GitHub', 24, s); s += 28

const sideTop = s

// ---- Main (right column) ----
const X = 214
const W = 595.28 - X - 36
let m = 40
text('PROFILE', X, m, { size: 10, font: bold }); m += 16
m = para(
  'Hard-working and passionate second-year Computer Science student who is a team player with a strong interest in software engineering and data.',
  X, m, W,
)
m += 12
text('EDUCATION', X, m, { size: 10, font: bold }); m += 16
text('BSc (Hons) Computer Science', X, m, { font: bold }); text('Sept 2023 – Jun 2026', X + W - 92, m, { color: muted }); m += 14
text('University of Northbridge, Manchester', X, m, { color: muted }); m += 14
m = para('Predicted First. Modules: Algorithms, Databases, Machine Learning, Software Engineering.', X, m, W)
m += 12

text('EXPERIENCE', X, m, { size: 10, font: bold }); m += 16
text('Software Engineering Intern', X, m, { font: bold }); text('Jun 2025 – Present', X + W - 82, m, { color: muted }); m += 14
text('Brightwave Analytics, Manchester', X, m, { color: muted }); m += 15
m = para('Built a React dashboard used by 40+ analysts, cutting weekly report time by 6 hours.', X, m, W, { bullet: true, indent: 10 })
m = para('Responsible for writing unit tests for the API.', X, m, W, { bullet: true, indent: 10 })
m = para('Helped with migrating the database to PostgreSQL and various other tasks etc.', X, m, W, { bullet: true, indent: 10 })
m += 8
text('Customer Assistant (Part-time)', X, m, { font: bold }); text('09/2023 – 01/2025', X + W - 80, m, { color: muted }); m += 14
text('Tesco, Manchester', X, m, { color: muted }); m += 15
m = para('Served 200+ customers per shift and trained 4 new starters on tills and stock systems.', X, m, W, { bullet: true, indent: 10 })
m = para('I was responsible for handling customer complaints.', X, m, W, { bullet: true, indent: 10 })
m += 12

text('PROJECTS', X, m, { size: 10, font: bold }); m += 16
text('StudySync: group study planner', X, m, { font: bold }); text('2024', X + W - 22, m, { color: muted }); m += 15
m = para('Developed a web app with React and Firebase that 150 students used during exam season.', X, m, W, { bullet: true, indent: 10 })
m = para('Worked on the backend.', X, m, W, { bullet: true, indent: 10 })
m += 8
text('Movie recommender', X, m, { font: bold }); text('2024', X + W - 22, m, { color: muted }); m += 15
m = para('Trained a collaborative filtering model in Python with 85% top-10 accuracy on MovieLens.', X, m, W, { bullet: true, indent: 10 })

// Sidebar sections drawn after the main column: the stored text order now jumps
// back and forth, the way many design-tool exports do.
s = sideTop
text('SKILLS', 24, s, { size: 10, font: bold }); s += 16
for (const skill of ['Python', 'JavaScript', 'React', 'SQL', 'Git', 'Java', 'Excel', 'Figma']) {
  text(skill, 24, s); s += 13.5
}
s += 16
text('TOOLBOX', 24, s, { size: 10, font: bold }); s += 16
for (const t of ['VS Code, Jira', 'Docker (basic)', 'Power BI']) { text(t, 24, s); s += 13.5 }
s += 16
text('INTERESTS', 24, s, { size: 10, font: bold }); s += 16
s = para('Hackathons, climbing, chess club treasurer', 24, s, 150)


// Hidden link annotations: the visible text says "LinkedIn" / "GitHub" only.
function link(url, top, label) {
  const y = H - top - 9.5
  const annot = doc.context.obj({
    Type: 'Annot', Subtype: 'Link', Rect: [24, y - 2, 24 + regular.widthOfTextAtSize(label, 9.5), y + 10], Border: [0, 0, 0],
    A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) },
  })
  const ref = doc.context.register(annot)
  const annots = page.node.lookup(PDFName.of('Annots'))
  if (annots) annots.push(ref)
  else page.node.set(PDFName.of('Annots'), doc.context.obj([ref]))
}
link('https://www.linkedin.com/in/alex-morgan-dev', linkTop, 'LinkedIn')
link('https://github.com/alexmorgan-dev', linkTop + 14, 'GitHub')

await mkdir(new URL('../public/samples/', import.meta.url), { recursive: true })
await writeFile(OUT, await doc.save())
console.log('wrote', OUT.pathname)
