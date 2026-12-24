import { describe, expect, it } from "vitest";

import { TAILORED } from "./tailored";
import { AREAS, areaOf, ROUND_AREAS } from "./areas";
import { CLOSING_QUESTION, QUESTIONS, ROUNDS, type AnswerStyle, type RoundId } from "./questions";
import { buildReport } from "./report";
import {
  buildScorecard,
  levelOf,
  ruleScore,
  scorecardLines,
  weakAnswers,
  type AiMark,
} from "./scorecard";
import { SAMPLE_SCORECARD } from "./scorecard-sample";
import { SPOKEN } from "./spoken.fixtures";
import type { RecordedAnswer } from "./useInterview";

const GOOD =
  "Our support team was getting forty complaints a day about late refunds. I pulled three months of tickets and found that most of them waited on one approval. I spoke to the finance head and agreed that small refunds could skip it. As a result, complaints came down to nine a day within a month.";
const BACKGROUND =
  "In my current role the biggest challenge is that the teams are spread out and the priorities change every week. There is a lot of pressure from the client side. The people are good but they are tired. It is a difficult situation and it needs a lot of patience and communication from everyone who is involved in it.";

const asked = (id: string, text: string, seconds: number | null = null): RecordedAnswer => {
  const question = [...QUESTIONS, CLOSING_QUESTION].find((q) => q.id === id)!;
  return { question, text, seconds };
};
const styled = (style: AnswerStyle, text: string, id = "x", seconds: number | null = null) => {
  const question = { id, text: "?", lookFor: "x", style };
  return ruleScore(buildReport([{ question, text, seconds }]).items[0]!);
};
const cardFor = (answers: RecordedAnswer[], round: RoundId, marks?: (AiMark | null)[]) =>
  buildScorecard(buildReport(answers), round, marks ? { marks, debrief: null } : null);

describe("what each round checks", () => {
  it("puts every question in an area its round lists", () => {
    for (const q of QUESTIONS) expect(ROUND_AREAS[q.round], q.id).toContain(areaOf(q.id, q.round));
    for (const { id } of ROUNDS) expect(ROUND_AREAS[id]).toContain(areaOf(CLOSING_QUESTION.id, id));
  });

  it("asks something about every area it lists", () => {
    for (const { id: round } of ROUNDS) {
      const covered = new Set(
        [...QUESTIONS.filter((q) => q.round === round), CLOSING_QUESTION].map((q) =>
          areaOf(q.id, round),
        ),
      );
      expect(ROUND_AREAS[round].filter((area) => !covered.has(area))).toEqual([]);
    }
  });

  it("knows the area of every question about a CV or a job, in every round", () => {
    for (const { id: round } of ROUNDS)
      for (const t of TAILORED)
        expect([...ROUND_AREAS[round], "fit"], t.id).toContain(areaOf(t.id, round));
    expect(areaOf("job-gap-closest", "hr")).toBe("fit");
    expect(areaOf("cv-result-how", "panel")).toBe("depth");
  });
});

describe("marking an answer by the rules", () => {
  it("puts whole stories above unfinished ones, in answers as people really speak", () => {
    for (const { id, text, ended } of SPOKEN) {
      const score = styled("story", text, "x", text.split(" ").length / 2.2);
      if (!ended) expect(levelOf(score), id).toBeLessThan(3);
    }
    expect(levelOf(styled("story", GOOD))).toBeGreaterThanOrEqual(3);
    expect(levelOf(styled("story", BACKGROUND))).toBeLessThan(3);
  });

  it("gives almost nothing for almost nothing", () => {
    expect(styled("story", "")).toBe(0);
    expect(levelOf(styled("story", "I did it."))).toBe(1);
    expect(levelOf(styled("explain", "I like the company."))).toBe(1);
    expect(levelOf(styled("story", "I fixed it and saved 40 percent. ".repeat(20)))).toBe(1);
  });

  it("never gives full marks, because it cannot tell if the answer was right", () => {
    expect(styled("story", `${GOOD} ${GOOD.replace("forty", "sixty")}`)).toBeLessThanOrEqual(90);
  });

  it("wants a short answer to a short question", () => {
    const notice = "It is ninety days, and they have agreed to an early release before.";
    expect(levelOf(styled("brief", notice, "hr-notice-period"))).toBe(4);
    expect(levelOf(styled("brief", "I would have to see.", "hr-notice-period"))).toBe(2);
  });

  it("wants questions when asked for questions", () => {
    const closing = (text: string) => levelOf(styled("brief", text, CLOSING_QUESTION.id));
    expect(closing("What does success look like in a year? Who would I work with most?")).toBe(4);
    expect(closing("who will i report to and what is the team working on now")).toBe(4);
    expect(closing("No, I think you have covered everything, thank you.")).toBe(1);
  });
});

