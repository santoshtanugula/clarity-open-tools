/** Made-up CVs and job posts from other places and trades, in the shapes people there use. */
import type { MessyCase } from "./messy.fixtures";

export const ABROAD: MessyCase[] = [
  {
    id: "UK care home, with a postcode",
    name: "Joanne Whitlock",
    roles: [
      ["Senior Care Assistant, Sample House Care Home", 4],
      ["Care Assistant, Placeholder Homecare", 2],
    ],
    years: 10,
    mustMissing: [],
    shows: ["NVQ", "UK driving licence", "rota planning"],
    lacks: [],
    clean: ["07700 900123", "Safe Handling of Medicines, 2021"],
    cv: `JOANNE WHITLOCK
14 Example Lane, Leeds LS1 0XX | 07700 900123 | jo.whitlock@example.co.uk

PERSONAL STATEMENT
Caring and organised senior carer with a passion for dementia care.

EMPLOYMENT HISTORY
Senior Care Assistant, Sample House Care Home, Leeds
March 2020 to present
• Lead shifts of up to 8 carers across a 38-bed home
• Cut medication errors by 40% after introducing a two-person check
• Plan the weekly rota for 26 staff
• Prepared the home for its CQC inspection, rated Good in 2024

Care Assistant, Placeholder Homecare, Bradford
June 2016 to February 2020
• Supported 12 clients a day in their own homes
• Trained 5 new starters in moving and handling

EDUCATION & TRAINING
NVQ Level 3 Health and Social Care, Example College, 2018
Safe Handling of Medicines, 2021

ADDITIONAL INFORMATION
Full clean UK driving licence. References available on request.`,
    job: `Care Home Deputy Manager
Greenbank Example Care, Leeds
About the role
You will support the Registered Manager in the day to day running of a 45 bed home.
What you'll need
- NVQ Level 5 in Leadership (or working towards)
- At least 2 years' experience as a senior carer
- Knowledge of CQC standards
- Full UK driving licence
Desirable
- Medication training
- Experience of rota planning
£34,000 - £37,000 per annum`,
  },
  {
    id: "US phone number, two jobs at one company",
    name: "Marcus Delgado",
    roles: [
      ["Account Executive", 3],
      ["Sales Development Rep", 2],
      ["Membership Sales Associate", 1],
    ],
    years: 7,
    mustMissing: ["3+ years of closing experience in B2B SaaS"],
    shows: ["Salesforce", "HubSpot"],
    lacks: ["SDRs"],
    clean: ["Austin, TX | (512) 555-0143 | marcus.delgado@example.com"],
    cv: `Marcus Delgado
Austin, TX • (512) 555-0143 • marcus.delgado@example.com • linkedin.com/in/marcusdelgado-example

EXPERIENCE

Northwind Cloud, Austin, TX — Account Executive
Jan 2023 – Present
- Closed $1.2M in new ARR in FY24, 118% of quota
- Built a territory plan covering 140 mid-market accounts
- Shortened average sales cycle from 74 to 51 days using MEDDIC

Northwind Cloud, Austin, TX — Sales Development Rep
Jul 2021 – Dec 2022
- Booked 22 qualified meetings a month, top 10% of a 30-person team
- Wrote the Outreach sequence adopted by the whole team

Fabrikam Gyms, Dallas, TX — Membership Sales Associate
05/2019 – 06/2021
- Sold 35 memberships a month

EDUCATION
University of Example, B.B.A. in Marketing, 2019 (GPA 3.6)

SKILLS
Salesforce, Outreach, HubSpot, LinkedIn Sales Navigator, Gong, cold calling, negotiation`,
    job: `Account Executive, Mid-Market (Remote, US)
Responsibilities:
• Own the full sales cycle from prospecting to close
• Exceed a $900K annual quota
• Partner with SDRs and Solutions Engineers
Requirements:
• 3+ years of closing experience in B2B SaaS
• Proficiency with Salesforce and Outreach
• Track record of quota attainment
• Bachelor's degree or equivalent experience
Nice to have: MEDDIC, HubSpot`,
  },
  {
    id: "Gulf form, and everything asked in one line",
    name: "Imtiaz Rahman",
    roles: [
      ["HSE Officer, Sample Contracting LLC, Dubai, UAE", 4],
      ["Safety Supervisor, Example Builders WLL, Doha, Qatar", 2],
    ],
    years: 9,
    mustMissing: ["minimum 5 years GCC experience in construction", "valid UAE driving licence"],
    shows: ["NEBOSH IGC", "site inspections"],
    lacks: ["UAE driving licence"],
    clean: ["\nHSE Officer\n", "• Issuing permit to work", "Nationality: Indian"],
    cv: `CURRICULUM VITAE

Name        : Imtiaz Rahman
Position    : HSE Officer
Nationality : Indian
Visa Status : Employment visa (transferable)
Mobile      : +971 50 000 0123
Email       : imtiaz.r@example.com

PROFESSIONAL EXPERIENCE
Company     : Sample Contracting LLC, Dubai, UAE
Designation : HSE Officer
Period      : Feb 2021 to till date
Project     : 32-storey residential tower
Duties & Responsibilities:
> Conducting daily toolbox talks for 350 workers
> Achieved 2.1 million man hours without lost time injury
> Investigating incidents and near misses and preparing reports
> Issuing permit to work for hot work, confined space and lifting

Company     : Example Builders WLL, Doha, Qatar
Designation : Safety Supervisor
Period      : Jan 2017 to Dec 2020
Project     : Metro station works
> Carried out weekly site inspections and closed 95% of findings within 48 hours
> Trained 600 workers in work at height

CERTIFICATES
NEBOSH IGC (2019), IOSH Managing Safely, First Aid, ISO 45001 Internal Auditor

EDUCATION
Diploma in Civil Engineering, Example Polytechnic, 2016

PERSONAL DETAILS
Date of Birth: 04-05-1994
Marital Status: Married
Languages: English, Hindi, Arabic, Malayalam`,
    job: `HSE Officer – Dubai
Required: NEBOSH IGC, minimum 5 years GCC experience in construction, valid UAE driving licence, knowledge of ISO 45001.
Preferred: IOSH, first aid certificate.
Duties: conduct toolbox talks, site inspections, incident investigation and permit to work.`,
  },
  {
    id: "dates first, and still there today",
    name: "Lena Hoffmann",
    roles: [
      ["Chef de Partie, Trattoria Beispiel, Berlin", 3],
      ["Commis Chef, Hotel Muster, Hamburg", 1],
    ],
    years: 8,
    mustMissing: ["4 years experience in a busy kitchen", "Able to lead a team of 10"],
    shows: ["HACCP", "Menu costing"],
    lacks: [],
    clean: ["Berlin, Germany | +49 1512 0000000", "2022 – today"],
    cv: `Lena Hoffmann
Chef de Partie
Berlin, Germany | lena.h@example.com | +49 1512 0000000

Work experience
2022 – today: Chef de Partie, Trattoria Beispiel, Berlin
Run the pasta section, 180 covers on a Saturday. Brought food cost down from 34% to 28% by changing two suppliers. Look after 3 commis chefs.
2019 – 2022: Commis Chef, Hotel Muster, Hamburg
Prepared breakfast for 250 guests. Wrote prep lists. Helped with HACCP records.

Education
Apprenticeship as a cook, Beispiel Berufsschule, 2016 – 2019

Skills
Menu costing, HACCP, fresh pasta, stock control
Languages: German (native), English (C1), Italian (B1)`,
    job: `Sous Chef
Requirements
- 4 years experience in a busy kitchen
- Food safety certificate (HACCP)
- Menu costing
- Able to lead a team of 10
- Italian cuisine experience is a plus`,
  },
  {
    id: "stars, arrows and a part called WORK",
    name: "Nisha Kapoor",
    roles: [
      ["Tailspin Learn — Growth Lead (Full-time)", 3],
      ["Beispielbox (own venture, D2C snacks) — Co-founder", 2],
      ["Contoso Ads — Performance Marketing Executive", 1],
    ],
    years: 10,
    mustMissing: [],
    shows: ["Google Analytics", "SQL"],
    lacks: ["subscription"],
    clean: ["• Raised ₹4 Cr seed round", "• Dropped CAC by 38%"],
    cv: `NISHA KAPOOR
Growth & Marketing Leader | Ex-Founder
Bengaluru | nisha@example.com | +91-98000-00044

SELECTED IMPACT
★ Grew paid subscribers 3x (40k → 120k) in 18 months at Tailspin Learn
★ Raised ₹4 Cr seed round and ran a 14-person company for 3 years

WORK

Tailspin Learn — Growth Lead (Full-time)                                      Aug'22 – Present
↳ Manage ₹11 Cr annual spend across Meta Ads, Google Ads and influencers
↳ Dropped CAC by 38% with weekly creative testing
↳ Hired and lead 6 marketers and 2 analysts

Beispielbox (own venture, D2C snacks) — Co-founder                             Jun'19 – Jul'22
↳ 0 to 25,000 orders a month; wound down after the supplier exited
↳ Set up the warehouse, the brand and the finance team

Contoso Ads — Performance Marketing Executive                                  Jul'16 – May'19
↳ Ran campaigns for 11 clients in Google Analytics and Google Ads

EDUCATION: BBA, Example University (2013-16)
TOOLS: GA4, SQL, Meta Ads Manager, Google Ads, Mixpanel, Notion`,
    job: `Head of Growth
- 7+ years in growth or performance marketing
- Managed budgets of $1M+
- Hands-on with Google Analytics, Meta Ads and SQL
- Has built and led a team
- B2C subscription experience preferred`,
  },
  {
    id: "bio-data in capitals",
    name: "Ramesh Kumar Sahu",
    roles: [
      ["COMPUTER OPERATOR, SAMPLE HOSPITAL BHOPAL", 0],
      ["OFFICE ASSISTANT, EXAMPLE SCHOOL BHOPAL", 0],
    ],
    years: 3,
    mustMissing: [],
    shows: ["MS Office", "Tally"],
    lacks: [],
    clean: [
      "EXAMPLE NAGAR, BHOPAL (M.P.) | 9800000066",
      "12TH PASSED",
      "PERSONAL DETAILS\nFATHER'S NAME: SHRI D. L. SAHU",
    ],
    cv: `BIO-DATA

NAME :- RAMESH KUMAR SAHU
FATHER'S NAME :- SHRI D. L. SAHU
DATE OF BIRTH :- 12/08/1998
ADDRESS :- H. NO. 00, EXAMPLE NAGAR, BHOPAL (M.P.)
MOBILE NO. :- 9800000066

EDUCATIONAL QUALIFICATION :-
10TH PASSED FROM M.P. BOARD IN 2014 WITH 62%
12TH PASSED FROM M.P. BOARD IN 2016 WITH 58%
B.A. PASSED FROM EXAMPLE UNIVERSITY BHOPAL IN 2019 WITH 55%

TECHNICAL QUALIFICATION :- DCA, HINDI TYPING, ENGLISH TYPING 40 WPM, TALLY, MS OFFICE

EXPERIENCE :-
2 YEARS WORKING EXPERIENCE AS COMPUTER OPERATOR IN SAMPLE HOSPITAL BHOPAL (JAN 2020 TO DEC 2021)
1 YEAR WORKING EXPERIENCE AS OFFICE ASSISTANT IN EXAMPLE SCHOOL BHOPAL (JAN 2022 TO JAN 2023)

HOBBIES :- READING BOOKS, PLAYING CRICKET

DECLARATION :-
I HEREBY DECLARE THAT ALL THE INFORMATION GIVEN ABOVE IS TRUE.

DATE :-
PLACE :- BHOPAL                                   (RAMESH KUMAR SAHU)`,
    job: `Office Assistant cum Computer Operator
Graduate with typing speed 35 wpm in English
Knowledge of MS Office and Tally
2 yrs experience in office work preferred
Location: Bhopal`,
  },
  {
    id: "job and place in two columns",
    name: "Dr Amara Okafor",
    roles: [
      ["Postdoctoral Research Associate, University of Example", 3],
      ["PhD Researcher, Sample Institute", 2],
    ],
    years: 7,
    mustMissing: ["Experience with clinical or health data", "Published work"],
    shows: ["PhD", "Python", "PyTorch"],
    lacks: ["AWS"],
    clean: ["Manchester, UK", "PUBLICATIONS"],
    cv: `Dr Amara Okafor
amara.okafor@example.ac.uk · Manchester, UK · github.com/amara-example

RESEARCH EXPERIENCE

Postdoctoral Research Associate                                  University of Example
Oct 2023 – present
· Developed a sepsis early-warning model on 1.4 million hospital records (AUROC 0.87)
· Supervise 2 PhD students and 3 MSc projects
· Won £85,000 of funding as co-investigator

PhD Researcher                                                   Sample Institute
Oct 2019 – Sep 2023
· Built survival models in Python (pandas, scikit-learn, lifelines) for 60,000 patients
· Reduced data cleaning time from 3 weeks to 2 days with a reusable SQL pipeline

EDUCATION
PhD Medical Statistics, Sample Institute, 2023
MSc Statistics (Distinction), Example University, 2019

PUBLICATIONS
Okafor A, Beispiel B. Early warning of sepsis. Journal of Examples, 2025.

SKILLS
Python, R, SQL, PyTorch, Git, LaTeX`,
    job: `Data Scientist, Healthcare
You have:
- PhD or MSc in a quantitative field
- Strong Python (pandas, scikit-learn) and SQL
- Experience with clinical or health data
- Published work
Bonus: PyTorch, AWS`,
  },
  {
    id: "typed on a phone, in short words",
    name: "Tyrell Brooks",
    roles: [
      ["Picker Packer", 3],
      ["Placeholder Pizza - Driver", 1],
    ],
    years: 6,
    mustMissing: ["Must be able to lift 50 lbs"],
    shows: ["RF scanner", "warehouse"],
    lacks: ["lift"],
    clean: ["Columbus Oh", "Forklift certified 2024"],
    cv: `tyrell brooks
columbus oh
614 555 0177
tyrellb@example.com

work

amazon-style warehouse (Sample Fulfillment)  picker packer  nov 2023 - now
pick 110 units an hour, goal is 95
use RF scanner and pallet jack
trained 4 new hires

Placeholder Pizza - driver  2021-2023
delivered 25 orders a night, no accidents

school
Example High School diploma 2021

certs
forklift certified 2024
osha 10`,
    job: `Warehouse Associate - Night Shift
$21.50/hr
Must be able to lift 50 lbs
Forklift certification required
1 year warehouse experience
RF scanner experience a plus
High school diploma or GED`,
  },
];
