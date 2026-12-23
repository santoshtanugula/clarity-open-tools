import { describe, expect, it } from "vitest";

import { findNumbers } from "@/lib/ai/guard";
import { DEMO_CV, DEMO_JOB } from "@/lib/cv/demo";
import { buildDraft, draftToText } from "@/lib/cv/draft";
import { analyseFit } from "@/lib/cv/fit";
import { MESSY } from "@/lib/cv/messy.fixtures";
import { reviewCv } from "@/lib/cv/review";

import { modelAnswers, modelAsText } from "./model-answer";
import { SPOKEN, UNSEEN } from "./model-answer.fixtures";
import { practicePage } from "./practice-page";
import { QUESTIONS, ROUNDS, type Question } from "./questions";
import { buildReport } from "./report";
import { tellLine } from "./say-line";
import { pickTailored } from "./tailored";

const NOW = new Date(2026, 11, 24);
const PEOPLE = [{ id: "the made-up CV", cv: DEMO_CV, job: DEMO_JOB }, ...MESSY];

/** Every question this person could be asked, in one long interview per round. */
function everything({ cv, job }: { cv: string; job: string }) {
  const review = reviewCv(cv, null, NOW);
  const draft = buildDraft(review.parsed);
  const fit = analyseFit(job, review.parsed, cv, NOW);
  const questions: Question[] = [
    ...ROUNDS.flatMap(({ id }) =>
      pickTailored({ review, fit, overrides: {} }, id, 8, () => 0, NOW),
    ),
    ...QUESTIONS,
  ];
  return { draft, questions, answers: modelAnswers(questions, { draft, job, now: NOW }) };
}

describe("a CV line said out loud", () => {
  it.each([...SPOKEN, ...UNSEEN])("$line", ({ line, now, before, did, change }) => {
    expect(tellLine(line, now ?? false)).toEqual({
      before: before ?? null,
      did: did ?? null,
      change: change ?? null,
    });
  });
  it.each([
    "Python, SQL, Excel",
    "Employee of the Month (June 2022)",
    "MIS reporting for 5 branches",
  ])("stays silent when it cannot be said as something the person did: %s", (line) =>
    expect(tellLine(line, false)).toBeNull(),
  );
});

describe("goals are not results", () => {
  it.each([
    "Managed a team focused on increasing revenue by 20%",
    "Wrote a plan for reducing waste by 10%",
    "Led a project with the target of cutting costs by 15%",
    "Built a dashboard, aiming at saving 5 hours a week",
    "Ran the night shift without increasing overtime by even 1%",
    "Proposed a new route plan, saving an estimated 12% on fuel",
  ])("%s", (line) => expect(tellLine(line, false)?.change ?? null).toBeNull());
  it("keeps a result that is joined on", () => {
    expect(tellLine("Ran the night shift while reducing overtime by 12%", false)).toEqual({
      before: null,
      did: "I ran the night shift.",
      change: "That reduced overtime by 12%.",
    });
  });
});

describe.each(PEOPLE)("answers for $id", (person) => {
  const { draft, questions, answers } = everything(person);
  const cv = draftToText(draft).replace(/\s+/g, " ");
  const parts = answers.flatMap((a) => a?.parts ?? []);

  it("says nothing that is not on the CV", () => {
    expect(parts.some((p) => p.from !== null)).toBe(true);
    for (const { text, from } of parts) {
      if (from === null) continue;
      // Years of experience are counted from the dates, so they are not written on the CV.
      const said = text.replace(/\b\d+ years? of experience/, "");
      const written = new Set(findNumbers(cv, { words: false }).map((n) => n.bare));
      for (const n of findNumbers(said, { words: false })) expect(written, text).toContain(n.bare);
    }
  });
  it("answers only what a CV can answer", () => {
    questions.forEach((q, i) => {
      if (/conflict|failure|closing|salary/.test(q.id)) expect(answers[i], q.id).toBeNull();
    });
  });
  it("reads as whole sentences", () => {
    for (const { text } of parts) {
      expect(text).toMatch(/^[^a-z\s].*[.!?)]$/);
      expect(text).not.toMatch(/\.\.|\s[.,]|\bI I\b|undefined|null/);
    }
  });
});

describe("one interview", () => {
  const { cv, job } = PEOPLE[0]!;
  const draft = buildDraft(reviewCv(cv, null, NOW).parsed);
  const ask = (ids: string[]) =>
    modelAnswers(
      ids.map((id) => ({ id })),
      { draft, job, now: NOW },
    );

  it("tells a different story each time", () => {
    const [a, b] = ask(["general-proud-work", "manager-best-result"]);
    expect(a && b).toBeTruthy();
    expect(modelAsText(a!)).not.toBe(modelAsText(b!));
  });
  it("leaves the parts only the person knows for them to add", () => {
    const [intro] = ask(["general-opener"]);
    expect(intro?.whole).toBe(false);
    expect(intro?.parts.at(-1)?.from).toBeNull();
    expect(intro?.labels.scene).toBe("Who you are");
  });

  it("becomes a page to keep, with what is left to add in brackets", () => {
    const question = QUESTIONS.find((q) => q.id === "general-proud-work")!;
    const conflict = QUESTIONS.find((q) => /conflict/.test(q.id))!;
    const report = buildReport([
      { question, text: "I planned the routes again.", seconds: null },
      { question: conflict, text: "", seconds: null },
    ]);
    const page = practicePage(
      report,
      modelAnswers([question, conflict], { draft, job, now: NOW }),
      { name: draft.name, role: "Planner", round: "General" },
    );
    const text = draftToText(page);
    expect(text).toContain("You answered 1 of 2 questions.");
    expect(text).toContain("I planned the routes again.");
    expect(text).toMatch(/What you did: I .+/);
    expect(text).toMatch(/\[Say why this one makes you proud\.\]/);
    // Nothing on the CV answers the second one, so the page says what a good answer holds.
    expect(text).toContain("(no answer)");
    expect(text).toContain(conflict.lookFor);
  });
});
