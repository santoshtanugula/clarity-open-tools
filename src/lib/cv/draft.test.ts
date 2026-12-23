import { describe, expect, it } from "vitest";
import { DEMO_CV } from "./demo";
import {
  addLineAfter,
  addSummary,
  buildDraft,
  draftChanges,
  draftToText,
  editLine,
  fileNameFor,
  leftOut,
  printable,
  removeLine,
  scoredLines,
  SUMMARY_LINE,
} from "./draft";
import { parseCv } from "./parse";
import { reviewCv } from "./review";

const SIDEBAR_CV = `Nisha Verma
Supply Chain Manager
MY JOURNEY
Supply Chain Manager, Tailspin Foods
Apr 2019 – Present
• Cut stock-outs from 14% to 5% across 32 stores.
• Built a weekly demand forecast used by 6 teams.
Operations Executive, Litware Retail
Jun 2014 – Mar 2019
• Managed daily dispatch for 12 stores.
CONTACT
Pune
+91 98765 43210
nisha.verma@example.com
SKILLS
SQL
LANGUAGES
English, Hindi`;

const NO_HEADINGS = `ARJUN MEHTA
arjun@example.com | Pune
Product Manager, Tailspin Pay
Jan 2020 – Present
• Launched autopay for 200 merchants, growing volume by 38%.
• Wrote the weekly report for the payments team.
• Interviewed 30 customers about failed payments.`;

const of = (text: string) => {
  const cv = parseCv(text);
  return { cv, draft: buildDraft(cv) };
};

describe("buildDraft", () => {
  it.each([
    ["the demo CV", DEMO_CV],
    ["a CV with a sidebar", SIDEBAR_CV],
    ["a CV with no headings", NO_HEADINGS],
  ])("keeps every word of %s", (_, text) => {
    const { cv, draft } = of(text);
    expect(leftOut(text, draft, cv)).toEqual([]);
  });

  it.each([
    ["the demo CV", DEMO_CV],
    ["a CV with a sidebar", SIDEBAR_CV],
    ["a CV with no headings", NO_HEADINGS],
  ])("scores %s the same as the main check, and again after a round trip", (_, text) => {
    const review = reviewCv(text, null);
    const draft = buildDraft(review.parsed);
    expect(scoredLines(draft).map((l) => l.text)).toEqual(review.lines.map((l) => l.text));
    const again = reviewCv(draftToText(draft), null);
    expect(again.overall).toEqual(review.overall);
    expect(draftToText(buildDraft(again.parsed))).toBe(draftToText(draft));
  });

  it("puts the name, headline and contact details at the top", () => {
    const { draft } = of(SIDEBAR_CV);
    expect(draft.name).toBe("Nisha Verma");
    expect(draft.title).toBe("Supply Chain Manager");
    expect(draft.contact).toEqual(
      expect.arrayContaining(["Pune", "+91 98765 43210", "nisha.verma@example.com"]),
    );
    expect(draft.sections.map((s) => s.heading)).toEqual(["Experience", "Skills", "Languages"]);
  });

  it("finds the roles when there is no heading above them", () => {
    const { draft } = of(NO_HEADINGS);
    expect(draft.name).toBe("Arjun Mehta");
    expect(draft.sections[0]?.roles[0]).toMatchObject({
      heading: "Product Manager, Tailspin Pay",
      dates: "Jan 2020 – Present",
    });
  });

  it("has nothing to print for an empty CV", () => {
    expect(draftToText(of("").draft).trim()).toBe("");
  });
});

describe("editing", () => {
  const { cv, draft } = of(DEMO_CV);
  const first = scoredLines(draft)[0]!;

  it("changes, adds and removes a line without touching the others", () => {
    const edited = editLine(draft, first.id, "Cut delays by 40%.");
    expect(scoredLines(edited)[0]?.text).toBe("Cut delays by 40%.");
    expect(scoredLines(edited).slice(1)).toEqual(scoredLines(draft).slice(1));
    const added = editLine(addLineAfter(draft, first.id, "new"), "new", "Hired 4 new managers.");
    expect(scoredLines(added)[1]).toEqual({
      id: "new",
      text: "Hired 4 new managers.",
      bullet: true,
    });
    expect(scoredLines(removeLine(draft, first.id))).toHaveLength(scoredLines(draft).length - 1);
  });

  it("keeps an emptied line on screen but does not print it", () => {
    const emptied = editLine(draft, first.id, "  ");
    expect(JSON.stringify(emptied)).toContain(first.id);
    expect(JSON.stringify(printable(emptied))).not.toContain(`"${first.id}"`);
  });

  it("adds one summary, and prints its heading only once it has words", () => {
    const { draft: bare } = of(NO_HEADINGS);
    const withOne = addSummary(bare);
    expect(draftToText(withOne)).not.toContain("SUMMARY");
    expect(draftToText(editLine(withOne, SUMMARY_LINE, "Product lead."))).toContain(
      "SUMMARY\nProduct lead.",
    );
    expect(addSummary(draft)).toBe(draft);
  });

  it("reports lines that are missing from the draft", () => {
    const gone = removeLine(draft, first.id);
    expect(leftOut(DEMO_CV, gone, cv).join(" ")).toContain("24");
  });

  it("names the file after the person", () => {
    expect(fileNameFor(draft)).toBe("Kavya-Raman-CV");
    expect(fileNameFor({ ...draft, name: "" })).toBe("My-CV");
    expect(fileNameFor({ ...draft, name: "../../Asha / Rao" })).toBe("Asha-Rao-CV");
  });
});

it("lists only the changes that were made", () => {
  const { cv, draft } = of(SIDEBAR_CV);
  expect(draftChanges(cv, SIDEBAR_CV, draft)).toEqual([
    "Usual headings: Experience",
    "Parts put in the order recruiters read them",
  ]);
  const demo = of(DEMO_CV);
  expect(draftChanges(demo.cv, draftToText(demo.draft), demo.draft)).not.toContain(
    "Icon symbols taken out",
  );
});
