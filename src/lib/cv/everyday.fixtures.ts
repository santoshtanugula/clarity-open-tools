/** Made-up CVs and job posts from everyday trades, in shapes that are easy to misread. */
import type { MessyCase } from "./messy.fixtures";

export const EVERYDAY: MessyCase[] = [
  {
    id: "one bank, two branches",
    name: "S. Karthikeyan, MBA",
    roles: [
      ["Deputy Branch Manager (AVP)", 3],
      ["Relationship Manager", 1],
      ["Gold Loan Officer", 1],
    ],
    years: 12,
    mustMissing: ["Prior branch P&L exposure"],
    shows: ["CASA", "Tamil"],
    lacks: ["P&L"],
    clean: ["Coimbatore, Tamil Nadu | 98000 00101 | karthik.s@example.com"],
    cv: `S. Karthikeyan, MBA
Coimbatore, Tamil Nadu | M: 98000 00101 | E: karthik.s@example.com

Profile
Retail banker with 11 years across branch operations, CASA and gold loans.

Career History

SAMPLE BANK LTD., Coimbatore
Deputy Branch Manager (AVP)                                         July 2021 – Present
◦ Grew CASA book from ₹42 Cr to ₹68 Cr in 2 years
◦ Zero adverse remarks in 3 straight audits
◦ Coach 9 relationship managers

SAMPLE BANK LTD., Salem
Relationship Manager                                                April 2017 – June 2021
◦ Managed 340 HNI customers, 121% of insurance target in FY20

PLACEHOLDER FINANCE, Erode
Gold Loan Officer                                                   June 2014 – March 2017
◦ Disbursed ₹2 Cr a month

Education
MBA (Finance), Example University, 2014
B.Com, Example College, 2012

Languages: Tamil, English, Malayalam`,
    job: `Branch Manager
Example Small Finance Bank, Coimbatore
Key Responsibilities:
1. Drive CASA and retail asset growth
2. Ensure audit and KYC compliance
3. Manage a team of 15
Eligibility:
1. Graduate/MBA with 8-12 years in retail banking
2. Fluency in Tamil
3. Prior branch P&L exposure`,
  },
  {
    id: "schools in a numbered list, marks in a table",
    name: "Mrs. Sunita Sharma",
    roles: [
      ["Example Public School, Jaipur - PGT Physics", 2],
      ["Sample Vidyalaya, Ajmer - TGT Science", 2],
    ],
    years: 11,
    mustMissing: [],
    shows: ["B.Ed", "smart board"],
    lacks: [],
    clean: ["Taught classes VIII to X", "B.Sc | Example University | 2011 | 68%"],
    cv: `Name: Mrs. Sunita Sharma
Mobile: 98000-00102
Email: sunita.s@example.com

Objective: To work in a school where I can use my skills.

Teaching Experience:
1) Example Public School, Jaipur - PGT Physics (April 2019 to present)
   Teaching classes XI and XII, 96% pass result in board exam 2024
   Prepared 40 students for JEE, 6 selected
2) Sample Vidyalaya, Ajmer - TGT Science (July 2015 to March 2019)
   Taught classes VIII to X
   Organised science fair for 300 students

Educational Qualification:
Degree | Board/University | Year | Percentage
M.Sc Physics | Example University | 2013 | 71%
B.Ed | Example University | 2015 | 78%
B.Sc | Example University | 2011 | 68%

Computer Skills: MS Office, Google Classroom, smart board`,
    job: `PGT Physics
CBSE school, Jaipur
Qualification: M.Sc Physics with B.Ed
Experience: minimum 3 years teaching classes XI-XII
Must know smart board and online teaching tools`,
  },
  {
    id: "dates like 03.2022, skills in groups",
    name: "Arjun Mehta",
    roles: [
      ["Senior DevOps Engineer", 3],
      ["Cloud Engineer", 2],
      ["System Administrator", 1],
    ],
    years: 9,
    mustMissing: [],
    shows: ["AWS", "Kubernetes", "Terraform"],
    lacks: ["production"],
    clean: ["Cloud: AWS (EKS, RDS, IAM), Azure (basic)"],
    cv: `ARJUN MEHTA
DevOps Engineer · Pune · +91 98000 00103 · arjun.m@example.com · github.com/arjun-example

SKILLS
Cloud: AWS (EKS, RDS, IAM), Azure (basic)
IaC: Terraform, Ansible
CI/CD: GitHub Actions, ArgoCD
Languages: Python, Bash

EXPERIENCE
Fabrikam Payments · Senior DevOps Engineer
03.2022 - present | Pune
- Moved 42 services to EKS with zero downtime
- Cut AWS bill 31% ($18k/month) with spot nodes and rightsizing
- On-call lead; MTTR went from 55 min to 12 min

Contoso Health · Cloud Engineer
08.2019 - 02.2022 | Remote
- Wrote 60+ Terraform modules used by 8 teams
- Set up GitHub Actions pipelines, deploys went from weekly to 20 a day

Litware · System Administrator
06.2017 - 07.2019 | Mumbai
- Looked after 120 Linux servers

CERTIFICATIONS
CKA (2023), AWS Solutions Architect Associate (2021)

EDUCATION
B.E. Computer Engineering, Example University, 2017`,
    job: `Senior DevOps Engineer
Must have
• 5+ yrs hands-on AWS
• Kubernetes in production
• Terraform or CloudFormation
• CI/CD with GitHub Actions / Jenkins
Good to have
• Go or Python scripting
• CKA certification`,
  },
  {
    id: "back after a career break",
    name: "Pooja Nair",
    roles: [
      ["Career Break (Parenting)", 1],
      ["HR Business Partner", 3],
      ["HR Executive", 2],
    ],
    years: 6,
    mustMissing: ["Employee relations and performance management"],
    shows: ["Darwinbox", "HRBP"],
    lacks: ["Employee relations"],
    clean: ["Career Break (Parenting)", "May 2023 – Present"],
    cv: `Pooja Nair
HR Professional returning to work
Hyderabad, India
pooja.nair@example.com | +91 98000 00104

SUMMARY
HR generalist with 7 years of experience. Took a planned break of 3 years for my daughter and now ready to come back.

EXPERIENCE

Career Break (Parenting)
May 2023 - Present
Completed SHRM-CP course and volunteered as HR advisor for a local NGO

HR Business Partner | Tailspin Tech | Hyderabad
Aug 2019 - Apr 2023
• Partnered with 5 business heads for a 400-person engineering team
• Brought attrition down from 24% to 15% in 18 months
• Rolled out Darwinbox to 1,200 employees

HR Executive | Sample Pharma | Hyderabad
June 2016 - July 2019
• Closed 85 positions a year
• Handled grievances for 2 factories

EDUCATION
MBA - HR, Example Institute, 2016

CERTIFICATIONS
SHRM-CP, 2025`,
    job: `HR Business Partner
Requirements
- 6+ years in HR, 2+ as HRBP
- Employee relations and performance management
- Experience with Workday or Darwinbox
- MBA HR preferred`,
  },
  {
    id: "headings in small letters",
    name: "Zoya Khan",
    roles: [
      ["Litware Pay, Senior Product Designer", 2],
      ["Contoso Travel, Product Designer", 2],
      ["Freelance, UI Designer", 1],
    ],
    years: 8,
    mustMissing: ["You've shipped consumer mobile apps end to end.", "A portfolio is a must."],
    shows: ["Figma"],
    lacks: ["portfolio"],
    clean: ["Product Designer\nMumbai | zoya@example.com", "SKILLS\nFigma, Framer"],
    cv: `zoya khan — product designer
zoya@example.com / zoya-example.design / Mumbai

about
I design money apps that first-time users understand.

experience

Litware Pay, Senior Product Designer (2023—now)
Redesigned onboarding: drop-off fell from 46% to 21%.
Built the design system, 140 components, used by 5 squads.

Contoso Travel, Product Designer (2020—2023)
Ran 60 user interviews and tested 14 prototypes in Figma.
Shipped the hotel booking flow; bookings up 18%.

Freelance, UI Designer (2019—2020)
Designed apps for 7 small businesses.

education
B.Des, Example Institute of Design, 2019

tools
Figma, Framer, Maze, Principle`,
    job: `Product Designer
What we're looking for:
You've shipped consumer mobile apps end to end. You're great in Figma. You run your own user research. 4+ years of experience. A portfolio is a must.`,
  },
  {
    id: "jobs told as bullets, projects below",
    name: "Venkatesh Rao",
    roles: [
      ["SAP Consultant, Contoso Consulting, Bangalore", 0],
      ["SAP Associate Consultant, Northwind IT Services, Chennai", 0],
      ["Client: Tailspin Motors", 2],
      ["Client: Example Cements", 2],
    ],
    years: 8,
    mustMissing: [],
    shows: ["GL", "Asset Accounting"],
    lacks: ["client facing"],
    clean: ["SAP Consultant, Contoso Consulting, Bangalore    Jan 2021 – till date"],
    cv: `Resume
VENKATESH RAO                                     Email: venkat.rao@example.com
SAP FICO Consultant                               Phone: +91-9800000105

Professional Summary:
➢ 7.5 years of experience in SAP FICO, of which 3 years in S/4HANA.
➢ Completed 3 end to end implementations and 2 rollouts.
➢ Strong in GL, AP, AR, AA and bank reconciliation.

Work Experience:
➢ Working as SAP Consultant in Contoso Consulting, Bangalore from Jan 2021 to till date.
➢ Worked as SAP Associate Consultant in Northwind IT Services, Chennai from June 2018 to Dec 2020.

Projects Profile:
Project #1
Client            : Tailspin Motors
Role              : SAP FICO Consultant
Duration          : Mar 2022 – Till date
Environment       : S/4HANA 2021
Responsibilities:
➢ Configured GL, AP, AR and new asset accounting for 4 company codes.
➢ Cut month-end closing from 8 days to 3.

Project #2
Client            : Example Cements
Role              : SAP FICO Consultant
Duration          : Jan 2021 – Feb 2022
Responsibilities:
➢ Migrated 1.2 lakh open items to S/4HANA.
➢ Trained 35 key users.

Academic Profile:
B.Com from Example University in 2017.`,
    job: `SAP FICO Consultant
Mandatory Skills: SAP FICO, S/4HANA
Experience: 6-9 Years
Location: Bangalore/Chennai
JD:
• Configuration of GL, AP, AR, Asset Accounting
• At least 2 end to end implementations
• Good client facing skills
Notice period: immediate to 30 days`,
  },
  {
    id: "several posts under one company",
    name: "Rahul Deshpande",
    roles: [
      ["Chief Operating Officer", 3],
      ["Vice President, Operations", 1],
      ["General Manager – West", 1],
      ["Regional Manager", 1],
      ["Management Trainee", 0],
    ],
    years: 21,
    mustMissing: [],
    shows: ["quick commerce", "logistics"],
    lacks: [],
    clean: ["Chief Operating Officer | Logistics & Quick Commerce"],
    cv: `RAHUL DESHPANDE
Chief Operating Officer | Logistics & Quick Commerce
Mumbai | rahul.d@example.com | +91 98000 00106 | linkedin.com/in/rahul-example

EXECUTIVE SUMMARY
Operations leader with 19 years in logistics and quick commerce. Built and ran networks in 14 cities.

PROFESSIONAL EXPERIENCE

FABRIKAM QUICK COMMERCE                                                   2020 – Present
Chief Operating Officer (2022 – Present)
• Own a P&L of ₹780 crore and a team of 2,400
• Took the network from 4 to 14 cities in 30 months
• Turned contribution margin from -9% to +4%
Vice President, Operations (2020 – 2022)
• Set up 60 dark stores in 11 months

CONTOSO LOGISTICS                                                         2010 – 2020
General Manager – West (2015 – 2020)
• Ran 22 hubs and 900 people; on-time delivery up from 81% to 95%
Regional Manager (2010 – 2015)
• Opened 9 hubs

LITWARE CARGO                                                             2006 – 2010
Management Trainee, then Area Manager

EDUCATION
PGDM, Example Institute of Management, 2006
B.E. Mechanical, Example College, 2004

BOARD & ADVISORY
Advisor, Sample Logistics Council, 2023 – Present`,
    job: `Chief Operating Officer
The ideal candidate has 15+ years of progressive leadership experience, has scaled operations across multiple cities, owned a P&L above ₹500 crore, and led teams of 1000+. Experience in quick commerce or logistics is essential. Board-level communication skills are required.`,
  },
  {
    id: "student with one internship",
    name: "Riya Singh",
    roles: [["Social media volunteer, Sample Foundation", 1]],
    years: 0,
    mustMissing: [],
    shows: ["SEO", "Canva"],
    lacks: [],
    clean: ["Class XII, Example School, 2023, 82%"],
    cv: `RIYA SINGH
Lucknow | 9800000107 | riya.singh@example.com

CAREER OBJECTIVE
Looking for an internship in digital marketing.

EDUCATION
BBA, Example University, Lucknow (2023 - 2026), CGPA 7.9
Class XII, Example School, 2023, 82%

INTERNSHIP / TRAINING
Social media volunteer, Sample Foundation (June 2025 - Aug 2025)
- Made 45 posts in Canva and took the page from 800 to 2,300 followers

PROJECTS
College fest Instagram page: reached 12,000 people in 2 weeks
Blog on street food, 14 articles, basic SEO done

SKILLS
Canva, Instagram, basic SEO, MS Excel, content writing

ACHIEVEMENTS
Won 2nd prize in inter-college ad making contest`,
    job: `Digital Marketing Intern
- Any graduate
- Basic knowledge of SEO and Instagram
- Good English
- Canva
Stipend ₹10,000 per month`,
  },
];
