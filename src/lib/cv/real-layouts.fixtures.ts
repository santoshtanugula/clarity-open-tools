/**
 * Made-up CVs in the many ways people really lay them out, each with what a careful reader
 * would take from it. Every person, company and number here is invented.
 */
export interface LayoutCase {
  id: string;
  text: string;
  name: string;
  city?: string;
  /** For each role: words its heading must hold, its dates as written, and how many lines. */
  roles: { has: string[]; start: string; end: string; lines: number }[];
  /** Section kinds that must be found. */
  sections: string[];
}

export const LAYOUTS: LayoutCase[] = [
  {
    id: "labelled roles (Organisation, Designation, Duration)",
    name: "Suresh Pillai",
    city: "Kochi",
    text: `CURRICULUM VITAE

SURESH PILLAI
Mobile: +91 98765 43210
E-mail: suresh.pillai@example.com
Location: Kochi

CAREER OBJECTIVE
To grow into a regional sales leadership role in consumer goods.

WORK EXPERIENCE

Organisation: Contoso Foods Pvt Ltd
Designation: Area Sales Manager
Duration: April 2018 to Till Date
Job Responsibilities:
➢ Handled 14 distributors across central Kerala.
➢ Grew secondary sales from Rs 2.1 crore to Rs 3.4 crore in two years.
➢ Appointed 6 new stockists in rural markets.

Organisation: Fabrikam Beverages
Designation: Sales Officer
Duration: June 2013 to March 2018
Job Responsibilities:
➢ Covered 220 outlets every month.
➢ Trained 5 field representatives.

EDUCATIONAL QUALIFICATION
B.Com, Example University, 2013

PERSONAL DETAILS
Date of Birth: 12 May 1991
Languages Known: English, Malayalam, Hindi

DECLARATION
I hereby declare that the above details are true to the best of my knowledge.`,
    roles: [
      {
        has: ["Contoso Foods", "Area Sales Manager"],
        start: "April 2018",
        end: "Till Date",
        lines: 3,
      },
      { has: ["Fabrikam", "Sales Officer"], start: "June 2013", end: "March 2018", lines: 2 },
    ],
    sections: ["summary", "experience", "education", "other"],
  },
  {
    id: "sentence roles (Working as X in Y since)",
    name: "Deepa Nair",
    city: "Chennai",
    text: `Deepa Nair
Chennai | deepa.nair@example.com | 98765 43210

PROFILE
Accountant with 9 years in manufacturing.

PROFESSIONAL EXPERIENCE
Working as Senior Accountant in Northwind Castings Pvt Ltd from Aug 2019 to till date.
• Close monthly books for 3 plants within 5 days.
• Prepare GST returns for 4 states.
Worked as Accounts Executive in Litware Tools from July 2015 to July 2019.
• Processed 900 vendor invoices a month.
• Reconciled 6 bank accounts every week.

EDUCATION
M.Com, Example College, 2015`,
    roles: [
      { has: ["Senior Accountant", "Northwind"], start: "Aug 2019", end: "till date", lines: 2 },
      { has: ["Accounts Executive", "Litware"], start: "July 2015", end: "July 2019", lines: 2 },
    ],
    sections: ["summary", "experience", "education"],
  },
  {
    id: "since dates",
    name: "Farah Khan",
    city: "Hyderabad",
    text: `Farah Khan
Hyderabad, Telangana
farah.khan@example.com | +91-9876543210

SUMMARY
School teacher and coordinator with twelve years in classrooms.

EXPERIENCE
Academic Coordinator, Example Public School
Since June 2020
- Coach 18 teachers on lesson planning.
- Raised class 10 pass rate from 88% to 96%.

Science Teacher, Sample High School
June 2012 - May 2020
- Taught physics to 5 sections of 40 students.
- Set up a science fair with 60 projects.

EDUCATION
B.Ed, Example University, 2012
B.Sc Physics, Example University, 2011`,
    roles: [
      { has: ["Academic Coordinator"], start: "June 2020", end: "Present", lines: 2 },
      { has: ["Science Teacher"], start: "June 2012", end: "May 2020", lines: 2 },
    ],
    sections: ["summary", "experience", "education"],
  },
  {
    id: "dates first, one line roles",
    name: "Vikram Rao",
    city: "Bengaluru",
    text: `VIKRAM RAO
Engineering Manager
Bengaluru • vikram.rao@example.com • +91 98765 43210 • github.com/vikram-example

EMPLOYMENT HISTORY
2021 – Present: Engineering Manager at Tailspin Pay
• Lead 12 engineers across payments and risk.
• Cut failed payments from 3.1% to 1.4%.
2017 – 2021: Senior Software Engineer at Adatum Labs
• Built the ledger service used by 40 merchants.
• Moved 9 services to Kubernetes.
2014 – 2017: Software Engineer at Litware
• Wrote the first version of the billing API in Java.

TECHNICAL SKILLS
Java, Go, Kubernetes, PostgreSQL, AWS

EDUCATION
B.Tech, Example Institute of Technology, 2014`,
    roles: [
      { has: ["Engineering Manager", "Tailspin"], start: "2021", end: "Present", lines: 2 },
      { has: ["Senior Software Engineer", "Adatum"], start: "2017", end: "2021", lines: 2 },
      { has: ["Software Engineer", "Litware"], start: "2014", end: "2017", lines: 1 },
    ],
    sections: ["experience", "skills", "education"],
  },
  {
    id: "dashed and dotted dates",
    name: "Anita Desai",
    city: "Mumbai",
    text: `Anita Desai
Mumbai | 9876543210 | anita.desai@example.com

Career Summary
HR business partner for technology teams.

Work Experience
HR Business Partner, Contoso Digital | 01-Apr-2020 to Present
• Support 450 employees across 3 offices.
• Brought attrition down from 24% to 15%.
HR Executive, Fabrikam Services | 15.06.2016 – 31.03.2020
• Hired 120 engineers in two years.
• Ran induction for every new joiner.
HR Trainee, Litware | Jun-15 to May-16
• Kept records for 300 employees.

Education
MBA (HR), Example Business School, 2015`,
    roles: [
      { has: ["HR Business Partner"], start: "01-Apr-2020", end: "Present", lines: 2 },
      { has: ["HR Executive"], start: "15.06.2016", end: "31.03.2020", lines: 2 },
      { has: ["HR Trainee"], start: "Jun-15", end: "May-16", lines: 1 },
    ],
    sections: ["summary", "experience", "education"],
  },
  {
    id: "several roles at one company",
    name: "Rohit Bansal",
    city: "Gurugram",
    text: `Rohit Bansal
Gurugram | rohit.bansal@example.com | +91 98765 43210

Experience

Northwind Retail                                             Jan 2015 – Present
Category Head, Home                                          Apr 2021 – Present
• Own a P&L of ₹180 crore across 240 stores.
• Lifted margin from 21% to 26%.
Senior Category Manager                                      Jun 2018 – Mar 2021
• Launched a private label with 85 products.
Buyer                                                        Jan 2015 – May 2018
• Negotiated terms with 60 suppliers.

Adatum Stores                                                Jul 2012 – Dec 2014
Assistant Buyer
• Tracked stock for 30 stores.

Education
MBA, Example School of Management, 2012`,
    roles: [
      { has: ["Category Head"], start: "Apr 2021", end: "Present", lines: 2 },
      { has: ["Senior Category Manager"], start: "Jun 2018", end: "Mar 2021", lines: 1 },
      { has: ["Buyer"], start: "Jan 2015", end: "May 2018", lines: 1 },
      { has: ["Adatum", "Assistant Buyer"], start: "Jul 2012", end: "Dec 2014", lines: 1 },
    ],
    sections: ["experience", "education"],
  },
  {
    id: "client projects inside a role",
    name: "Lakshmi Menon",
    city: "Pune",
    text: `Lakshmi Menon
Pune | lakshmi.menon@example.com | +91 98765 43210 | linkedin.com/in/lakshmi-menon-example

PROFESSIONAL SUMMARY
Test lead with 10 years in banking software.

WORK HISTORY
Test Lead | Contoso Technology Services | Mar 2017 – Present
Client: A large private bank
Project: Mobile banking app
• Led 9 testers across two time zones.
• Automated 1,400 test cases with Selenium.
Environment: Java, Selenium, Jenkins, Jira
Client: A credit card company
• Cut regression testing from 10 days to 3.

Test Engineer | Adatum Systems | Jul 2013 – Feb 2017
• Logged and tracked 2,000 defects.

CERTIFICATIONS
ISTQB Advanced Level, 2018`,
    roles: [
      { has: ["Test Lead", "Contoso"], start: "Mar 2017", end: "Present", lines: 3 },
      { has: ["Test Engineer", "Adatum"], start: "Jul 2013", end: "Feb 2017", lines: 1 },
    ],
    sections: ["summary", "experience", "certifications"],
  },
  {
    id: "bold run-in lines, no bullet marks",
    name: "Meher Irani",
    city: "Ahmedabad",
    text: `Meher Irani
Ahmedabad | meher.irani@example.com | 98765 43210

About Me
Marketing lead for consumer apps.

Work Experience
Marketing Lead, Tailspin Apps
Ahmedabad, India
Feb 2020 - Present
Grew monthly users from 90,000 to 4 lakh in 18 months.
Run a yearly budget of ₹6 crore across 5 channels.
Hired and trained a team of 7.

Marketing Executive, Fabrikam Media
Surat, India
Aug 2016 - Jan 2020
Managed 30 campaigns a year for 12 clients.
Wrote the weekly newsletter for 50,000 readers.

Education
BBA, Example University, 2016`,
    roles: [
      { has: ["Marketing Lead", "Tailspin"], start: "Feb 2020", end: "Present", lines: 3 },
      { has: ["Marketing Executive", "Fabrikam"], start: "Aug 2016", end: "Jan 2020", lines: 2 },
    ],
    sections: ["summary", "experience", "education"],
  },
  {
    id: "numbered roles in capitals",
    name: "Harpreet Singh",
    city: "Chandigarh",
    text: `RESUME

HARPREET SINGH
Contact No: 9876543210
Email ID: harpreet.singh@example.com
Address: Chandigarh

PROFESSIONAL SYNOPSIS
Plant maintenance engineer with 11 years in cement and steel.

CAREER CONTOUR
1. NORTHWIND CEMENT LTD, CHANDIGARH
Manager – Maintenance (May 2018 – Till Date)
• Head a team of 35 technicians.
• Brought breakdown hours down from 42 to 17 a month.
2. LITWARE STEEL, LUDHIANA
Engineer – Mechanical (Aug 2012 – Apr 2018)
• Planned yearly shutdowns for 4 kilns.
• Saved ₹38 lakh a year on spares.

ACADEMIA
B.E. Mechanical, Example College of Engineering, 2012

IT FORTE
SAP PM, AutoCAD, MS Office`,
    roles: [
      { has: ["NORTHWIND CEMENT", "Manager"], start: "May 2018", end: "Till Date", lines: 2 },
      { has: ["LITWARE STEEL", "Engineer"], start: "Aug 2012", end: "Apr 2018", lines: 2 },
    ],
    sections: ["summary", "experience", "education", "skills"],
  },
  {
    id: "nurse with pipes and bracketed dates",
    name: "Grace Mathew, RN",
    city: "Kochi",
    text: `Grace Mathew, RN
grace.mathew@example.com | Kochi | +91 98765 43210

Professional Summary
Intensive care nurse with 8 years in large hospitals.

Clinical Experience
Senior Staff Nurse – ICU | Example Hospital, Kochi | (03/2020 – Present)
• Care for up to 3 ventilated patients each shift.
• Mentor 11 junior nurses.
Staff Nurse – General Ward | Sample Medical Centre | (07/2016 – 02/2020)
• Looked after 14 patients a shift.

Licences & Certifications
BLS and ACLS, 2023

Education
B.Sc Nursing, Example College of Nursing, 2016`,
    roles: [
      { has: ["Senior Staff Nurse"], start: "03/2020", end: "Present", lines: 2 },
      { has: ["Staff Nurse"], start: "07/2016", end: "02/2020", lines: 1 },
    ],
    sections: ["summary", "experience", "certifications", "education"],
  },
  {
    id: "seasons, quarters and internships",
    name: "Ishaan Gupta",
    city: "Delhi",
    text: `Ishaan Gupta
Delhi | ishaan.gupta@example.com | +91 98765 43210

EDUCATION
B.A. Economics, Example College, 2021 – 2024
Grade: 8.6 / 10

INTERNSHIPS
Research Intern, Example Policy Institute
Summer 2023
• Surveyed 180 small shops in 4 districts.
• Wrote a 30-page report on credit access.
Finance Intern, Contoso Capital
Dec 2022 - Jan 2023
• Built a model for 12 listed companies.

PROJECTS
Bus route study
• Mapped 45 bus routes and found 6 that overlap.

SKILLS
Excel, Stata, Python`,
    roles: [
      { has: ["Research Intern"], start: "Summer 2023", end: "Summer 2023", lines: 2 },
      { has: ["Finance Intern"], start: "Dec 2022", end: "Jan 2023", lines: 1 },
    ],
    sections: ["education", "experience", "projects", "skills"],
  },
  {
    id: "career break and freelance",
    name: "Ritu Sharma",
    city: "Jaipur",
    text: `RITU SHARMA
Jaipur, Rajasthan | ritu.sharma@example.com | +91 98765 43210

WHAT I DO
Content strategist who turns complex products into plain words.

WHERE I'VE WORKED
Freelance Content Strategist (Self-employed)
January 2022 – Present
→ Wrote help centres for 9 software firms.
→ Cut support tickets by 27% for one client.
Career Break
March 2019 – December 2021
→ Cared for a parent and finished two writing courses.
Content Manager, Fabrikam Travel
April 2014 – February 2019
→ Managed 6 writers and 25 articles a week.

EDUCATION & TRAINING
MA English, Example University, 2013`,
    roles: [
      { has: ["Freelance"], start: "January 2022", end: "Present", lines: 2 },
      { has: ["Career Break"], start: "March 2019", end: "December 2021", lines: 1 },
      { has: ["Content Manager"], start: "April 2014", end: "February 2019", lines: 1 },
    ],
    sections: ["summary", "experience", "education"],
  },
];

