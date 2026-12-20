/**
 * Skills taxonomy. One entry per line:  <kind> <Canonical> | <alias> | <alias> ...
 *
 *   kind: h = hard skill, t = tool, s = soft skill, c = certification, d = degree, j = job title, m = domain
 *   An alias starting with "!" is matched case-sensitively as written (for words like R, Go, Excel, Swift
 *   that are also ordinary English). The canonical name is always an alias too.
 *
 * To add a skill, add a line. Keep aliases to real-world spellings people put on CVs and job ads.
 */
import type { KeywordKind } from '../types'

const DATA = `
t !Python | Python3
t !JavaScript | JS | ECMAScript | ES6
t TypeScript | TS
t !Java
t !C++ | cpp
t !C# | csharp | C sharp
t !C | C programming | C language
t !Go | Golang
t !Rust
t !Ruby | Ruby on Rails | Rails
t PHP | Laravel
t Kotlin
t !Swift | SwiftUI
t !R | R programming | RStudio
t MATLAB
t Scala
t Perl
t Bash | shell scripting | shell | zsh
t PowerShell
t VBA | Excel VBA | macros
t SQL | structured query language
t PostgreSQL | Postgres
t MySQL
t SQLite
t Microsoft SQL Server | SQL Server | MSSQL | T-SQL
t Oracle Database | Oracle | PL/SQL
t MongoDB | Mongo
t Redis
t Elasticsearch | Elastic | OpenSearch
t Snowflake
t BigQuery | Google BigQuery
t Databricks
t Apache Spark | !Spark | PySpark
t Hadoop | HDFS
t Kafka | Apache Kafka
t Airflow | Apache Airflow
t dbt
t HTML | HTML5
t CSS | CSS3 | SCSS | Sass
t Tailwind CSS | Tailwind
t React | React.js | ReactJS
t Next.js | NextJS
t Vue | Vue.js | VueJS | Nuxt
t Angular | AngularJS
t Svelte | SvelteKit
t Node.js | Node | NodeJS
t !Express | Express.js | ExpressJS
t Django
t Flask
t FastAPI
t Spring | Spring Boot
t .NET | dotnet | ASP.NET | .NET Core
t GraphQL
t REST APIs | REST | RESTful | REST API | RESTful APIs | APIs | API
t Microservices | microservice architecture
t jQuery
t Redux
t React Native
t Flutter | Dart
t Android | Android development
t iOS | iOS development
t Unity | Unity3D
t Unreal Engine | Unreal
t Git | version control
t GitHub | GitHub Actions
t GitLab | GitLab CI
t Bitbucket
t Docker | containers | containerisation
t Kubernetes | K8s
t Terraform | infrastructure as code | IaC
t Ansible
t Jenkins
t CI/CD | continuous integration | continuous delivery | continuous deployment
t Linux | Unix | Ubuntu
t AWS | Amazon Web Services | EC2 | S3 | Lambda
t Microsoft Azure | Azure
t Google Cloud | GCP | Google Cloud Platform
t Firebase
t Supabase
t Vercel
t Heroku
t Nginx
t Jira
t Confluence
t Trello
t Asana
t Notion
t Slack
t Postman
t Figma
t Sketch
t Adobe XD
t Adobe Photoshop | Photoshop
t Adobe Illustrator | Illustrator
t Adobe InDesign | InDesign
t Adobe Premiere Pro | Premiere Pro | Premiere
t After Effects
t Adobe Creative Suite | Adobe Creative Cloud | Creative Cloud
t Canva
t Blender
t AutoCAD
t SolidWorks
t CATIA
t Fusion 360
t Revit
t ANSYS
t Simulink
t LabVIEW
t Arduino
t Raspberry Pi
t PLC | PLC programming
t !Excel | Microsoft Excel | MS Excel | spreadsheets
t Pivot tables | pivot table | PivotTables
t VLOOKUP | XLOOKUP | INDEX MATCH
t Power Query
t Microsoft Office | MS Office | Office 365 | Microsoft 365
t Microsoft Word | MS Word
t PowerPoint | Microsoft PowerPoint
t Outlook
t Google Workspace | G Suite | Google Sheets | Google Docs
t Power BI | PowerBI
t Tableau
t Looker | Looker Studio | Data Studio
t Qlik | QlikView | Qlik Sense
t Alteryx
t !SAS
t SPSS | IBM SPSS
t Stata
t NVivo
t Jupyter | Jupyter Notebook | JupyterLab
t pandas
t NumPy
t SciPy
t scikit-learn | sklearn
t TensorFlow
t PyTorch
t Keras
t Hugging Face | Transformers
t OpenCV
t Matplotlib | Seaborn | Plotly
t LangChain
t Salesforce | SFDC
t HubSpot
t SAP | SAP ERP | SAP S/4HANA
t Oracle NetSuite | NetSuite
t Xero
t QuickBooks
t Sage
t Bloomberg Terminal | Bloomberg
t Capital IQ | S&P Capital IQ
t FactSet
t Refinitiv | Eikon
t Google Analytics | GA4
t Google Ads | AdWords
t Meta Ads | Facebook Ads
t Google Tag Manager | GTM
t SEMrush
t Ahrefs
t Mailchimp
t Hootsuite
t WordPress
t Shopify
t Webflow
t Zendesk
t ServiceNow
t Workday
t Selenium
t Cypress
t Playwright
t Jest | Vitest
t JUnit
t pytest
t Wireshark
t Kali Linux
t Metasploit
t Burp Suite
t Splunk
t Nmap

h Software engineering | software development
h Full-stack development | full stack | full-stack
h Front-end development | frontend | front end
h Back-end development | backend | back end
h Web development
h Mobile development | app development
h Object-oriented programming | OOP | object oriented
h Data structures | data structures and algorithms | DSA
h Algorithms
h System design | systems design
h Software testing | testing | QA | quality assurance
h Unit testing | unit tests
h Test automation | automated testing
h Test-driven development | TDD
h Agile | Agile methodology | agile development
h Scrum
h Kanban
h DevOps
h Cloud computing | cloud
h Database design | data modelling | data modeling
h Data analysis | data analytics | analysing data | analyzing data
h Data visualisation | data visualization | dashboards | dashboarding
h Data cleaning | data wrangling | data preparation
h Data engineering | data pipelines | ETL | ELT
h Data science
h Statistics | statistical analysis | statistical modelling
h Regression | regression analysis | linear regression
h Hypothesis testing
h A/B testing | split testing | experimentation
h Machine learning | ML
h Deep learning | neural networks
h Natural language processing | NLP
h Computer vision
h Artificial intelligence | AI
h Generative AI | GenAI | LLMs | large language models
h Prompt engineering
h Predictive modelling | predictive modeling | forecasting
h Time series analysis | time series
h Big data
h Business intelligence | BI
h Data governance
h Cybersecurity | cyber security | information security | infosec
h Network security
h Penetration testing | pen testing | ethical hacking
h Vulnerability assessment
h Incident response
h Threat intelligence
h Cryptography | encryption
h Identity and access management | IAM
h Networking | TCP/IP | network administration
h UX design | user experience | UX
h UI design | user interface design | UI
h User research | usability testing
h Wireframing | wireframes | prototyping
h Interaction design
h Accessibility | WCAG | a11y
h Graphic design
h Product management
h Product strategy
h Roadmapping | product roadmap
h User stories | requirements gathering
h Business analysis
h Process improvement | continuous improvement | process optimisation
h Lean | Lean Six Sigma | Six Sigma
h Project management
h Stakeholder management | managing stakeholders
h Risk management
h Change management
h Financial modelling | financial modeling | three-statement model | DCF
h Financial analysis
h Valuation | company valuation
h Accounting | bookkeeping
h Financial reporting
h Management accounts | management accounting
h Budgeting | budget management
h Forecasting financial | financial forecasting | FP&A
h Auditing | audit | external audit | internal audit
h Tax | taxation
h Corporate finance
h Investment banking | M&A | mergers and acquisitions
h Equity research
h Private equity
h Asset management | portfolio management
h Credit analysis | credit risk
h Market risk
h Derivatives
h Fixed income
h Trading
h Accounts payable | AP
h Accounts receivable | AR
h Reconciliations | bank reconciliation | account reconciliation
h Payroll
h IFRS
h GAAP | UK GAAP | US GAAP
h Anti-money laundering | AML | KYC
h Regulatory compliance | compliance
h Due diligence
h Market research
h Competitor analysis | competitive analysis
h Digital marketing
h Social media marketing | social media
h Content marketing
h Content creation
h Copywriting
h Search engine optimisation | SEO | search engine optimization
h Search engine marketing | SEM | PPC | pay per click | paid search
h Email marketing
h Marketing analytics
h Brand management | branding
h Campaign management | campaigns
h Influencer marketing
h Public relations | PR
h Event management | event planning | events
h Customer service | customer support
h Customer success
h Account management
h Business development
h Lead generation
h B2B sales | B2B
h B2C
h CRM | customer relationship management
h Cold calling
h Negotiation
h Recruitment | recruiting | talent acquisition
h Onboarding
h Employee relations
h Learning and development | L&D
h Supply chain management | supply chain
h Logistics
h Procurement | purchasing | sourcing
h Inventory management | stock control
h Operations management | operations
h Demand planning
h Quality control | QC
h Health and safety | H&S
h CAD | computer-aided design
h Finite element analysis | FEA
h Computational fluid dynamics | CFD
h Thermodynamics
h Fluid mechanics
h Structural analysis | structural engineering
h Circuit design | PCB design
h Embedded systems | embedded software
h Signal processing | DSP
h Control systems
h Robotics
h Manufacturing | lean manufacturing
h Laboratory skills | lab work | wet lab
h PCR
h Cell culture
h Microscopy
h Clinical research | clinical trials
h Good Clinical Practice | GCP clinical
h Good Laboratory Practice | GLP
h Patient care
h Pharmacology
h Bioinformatics
h Epidemiology
h Legal research
h Contract drafting | drafting contracts
h Litigation
h Commercial awareness
h Teaching | tutoring
h Curriculum development | lesson planning
h Safeguarding
h Research | academic research
h Literature review
h Qualitative research | interviews | focus groups
h Quantitative research | surveys
h Report writing | technical writing
h Translation
h Video editing
h Photography
h Journalism
h Policy analysis

s Communication | communication skills | communicating
s Written communication | writing skills
s Presentation skills | presenting | presentations | public speaking
s Teamwork | team player | collaboration | collaborative | working in a team
s Leadership | leading teams | team leadership
s Problem solving | problem-solving | solving problems
s Critical thinking
s Analytical skills | analytical | analytical thinking
s Attention to detail | detail-oriented | detail oriented
s Time management | prioritisation | prioritization
s Organisation | organisational skills | organization | organized | organised
s Adaptability | adaptable | flexibility
s Creativity | creative
s Initiative | proactive | self-starter
s Interpersonal skills | people skills | relationship building
s Customer focus | customer-focused | customer-centric
s Commercial acumen | business acumen
s Resilience
s Mentoring | coaching
s Decision making | decision-making
s Multitasking
s Curiosity | eager to learn | willingness to learn
s Work ethic
s Numeracy | numerical skills
s Ownership | accountability

c AWS Certified Solutions Architect | AWS Solutions Architect
c AWS Certified Cloud Practitioner | AWS Cloud Practitioner
c Microsoft Azure Fundamentals | AZ-900
c Google Cloud certification | Google Cloud Certified
c ACCA
c CIMA
c ACA | ICAEW
c CFA | CFA Level I | CFA Level 1
c FMVA
c PMP
c PRINCE2
c Certified ScrumMaster | CSM | Scrum Master certification
c CompTIA Security+ | Security+
c CompTIA A+
c CISSP
c CEH | Certified Ethical Hacker
c CIPD
c Google Analytics certification | GAIQ
c HubSpot certification
c Six Sigma Green Belt | Green Belt
c ITIL
c First Aid | first aid certificate
c DBS check | enhanced DBS
c Driving licence | driving license | full UK driving licence

d Bachelor's degree | Bachelor | Bachelors | BSc | B.Sc | BA | B.A | BEng | B.Eng | undergraduate degree | degree
d Master's degree | Master | Masters | MSc | M.Sc | MA | MEng | M.Eng | MBA | postgraduate degree
d PhD | Ph.D | doctorate | DPhil
d Computer Science | CS degree
d Engineering degree
d Mathematics | Maths | Math
d Economics
d Finance degree
d Accounting degree
d Business degree | Business Management | Business Administration
d STEM | STEM degree

j Software Engineer | Software Developer | SWE | Software Engineering Intern | Software Developer Intern
j Frontend Engineer | Front-end Developer | Frontend Developer
j Backend Engineer | Back-end Developer | Backend Developer
j Full Stack Developer | Full-stack Engineer | Full Stack Engineer
j Data Analyst | Junior Data Analyst | Data Analyst Intern
j Data Scientist
j Data Engineer
j Machine Learning Engineer | ML Engineer
j Business Analyst
j Product Manager | Associate Product Manager | APM
j Product Designer
j UX Designer | UI/UX Designer | UX/UI Designer
j DevOps Engineer | Site Reliability Engineer | SRE
j Cyber Security Analyst | Security Analyst | SOC Analyst
j QA Engineer | Test Engineer | QA Analyst
j Financial Analyst
j Investment Banking Analyst
j Analyst
j Accountant | Trainee Accountant | Graduate Accountant
j Auditor | Audit Associate
j Consultant | Management Consultant | Graduate Consultant
j Marketing Assistant | Marketing Executive | Marketing Coordinator
j Digital Marketing Executive | Digital Marketing Assistant
j Social Media Manager | Social Media Executive
j Content Writer | Copywriter
j Sales Executive | Sales Development Representative | SDR | Business Development Representative | BDR
j Account Manager
j Customer Success Manager
j HR Assistant | HR Coordinator | Recruitment Coordinator
j Recruiter | Recruitment Consultant
j Project Manager | Project Coordinator
j Operations Analyst | Operations Assistant
j Supply Chain Analyst
j Mechanical Engineer
j Civil Engineer
j Electrical Engineer
j Research Assistant
j Teaching Assistant
j Laboratory Technician | Lab Technician
`

export interface TaxonomyEntry {
  canonical: string
  kind: KeywordKind
  /** Each alias with whether it must match case-sensitively. Includes the canonical name. */
  aliases: { text: string; exact: boolean }[]
}

const KIND: Record<string, KeywordKind> = { h: 'hard', t: 'tool', s: 'soft', c: 'certification', d: 'degree', j: 'title', m: 'domain' }

function parse(data: string): TaxonomyEntry[] {
  const out: TaxonomyEntry[] = []
  for (const raw of data.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const kind = KIND[line[0] ?? '']
    if (!kind) throw new Error(`Bad taxonomy line: ${line}`)
    const parts = line.slice(2).split('|').map((p) => p.trim()).filter(Boolean)
    const aliases = parts.map((p) => (p.startsWith('!') ? { text: p.slice(1), exact: true } : { text: p, exact: false }))
    const canonical = aliases[0]?.text
    if (!canonical) continue
    out.push({ canonical, kind, aliases })
  }
  return out
}

export const TAXONOMY: readonly TaxonomyEntry[] = parse(DATA)
