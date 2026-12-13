import { analyseFit } from "@/lib/cv/fit";
import { reviewCv } from "@/lib/cv/review";

/**
 * The made-up CV and job behind the example shown before a person checks
 * their own. The person, the firms and the figures are invented. The example
 * results are produced by running the real rules on this text, so the example
 * can never show advice that the tool itself would not give.
 */
export const SAMPLE_CV_TEXT = `Meera Iyer
Pune | meera.iyer@example.com | +91 98765 43210

EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
• Led a team of 8 to reduce customer onboarding time by 32%.
• Managed cross-functional projects for enterprise clients.
• Responsible for weekly reporting and stakeholder updates.`;

export const SAMPLE_JOB_TEXT = `Operations Manager, Contoso Stores

Requirements
- 5+ years of experience in retail
- Experience leading a team
- Stakeholder reporting
- Customer onboarding
- Experience with SAP`;

/** A fixed "today" for the example, so it reads the same on the server, in the browser and next year. */
const SAMPLE_TODAY = new Date(2026, 0, 15);

export const SAMPLE_REVIEW = reviewCv(SAMPLE_CV_TEXT, null, SAMPLE_TODAY);
export const SAMPLE_FIT = analyseFit(
  SAMPLE_JOB_TEXT,
  SAMPLE_REVIEW.parsed,
  SAMPLE_CV_TEXT,
  SAMPLE_TODAY,
);
