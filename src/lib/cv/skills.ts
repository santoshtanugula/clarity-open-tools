/**
 * What a recruiter knows that a plain word search does not:
 *
 * 1. Two names for one thing: "AWS" is "Amazon Web Services", "P2P" is "procure to pay".
 * 2. A tool shows the kind of tool: Tableau answers "BI tools". It never works the other way
 *    round: "BI tools" in a CV does not show Tableau.
 * 3. Two tools of one kind are close, not the same: Tableau does not answer "Power BI", but it
 *    is worth telling the person about.
 *
 * The list is short on purpose and holds only plain cases. A name that means two things in
 * two trades ("PR", "AR", "SCM") is left out, and so are names that are everyday words.
 */

export interface Skill {
  id: string;
  /** For a kind of tool ("CRM software"): the tools that show it. */
  members: string[];
  /** For a tool: others of the same kind. */
  siblings: string[];
}

/**
 * One skill to a line, its names apart by "|". Names of up to four capitals ("ETL"), and
 * names marked "=", must keep their capitals: "Excel" is a program, "excel" is not.
 *
 * A name marked "~" is near enough to count as a match, but not the same thing: a part of it
 * ("packaged foods" and FMCG), a level of it ("Black Belt" and Six Sigma) or a version of it
 * (GA4). It is never written into someone's CV for them. When in doubt, mark it.
 */
const SAME = `
KPI | KPIs | key performance indicator | key performance indicators
OKR | OKRs | objectives and key results
P&L | PnL | profit and loss | profit & loss
B2B | business to business
B2C | business to consumer | ~D2C | ~direct to consumer
GTM | go to market
SLA | SLAs | service level agreement | service level agreements
SOP | SOPs | standard operating procedure | standard operating procedures
ROI | return on investment
NPS | net promoter score
CSAT | customer satisfaction score
TAT | turnaround time | turn around time
MIS | MIS reports | MIS reporting | management information system | management information systems
FP&A | financial planning and analysis | financial planning & analysis
M&A | mergers and acquisitions | mergers & acquisitions
P2P | PTP | procure to pay | purchase to pay
O2C | OTC | order to cash
R2R | RTR | record to report
TDS | tax deducted at source | ~TDS returns | ~TDS filing
accounts payable | ~vendor invoices | ~supplier invoices
accounts receivable | ~customer collections
bank reconciliation | bank reconciliations | bank reconciliation statement | reconciled bank accounts | ~bank recon | ~matched bank statement | ~matched bank statements | ~matching bank statement | ~matching bank statements
month end close | month end closing | monthly close | ~monthly books | ~closed the books | ~close the books | ~closing the books
IFRS | international financial reporting standards
SOX | Sarbanes Oxley
QA | quality assurance
QC | quality control
EHS | HSE | environment health and safety | health safety and environment
TPM | total productive maintenance
OEE | overall equipment effectiveness
5S | five S
preventive maintenance | preventative maintenance | ~planned maintenance
L&D | learning and development | learning & development
HRBP | HR business partner | HR business partnering | human resources business partner
talent acquisition | recruitment | recruiting | ~hiring
onboarding | ~induction | ~new joiner induction
attrition | ~employee turnover | ~staff turnover
ICU | intensive care unit | intensive care | ~critical care
OPD | outpatient department | outpatient
BLS | basic life support
ACLS | advanced cardiac life support | advanced cardiovascular life support
EMR | ~EHR | electronic medical records | ~electronic health records
last mile delivery | last mile | last mile logistics
3PL | third party logistics
FMCG | CPG | ~consumer goods | ~packaged foods | fast moving consumer goods | consumer packaged goods
BFSI | banking and financial services | banking financial services and insurance
edtech | ed tech | education technology
fintech | fin tech | financial technology
SEO | search engine optimisation | search engine optimization
SEM | search engine marketing
CTR | click through rate
CAC | customer acquisition cost | ~cost per acquisition
LTV | CLV | lifetime value | customer lifetime value
A/B testing | A/B tests | A/B test | AB testing | split testing | split tests
UX | user experience
UI | user interface
CMS | content management system | content management systems
ML | machine learning
AI | artificial intelligence
NLP | natural language processing
LLM | LLMs | large language model | large language models
GenAI | generative AI | gen AI
RAG | retrieval augmented generation
RPA | robotic process automation
ETL | ~ELT | extract transform load | ~data pipelines
OOP | object oriented programming | ~object oriented design
TDD | test driven development
UAT | user acceptance testing | user acceptance test
SDLC | software development life cycle | software development lifecycle
CI/CD | CICD | ~continuous integration | ~continuous delivery | ~continuous deployment
IaC | infrastructure as code
API | APIs | application programming interface
REST | REST API | REST APIs | RESTful API | RESTful APIs | RESTful services | RESTful web services
SaaS | software as a service
microservices | micro services | microservice architecture | microservices architecture
JavaScript | =JS | ~ES6
TypeScript | =TS
Python
Java
Node.js | NodeJS | =Node
HTML | HTML5
CSS | CSS3
Golang | Go lang
C# | C sharp
C++ | CPP
`;

