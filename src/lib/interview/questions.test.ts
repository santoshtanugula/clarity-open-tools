import { describe, expect, it } from "vitest";

import {
  CLOSING_QUESTION,
  QUESTIONS,
  ROUNDS,
  fillRole,
  pickQuestions,
  type RoundId,
} from "./questions";

/** A small repeatable random source, so a test can replay the same picks. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const roundIds = ROUNDS.map((round) => round.id);

describe("the question bank", () => {
  it("offers the five rounds shown on the setup screen", () => {
    expect(ROUNDS.map((round) => round.label)).toEqual([
      "General",
      "HR screen",
      "Hiring manager",
      "Panel",
      "CXO / final round",
    ]);
  });

  it.each(roundIds)("has at least 14 questions for the %s round", (round) => {
    const forRound = QUESTIONS.filter((question) => question.round === round);
    expect(forRound.length).toBeGreaterThanOrEqual(14);
  });

  it.each(roundIds)("has exactly one opening question for the %s round", (round) => {
    const openers = QUESTIONS.filter((question) => question.round === round && question.opener);
    expect(openers).toHaveLength(1);
  });

  it("gives every question a unique id, a question text and a one-sentence hint", () => {
    const all = [...QUESTIONS, CLOSING_QUESTION];
    const ids = all.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const question of all) {
      expect(question.text.trim().length, question.id).toBeGreaterThan(15);
      expect(question.text.trim(), question.id).toMatch(/[?.]$/);
      expect(question.lookFor.trim().length, question.id).toBeGreaterThan(25);
      expect(question.lookFor.trim(), question.id).toMatch(/\.$/);
      // One sentence: the only full stop is the one at the end.
      expect(question.lookFor.trim().slice(0, -1), question.id).not.toMatch(/[.!?]\s/);
    }
  });

  it("marks what kind of answer each question calls for", () => {
    for (const question of [...QUESTIONS, CLOSING_QUESTION]) {
      expect(["story", "explain", "brief"], question.id).toContain(question.style);
    }
    expect(CLOSING_QUESTION.style).toBe("brief");
    // "Tell me about a time..." questions ask for a real example.
    for (const question of QUESTIONS) {
      if (/^tell (me|us) about a time/i.test(question.text)) {
        expect(question.style, question.id).toBe("story");
      }
    }
    for (const round of roundIds) {
      const stories = QUESTIONS.filter((q) => q.round === round && q.style === "story");
      expect(stories.length, round).toBeGreaterThanOrEqual(round === "hr" ? 0 : 5);
    }
  });

  it("does not repeat a question text inside a round", () => {
    for (const round of roundIds) {
      const texts = QUESTIONS.filter((question) => question.round === round).map((question) =>
        question.text.toLowerCase(),
      );
      expect(new Set(texts).size, round).toBe(texts.length);
    }
  });

  it("only uses the {role} placeholder, spelled exactly that way", () => {
    for (const question of [...QUESTIONS, CLOSING_QUESTION]) {
      const withoutRole = question.text.replaceAll("{role}", "");
      expect(withoutRole, question.id).not.toMatch(/[{}]/);
      expect(question.lookFor, question.id).not.toMatch(/[{}]/);
    }
  });

  it("covers the HR topics people in India are asked about", () => {
    const hr = QUESTIONS.filter((question) => question.round === "hr")
      .map((question) => question.text.toLowerCase())
      .join(" | ");
    for (const topic of ["notice period", "buy-out", "ctc", "relocat", "gap", "culture"]) {
      expect(hr, topic).toContain(topic);
    }
  });

  it("covers the first 90 days and a failure in the hiring manager round", () => {
    const manager = QUESTIONS.filter((question) => question.round === "manager")
      .map((question) => question.text.toLowerCase())
      .join(" | ");
    expect(manager).toContain("90 days");
    expect(manager).toContain("failure");
    expect(manager).toContain("prioritise");
  });

  it("asks the final round where the function should be in three years", () => {
    const cxo = QUESTIONS.filter((question) => question.round === "cxo")
      .map((question) => question.text.toLowerCase())
      .join(" | ");
    expect(cxo).toContain("three years");
    expect(cxo).toContain("strategy");
  });
});

describe("fillRole", () => {
  it("puts the typed role title into the question", () => {
    expect(fillRole("Why do you want {role}?", "Senior Product Manager")).toBe(
      "Why do you want the Senior Product Manager role?",
    );
  });

  it("says 'this role' when no role title was typed", () => {
    expect(fillRole("Why do you want {role}?", "")).toBe("Why do you want this role?");
    expect(fillRole("Why do you want {role}?", "   ")).toBe("Why do you want this role?");
  });

  it("tidies spaces and does not say 'role' twice", () => {
    expect(fillRole("Why {role}?", "  Finance   Controller  ")).toBe(
      "Why the Finance Controller role?",
    );
    expect(fillRole("Why {role}?", "Plant Head role")).toBe("Why the Plant Head role?");
  });

  it("replaces every placeholder and leaves other text alone", () => {
    expect(fillRole("{role} and {role}.", "")).toBe("this role and this role.");
    expect(fillRole("No placeholder here.", "Anything")).toBe("No placeholder here.");
  });
});

describe("pickQuestions", () => {
  const cases: [RoundId, number][] = roundIds.flatMap((round) =>
    [3, 5, 8].map((count): [RoundId, number] => [round, count]),
  );

  it.each(cases)("gives %s round exactly %i questions with no repeats", (round, count) => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const picked = pickQuestions(round, count, seeded(seed));
      expect(picked).toHaveLength(count);
      expect(new Set(picked.map((question) => question.id)).size).toBe(count);
    }
  });

  it.each(roundIds)("always opens the %s round with its opening question", (round) => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const first = pickQuestions(round, 5, seeded(seed))[0];
      expect(first?.opener).toBe(true);
      expect(first?.round).toBe(round);
    }
  });

  it("only uses questions from the chosen round, apart from the closing question", () => {
    for (const round of roundIds) {
      const picked = pickQuestions(round, 8, seeded(7));
      for (const question of picked.slice(0, -1)) {
        expect(question.round).toBe(round);
      }
    }
  });

  it("closes with 'What questions do you have for us?' when there are 5 or more", () => {
    for (const count of [5, 8]) {
      const picked = pickQuestions("panel", count, seeded(3));
      expect(picked.at(-1)?.text).toBe("What questions do you have for us?");
      expect(picked.at(-1)?.id).toBe(CLOSING_QUESTION.id);
    }
  });

  it("does not use the closing question in a 3-question practice", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const picked = pickQuestions("general", 3, seeded(seed));
      expect(picked.map((question) => question.id)).not.toContain(CLOSING_QUESTION.id);
    }
  });

  it("gives the same questions for the same random source", () => {
    const first = pickQuestions("manager", 8, seeded(42)).map((question) => question.id);
    const second = pickQuestions("manager", 8, seeded(42)).map((question) => question.id);
    expect(second).toEqual(first);
  });

  it("gives different questions for different random sources", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1) {
      orders.add(
        pickQuestions("manager", 5, seeded(seed))
          .map((question) => question.id)
          .join(","),
      );
    }
    expect(orders.size).toBeGreaterThan(5);
  });

  it("can reach every question in a round, so none is dead weight", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 400; seed += 1) {
      for (const question of pickQuestions("hr", 8, seeded(seed))) seen.add(question.id);
    }
    const hrIds = QUESTIONS.filter((question) => question.round === "hr").map(
      (question) => question.id,
    );
    for (const id of hrIds) expect(seen, id).toContain(id);
  });

  it("uses Math.random when no random source is given", () => {
    const picked = pickQuestions("general", 5);
    expect(picked).toHaveLength(5);
    expect(picked[0]?.opener).toBe(true);
  });

  it("copes with a random source that returns its extremes", () => {
    expect(pickQuestions("cxo", 8, () => 0)).toHaveLength(8);
    expect(pickQuestions("cxo", 8, () => 0.999999999)).toHaveLength(8);
  });

  it("does not change the question bank while picking", () => {
    const before = QUESTIONS.map((question) => question.id);
    pickQuestions("general", 8, seeded(9));
    expect(QUESTIONS.map((question) => question.id)).toEqual(before);
  });
});
