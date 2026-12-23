/**
 * Made-up job posts in the shapes people really meet them, with the requirements a careful
 * reader would write down. Everything else (perks, legal notices, how to apply) is left out.
 */
export interface JobPost {
  id: string;
  text: string;
  must: string[];
  nice: string[];
}

export const JOB_POSTS: JobPost[] = [
  {
    id: "a job-site post with a candidate profile and key skills",
    must: [
      "5-8 years of FMCG sales experience.",
      "Good knowledge of general trade.",
      "Two wheeler and valid licence required.",
      "UG: Any Graduate",
      "PG: MBA/PGDM in Marketing",
      "Channel Sales",
      "Distributor Management",
      "General Trade",
      "Secondary Sales",
    ],
    nice: [
      "Achieve monthly sales targets across 40 distributors.",
      "Appoint new distributors in uncovered towns.",
    ],
    text: `Job description
About the job
Contoso Retail is hiring an Area Sales Manager for Pune.

Roles and Responsibilities
Achieve monthly sales targets across 40 distributors.
Appoint new distributors in uncovered towns.

Desired Candidate Profile
5-8 years of FMCG sales experience.
Good knowledge of general trade.
Two wheeler and valid licence required.

Perks and Benefits
Medical insurance, fuel allowance.

Role: Area Sales Manager
Industry Type: FMCG
Department: Sales & Business Development
Employment Type: Full Time, Permanent
Education
UG: Any Graduate
PG: MBA/PGDM in Marketing
Key Skills
Channel Sales
Distributor Management
General Trade
Secondary Sales`,
  },
  {
    id: "paragraphs under friendly headings, with a legal notice at the end",
    must: [
      "You have shipped backend services in Java or Go and you care about clean code.",
      "You are comfortable with PostgreSQL and Kafka.",
      "You have at least 4 years of experience.",
    ],
    nice: ["Own the ledger service end to end.", "Work with product and risk teams."],
    text: `About the job

We are a fast-growing payments company with 300 people. We were founded in 2015 and have raised three rounds.

Who You Are

You have shipped backend services in Java or Go and you care about clean code. You are comfortable with PostgreSQL and Kafka. You have at least 4 years of experience.

What You'll Do

Own the ledger service end to end. Work with product and risk teams.

Equal opportunity
We do not discriminate on the basis of race, religion or gender.`,
  },
  {
    id: "a forwarded message",
    must: ["Exp: 2-4 yrs", "Tally Prime, GST returns, TDS, MS Excel", "B.Com / M.Com"],
    nice: [],
    text: `Hiring!! Accounts Executive | Location: Surat | Exp: 2-4 yrs | CTC: up to 4 LPA
Skills: Tally Prime, GST returns, TDS, MS Excel
Qualification: B.Com / M.Com
Immediate joiners preferred. Send CV to jobs@example.com`,
  },
  {
    id: "emoji for headings and bullets",
    must: ["3+ years in performance marketing", "Strong with GA4 and Looker Studio"],
    nice: [
      "Google Ads and Meta Ads with a budget of ₹30 lakh a month",
      "SEO and content calendar",
      "Experience in D2C is a plus",
    ],
    text: `🚀 We're hiring a Growth Marketer!

🎯 What you'll own
✅ Google Ads and Meta Ads with a budget of ₹30 lakh a month
✅ SEO and content calendar

💡 What we're looking for
👉 3+ years in performance marketing
👉 Strong with GA4 and Looker Studio
👉 Experience in D2C is a plus

🎁 What's in it for you
👉 ESOPs
👉 Health cover for your family`,
  },
  {
    id: "one paragraph with no headings",
    must: [
      "Candidates must have a B.Sc Nursing or GNM with a valid Kerala Nursing Council registration.",
      "A minimum of 2 years of ICU experience is required.",
    ],
    nice: ["BLS and ACLS certification will be an advantage."],
    text: `The Example Hospital, Kochi invites applications for the post of Staff Nurse (ICU). Candidates must have a B.Sc Nursing or GNM with a valid Kerala Nursing Council registration. A minimum of 2 years of ICU experience is required. BLS and ACLS certification will be an advantage. The hospital offers accommodation and meals.`,
  },
  {
    id: "a company form with lettered lists",
    must: ["10+ years in supply chain, of which 3 years leading teams", "SAP APO or Kinaxis"],
    nice: [
      "Demand planning for 6 plants",
      "Negotiate freight contracts",
      "Lean Six Sigma Green Belt preferred",
    ],
    text: `JOB TITLE: Senior Manager - Supply Chain
REPORTS TO: Head of Operations
KEY ACCOUNTABILITIES:
1. Demand planning for 6 plants
2. Negotiate freight contracts
KNOWLEDGE, SKILLS & EXPERIENCE:
a) 10+ years in supply chain, of which 3 years leading teams
b) SAP APO or Kinaxis
c) Lean Six Sigma Green Belt preferred
DIMENSIONS:
Budget: INR 40 crore`,
  },
];

/** Written after the rules were finished, to see whether they hold on posts they never met. */
export const UNSEEN_POSTS: JobPost[] = [
  {
    id: "a remote role with a day in the life",
    must: [
      "Fluent written English.",
      "2+ years answering customers by chat or email.",
      "You know Zendesk or Freshdesk.",
    ],
    nice: ["Answer 40 chats a day.", "Write help articles.", "French is a bonus."],
    text: `Customer Support Specialist (Remote)

About us
Tailspin Maps helps 2 million walkers find paths.

A day in the role
- Answer 40 chats a day.
- Write help articles.

What we need from you
- Fluent written English.
- 2+ years answering customers by chat or email.
- You know Zendesk or Freshdesk.
- French is a bonus.

What you get
- 28 days off.
- A laptop of your choice.

How to apply
Send us your CV and a short note.`,
  },
  {
    id: "a government style notice",
    must: [
      "Master's degree in Social Work.",
      "Minimum 3 years of field experience in rural areas.",
      "Working knowledge of Hindi.",
    ],
    nice: ["Experience with self-help groups."],
    text: `NOTICE FOR ENGAGEMENT OF PROJECT OFFICER

Essential Qualification: Master's degree in Social Work.
Minimum 3 years of field experience in rural areas.
Working knowledge of Hindi.
Desirable: Experience with self-help groups.
Salary: Rs 45,000 per month
Apply by 10 January to the address below.`,
  },
  {
    id: "a one-line opening with facts",
    must: ["Experience: 5+ years", "Power BI, SQL, DAX, Python"],
    nice: [],
    text: `Data Analyst | Experience: 5+ years | Location: Bengaluru (hybrid) | Budget: 18 LPA
Must have skills: Power BI, SQL, DAX, Python
Contact hr@example.com`,
  },
];
