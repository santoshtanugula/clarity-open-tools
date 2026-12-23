/**
 * A made-up CV and job post, for people who want to see the tools work before using their
 * own. The person, the firms and the figures are all invented.
 */
export const DEMO_CV = `Kavya Raman
Bengaluru | kavya.raman@example.com | +91 98765 43210 | linkedin.com/in/kavya-raman-example

SUMMARY
Operations leader with 9 years in retail and quick commerce, moving towards supply chain leadership.

EXPERIENCE
Senior Operations Manager, Northwind Retail    Apr 2021 – Present
• Led a team of 24 across 6 warehouses and cut order delays from 11% to 4% in one year.
• Managed vendors for packaging and last-mile delivery.
• Reduced inventory write-offs by ₹1.8 crore by changing how stock was counted.
• Responsible for weekly reporting to the leadership team.

Operations Manager, Fabrikam Foods    Jun 2017 – Mar 2021
• Built the night-shift dispatch process for 3 cities, saving 40 minutes per route.
• Worked with finance on the yearly budget.
• Trained 15 shift leads on safety and customer complaints.

EDUCATION
B.Com, Example University, 2016

SKILLS
Excel, inventory control, vendor negotiation, Power BI`;

export const DEMO_JOB = `Supply Chain Manager
Contoso Fresh, Bengaluru

About the role
You will run the supply chain for our fresh-food business across South India.

What you will do
- Own demand forecasting for 200+ fresh products
- Lead warehouse operations and last-mile delivery
- Present monthly results to the leadership team

Requirements
- 8+ years of experience in operations or supply chain
- Vendor management and contract negotiation
- Demand forecasting
- Inventory control and stock accuracy
- Working knowledge of SAP
- People management
- Bachelor's degree

Good to have
- Power BI or Tableau
- Cold chain experience
- Lean or Six Sigma certification`;

/** Two more made-up jobs, to show how several are put in order. */
export const DEMO_OTHER_JOBS = [
  `Operations Manager
Litware Groceries, Bengaluru

Requirements
- 6+ years of experience in retail or warehouse operations
- People management
- Vendor management
- Working knowledge of SAP

Good to have
- Power BI`,
  `City Lead
Wingtip Deliveries, Hyderabad

Requirements
- 5+ years of experience in operations
- Last-mile delivery
- SQL
- People management

Good to have
- SAP`,
];

/** True for the made-up CV, also after someone has edited it. Its scores are nobody's progress. */
export const isMadeUp = (text: string) => text.includes("kavya.raman@example.com");
