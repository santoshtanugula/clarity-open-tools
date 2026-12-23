import { describe, expect, it } from "vitest";

import { DEMO_CV, DEMO_JOB } from "./demo";
import { analyseFit } from "./fit";
import { JUDGED } from "./keywords.fixtures";
import { jobTitle, keywordNote, matchKeywords } from "./keywords";
import { parseCv } from "./parse";

const NOW = new Date(2026, 11, 1);
const match = (job: string, cv: string) =>
  matchKeywords(job, analyseFit(job, parseCv(cv), cv, NOW), cv);
const requirement = (line: string, cv: string) => {
  const { keywords } = match(`Requirements\n- ${line}`, cv);
  return Object.fromEntries(keywords.map((k) => [k.text, k]));
};

describe("matchKeywords", () => {
  it("marks the job's own words, other wordings and missing words apart", () => {
    const { keywords, counts } = match(DEMO_JOB, DEMO_CV);
    const status = Object.fromEntries(keywords.map((k) => [k.text, k.status]));
    expect(status).toMatchObject({
      "Inventory control": "same",
      "Power BI": "same",
      "last-mile delivery": "same",
      "Vendor management": "close",
      "People management": "close",
      SAP: "missing",
      "demand forecasting": "missing",
      "Cold chain": "missing",
    });
    expect(counts.same + counts.close + counts.missing).toBe(keywords.length);
  });

  it("rebuilds the job post exactly from its pieces", () => {
    const { pieces, keywords } = match(DEMO_JOB, DEMO_CV);
    expect(pieces.map((p) => p.text).join("")).toBe(DEMO_JOB);
    const ids = new Set(keywords.map((k) => k.id));
    for (const p of pieces) if (p.keywordId) expect(ids.has(p.keywordId)).toBe(true);
  });

  it("puts must-haves first and counts mentions", () => {
    const { keywords } = match(DEMO_JOB, DEMO_CV);
    const kinds = keywords.map((k) => k.kind);
    expect(kinds.lastIndexOf("must")).toBeLessThan(kinds.indexOf("nice"));
    expect(keywords.find((k) => k.text === "supply chain")?.mentions).toBeGreaterThan(1);
  });

  it("quotes the CV line that shows a keyword", () => {
    const k = requirement("Stakeholder reporting", "• Improved stakeholder reports for 3 teams.")[
      "Stakeholder reporting"
    ];
    expect(k?.status).toBe("close");
    expect(k?.cvLine).toBe("Improved stakeholder reports for 3 teams.");
    expect(k && keywordNote(k)).toContain("“reports”");
  });

  it("does not pass off half a phrase as the whole", () => {
    expect(requirement("Cold chain", "Ran the supply chain team.")["Cold chain"]?.status).toBe(
      "missing",
    );
  });

  it("reads hyphens as spaces and keeps A/B and CI/CD whole", () => {
    expect(
      requirement("Month-end close", "Ran the month end close.")["Month-end close"]?.status,
    ).toBe("same");
    expect(requirement("A/B testing", "Led a team B for testing.")["A/B testing"]?.status).toBe(
      "missing",
    );
    expect(requirement("CI/CD", "Built CI/CD pipelines.")["CI/CD"]?.status).toBe("same");
  });

  it("accepts any named degree for a bachelor's degree, with the line that shows it", () => {
    const [k] = Object.values(requirement("Bachelor's degree", "B.Com, Example University, 2016"));
    expect(k).toMatchObject({ status: "same", cvLine: "B.Com, Example University, 2016" });
  });

  it("does not colour part of a longer word", () => {
    const { pieces } = match("Requirements\n- SAP\nAbout us\nSAPient trees.", "SAP");
    expect(pieces.filter((p) => p.keywordId).map((p) => p.text)).toEqual(["SAP"]);
  });

  it("copes with nothing, and with text full of pattern characters", () => {
    expect(match("", "").keywords).toEqual([]);
    expect(() => match("Requirements\n- C++ (or) [C#] \\ $1 * ?", "C++ and C#")).not.toThrow();
  });

  it("is quick on a very long post", () => {
    const start = Date.now();
    match(`Requirements\n${"- supply chain planning and SAP\n".repeat(3000)}`, DEMO_CV.repeat(50));
    expect(Date.now() - start).toBeLessThan(3000);
  });
});

describe("jobTitle", () => {
  it.each([
    [DEMO_JOB, "Supply Chain Manager"],
    ["Job Title: Senior Product Manager - Payments\nMumbai", "Senior Product Manager"],
    ["Finance Controller at Woodgrove (Pune)\nMust have CA.", "Finance Controller"],
    ["Director, Operations\nContoso", "Director, Operations"],
    ["We are looking for a manager who can lead our team.\nMust know SAP.", ""],
    ["Requirements\n- SAP", ""],
    ["", ""],
  ])("%#", (job, title) => {
    expect(jobTitle(job)).toBe(title);
  });
});

describe("keywords as a recruiter reads them", () => {
  it.each(JUDGED)("$job / $cv", ({ job, cv, want }) => {
    const keywords = match(
      `Requirements\n- ${job}`,
      `Asha Rao\nasha@example.com\n\nExperience\nLead, Contoso\nJan 2016 - Present\n- ${cv}`,
    ).keywords;
    const got = Object.fromEntries(
      Object.keys(want).map((k) => [k, keywords.find((x) => x.text === k)?.status ?? "none"]),
    );
    expect(got).toEqual(want);
  });

  it("points to a neighbouring tool without passing it off as the one asked for", () => {
    const [keyword] = match(
      "Requirements\n- Power BI",
      "Experience\n- Built 14 dashboards in Tableau",
    ).keywords;
    expect(keyword).toMatchObject({ status: "missing", near: "Tableau", cvLine: null });
    expect(keywordNote(keyword!)).toContain("only if you have used it");
  });

  it("says when one of a list is enough", () => {
    const [keyword] = match(
      "Requirements\n- AWS, Azure or GCP",
      "Experience\n- Ran 30 servers on Azure",
    ).keywords;
    expect(keywordNote(keyword!)).toContain("any one of “AWS”, “Azure” or “GCP”, so one is enough");
  });
});
