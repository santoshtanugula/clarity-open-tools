import { describe, expect, it } from "vitest";

import { DEMO_CV, DEMO_JOB } from "./demo";
import { buildDraft, draftToText, editLine } from "./draft";
import { JOB_POSTS, UNSEEN_POSTS } from "./job-posts.fixtures";
import { parseCv } from "./parse";
import { LAYOUTS, UNSEEN_LAYOUTS } from "./real-layouts.fixtures";
import { applyChange, changeState, tailorAll, tailorCv, undoAll, undoChange } from "./tailor";

const NOW = new Date(2026, 11, 1);
const cvWith = (lines: string[], skills = "") =>
  buildDraft(
    parseCv(
      `Asha Rao\nLead\nasha@example.com\n\nSummary\nLead with range.\n\nExperience\nLead, Contoso    Jan 2016 – Present\n${lines
        .map((l) => `• ${l}`)
        .join("\n")}${skills ? `\n\nSkills\n${skills}` : ""}`,
    ),
  );
const job = (...lines: string[]) => `Requirements\n${lines.map((l) => `- ${l}`).join("\n")}`;
const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) ?? [];

const CVS = [
  { id: "the demo CV", text: DEMO_CV },
  ...[...LAYOUTS, ...UNSEEN_LAYOUTS].map(({ id, text }) => ({ id, text })),
];
const JOBS = [
  DEMO_JOB,
  ...[...JOB_POSTS, ...UNSEEN_POSTS].map((p) => p.text),
  job(
    "K8s, AWS and Postgres",
    "HRBP work, talent acquisition and employee turnover",
    "Accounts payable, month-end close, goods and services tax",
    "BI tools, CRM, ERP, test automation",
    "People management and vendor management",
    "Salesforce, Workday, Kafka, 40 direct reports",
  ),
];

describe("tailoring uses only the person's own facts", () => {
  it.each(CVS)("never adds to $id anything it does not show", ({ text }) => {
    const draft = buildDraft(parseCv(text));
    const own = new Set(words(draftToText(draft)));
    for (const post of JOBS) {
      const { draft: next, tailored } = tailorAll(draft, post, NOW);
      const after = draftToText(next);

      // Nothing the person wrote is lost.
      const kept = new Set(words(after));
      expect(words(draftToText(draft)).filter((w) => !kept.has(w))).toEqual([]);

      // Every new word is the job's name for something, or one of the few fixed ones.
      const fromJob = new Set(words(post));
      const glue = new Set("with years of experience including and skills summary".split(" "));
      const summary = tailored.changes.find((c) => c.kind === "summary");
      const years = summary ? words(summary.after).filter((w) => /^\d+$/.test(w)) : [];
      const added = words(after).filter((w) => !own.has(w) && !glue.has(w) && !years.includes(w));
      const names = tailored.changes.flatMap((c) =>
        c.kind === "wording" || c.kind === "skills" ? words(c.after) : [],
      );
      for (const word of added) {
        expect(fromJob.has(word), word).toBe(true);
        expect(names, word).toContain(word);
        expect(word).not.toMatch(/^\d+$/);
      }

      // And every change comes out again without a trace.
      expect(draftToText(undoAll(next, tailored))).toBe(draftToText(draft));
    }
  });
});

