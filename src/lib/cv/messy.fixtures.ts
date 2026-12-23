/**
 * Made-up CVs as people really paste them, each with the job they are after and what a careful
 * reader would take from the two. Every person, company and number here is invented.
 */
export interface MessyCase {
  id: string;
  cv: string;
  job: string;
  name: string;
  /** For each job: words its heading must hold, and how many lines it has. */
  roles: [string, number][];
  /** Whole years of experience, read on 24 December 2026. */
  years: number;
  /** The must-haves the CV really does not show. */
  mustMissing: string[];
  /** Keywords of the job that the CV shows, and ones it does not. */
  shows: string[];
  lacks: string[];
  /** Lines the clean CV must hold, letter for letter. */
  clean: string[];
}

export const MESSY: MessyCase[] = [
  {
    id: "a fresher with one internship",
    name: "Meenal Joshi",
    roles: [["Accounts Intern", 3]],
    years: 0,
    mustMissing: [],
    shows: ["Tally Prime", "GST returns", "Bank reconciliation", "MS Excel", "B.Com"],
    lacks: ["VLOOKUP", "pivot tables", "TDS"],
    clean: ["Entered 60 purchase bills a day in Tally Prime"],
    cv: `RESUME

Meenal Joshi
meenal.joshi@example.com   9800000001
Pune

CAREER OBJECTIVE
To obtain a challenging position in a reputed organisation where I can utilise my skills and grow with the company.

EDUCATIONAL QUALIFICATION
Course	Institute	Year	Marks
B.Com	Example College of Commerce, Pune	2026	78%
HSC	Example Junior College	2023	81%
SSC	Example High School	2021	88%

INTERNSHIP
Accounts Intern - Litware Traders, Pune (May 2025 - July 2025)
• Entered 60 purchase bills a day in Tally Prime
• Matched bank statement with cash book every week
• Helped senior accountant in GST filing

PROJECT
Study on UPI payments in small shops
- Surveyed 45 shop owners in Kothrud and made charts in Excel

SKILLS
MS Excel, Tally Prime, MS Word, good communication

EXTRA CURRICULAR
Treasurer of commerce club, handled budget of Rs 40,000

PERSONAL DETAILS
Date of Birth: 12/03/2005
Languages: Marathi, Hindi, English

DECLARATION
I hereby declare that the above information is true to the best of my knowledge.`,
    job: `Junior Accountant - Pune
Fabrikam Foods Pvt Ltd

We are looking for a fresher or up to 1 year experience.
Must have:
Tally Prime
GST returns
Bank reconciliation
MS Excel (VLOOKUP, pivot tables)
B.Com
Good to have: TDS knowledge`,
  },
  {
    id: "typed on a phone, no capitals and no bullets",
    name: "Rahul Verma",
    roles: [
      ["Northwind BPO Services, Team Leader", 5],
      ["Contoso Connect Pvt Ltd, Customer Support Executive", 3],
    ],
    years: 8,
    mustMissing: [],
    shows: ["CSAT", "Excel", "Zendesk", "BPO"],
    lacks: ["Power BI", "AHT", "Six Sigma"],
    clean: [
      "Improved CSAT from 78 to 86 in 8 months",
      "Preparing daily MIS in Excel and sending to client",
      "BA Delhi University 2018",
    ],
    cv: `rahul verma
gurgaon | 9800000002 | rahul.v@example.com

team leader with 7 yrs exp in bpo industry handling voice and chat process

northwind bpo services
team leader
jun 21 - till now
handling team of 22 agents for us telecom process
improved csat from 78 to 86 in 8 months
daily huddles, call audits and coaching
attrition came down from 9% to 5% per month
preparing daily mis in excel and sending to client

contoso connect pvt ltd
customer support executive
aug 18 - may 21
taking 90 calls per day for bank customers
best performer 3 times
training new joinees

education
ba delhi university 2018

skills
excel, zendesk, freshdesk, genesys, team handling, english, hindi`,
    job: `🚨 URGENT HIRING 🚨
Role: Operations Manager (Customer Support)
Company: Adventure Works
Location: Noida, 5 days WFO
Exp: 6-10 yrs
CTC: upto 14 LPA

What you'll do:
✅ Manage 3 team leaders and 60+ agents
✅ Own CSAT, AHT and attrition
✅ Weekly business reviews with client
✅ Workforce planning and shift rostering

Need:
👉 Exp in BPO / contact centre
👉 Zendesk or Salesforce Service Cloud
👉 Strong Excel & Power BI
👉 Six Sigma Green Belt is a plus

DM or share CV at jobs@example.com`,
  },
  {
    id: "work told in paragraphs, changing career",
    name: "Anitha Krishnan",
    roles: [
      ["Senior Science Teacher", 3],
      ["Science Teacher", 2],
    ],
    years: 12,
    mustMissing: ["Articulate Storyline or Adobe Captivate", "Knowledge of ADDIE"],
    shows: ["LMS", "teaching"],
    lacks: ["ADDIE", "Articulate Storyline"],
    clean: ["I started a science club which grew from 12 to 70 students."],
    cv: `Anitha Krishnan
Chennai, India
anitha.k@example.com | +91 98000 00003 | linkedin.com/in/example-anitha

Profile
I have been a science teacher for eleven years and I now want to move into learning design.

Work History

Example Public School, Chennai — Senior Science Teacher
April 2017 – Present
I teach physics and chemistry to classes 9 to 12, about 160 students a year. I rewrote the class 10 physics course as 34 short lessons with quizzes, and pass marks rose from 71% to 89% in two years. I also trained 14 other teachers to record their own video lessons during 2020 and set up the school's Google Classroom.

Sample Matriculation School, Chennai — Science Teacher
June 2014 – March 2017
I taught general science to classes 6 to 8. I started a science club which grew from 12 to 70 students.

Education
M.Sc Physics, Example University, 2013
B.Ed, Example College of Education, 2014

Skills
Lesson planning, Google Classroom, Canva, assessment writing, public speaking`,
    job: `Instructional Designer
Proseware Learning, Bengaluru (Remote)

About the role
You will turn expert knowledge into short online courses for working adults.

Responsibilities
• Design storyboards, scripts and assessments
• Work with subject matter experts
• Build modules in Articulate Storyline or Rise
• Measure learning outcomes and improve courses

Requirements
• 3+ years of instructional design or teaching experience
• Articulate Storyline or Adobe Captivate
• Knowledge of ADDIE
• Excellent written English
• Experience with an LMS such as Moodle or Canvas`,
  },
  {
    id: "projects for clients, and skills in groups",
    name: "Imran Sheikh",
    roles: [
      ["Senior Software Engineer, Client: Tailspin Bank", 4],
      ["Software Engineer, Client: Wide World Insurers", 3],
    ],
    years: 8,
    mustMissing: ["Kubernetes and Terraform", "PostgreSQL performance tuning"],
    shows: ["Java", "Kafka", "backend systems", "Event-driven systems"],
    lacks: ["Kubernetes", "Terraform"],
    clean: ["Languages : Java, SQL, JavaScript", "Hyderabad | 98000 00004 | imran.s@example.com"],
    cv: `IMRAN SHEIKH
Senior Software Engineer
Hyderabad ● 98000 00004 ● imran.s@example.com

PROFESSIONAL SUMMARY:
• 8+ years of experience in Java, Spring Boot and Microservices.
• Good knowledge in AWS, Docker and CI/CD.
• Excellent team player.

TECHNICAL SKILLS:
Languages : Java, SQL, JavaScript
Frameworks : Spring Boot, Hibernate, React
Cloud : AWS (EC2, S3, Lambda)
Tools : Git, Jenkins, Docker, JIRA

PROFESSIONAL EXPERIENCE:

Client: Tailspin Bank                                   Mar 2021 – Till Date
Role: Senior Software Engineer
Project: Loan Origination System
Description: The system allows customers to apply for loans online.
Responsibilities:
• Designed 9 microservices in Spring Boot which handle 2 million requests a day.
• Reduced loan approval time from 3 days to 4 hours by automating credit checks.
• Involved in code reviews and mentoring 4 juniors.
• Moved the build from Jenkins to GitHub Actions, cutting release time by 60%.
Environment: Java 17, Spring Boot, Kafka, PostgreSQL, AWS

Client: Wide World Insurers                             Jul 2018 – Feb 2021
Role: Software Engineer
Project: Claims Portal
Responsibilities:
• Developed REST APIs for claim submission.
• Fixed production bugs and worked on enhancements.
• Wrote 300+ JUnit tests, taking coverage from 35% to 80%.
Environment: Java 8, Hibernate, Oracle

EDUCATION:
B.Tech (CSE), Example Institute of Technology, 2018 – 7.9 CGPA`,
    job: `Lead Backend Engineer
Fourth Coffee

What we're looking for
- 8+ years building backend systems, with 2+ years leading engineers
- Deep experience with Java or Kotlin and Spring
- Kubernetes and Terraform
- Event-driven systems (Kafka or RabbitMQ)
- PostgreSQL performance tuning
- Clear written communication

Nice to have
- Payments or lending domain
- Observability: Prometheus, Grafana`,
  },
  {
    id: "no capitals, with headings and dashes",
    name: "Priya Thomas",
    roles: [
      ["Example Multispeciality Hospital, Staff Nurse, ICU", 3],
      ["Sample Clinic, Junior Nurse", 2],
    ],
    years: 8,
    mustMissing: [],
    shows: ["ICU", "BLS", "ACLS", "EMR"],
    lacks: ["Kerala Nursing Council registration"],
    clean: ["Kochi, Kerala | 9800000011 | priya.t@example.com"],
    cv: `priya thomas
kochi, kerala
9800000011 / priya.t@example.com

objective
to work as staff nurse in a multi speciality hospital

work experience
example multispeciality hospital
staff nurse, icu
march 2021 to present
- caring for 6 critical patients per shift
- reduced medication errors from 9 to 2 in a year by double checking charts
- trained 11 new nurses on ventilator care

sample clinic
junior nurse
june 2018 to feb 2021
- assisted in 300+ minor surgeries
- maintained patient records in emr

qualification
b.sc nursing, example college of nursing, 2018

certifications
bls, acls

languages
english, malayalam, hindi`,
    job: `Staff Nurse - ICU / Critical Care
Example Lifecare Hospitals, Kochi
Requirements:
* B.Sc Nursing or GNM
* 3+ years in ICU or critical care
* Valid BLS & ACLS
* Kerala Nursing Council registration
* Good communication skills
Responsibilities:
* Ventilator care and monitoring
* Handover notes in EMR
* Mentor junior nurses`,
  },
  {
    id: "each job in one paragraph, and a job post of short lines",
    name: "Santhosh Kumar",
    roles: [
      ["Delivery executive, Contoso Mart", 2],
      ["Driver, Fabrikam Travels", 2],
    ],
    years: 6,
    mustMissing: [],
    shows: ["delivery", "Kannada"],
    lacks: ["Bangalore roads"],
    clean: ["Handled cash collection of Rs. 6000 per day.", "Kannada, Tamil, Hindi, basic English"],
    cv: `Name: Santhosh Kumar
Mob: 9800000012
Address: Whitefield, Bangalore

Experience:
Delivery executive in Contoso Mart (2022 to 2024). Delivered 45 orders per day on two wheeler with 4.8 rating. Zero accidents in two years.
Driver at Fabrikam Travels (2019 to 2022). Drove airport cabs in night shift. Handled cash collection of Rs. 6000 per day.

Education: 12th pass 2018
Languages: Kannada, Tamil, Hindi, basic English
Licence: LMV, two wheeler`,
    job: `Fleet Supervisor
Need 2 yrs exp in delivery or logistics
Must know Bangalore roads
Valid LMV driving licence
Basic English and Kannada
Handle 25 riders, daily roster, cash reconciliation
Salary 28k + PF/ESI. Whatsapp resume to 9800000099`,
  },
  {
    id: "bars and squares between everything",
    name: "Tanvi Kulkarni",
    roles: [
      ["Senior Brand Manager | Adatum Beauty", 3],
      ["Brand Manager | Northwind Foods", 2],
      ["Marketing Executive | Litware FMCG", 1],
    ],
    years: 11,
    mustMissing: [],
    shows: ["P&L", "MBA", "Performance marketing"],
    lacks: ["Influencer programme"],
    clean: ["Own the P&L for two brands worth ₹42 crore."],
    cv: `TANVI KULKARNI ▪ Mumbai ▪ tanvi.k@example.com ▪ 98000 00013

WHO I AM
Brand and growth marketer. Nine years across D2C beauty and food.

WHERE I HAVE WORKED

Senior Brand Manager | Adatum Beauty | Jan 2022 – Present
Own the P&L for two brands worth ₹42 crore. Launched a sunscreen range that reached ₹8 crore in its first year. Manage an agency budget of ₹6 crore and a team of 5.

Brand Manager | Northwind Foods | Aug 2017 – Dec 2021
Took household reach from 1.1 million to 1.9 million homes. Ran 3 TV campaigns and 40 digital campaigns.

Marketing Executive | Litware FMCG | Jun 2015 – Jul 2017
Supported 12 retail launches.

SKILLS
Brand strategy ▪ Media planning ▪ Meta Ads ▪ Google Ads ▪ Nielsen ▪ Excel

EDUCATION
MBA Marketing, Example Business School, 2015`,
    job: `Head of Marketing
Trey Skincare (D2C)

You'll own:
- Brand strategy and positioning
- Performance marketing (Meta, Google) with a ₹10 Cr annual budget
- Influencer programme
- Team of 8

You have:
- 8–12 years in consumer marketing, ideally beauty or personal care
- Experience running P&L
- A record of launching new products
- MBA preferred`,
  },
  {
    id: "points with a label in front",
    name: "Sneha Deshmukh",
    roles: [
      ["Woodgrove Steel Pvt. Ltd., Nagpur, HR Executive", 4],
      ["Lucerne Textiles, Nagpur, HR Assistant", 2],
    ],
    years: 7,
    mustMissing: [],
    shows: ["Payroll", "HRMS", "MBA"],
    lacks: ["labour laws"],
    clean: ["Engagement: Started a monthly town hall, attrition reduced from 22% to 14%."],
    cv: `SNEHA DESHMUKH
HR Generalist

Contact: 98000 00021 | sneha.d@example.com | Nagpur, Maharashtra

Career Summary
HR professional with 6 years of experience in manufacturing. Handled full employee life cycle for two plants. Good in Excel and Zoho People.

Career Graph
Woodgrove Steel Pvt. Ltd., Nagpur
HR Executive (Aug 2021 - Present)
Key Responsibilities
Recruitment: Closed 140 shop floor positions in a year with average time of 18 days.
Payroll: Run payroll for 620 employees with zero late payments since 2022.
Compliance: Handle PF, ESI and labour department inspections.
Engagement: Started a monthly town hall, attrition reduced from 22% to 14%.

Lucerne Textiles, Nagpur
HR Assistant (Jul 2019 - Jul 2021)
Maintained attendance and leave records of 300 workers.
Conducted induction for 80 new joiners.

Academic Qualification
MBA (HR), Example Institute of Management, 2019
BBA, Example College, 2017`,
    job: `We're hiring! HR Business Partner
City Power Tools

What you'll be doing
• Partner with plant heads on people plans
• Reduce attrition and improve engagement
• Own hiring for blue collar roles

What we're after
• 5+ years in HR, manufacturing preferred
• Payroll and statutory compliance
• MBA in HR
• Knows labour laws
• HRMS experience (Zoho People, Keka or Darwinbox)`,
  },
  {
    id: "no capitals, title and company on the date line",
    name: "Arjun Nair",
    roles: [
      ["Data Analyst at Tailspin Retail", 3],
      ["Intern at Litware Labs", 1],
    ],
    years: 4,
    mustMissing: ["A/B testing knowledge"],
    shows: ["SQL", "Python", "Power BI"],
    lacks: ["dbt", "Airflow"],
    clean: ["Made Power BI dashboards for 40 stores used daily by store managers"],
    cv: `arjun nair | data analyst | 98000 00022 | arjun.n@example.com | trivandrum

experience

data analyst at tailspin retail, jan 2023 to present
made power bi dashboards for 40 stores used daily by store managers
wrote sql queries to clean 3 lakh rows of sales data every week
reduced report time from 2 days to 3 hours using python

intern at litware labs, jun 2022 to dec 2022
cleaned survey data in excel

skills
python, sql, power bi, excel, tableau basics

education
bsc statistics, example college 2022`,
    job: `Data Analyst
Requirements
- 2+ years with SQL and Python
- Tableau or Power BI
- Statistics background
- A/B testing knowledge
Good to have
- dbt or Airflow
- Retail experience`,
  },
  {
    id: "back after a career break",
    name: "Lakshmi Menon",
    roles: [
      ["Career Break", 1],
      ["Senior Accountant, Contoso Exports, Kochi", 3],
    ],
    years: 7,
    mustMissing: [],
    shows: ["accounts payable", "SAP", "Month end close", "Team handling"],
    lacks: [],
    clean: ["Tally, SAP FICO, Excel"],
    cv: `Lakshmi Menon
Kochi
lakshmi.m@example.com / 98000 00023

About me
I am an accountant coming back to work after a career break.

Experience
Career Break (Apr 2021 – Present)
Looked after family. Completed a GST practitioner course in 2024.

Senior Accountant, Contoso Exports, Kochi (Feb 2014 – Mar 2021)
I looked after accounts payable for 60 vendors and closed the books by the 4th of every month. I led two juniors. We saved Rs. 12 lakh in one year by catching duplicate invoices.

Education
M.Com 2013

Software
Tally, SAP FICO, Excel`,
    job: `Accounts Payable Lead
Humongous Imports
Requirements
Minimum 5 years in accounts payable
SAP
Month end close
Team handling experience
M.Com or CA Inter`,
  },
  {
    id: "dots between title and company, unusual headings",
    name: "Rohan D'Souza",
    roles: [
      ["Tailspin Pay · Senior Product Manager", 2],
      ["Relecloud · Product Manager", 2],
      ["Relecloud · Business Analyst", 1],
    ],
    years: 10,
    mustMissing: [],
    shows: ["UPI", "SQL", "A/B testing"],
    lacks: ["BNPL"],
    clean: ["Grew UPI success rate 91.2% → 96.8% at Tailspin Pay (14M monthly txns)"],
    cv: `Rohan D'Souza
rohan.dsouza@example.com • Bengaluru • +91 98000 00026

PRODUCT MANAGER — PAYMENTS & RISK

SELECTED IMPACT
→ Grew UPI success rate 91.2% → 96.8% at Tailspin Pay (14M monthly txns)
→ Launched pay-later with ₹120 Cr disbursed in 9 months; NPA under 1.8%

ROLES
Tailspin Pay · Senior Product Manager · 2022–now
• Lead a squad of 9 (6 eng, 2 design, 1 data)
• Set the roadmap for UPI, cards and netbanking

Relecloud · Product Manager · 2019–2022
• Shipped merchant onboarding v2, cutting time-to-first-payment from 6 days to 1
• Ran 40+ A/B tests a year in Mixpanel

Relecloud · Business Analyst · 2017–2019
• Wrote specs for 3 bank integrations

STACK
SQL, Mixpanel, Figma, Jira

EDUCATION
B.E. Computer Science, Example Institute, 2017`,
    job: `Group Product Manager, Payments
Nod Pay

Who you are
- 7+ years in product management, 2+ years managing PMs
- Deep knowledge of UPI and card rails
- Comfortable with SQL
- Experimentation mindset (A/B testing)
Bonus points
- Worked on lending or BNPL
What you will do
- Own the payments roadmap
- Improve success rates`,
  },
];