/** Written after the rules above were finished, to see whether they hold on CVs they never met. */
export const UNSEEN_LAYOUTS: LayoutCase[] = [
  {
    id: "form with dashes and a gap between fields",
    name: "Manoj Verma",
    city: "Lucknow",
    text: `Bio-Data

Manoj Verma
Email - manoj.verma@example.com
Phone - 9876543210
Lucknow, Uttar Pradesh

Objective
Seeking a store manager post in a growing retail chain.

Work Experience
Company Name - Example Mart

Position - Store Manager

Duration - 01/06/2019 to Present
* Run a store of 22 staff with sales of Rs 3 crore a year.
* Cut stock loss from 2.4% to 0.9%.

Company Name - Sample Bazaar

Position - Floor Supervisor

Duration - 01/02/2014 to 31/05/2019
* Supervised 9 sales staff on two floors.

Academic Qualifications
BA, Example University, 2013

Hobbies
Cricket, cooking`,
    roles: [
      { has: ["Example Mart", "Store Manager"], start: "01/06/2019", end: "Present", lines: 2 },
      { has: ["Sample Bazaar", "Supervisor"], start: "01/02/2014", end: "31/05/2019", lines: 1 },
    ],
    sections: ["summary", "experience", "education", "other"],
  },
  {
    id: "worked with company as title",
    name: "Kavya Reddy",
    city: "Hyderabad",
    text: `KAVYA REDDY
Hyderabad
kavya.reddy@example.com
+91 98765 43210

Career Snapshot
Digital marketer with 6 years in education companies.

Professional Background
Presently working with Contoso Learning as a Digital Marketing Manager since July 2021
- Spend of ₹40 lakh a month across search and social.
- Brought cost per enrolment down from ₹3,100 to ₹1,900.
Worked with Litware Academy as an SEO Executive from May 2018 to June 2021
- Took organic visits from 20,000 to 1.6 lakh a month.

Educational Background
BBA, Example College, 2018

Computer Proficiency
Google Ads, GA4, Search Console`,
    roles: [
      {
        has: ["Contoso Learning", "Digital Marketing Manager"],
        start: "July 2021",
        end: "Present",
        lines: 2,
      },
      { has: ["Litware Academy", "SEO Executive"], start: "May 2018", end: "June 2021", lines: 1 },
    ],
    sections: ["summary", "experience", "education", "skills"],
  },
  {
    id: "company on the left, dates under the title",
    name: "Owen Bradley",
    text: `Owen Bradley
Leeds, United Kingdom | owen.bradley@example.com | +44 7700 900123

PROFILE
Operations lead for warehouses and last-mile delivery.

EMPLOYMENT
ADATUM LOGISTICS, Leeds
Operations Lead
Sept 2019 to date
• Run two warehouses with 140 staff.
• Lifted on-time delivery from 91% to 98%.

FABRIKAM FREIGHT, Hull
Shift Supervisor
Oct 2015 to Aug 2019
• Led a night shift of 25 people.

QUALIFICATIONS
NVQ Level 4 in Logistics, 2017

INTERESTS
Hill walking`,
    roles: [
      { has: ["ADATUM", "Operations Lead"], start: "Sept 2019", end: "date", lines: 2 },
      { has: ["FABRIKAM", "Shift Supervisor"], start: "Oct 2015", end: "Aug 2019", lines: 1 },
    ],
    sections: ["summary", "experience", "education", "other"],
  },
  {
    id: "teacher with a field before the usual heading",
    name: "Nadia Rahman",
    city: "Kolkata",
    text: `Nadia Rahman
Kolkata | nadia.rahman@example.com | 98765 43210

ABOUT
Lecturer in chemistry with ten years of college teaching.

TEACHING EXPERIENCE
Assistant Professor, Example College | Aug-2018 – Present
• Teach 4 courses to 210 students a year.
• Won a ₹12 lakh research grant.
Lecturer, Sample Institute | Jul-2014 – Jul-2018
• Set and marked papers for 300 students.

RESEARCH PROJECTS
Low-cost water testing kit
• Tested 80 samples from 12 villages.

LABORATORY SKILLS
Spectroscopy, chromatography, titration

EDUCATION
PhD Chemistry, Example University, 2018`,
    roles: [
      { has: ["Assistant Professor"], start: "Aug-2018", end: "Present", lines: 2 },
      { has: ["Lecturer", "Sample Institute"], start: "Jul-2014", end: "Jul-2018", lines: 1 },
    ],
    sections: ["summary", "experience", "projects", "skills", "education"],
  },
  {
    id: "year with a short second year and wrapped bullets",
    name: "Tomás Ferreira",
    text: `Tomás Ferreira
Product Designer
Lisbon, Portugal  •  tomas.ferreira@example.com  •  +351 912 345 678

Professional experience
Lead Product Designer — Tailspin Maps                                2020–now
– Redesigned the search page, which lifted completed searches from 61% to 74%
  within one quarter.
– Built a library of 90 components shared by 5 teams.
Product Designer — Northwind Travel                                2016–20
– Ran 48 interviews with travellers.
– Shipped the first mobile booking flow.

Education
MA Interaction Design, Example School of Art, 2016

Tools
Figma, Principle, HTML and CSS`,
    roles: [
      { has: ["Lead Product Designer"], start: "2020", end: "now", lines: 2 },
      { has: ["Product Designer", "Northwind"], start: "2016", end: "2020", lines: 2 },
    ],
    sections: ["experience", "education", "skills"],
  },
  {
    id: "numbered achievements stay achievements",
    name: "Priyanka Joshi",
    city: "Indore",
    text: `Priyanka Joshi
Indore | priyanka.joshi@example.com | +91 98765 43210

Experience
Project Manager, Adatum Builders
March 2017 - Present
1. Delivered 6 housing projects worth ₹90 crore.
2. Managed 14 contractors.
3. Won the company safety award from 2019 to 2021.

Key Achievements
• Finished a 200-home site 3 months early.

Education
B.E. Civil, Example College, 2012`,
    roles: [{ has: ["Project Manager"], start: "March 2017", end: "Present", lines: 3 }],
    sections: ["experience", "achievements", "education"],
  },
];