describe("the scorecard", () => {
  const answers = [
    asked("manager-opener", GOOD),
    asked("manager-failure", BACKGROUND),
    asked("manager-prioritise", ""),
  ];

  it("sums up by the rules, names what held the person back, and counts a skipped question", () => {
    const card = cardFor(answers, "manager");
    expect(card.source).toBe("rules");
    expect(card.areas.map((a) => a.id)).toEqual(["story", "judgement", "learning"]);
    expect(card.verdict.why).toContain("Holding you back: Decisions and Owning mistakes.");
    expect(card.verdict.why).toContain("You skipped 1 question, and it counts as zero.");
    expect(card.untested).toContain(AREAS.people.label);
    expect(weakAnswers(card).map((a) => a.index)).toEqual([2, 1]);
    expect(card.answers[2]?.fix).toMatch(/^You skipped this one\. Aim for: /);
  });

  it("marks how the person came across from spoken answers only", () => {
    const spoken = cardFor(
      [
        asked("manager-opener", `um um um um ${GOOD}`, 24),
        asked("manager-failure", `um um um um ${GOOD}`, 24),
      ],
      "manager",
    );
    const delivery = spoken.areas.at(-1);
    expect(delivery?.id).toBe("delivery");
    expect(delivery?.level).toBeLessThan(4);
    expect(delivery?.why).toMatch(/filler words in 24 seconds/);
  });

  it("leaves voice and pace out of a score the AI marked", () => {
    const ids = ["manager-opener", "manager-failure", "manager-scope"];
    const marks: AiMark[] = ids.map(() => ({ rating: 3, improve: "x" }));
    const typed = cardFor(
      ids.map((id) => asked(id, GOOD)),
      "manager",
      marks,
    );
    const mumbled = cardFor(
      ids.map((id) => asked(id, `um um um um um ${GOOD}`, 15)),
      "manager",
      marks,
    );
    expect(mumbled.areas.at(-1)?.id).toBe("delivery");
    expect(mumbled.areas.at(-1)?.checks).toMatch(/not in the score/);
    expect([mumbled.score, mumbled.verdict]).toEqual([typed.score, typed.verdict]);
  });

  it("tells someone who hardly answered what the question is after", () => {
    const card = cardFor([asked("hr-why-company", "I like it."), asked("hr-culture", "")], "hr");
    expect(card.answers[0]?.fix).toMatch(/^This is too thin to judge\. Aim for: /);
  });

  it("does not call anyone ready for a round by the rules alone", () => {
    const card = cardFor(
      ["manager-best-result", "manager-conflict", "manager-failure"].map((id) => asked(id, GOOD)),
      "manager",
    );
    expect(card.verdict.title).not.toMatch(/ready/i);
  });

  const mark = (rating: AiMark["rating"]): AiMark => ({ rating, improve: `Fix ${rating}.` });

  it("uses the AI's marks when every answer has one, and never mixes the two", () => {
    const both = answers.slice(0, 2);
    const full = [...both, asked("manager-prioritise", GOOD)];
    expect(cardFor(full, "manager", [mark(4), mark(4), null]).source).toBe("rules");
    const ready = cardFor(full, "manager", [mark(4), mark(4), mark(4)]);
    expect(ready.verdict).toMatchObject({ id: "ready", title: "Ready for a hiring manager" });
    // One weak area is enough for a no.
    const four = [...full, asked("manager-conflict", GOOD), asked("manager-best-result", GOOD)];
    const marks = [mark(4), mark(4), mark(4), mark(4), mark(1)];
    expect(cardFor(four, "manager", marks).verdict.id).toBe("nearly");
    const poor = cardFor(full, "manager", [mark(1), mark(1), mark(2)]);
    expect(poor.verdict.id).toBe("basics");
    expect(poor.priorities).toEqual(["Fix 1.", "Fix 2."]);
    // A skipped question has no mark, and that is not a missing one.
    expect(cardFor(answers, "manager", [mark(3), mark(3), null]).source).toBe("ai");
  });

  it("puts the AI's words in, and leaves the sums alone", () => {
    const marks = [mark(3), mark(2), null];
    const plain = cardFor(answers, "manager", marks);
    const card = buildScorecard(buildReport(answers), "manager", {
      marks,
      debrief: {
        summary: "You were clear.",
        areas: [
          { id: "story", why: "You said what you run." },
          { id: "made-up", why: "Nothing." },
        ],
        priorities: ["Start with what you did."],
      },
    });
    expect(card.score).toBe(plain.score);
    expect(card.verdict).toEqual({ ...plain.verdict, why: "You were clear." });
    expect(card.areas[0]?.why).toBe("You said what you run.");
    expect(card.areas).toHaveLength(plain.areas.length);
    expect(scorecardLines(card).join("\n")).toMatch(/marked by AI[\s\S]*Fix first: Start with/);
  });

  it("does not judge a practice with one answer out of three", () => {
    const card = cardFor([answers[0]!, answers[2]!, asked("manager-failure", "")], "manager");
    expect(card.score).toBeNull();
    expect(card.verdict.title).toBe("Too little to judge");
  });

  it("judges another go at a single answer, but not the whole round", () => {
    const card = cardFor([asked("manager-failure", GOOD)], "manager", [mark(4)]);
    expect(card.score).toBeGreaterThan(80);
    expect(card.verdict.title).toBe("Well told");
  });

  it("has an example that adds up like a real one", () => {
    for (const a of SAMPLE_SCORECARD.areas) expect(a.level).toBe(levelOf(a.score));
    const [one, two, three] = SAMPLE_SCORECARD.areas.map((a) => a.score) as number[];
    expect(SAMPLE_SCORECARD.score).toBe(Math.round((one! + two! + three!) / 3));
  });
});