/** A kind of tool, then ">", then the tools of that kind, each with its own names by "|". */
const KINDS = `
cloud platforms | cloud platform | cloud services | cloud computing | cloud infrastructure | cloud technologies | public cloud | cloud > AWS | Amazon Web Services ; =Azure | Microsoft Azure ; GCP | Google Cloud | Google Cloud Platform
GST | goods and services tax > GST returns | GST return | GST return filing | ~GST filing | ~GST filings | ~GSTR 1 | ~GSTR 3B
BI tools | BI tool | business intelligence | business intelligence tools | data visualisation | data visualization | data visualisation tools | data visualization tools | dashboarding tools > =Tableau ; Power BI | PowerBI | MS Power BI | Microsoft Power BI ; =Looker | ~Looker Studio | ~Google Data Studio ; Qlik | ~QlikView | ~Qlik Sense ; Metabase
SQL | relational databases | relational database | RDBMS | SQL databases > PostgreSQL | Postgres ; MySQL ; SQL Server | MS SQL | Microsoft SQL Server | MSSQL ; Oracle Database | Oracle DB | ~PL/SQL ; MariaDB
NoSQL | NoSQL databases | non relational databases > MongoDB | Mongo DB ; DynamoDB ; Cassandra ; Couchbase
CRM | CRM software | CRM tools | CRM tool | CRM system | CRM systems | customer relationship management > Salesforce | =SFDC | Salesforce.com | ~Salesforce Service Cloud | ~Salesforce Sales Cloud ; HubSpot | Hub Spot ; Zoho CRM ; Microsoft Dynamics | Dynamics 365 ; LeadSquared ; Pipedrive
ERP | ERP software | ERP system | ERP systems | enterprise resource planning > SAP | SAP S/4HANA | SAP ERP | ~SAP HANA ; Oracle ERP | ~Oracle Financials | ~Oracle Fusion ; NetSuite | Oracle NetSuite ; Odoo
accounting software | accounting packages | accounting tools > =Tally | =TALLY | Tally ERP | Tally ERP 9 | TallyPrime | Tally Prime ; QuickBooks | Quick Books ; Zoho Books ; =Xero | =XERO ; =Busy
HRMS | HRIS | HR software | HR systems | human resource management system > Workday ; Darwinbox ; Keka ; greytHR ; Zoho People ; SuccessFactors | SAP SuccessFactors ; BambooHR
ATS | applicant tracking system | applicant tracking systems > Greenhouse ; =Lever ; Taleo ; iCIMS ; Naukri RMS
test automation | automated testing | automation testing | automated tests | automated test > Selenium | Selenium WebDriver ; Cypress ; Playwright ; Appium ; TestNG ; Katalon
version control | version control systems | source control > =Git ; GitHub ; GitLab ; Bitbucket
agile | agile methodology | agile methodologies | agile ways of working | agile delivery > =Scrum | scrum master ; Kanban ; sprint planning | sprints ; SAFe agile | Scaled Agile
containers | containerisation | containerization | container orchestration > Docker ; Kubernetes | K8s | ~EKS | ~AKS | ~GKE ; OpenShift ; Helm charts
infrastructure automation | configuration management tools > Terraform ; CloudFormation ; Ansible ; Pulumi
CI/CD tools | CI tools | build pipelines > Jenkins ; GitHub Actions ; GitLab CI ; CircleCI ; Azure DevOps
monitoring tools | observability | observability tools > Datadog ; Grafana ; Prometheus ; New Relic ; Splunk
message queues | message brokers | event streaming > Kafka | Apache Kafka ; RabbitMQ ; ActiveMQ
data warehouse | data warehousing | data warehouses > Snowflake ; BigQuery ; Redshift | Amazon Redshift ; Databricks ; Teradata
deep learning | deep learning frameworks | ML frameworks > PyTorch ; TensorFlow ; Keras
statistical software | statistical tools | statistical packages > SPSS ; =SAS ; Stata ; Minitab
front end frameworks | frontend frameworks | front end framework | JavaScript frameworks > =React | React.js | ReactJS ; =Angular | AngularJS ; Vue | Vue.js | VueJS ; Next.js | NextJS ; Svelte
back end frameworks | backend frameworks | web frameworks > Spring Boot | ~Spring framework ; Django ; =Flask ; FastAPI ; Express.js | ExpressJS ; Ruby on Rails ; Laravel ; ASP.NET | ~.NET Core
mobile app development | mobile development > Flutter ; React Native ; Kotlin ; SwiftUI ; Android development ; iOS development
project management tools | project management software | project tracking tools > =Jira | =JIRA ; Asana ; Trello ; Monday.com ; MS Project | Microsoft Project ; Basecamp ; ClickUp
design tools | design software | prototyping tools > Figma ; =Sketch ; Adobe XD ; InVision
graphic design tools | graphic design software | Adobe Creative Suite | Adobe Creative Cloud > Photoshop | Adobe Photoshop ; Illustrator | Adobe Illustrator ; InDesign ; Canva ; CorelDRAW | Corel Draw
performance marketing | paid media | paid marketing | paid campaigns | digital advertising | PPC | pay per click > Google Ads | Google AdWords | AdWords ; Meta Ads | Facebook Ads | ~Instagram Ads ; LinkedIn Ads ; Bing Ads | Microsoft Ads
web analytics | web analytics tools | digital analytics > Google Analytics | ~GA4 ; Adobe Analytics ; Mixpanel ; Amplitude ; Hotjar
email marketing | email marketing tools | marketing automation > Mailchimp ; Klaviyo ; Marketo ; Pardot ; Brevo ; CleverTap ; MoEngage
SEO tools > Semrush ; Ahrefs ; Search Console | Google Search Console ; Screaming Frog
ticketing tools | ticketing system | ticketing systems | helpdesk software | ITSM | ITSM tools > ServiceNow | Service Now ; Zendesk ; Freshdesk ; Freshservice ; BMC Remedy
LMS | learning management system | learning management systems > Moodle ; =Canvas | Canvas LMS ; Google Classroom ; Blackboard Learn ; TalentLMS ; Cornerstone OnDemand
e-learning authoring tools | elearning authoring tools > Articulate Storyline | =Storyline | ~Articulate 360 | ~Articulate Rise ; Adobe Captivate | =Captivate ; Camtasia ; Lectora
CAD | CAD software | CAD tools | computer aided design > AutoCAD | Auto CAD ; SolidWorks | Solid Works ; CATIA ; =Creo ; Revit ; Siemens NX
building management | BIM | building information modelling > Navisworks ; Tekla
MS Office | Microsoft Office | Office 365 | Microsoft 365 | MS Office suite > =Excel | MS Excel | Microsoft Excel | advanced Excel | =EXCEL ; PowerPoint | MS PowerPoint | Power Point ; MS Word | Microsoft Word
statutory compliance | labour law compliance | labor law compliance > PF and ESI | PF & ESI | PF/ESI | PF, ESI | ~provident fund ; POSH Act | POSH
process improvement | continuous improvement | process excellence > Six Sigma | Lean Six Sigma | ~Green Belt | ~Black Belt ; Kaizen ; Lean manufacturing | ~lean management
`;

