/**
 * One line of a job post against one line of a CV, with how a careful recruiter would mark
 * each keyword. "none" means the keyword should not be asked for at all. All made up.
 */
import type { KeywordStatus } from "./keywords";

export interface JudgedPair {
  job: string;
  cv: string;
  want: Record<string, KeywordStatus | "none">;
}

export const JUDGED: JudgedPair[] = [
  // Two names for one thing
  {
    job: "Hands-on with AWS",
    cv: "Moved 9 services to Amazon Web Services",
    want: { AWS: "close" },
  },
  {
    job: "Knowledge of procure to pay",
    cv: "Ran P2P for 4 plants",
    want: { "procure to pay": "close" },
  },
  {
    job: "Strong FP&A background",
    cv: "Led financial planning and analysis for 3 units",
    want: { "FP&A": "close" },
  },
  { job: "Kubernetes in production", cv: "Ran 40 services on K8s", want: { Kubernetes: "close" } },
  {
    job: "Reduce attrition",
    cv: "Brought employee turnover down from 24% to 15%",
    want: { attrition: "close" },
  },
  { job: "SEO experience", cv: "Search engine optimisation for 3 brands", want: { SEO: "close" } },
  {
    job: "ICU experience of 3 years",
    cv: "Cared for patients in the intensive care unit",
    want: { ICU: "close" },
  },
  {
    job: "Exposure to FMCG",
    cv: "Sold consumer goods across 14 districts",
    want: { FMCG: "close" },
  },
  {
    job: "Must know CI/CD",
    cv: "Set up continuous integration for 6 teams",
    want: { "CI/CD": "close" },
  },
  { job: "Good with MS Excel", cv: "Built 20 reports in Excel", want: { "MS Excel": "close" } },
  // Spelling
  {
    job: "Inventory optimization",
    cv: "Inventory optimisation across 9 depots",
    want: { "Inventory optimization": "close" },
  },
  {
    job: "Labor relations",
    cv: "Handled labour relations at 2 plants",
    want: { "Labor relations": "close" },
  },
  // A tool shows its kind
  {
    job: "Experience with BI tools",
    cv: "Built 14 dashboards in Tableau",
    want: { "BI tools": "close" },
  },
  {
    job: "Comfort with cloud platforms",
    cv: "Ran 30 servers on Azure",
    want: { "cloud platforms": "close" },
  },
  { job: "CRM experience", cv: "Kept 900 accounts in HubSpot", want: { CRM: "close" } },
  { job: "ERP knowledge", cv: "Raised 400 orders a month in SAP", want: { ERP: "close" } },
  {
    job: "Working knowledge of accounting software",
    cv: "Kept books in TallyPrime",
    want: { "accounting software": "close" },
  },
  { job: "SQL is a must", cv: "Tuned 60 slow PostgreSQL queries", want: { SQL: "close" } },
  { job: "Agile delivery", cv: "Ran Scrum for 2 teams", want: { "Agile delivery": "close" } },
  // The kind does not show the tool, and neither does its neighbour
  { job: "Tableau is required", cv: "Used BI tools every week", want: { Tableau: "missing" } },
  { job: "Salesforce is required", cv: "Kept the CRM up to date", want: { Salesforce: "missing" } },
  {
    job: "Power BI is required",
    cv: "Built 14 dashboards in Tableau",
    want: { "Power BI": "missing" },
  },
  { job: "Angular is required", cv: "Built 9 screens in React", want: { Angular: "missing" } },
  // One of a list is enough
  {
    job: "Experience in AWS, Azure or GCP",
    cv: "Ran 30 servers on Azure",
    want: { Azure: "same", AWS: "none", GCP: "none" },
  },
  {
    job: "Fluent in Java, Python or C#",
    cv: "Wrote billing services in Python",
    want: { Python: "same", Java: "none", "C#": "none" },
  },
  {
    job: "BI tools (Tableau, Power BI)",
    cv: "Built 8 reports in Power BI",
    want: { "BI tools": "close", "Power BI": "same", Tableau: "none" },
  },
  {
    job: "CRM tools such as Salesforce or HubSpot",
    cv: "Kept 900 accounts in Salesforce",
    want: { Salesforce: "same", HubSpot: "none" },
  },
  {
    job: "Tally/QuickBooks",
    cv: "Kept books in QuickBooks",
    want: { QuickBooks: "same", Tally: "none" },
  },
  {
    job: "Java, Python or C#",
    cv: "Planned 40 events",
    want: { Java: "missing", Python: "missing", "C#": "missing" },
  },
  { job: "M.Com or CA", cv: "Finished M.Com while working", want: { "M.Com": "same", CA: "none" } },
  { job: "M.Com or CA", cv: "Planned 40 events", want: { "M.Com": "missing", CA: "missing" } },
  {
    job: "Bring down overdue bills",
    cv: "Planned 40 events",
    want: { "overdue bills": "none", bills: "missing" },
  },
  // All of a list is wanted
  {
    job: "Python, SQL and Tableau",
    cv: "Wrote SQL reports",
    want: { SQL: "same", Python: "missing", Tableau: "missing" },
  },
  // Lookalikes
  { job: "Java is required", cv: "Built 9 screens in JavaScript", want: { Java: "missing" } },
  { job: "SQL is required", cv: "Stored events in NoSQL databases", want: { SQL: "missing" } },
  {
    job: "Excel is required",
    cv: "Helped 9 new joiners excel at their jobs",
    want: { Excel: "missing" },
  },
  {
    job: "React is required",
    cv: "Learned to react fast to 200 complaints",
    want: { React: "missing" },
  },
  {
    job: "Git is required",
    cv: "Digital records for 12 legit suppliers",
    want: { Git: "missing" },
  },
  {
    job: "Google Cloud is required",
    cv: "Worked on cloud cost for 3 teams",
    want: { "Google Cloud": "missing" },
  },
  { job: "C++ is required", cv: "Wrote drivers in C#", want: { "C++": "missing" } },
  {
    job: "Tableau is required",
    cv: "Arranged a tableau for the annual day",
    want: { Tableau: "missing" },
  },
];
