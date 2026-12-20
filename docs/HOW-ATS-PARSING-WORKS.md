# How ATS parsing works (and why your CV might be breaking it)

A plain-English guide for students and graduates. No scare stories, no magic tricks: just what
happens to your file after you press "Submit", and what you can do about it.

---

## What an ATS actually is

An applicant tracking system is the software a company uses to run hiring: it stores applications,
moves candidates through stages, schedules interviews and sends the emails. Workday, Greenhouse,
Lever, iCIMS, SuccessFactors, Taleo, Ashby and many others are all ATSs, and they differ a lot.

When you upload a CV, most of them do two things with it:

1. **Keep the original file**, so a recruiter can open the PDF or Word document you sent.
2. **Parse it**: turn it into plain text, then try to pull out structured fields such as your name,
   email, phone, jobs, dates, schools and skills.

The parsed version is what powers the things recruiters do at scale: keyword searches across
thousands of candidates, filters ("has a degree", "2+ years"), ranking against the job ad, and the
"autofill" that pre-populates application forms from your CV.

### What it usually is not

It is rarely a robot that reads your CV and rejects you for having two columns. The often-repeated
claim that "75% of CVs are rejected by an ATS before a human sees them" has no solid public source.
Most automatic rejections come from **knockout questions** (right to work, location, required
qualifications), and most other decisions are still made by people.

So why does parsing matter? Because when it goes wrong, **you become hard to find and easy to
misjudge**:

- a recruiter searches for "Python" and your profile does not come up, because the word was in a
  sidebar the parser mangled
- your profile shows no email address, because it was in the page header
- your two internships merge into one strange job with the wrong dates
- the autofilled form has your university in the "Company" box, and you have to retype everything

None of that is a rejection. All of it makes you look worse than you are.

---

## What happens to your file, step by step

### 1. Text extraction

The parser has to get text out of the file. How it does that depends on the format.

**PDF.** A PDF is not a document in the way a Word file is. It is closer to a set of drawing
instructions: "draw these characters, in this font, at these coordinates". There are no paragraphs,
no columns and no "this is a heading". The text comes out in whatever order the program that made
the PDF happened to write it, which is called the content stream order. For a simple single-column
CV that usually matches reading order. For anything more creative it often does not.

**DOCX.** A Word file is a ZIP archive of XML files. The main text lives in `word/document.xml` as
paragraphs and tables. But page headers and footers live in separate files (`header1.xml`,
`footer1.xml`), and text boxes and shapes sit inside drawing objects nested in the main document.
A parser that only reads paragraphs from the main document will not see those.

### 2. Segmentation

The parser splits the text into sections by looking for headings it recognises: *Experience*,
*Work Experience*, *Education*, *Skills*, *Projects*. Anything under a heading it does not recognise
may be lumped into the wrong section or ignored.

### 3. Field extraction

Inside each section it looks for patterns: an email address, a phone number, a date range, a job
title next to a company name, a degree next to a university. This is where most errors happen,
because it relies on the text arriving in a sensible order with sensible separators.

### 4. Normalisation and matching

Skills and titles are often mapped to a standard list, so "JS" and "JavaScript" may or may not be
treated as the same thing depending on the system. The structured profile is then searchable, and
some systems score or rank it against the job ad. Some only match exact words; newer ones use
synonyms or semantic similarity. You cannot know which one a given employer uses, so it pays to be
clear for the simplest case.

---

## Why common CV designs break parsing

### Two columns and sidebars

The most common problem. You see two neat columns: skills on the left, experience on the right.
The parser may read straight across the page, line by line:

```
Python                  Software Engineering Intern       Jun 2024 – Sep 2024
SQL                     Acme Ltd, London
Teamwork                • Built a dashboard used by 40 analysts
```

becomes

```
Python Software Engineering Intern Jun 2024 – Sep 2024 SQL Acme Ltd, London Teamwork • Built a
dashboard used by 40 analysts
```

Now "Python" looks like part of your job title, and "Teamwork" sits in the middle of a bullet.
Some parsers handle columns well; some do not. A single-column layout is safe everywhere.

**ATS X-Ray's "What the ATS reads" view shows you the naive order directly, with the path drawn
over your page.**

### Tables

Tables are often used to line up dates on the right. Parsers may read cells row by row, column by
column, or skip the table, and nested tables are worse. Right-aligned dates with a tab stop, or
simply dates on the same line as the title, do the same job with no table.

### Text boxes and shapes

Common in templates from Word, Canva and similar tools. In a DOCX the text lives inside a drawing
object; in a PDF from a design tool it may be split into many separately placed fragments. Some
parsers skip it, some append it at the end out of context.