/**
 * A field of work, then ">", then tools that nobody uses outside it. Unlike the kinds above,
 * these tools do not stand in for one another.
 */
const FIELDS = `
back end development | backend development | back end systems | backend systems | back end services | backend services | back end engineering | backend engineering | server side development > Spring Boot ; Django ; =Flask ; FastAPI ; Express.js ; Laravel ; Ruby on Rails ; ASP.NET ; microservices
front end development | frontend development | front end engineering | frontend engineering > =React ; =Angular ; Vue ; Next.js ; Svelte
event driven systems | event driven architecture | event driven services > Kafka ; RabbitMQ ; ActiveMQ
`;

const SKILLS = new Map<string, Skill>();
/** Each name, without its spaces and marks, and the skill it belongs to. */
const NAMES = new Map<
  string,
  { id: string; exact: string[] | null; spelling: string; loose: boolean }
>();
const written: string[] = [];

/** "Month-end close" and "month end close" are one name. */
export const keyOf = (name: string) => name.toLowerCase().replace(/[\s./&-]+/g, "");

function addSkill(line: string): string {
  const names = line.split("|").map((n) => n.trim());
  const id = (names[0] ?? "").replace(/^[=~]/, "");
  if (!SKILLS.has(id)) SKILLS.set(id, { id, members: [], siblings: [] });
  for (const name of names) {
    const loose = name.startsWith("~");
    const plain = name.replace(/^[=~]/, "");
    const exact = name.startsWith("=") || /^[A-Z]{2,4}$/.test(plain);
    const key = keyOf(plain);
    // "JIRA" and "Jira" are both right, so a name may have more than one exact spelling.
    const known = NAMES.get(key);
    const free = !exact || known?.exact === null;
    NAMES.set(key, {
      id,
      exact: free ? null : [...(known?.exact ?? []), plain],
      spelling: known?.spelling ?? plain,
      loose,
    });
    written.push(plain);
  }
  return id;
}

