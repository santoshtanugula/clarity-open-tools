import { describe, expect, it } from "vitest";

import { DEMO_CV, DEMO_JOB } from "@/lib/cv/demo";
import { analyseFit, type Override } from "@/lib/cv/fit";
import { reviewCv } from "@/lib/cv/review";

import { fullQuestion, ROUNDS } from "./questions";
import { pickTailored, previewQuestions, quoteFeedback, quotesFor, TAILORED } from "./tailored";

const NOW = new Date(2026, 11, 1);
const source = (cv = DEMO_CV, job = DEMO_JOB, overrides: Record<string, Override> = {}) => {
  const review = reviewCv(cv, null, NOW);
  return { review, fit: job ? analyseFit(job, review.parsed, cv, NOW) : null, overrides };
};
const squash = (s: string) => s.replace(/\s+/g, " ");

describe("pickTailored", () => {
  for (const { id: round } of ROUNDS) {
    it.each([3, 5, 8])(`gives %i questions for the ${round} round, with no repeats`, (count) => {
      for (const roll of [0, 0.4, 0.99]) {
        const picked = pickTailored(source(), round, count, () => roll, NOW);
        expect(picked).toHaveLength(count);
        expect(new Set(picked.map((q) => q.id)).size).toBe(count);
        const quotes = picked.flatMap((q) => (q.quote ? [q.quote.text] : []));
        expect(new Set(quotes).size).toBe(quotes.length);
        expect(quotes.length).toBeGreaterThanOrEqual(count - 2);
        expect(picked[0]?.opener).toBe(true);
        if (count >= 5) expect(picked.at(-1)?.id).toBe("closing-your-questions");
      }
    });
  }

  it("quotes only the person's own words, never made-up ones", () => {
    const all = Object.entries(quotesFor(source(), NOW));
    for (const [topic, quotes] of all) {
      if (topic === "move" || topic === "break") continue; // two headings joined, checked below
      for (const q of quotes)
        expect(squash(q.from === "cv" ? DEMO_CV : DEMO_JOB)).toContain(q.text);
    }
  });

  it("asks about missing must-haves, and stops when the person says they have one", () => {
    const base = source();
    const gaps = quotesFor(base, NOW).gap.map((q) => q.text);
    expect(gaps).toContain("Working knowledge of SAP");
    const sap = base.fit?.requirements.find((r) => r.text.includes("SAP"));
    const have = quotesFor({ ...base, overrides: { [sap!.id]: "have" } }, NOW);
    expect(have.gap.map((q) => q.text)).not.toContain("Working knowledge of SAP");
    expect(have.proof.map((q) => q.text)).toContain("Working knowledge of SAP");
    const na = quotesFor({ ...base, overrides: { [sap!.id]: "na" } }, NOW);
    expect([...na.gap, ...na.proof].map((q) => q.text)).not.toContain("Working knowledge of SAP");
  });

  it("asks about a tool the person nearly has, instead of calling it a gap", () => {
    const cv = `${DEMO_CV}\nTally Prime`;
    const job = "Requirements\n- Zoho Books, GST returns, TDS\n- Kubernetes";
    const quotes = quotesFor(source(cv, job), NOW);
    expect(quotes.near.map((q) => q.text)).toEqual(["Zoho Books"]);
    expect(quotes.gap.map((q) => q.text)).toEqual(["Kubernetes"]);
    const picked = pickTailored(source(cv, job), "manager", 5, () => 0, NOW);
    expect(picked.find((q) => q.quote?.text === "Zoho Books")?.id).toBe("job-near-tool");
  });

  it("never says it could not find something the CV half shows", () => {
    const job = "Requirements\n- Power BI, Tableau, Looker and Qlik\n- Kubernetes";
    const quotes = quotesFor(source(DEMO_CV, job), NOW);
    expect(quotes.gap.map((q) => q.text)).toEqual(["Kubernetes"]);
    expect(quotes.proof.map((q) => q.text)).toEqual(["Power BI, Tableau, Looker and Qlik"]);
  });

  it("calls a long gap a break and a short one a move", () => {
    const cv = (start: string) => `EXPERIENCE
Manager, Northwind Retail    ${start} – Present
• Led a team of 8.
Executive, Fabrikam Foods    Jun 2014 – Mar 2019
• Ran 3 stores.`;
    const soon = quotesFor(source(cv("Apr 2019"), ""), NOW);
    expect(soon.move).toHaveLength(1);
    expect(soon.break).toHaveLength(0);
    const later = quotesFor(source(cv("Mar 2020"), ""), NOW);
    expect(later.break[0]?.text).toContain("Fabrikam Foods (until Mar 2019), then Manager");
    expect(later.move).toHaveLength(0);
  });

  it("asks about years only when the CV plainly has too few", () => {
    const quotes = quotesFor(source(DEMO_CV, "Requirements\n- 15+ years in retail"), NOW);
    expect(quotes.years.map((q) => q.text)).toEqual(["15+ years in retail"]);
    expect(quotesFor(source(), NOW).years).toEqual([]);
  });

  it("works with a CV and no job, and falls back to ordinary questions with neither", () => {
    const noJob = pickTailored(source(DEMO_CV, ""), "general", 5, () => 0, NOW);
    expect(noJob.every((q) => q.quote?.from !== "job")).toBe(true);
    const nothing = pickTailored(source("Hello", ""), "manager", 5, () => 0, NOW);
    expect(nothing).toHaveLength(5);
    expect(nothing.every((q) => !q.quote)).toBe(true);
  });

  it("shows the same preview every time", () => {
    const ids = previewQuestions(source()).map((q) => q.id);
    expect(ids).toHaveLength(3);
    expect(previewQuestions(source()).map((q) => q.id)).toEqual(ids);
  });

  it("keeps the longest question and quote within what the AI accepts", () => {
    for (const { text } of TAILORED)
      expect(
        fullQuestion({ text, quote: { from: "job", text: "x".repeat(241) } }).length,
      ).toBeLessThan(600);
  });
});

describe("quoteFeedback", () => {
  const quote = {
    from: "cv" as const,
    text: "Led 24 people and cut order delays from 11% to 4% in 2023.",
  };
  it("notices when the number on the CV was said", () => {
    expect(quoteFeedback(quote, "We brought delays down to 4 percent.")?.tone).toBe("good");
    expect(quoteFeedback(quote, "It went down to four percent.")?.tone).toBe("good");
  });
  it("is not taken in by a small number about something else", () => {
    const errors = {
      from: "cv" as const,
      text: "Reduced medication errors from 9 to 2 by checking charts",
    };
    expect(
      quoteFeedback(errors, "I made a checklist. The delay went from 5 days to 2 days.")?.tone,
    ).toBe("improve");
    expect(quoteFeedback(errors, "We had just 2 errors by the end.")?.tone).toBe("good");
  });
  it("points out the number that was left out, and never calls a year proof", () => {
    const left = quoteFeedback(quote, "In 2023 we did much better.");
    expect(left?.tone).toBe("improve");
    expect(left?.text).toContain("(11%, 4%)");
    expect(left?.text).not.toContain("2023");
  });
  it("says nothing without an answer, a number or a CV line", () => {
    expect(quoteFeedback(quote, " ")).toBeNull();
    expect(quoteFeedback({ from: "cv", text: "Managed vendors." }, "Yes")).toBeNull();
    expect(quoteFeedback({ from: "job", text: "Team of 20" }, "Yes")).toBeNull();
    expect(quoteFeedback(undefined, "Yes")).toBeNull();
  });
});