### Headers and footers

Putting your name and contact details in the page header looks tidy, but many parsers ignore header
and footer content entirely. If your email only exists in the header, the ATS may have no way to
contact you. Keep contact details in the body of the first page.

### Icons and icon fonts

Phone, email and location icons are usually characters from an icon font, mapped to "private use"
code points that mean nothing outside that font. Extracted, they become empty boxes or random
symbols, and they can split your phone number or email from the label next to it. If you like
icons, make sure the actual contact text is real text right next to them, or use words ("Email:").

### Images, scans and text as graphics

A scanned CV, a CV exported as an image, or a heading turned into a picture has no text to extract.
Some ATSs run OCR (text recognition) on images, many do not, and OCR makes mistakes. If you cannot
highlight the text in your PDF viewer, assume an ATS cannot read it either.

### Fonts, ligatures and special characters

Some fonts, especially when embedded without proper character maps, extract as gibberish. Ligatures
can also cause trouble: "ﬁ" and "ﬂ" are sometimes stored as single glyphs, so "certiﬁed" may not
match a search for "certified". Standard fonts such as Calibri, Arial, Helvetica, Georgia,
Garamond or the defaults in LaTeX and Google Docs are generally fine.

### Links hidden behind words

"LinkedIn" or "Portfolio" as clickable text works for a human reading the PDF, but the parser keeps
only the visible word, not the URL behind it. Write the URL out, in a short form:
`linkedin.com/in/your-name`.

### Creative section headings

"Where I've been" and "What I bring" read well but do not match the headings parsers look for. Use
standard names: *Experience* (or *Work Experience*), *Education*, *Skills*, *Projects*.

### Inconsistent or unusual dates

`Summer 2023`, `'23`, `2023 – now` and `06/2023` mixed across the same CV make dates harder to parse
and gaps harder to calculate. Pick one format, such as `Jun 2023 – Sep 2023`, and use it everywhere.
"Present" is widely understood for current roles.

---

## Keywords: what matters and what does not

- **Use the employer's words.** If the ad says "stakeholder management", write that, not only
  "worked with clients". If it says "SQL", make sure "SQL" appears, not just "PostgreSQL".
- **Include both the acronym and the full form** once: "search engine optimisation (SEO)". You do
  not know which one the recruiter will search for.
- **Prove skills, don't just list them.** A skills section that says "Python" is weaker than a
  bullet that says "Built a Python script that cut report time from 3 hours to 10 minutes". Some
  systems weight skills that appear in experience higher, and recruiters certainly do.
- **Do not keyword-stuff or hide text.** Pasting the job ad in white text is visible in the parsed
  plain text that recruiters see, and it looks exactly like what it is.
- **Match the job title where it is honest.** If you are applying for "Graduate Data Analyst" and
  your summary or most relevant role says "Data Analyst", that helps searches on title.

---

## Myths worth dropping

| Myth | Reality |
| --- | --- |
| "There is one ATS score." | Every system, and every checker, scores differently. Scores are guides, not verdicts. |
| "ATSs can't read PDFs." | Most modern systems read text-based PDFs well. Follow the application's instructions; if it asks for DOCX, send DOCX. |
| "Any design element gets you rejected." | Design rarely triggers rejection on its own. It causes *mis-parsing*, which hurts search, ranking and first impressions. |
| "More keywords is always better." | Relevance and proof matter. Stuffing hurts once a human reads it. |
| "You need a special ATS template." | You need a clean single-column layout, standard headings and real text. That's it. |

---

## A safe default checklist

- [ ] Single column, no tables or text boxes for core content
- [ ] Name and contact details as real text in the body of page 1, not in the header
- [ ] Standard section headings
- [ ] One consistent date format
- [ ] Real text everywhere: you can highlight and copy every word in the PDF
- [ ] Common fonts, no icon-only contact details
- [ ] URLs written out, not hidden behind link text
- [ ] Skills from the job ad, used in context in your bullets
- [ ] A sensible file name: `Firstname-Lastname-CV.pdf`
- [ ] Copy-paste your PDF into a plain text editor: if it reads in order, you are in good shape

---

## How ATS X-Ray models this

Because ATSs differ, ATS X-Ray deliberately simulates a **simple, unforgiving parser**: it reads
your PDF in raw content-stream order and your DOCX the way a basic parser would, then compares that
with how a human reads the page. If your CV survives the simple parser, it should survive the
sophisticated ones too. Where a check depends on behaviour that varies between systems, the report
says so rather than pretending to know.

It cannot tell you exactly what Workday at a particular company will do with your file, and no tool
honestly can. What it can do is show you every place where the risk is real, and how to remove it.
