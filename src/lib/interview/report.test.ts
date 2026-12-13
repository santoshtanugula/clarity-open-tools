import { describe, expect, it } from "vitest";

import { answersAsText, buildReport, formatDuration } from "./report";
import type { RecordedAnswer } from "./useInterview";

const answers: RecordedAnswer[] = [
  {
    question: {
      id: "manager-opener",
      text: "Tell me about yourself, and about what you own in your current role.",
      lookFor: "Who you are in a line, what you are responsible for today, and a result.",
      style: "explain",
    },
    text: "I own the month-end close for three plants. I lead a team of 6. Basically I cut the close from nine days to four.",
    seconds: 12,
  },
  {
    question: {
      id: "manager-failure",
      text: "Tell me about a failure that was your responsibility. What happened afterwards?",
      lookFor: "A real failure that you own, what it cost, and what you changed.",
      style: "story",
    },
    text: "We missed the audit date. We were late with the data. We fixed it the next year.",
    seconds: null,
  },
  {
    question: {
      id: "manager-delegate",
      text: "How do you delegate, and how do you check on work without micromanaging?",
      lookFor: "How you match work to people and the check-in rhythm you use.",
      style: "explain",
    },
    text: "",
    seconds: null,
  },
];

describe("formatDuration", () => {
  it("writes seconds, and minutes when there are any", () => {
    expect(formatDuration(0)).toBe("0 sec");
    expect(formatDuration(38)).toBe("38 sec");
    expect(formatDuration(60)).toBe("1 min");
    expect(formatDuration(192.4)).toBe("3 min 12 sec");
  });
});

describe("buildReport", () => {
  it("analyses each answer with the rules that fit its question", () => {
    const report = buildReport(answers);
    expect(report.items).toHaveLength(3);
    expect(report.items[0]?.analysis.seconds).toBe(12);
    expect(report.items[0]?.analysis.fillerTotal).toBe(1);
    // An "explain" question is not told to end with a result or to say "I".
    const firstRules = report.items[0]?.analysis.feedback.map((line) => line.rule);
    expect(firstRules).not.toContain("result-no");
    // A "story" question is.
    const secondRules = report.items[1]?.analysis.feedback.map((line) => line.rule);
    expect(secondRules).toContain("ownership-we");
    expect(secondRules).toContain("typed");
    expect(report.items[2]?.analysis.feedback.map((line) => line.rule)).toEqual(["empty"]);
  });

  it("sums up the whole practice", () => {
    const report = buildReport(answers);
    expect(report.summary.questions).toBe(3);
    expect(report.summary.answered).toBe(2);
    expect(report.summary.spoken).toBe(1);
    expect(report.summary.typed).toBe(1);
  });
});

describe("answersAsText", () => {
  const text = answersAsText(buildReport(answers));

  it("lists every question with the person's own answer", () => {
    expect(text).toContain(
      "1. Tell me about yourself, and about what you own in your current role.",
    );
    expect(text).toContain("My answer: I own the month-end close for three plants");
    expect(text).toContain("2. Tell me about a failure that was your responsibility.");
    expect(text).toContain("My answer: (no answer)");
  });

  it("includes the measurements and the feedback lines", () => {
    expect(text).toContain("12 sec · 120 words a minute · 1 filler word");
    expect(text).toContain("Typed answer · 17 words · 0 filler words");
    expect(text).toContain("- You spoke for 12 seconds. That is short: add one example.");
    expect(text).toContain(
      '- You said "we" 3 times and "I" not at all. Say what you did, not only what the team did.',
    );
  });

  it("includes what a good answer contains", () => {
    expect(text).toContain(
      "What a good answer contains: A real failure that you own, what it cost, and what you changed.",
    );
  });

  it("is plain text with no markup", () => {
    expect(text).not.toMatch(/<[a-z]/i);
    expect(text.startsWith("My mock interview practice")).toBe(true);
  });
});

describe("answersAsText with an AI follow-up", () => {
  it("adds the follow-up and its answer under the answer it follows", () => {
    const [first] = answers;
    const withFollowup: RecordedAnswer[] = [
      {
        ...first!,
        followup: {
          question: "What did the team of 6 change first?",
          text: "The cut-off.",
          seconds: 5,
        },
      },
    ];
    const text = answersAsText(buildReport(withFollowup));
    expect(text).toContain(
      "Follow-up: What did the team of 6 change first?\nMy answer: The cut-off.\n",
    );
  });
});
