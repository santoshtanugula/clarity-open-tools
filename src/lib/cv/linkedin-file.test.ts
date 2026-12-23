import { describe, expect, it } from "vitest";

import { DEMO_CV } from "./demo";
import { buildDraft } from "./draft";
import { fromLinkedInFile } from "./linkedin-file";
import { SIDE_BETWEEN, SIDE_FIRST } from "./linkedin-file.fixtures";
import { MESSY } from "./messy.fixtures";
import { parseCv } from "./parse";

const draftOf = (text: string) => buildDraft(parseCv(fromLinkedInFile(text)));
const jobsOf = (text: string) =>
  draftOf(text)
    .sections.find((s) => s.kind === "experience")
    ?.roles.map((r) => [r.heading, r.dates, r.lines.length]);

describe("LinkedIn's own PDF", () => {
  it("gives each post its company, also when one company had several", () => {
    expect(jobsOf(SIDE_FIRST)).toEqual([
      ["Finance Manager, Woodgrove Foods, Kochi", "April 2023 – Present", 2],
      ["Senior Financial Analyst, Woodgrove Foods", "April 2021 – March 2023", 1],
      ["Financial Analyst, Tailspin Beverages, Bengaluru", "June 2018 – March 2021", 1],
    ]);
  });
  it("finds the name, the headline and the contact details", () => {
    const { name, title, contact } = draftOf(SIDE_FIRST);
    expect(name).toBe("Kavya Menon");
    expect(title).toBe(
      "Finance Manager at Woodgrove Foods | FP&A | Power BI and budgeting for plants",
    );
    expect(contact).toEqual([
      "Kochi, Kerala, India",
      "+919800000055",
      "kavya.menon@example.com",
      "linkedin.com/in/kavya-menon-example",
    ]);
  });
  it("keeps skills, studies, courses and languages apart", () => {
    const text = (kind: string) =>
      draftOf(SIDE_FIRST)
        .sections.filter((s) => s.kind === kind)
        .flatMap((s) => s.lines.map((l) => l.text));
    expect(text("skills")).toEqual(["Financial Modeling, Power BI, Budgeting"]);
    expect(text("education")).toEqual([
      "MBA, Finance, Example Institute of Management, 2016 – 2018",
      "B.Com, Accounting, Example University, 2013 – 2016",
    ]);
    expect(text("certifications")).toEqual(["Advanced Excel for Finance"]);
  });

  it("puts a job back together when the side column was read in the middle of it", () => {
    expect(jobsOf(SIDE_BETWEEN)).toEqual([
      ["Senior Physiotherapist, Example Sports Clinic", "August 2022 – Present", 1],
      ["Physiotherapist, Example City Hospital", "2019 – 2022", 1],
      ["Intern, Volunteer Camp", "May 2018 – June 2018", 0],
    ]);
    const { name, title } = draftOf(SIDE_BETWEEN);
    expect(name).toBe("Dr. Rohan Iyer");
    expect(title).toBe("Physiotherapist");
  });

  it("loses no word", () => {
    for (const text of [SIDE_FIRST, SIDE_BETWEEN]) {
      const after = fromLinkedInFile(text).toLowerCase();
      const words = text
        .replace(/^Page.*$/gm, "")
        .replace(/linkedin\.com\/in\/[\s\S]*?\(LinkedIn\)/, "")
        .replace(/\((?:Mobile|Company|\d+ (?:year|month).*?)\)|^\d+ years? \d+ months?$/gm, "")
        .match(/\p{L}{3,}/gu);
      for (const word of words ?? [])
        if (!/^(?:him|contact|top|www|honors|india|kerala|karnataka)$/i.test(word))
          expect(after).toContain(word.toLowerCase());
    }
  });

  it("leaves every other CV as it came", () => {
    for (const cv of [
      DEMO_CV,
      ...MESSY.map((m) => m.cv),
      `${DEMO_CV}\nlinkedin.com/in/x (LinkedIn)`,
    ])
      expect(fromLinkedInFile(cv)).toBe(cv);
  });
});