for (const line of SAME.trim().split("\n")) addSkill(line);
for (const line of KINDS.trim().split("\n")) {
  const [kind = "", tools = ""] = line.split(">");
  const id = addSkill(kind);
  const members = tools.split(";").map(addSkill);
  SKILLS.get(id)?.members.push(...members);
  for (const member of members)
    SKILLS.get(member)?.siblings.push(...members.filter((m) => m !== member));
}

for (const line of FIELDS.trim().split("\n")) {
  const [field = "", tools = ""] = line.split(">");
  SKILLS.get(addSkill(field))?.members.push(...tools.split(";").map(addSkill));
}

/** A name as it is usually written: "power bi" is "Power BI". */
export const usualSpelling = (said: string) => NAMES.get(keyOf(said))?.spelling ?? said;

/** One-word names that are written with a capital, by their small letters: "excel" is "Excel". */
export const capitalNames = new Map(
  [...NAMES.values()]
    .flatMap((n) => n.exact ?? [n.spelling])
    .filter((name) => /[A-Z]/.test(name) && !/\s/.test(name))
    .reverse()
    .map((name) => [name.toLowerCase(), name]),
);

const COUNTED = "reconciled(?:\\s(?:\\d{1,4}|all|the))?";
/** Longest first, so "Google Cloud" is never read as "cloud". Spaces and hyphens are one. */
const ANY_NAME = new RegExp(
  `(?<![A-Za-z0-9+#])(?:${[...new Set(written)]
    .sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s-]/g, "[\\s-]{1,3}"))
    // "Reconciled 6 bank accounts".
    .map((n) => n.replace(/^reconciled\[/, `${COUNTED}[`))
    .join("|")})(?![A-Za-z0-9+#]|&[A-Z])`,
  "gi",
);

export interface SkillMention {
  skill: Skill;
  /** The name as written in the text. */
  said: string;
  index: number;
}

/** Every skill named in a text, in order. */
export function skillsIn(text: string): SkillMention[] {
  const out: SkillMention[] = [];
  for (const m of text.matchAll(ANY_NAME)) {
    const name = NAMES.get(keyOf(m[0].replace(/^(reconciled)\s(?:\d{1,4}|all|the)\s/i, "$1 ")));
    const skill = name && SKILLS.get(name.id);
    if (!skill || (name.exact && !name.exact.includes(m[0]))) continue;
    out.push({ skill, said: m[0], index: m.index });
  }
  return out;
}

/** The first place a CV names each skill. */
export type SkillsShown = Map<string, { said: string; index: number }>;

export function skillsShown(cvText: string): SkillsShown {
  const shown: SkillsShown = new Map();
  for (const { skill, said, index } of skillsIn(cvText))
    if (!shown.has(skill.id)) shown.set(skill.id, { said, index });
  return shown;
}

/** The skill itself, or for a kind of tool, any tool of that kind. */
export const showsSkill = (skill: Skill, cv: SkillsShown) =>
  cv.get(skill.id) ?? skill.members.map((m) => cv.get(m)).find((m) => m !== undefined) ?? null;

/** Another tool of the same kind, for when the one asked for is not there. */
export const nearSkill = (skill: Skill, cv: SkillsShown) =>
  skill.siblings.map((m) => cv.get(m)).find((m) => m !== undefined) ?? null;

const ONLY_COMMA = /^\s?,\s?$/;
const SAYS_OR = /^\s?,?\s?(?:or|and\/or|\/)\s?$/i;
const EXAMPLES = /^\s?[,(–-]?\s?(?:such as|like|e\.?g\.?,?|for example,?|eg:?|\()\s?$/i;

/**
 * Skills of which one is enough: "Java, Python or C#", and examples of a kind, "BI tools
 * (Tableau, Power BI)". Each list is a run of neighbours; plain "A, B and C" asks for all.
 */
export function oneIsEnough(text: string, mentions: SkillMention[]): SkillMention[][] {
  const lists: SkillMention[][] = [];
  let run: SkillMention[] = [];
  let choice = false;
  const close = () => {
    if (choice && run.length > 1) lists.push(run);
    run = [];
    choice = false;
  };
  mentions.forEach((mention, i) => {
    const before = mentions[i - 1];
    if (before) {
      const between = text.slice(before.index + before.said.length, mention.index);
      const example = EXAMPLES.test(between) && before.skill.members.includes(mention.skill.id);
      if (SAYS_OR.test(between) || example) choice = true;
      else if (!ONLY_COMMA.test(between)) close();
    }
    run.push(mention);
  });
  close();
  return lists;
}

/**
 * The name to add beside the one a CV uses, when both are the same thing in other words:
 * "P2P" beside "procure to pay". Null when they are not strictly the same, or so alike that
 * it would read as a stutter ("MS Excel (Excel)").
 */
export function sameThing(said: string, asked: string): string | null {
  const a = NAMES.get(keyOf(said));
  const b = NAMES.get(keyOf(asked));
  if (!a || !b || a.id !== b.id || a.loose || b.loose) return null;
  if (SKILLS.get(a.id)?.members.length) return null;
  const [x, y] = [stemmed(said), stemmed(asked)];
  if (x.join("").includes(y.join("")) || y.join("").includes(x.join(""))) return null;
  if (x.length > 1 && y.length > 1 && x[x.length - 1] === y[y.length - 1]) return null;
  // A plain name keeps the job's hyphens but not its capital: "month-end close".
  return /^[a-z]/.test(b.spelling) ? asked.toLowerCase() : b.spelling;
}
/** A near-enough phrase in plain words ("monthly books"). A name such as "GA4" is not one. */
export const isLoosePhrase = (said: string) => {
  const name = NAMES.get(keyOf(said));
  return Boolean(name?.loose && /^[a-z]/.test(name.spelling));
};
const stemmed = (name: string) =>
  name
    .toLowerCase()
    .replace(/isation/g, "ization")
    .split(/[\s./&-]+/)
    .map((w) => w.replace(/s$/, ""));
