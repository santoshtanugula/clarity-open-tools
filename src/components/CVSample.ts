import { reviewCv } from "@/lib/cv/review";

/**
 * The made-up CV behind the example shown before a person checks their own.
 * The person, the firm and the figures are invented. The example results are
 * produced by running the real rules on this text, so the example can never
 * show advice that the tool itself would not give.
 */
export const SAMPLE_CV_TEXT = `Meera Iyer
Pune | meera.iyer@example.com | +91 98765 43210

EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
• Led a team of 8 to reduce customer onboarding time by 32%.
• Managed cross-functional projects for enterprise clients.
• Responsible for weekly reporting and stakeholder updates.`;

export const SAMPLE_REVIEW = reviewCv(SAMPLE_CV_TEXT, null);