describe("tailorCv", () => {
  const kinds = (draft: ReturnType<typeof cvWith>, post: string) =>
    Object.fromEntries(
      tailorCv(draft, post, NOW).changes.map((c) => [
        c.kind,
        c.kind === "order" ? c.first : c.after,
      ]),
    );

  it("puts the job's name beside the person's own", () => {
    expect(kinds(cvWith(["Run procure to pay for 240 vendors."]), job("P2P"))["wording"]).toBe(
      "Run procure to pay (P2P) for 240 vendors.",
    );
    expect(kinds(cvWith(["Ran P2P for 240 vendors."]), job("Procure to pay"))["wording"]).toBe(
      "Ran procure to pay (P2P) for 240 vendors.",
    );
  });

  it.each([
    ["the CV already says it the job's way", "Ran P2P for 240 vendors.", "P2P"],
    ["the two are only alike", "Grew D2C sales by 20%.", "B2C"],
    ["it would read as a stutter", "Built 12 reports in Excel.", "MS Excel"],
    ["it is a different tool", "Built 12 Tableau dashboards.", "Power BI"],
    ["it is a level of the thing", "Applied Six Sigma to cut waste by 20%.", "Black Belt"],
    ["it is only a part of it", "Sold packaged foods in 4 cities.", "FMCG"],
    ["it is a version of it", "Built reports in Google Analytics.", "GA4"],
    ["it is only the kind of tool", "Used BI tools every week.", "Tableau"],
  ])("leaves the wording alone when %s", (_, line, asked) => {
    expect(kinds(cvWith([line]), job(asked))["wording"]).toBeUndefined();
  });

  it("does not list a phrase that is only near what the job asks", () => {
    const draft = cvWith(["Close monthly books for 3 plants."], "Word, Excel");
    expect(kinds(draft, job("Month-end close"))["skills"]).toBeUndefined();
  });

  it("lists a skill the jobs show, and puts what the job wants first", () => {
    const draft = cvWith(["Built 12 Tableau dashboards."], "Word, Excel, SQL");
    expect(kinds(draft, job("BI tools", "SQL"))["skills"]).toBe(
      "BI tools (Tableau), SQL, Word, Excel",
    );
  });

  it.each([
    ["Vendor management", "Managed 9 key vendors for packaging.", true],
    ["Vendor management", "Sent vendor invoices to accounts every month.", false],
    ["Vendor management", "Managed invoices for vendors.", false],
    ["People management", "Led a team of 24 across 6 warehouses.", true],
    ["People management", "Mentored 4 engineers.", true],
    ["People management", "Worked in a team of 5.", false],
    ["People management", "Managed 12 accounts.", false],
    ["People management", "Led the team meeting every week.", false],
    ["Stakeholder management", "Managed senior stakeholders in 3 countries.", true],
    ["Stakeholder management", "Sent stakeholder reports every week.", false],
  ])("lists %s for “%s”: %s", (skill, line, listed) => {
    const after = kinds(cvWith([line], "Word, Excel"), job(skill))["skills"] ?? "";
    expect(after.includes(skill)).toBe(listed);
  });

  it("names what the CV does not show, and does not add it", () => {
    const draft = cvWith(["Built 12 Tableau dashboards."], "Word, Excel");
    const { notAdded, changes } = tailorCv(draft, job("Power BI", "Kafka"), NOW);
    expect(notAdded.map((k) => k.text)).toEqual(["Power BI", "Kafka"]);
    expect(JSON.stringify(changes.map((c) => c.after))).not.toMatch(/Kafka|Power BI/);
  });

  it("moves only the line that fits the job best", () => {
    const draft = cvWith([
      "Wrote the staff newsletter.",
      "Planned 9 events.",
      "Ran Kafka for 40 services.",
    ]);
    const { draft: next } = tailorAll(draft, job("Kafka"), NOW);
    const text = draftToText(next);
    expect(text.indexOf("Kafka")).toBeLessThan(text.indexOf("newsletter"));
    expect(text.indexOf("newsletter")).toBeLessThan(text.indexOf("events"));
  });

  it("takes the headline from the latest job by its dates, not by its place", () => {
    const cv = (last: string) =>
      buildDraft(
        parseCv(
          `Asha Rao\n\nExperience\nClerk, Contoso    Jan 2016 – Dec 2019\n• Filed 90 claims.\nManager, Litware    ${last}\n• Led 9 people.`,
        ),
      );
    expect(kinds(cv("Jan 2020 – Present"), job("Kafka"))["headline"]).toBe("Manager");
  });

  it("never touches a part the person has edited since", () => {
    const draft = cvWith(["Run procure to pay for 240 vendors."]);
    const { draft: next, tailored } = tailorAll(draft, job("P2P"), NOW);
    const change = tailored.changes.find((c) => c.kind === "wording")!;
    if (change.kind !== "wording") throw new Error("expected a wording change");
    const edited = editLine(next, change.lineId, "Run payments for 240 vendors.");
    expect(changeState(edited, change)).toBe("edited");
    expect(undoChange(edited, change)).toEqual(edited);
    expect(applyChange(edited, change)).toEqual(edited);
  });

  it("has nothing to do for an empty CV or job", () => {
    expect(tailorCv(buildDraft(parseCv("")), DEMO_JOB, NOW).changes).toEqual([]);
    expect(tailorCv(cvWith(["Ran 4 sites."]), "", NOW).notAdded).toEqual([]);
  });
});
