import { describe, expect, it } from "vitest";

import {
  analyseAnswer,
  countFillers,
  countOwnership,
  countWords,
  findNumber,
  findResultPhrase,
  secondsForPace,
  summarise,
  type AnswerAnalysis,
  type RuleId,
} from "./delivery";

/** Builds an answer of exactly `count` plain words, none of which trips a rule. */
function plainWords(count: number): string {
  const pool = ["the", "team", "met", "every", "morning", "and", "planned", "work", "with", "care"];
  return Array.from({ length: count }, (_, i) => pool[i % pool.length]).join(" ");
}

function rules(analysis: AnswerAnalysis): RuleId[] {
  return analysis.feedback.map((line) => line.rule);
}

function line(analysis: AnswerAnalysis, rule: RuleId): string {
  const found = analysis.feedback.find((entry) => entry.rule === rule);
  if (!found) throw new Error(`rule ${rule} did not fire: ${rules(analysis).join(", ")}`);
  return found.text;
}

describe("countWords", () => {
  it("counts words separated by any white space", () => {
    expect(countWords("I led  a team\nof eight people.")).toBe(7);
  });

  it("counts a number or a hyphenated word as one word", () => {
    expect(countWords("We grew 32% in a cross-functional team")).toBe(7);
  });

  it("ignores stray punctuation and empty text", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("well — yes ...")).toBe(2);
  });
});

describe("countFillers", () => {
  it("counts each filler word, whatever the capitals", () => {
    expect(countFillers("Basically we, BASICALLY, shipped it. Actually it worked.")).toEqual([
      { word: "basically", count: 2 },
      { word: "actually", count: 1 },
    ]);
  });

  it("orders fillers by how often they were used", () => {
    const fillers = countFillers("um so basically um like it was basically um literally done");
    expect(fillers.map((filler) => filler.word)).toEqual(["um", "basically", "like", "literally"]);
    expect(fillers.map((filler) => filler.count)).toEqual([3, 2, 1, 1]);
  });

  it("treats um / umm and hmm / hmmm as the same sound", () => {
    expect(countFillers("Um, umm, ummm. Uh, uhh. Hmm, hmmm.")).toEqual([
      { word: "um", count: 3 },
      { word: "uh", count: 2 },
      { word: "hmm", count: 2 },
    ]);
  });

  it("counts filler phrases as one filler each", () => {
    expect(countFillers("You know, I mean, it was sort of hard and kind of slow.")).toEqual([
      { word: "you know", count: 1 },
      { word: "i mean", count: 1 },
      { word: "sort of", count: 1 },
      { word: "kind of", count: 1 },
    ]);
  });

  it("counts the Hinglish fillers", () => {
    const fillers = countFillers(
      "Matlab the client was upset na, toh we called. Accha, yaani we fixed it.",
    );
    expect(fillers.map((filler) => filler.word).sort()).toEqual([
      "accha",
      "matlab",
      "na",
      "toh",
      "yaani",
    ]);
  });

  it("only matches whole words", () => {
    // "likely", "umbrella", "nation", "actual", "human", "tohfa" contain fillers but are not fillers.
    expect(
      countFillers("It is likely that the umbrella nation saw actual human growth in Banana."),
    ).toEqual([]);
  });

  it("counts 'like' when it is used as a filler", () => {
    expect(countFillers("It was, like, a big project and, like, nobody owned it.")).toEqual([
      { word: "like", count: 2 },
    ]);
  });

  it.each([
    "I would like a larger scope.",
    "I like building teams.",
    "We like clear goals.",
    "They like short updates.",
    "You like detail.",
    "I don't like surprises.",
    "I didn't like the plan.",
    "It looks like a pricing problem.",
    "It feels like the right move.",
    "It felt like a risk.",
    "It was something like a merger.",
    "I do things like planning and hiring.",
    "People like to be heard.",
    "I'd like more ownership.",
    "It was not like that.",
  ])("does not count 'like' in: %s", (sentence) => {
    expect(countFillers(sentence)).toEqual([]);
  });

  it("does not count 'kind of' or 'sort of' when they mean 'type of'", () => {
    expect(countFillers("What kind of team is it? It is the sort of work I enjoy.")).toEqual([]);
    expect(countFillers("It was kind of hard.")).toEqual([{ word: "kind of", count: 1 }]);
  });

  it("finds nothing in an answer with no fillers", () => {
    expect(countFillers("I led the migration and finished two weeks early.")).toEqual([]);
  });
});

describe("findNumber", () => {
  it.each([
    ["I led a team of 8 people.", "8"],
    ["Revenue grew by 32% that year.", "32%"],
    ["Costs fell 12.5 percent.", "12.5 percent"],
    ["We saved ₹40 lakh a year.", "₹40 lakh"],
    ["The budget was Rs 2 crore.", "Rs 2 crore"],
    ["It was a deal worth five crore.", "five crore"],
    ["We reached a million users.", "a million"],
    ["The order was for 1,20,000 units.", "1,20,000"],
    ["I managed eight people.", "eight"],
    ["It took 3 weeks in 2021.", "3"],
    ["We served 2000 customers.", "2000"],
    ["The app had 1950 users by then.", "1950"],
    ["About 2050 people came.", "2050"],
    ["We had 2000 new customers", "2000"],
    ["We opened the tool to 2000 stores.", "2000"],
    ["In 2019 we shipped 2000 orders.", "2000"],
  ])("finds the number in: %s", (text, expected) => {
    expect(findNumber(text)).toBe(expected);
  });

  it.each([
    "I joined in 2019 and moved to Pune in 2022.",
    "Since 1998 the company has made pumps.",
    "I worked hard and the client was happy.",
    "We closed FY2023 well and planned Q3 with the B2B team.",
    "After Covid-19 the team moved online.",
    "In 2019 customers asked for a new form.",
    "In March 2019 orders fell.",
    "",
  ])("finds no number in: %s", (text) => {
    expect(findNumber(text)).toBeNull();
  });

  it("does not treat a year as a number, but still counts other figures near it", () => {
    expect(findNumber("In 2019 we grew 40%.")).toBe("40%");
    expect(findNumber("In 2019 we signed 450 customers.")).toBe("450");
  });
});

describe("countOwnership", () => {
  it("counts I and we, including short forms", () => {
    expect(
      countOwnership("I planned it. I'm proud. We shipped. We've grown and we'll go on."),
    ).toEqual({ i: 2, we: 3 });
  });

  it("does not count letters inside other words or the filler 'I mean'", () => {
    expect(countOwnership("In India, I mean, the weather went well.")).toEqual({ i: 0, we: 0 });
  });
});

describe("findResultPhrase", () => {
  it.each([
    ["As a result, churn fell.", "as a result"],
    ["I rebuilt the plan, which led to a faster launch.", "which led to"],
    ["It resulted in fewer errors.", "resulted"],
    ["We saved three days a month.", "saved"],
    ["The account grew.", "grew"],
    ["I reduced the backlog.", "reduced"],
    ["Sales increased.", "increased"],
  ])("finds the result in: %s", (text, phrase) => {
    expect(findResultPhrase(text)).toBe(phrase);
  });

  it("finds nothing when the answer does not say what changed", () => {
    expect(findResultPhrase("I was responsible for the weekly reports and updates.")).toBeNull();
    // whole words only
    expect(findResultPhrase("The unsaved file and the grewsome regrew.")).toBeNull();
  });
});

describe("analyseAnswer: the measurements", () => {
  it("reports words, seconds and words per minute", () => {
    const analysis = analyseAnswer(plainWords(130), 60);
    expect(analysis.words).toBe(130);
    expect(analysis.seconds).toBe(60);
    expect(analysis.wordsPerMinute).toBe(130);
  });

  it("rounds words per minute to a whole number", () => {
    expect(analyseAnswer(plainWords(100), 45).wordsPerMinute).toBe(133);
  });

  it("leaves time and pace empty for a typed answer", () => {
    const analysis = analyseAnswer(plainWords(100), null);
    expect(analysis.seconds).toBeNull();
    expect(analysis.wordsPerMinute).toBeNull();
    expect(line(analysis, "typed")).toBe("Typed answer, so pace is not measured.");
  });

  it("treats a duration of zero as unknown", () => {
    expect(analyseAnswer(plainWords(100), 0).seconds).toBeNull();
  });

  it("totals the fillers", () => {
    const analysis = analyseAnswer("Um, basically, um, it was fine.", 20);
    expect(analysis.fillerTotal).toBe(3);
    expect(analysis.fillers[0]).toEqual({ word: "um", count: 2 });
  });

  it("says so, and nothing else, when there is no answer", () => {
    const analysis = analyseAnswer("   ", 12);
    expect(analysis.words).toBe(0);
    expect(rules(analysis)).toEqual(["empty"]);
    expect(line(analysis, "empty")).toBe("No answer was recorded for this question.");
  });
});

describe("analyseAnswer: length", () => {
  it("calls a spoken answer under 30 seconds short, quoting the time", () => {
    expect(line(analyseAnswer(plainWords(50), 29), "length-short")).toBe(
      "You spoke for 29 seconds. That is short: add one example.",
    );
  });

  it("does not call 30 seconds short", () => {
    expect(rules(analyseAnswer(plainWords(60), 30))).not.toContain("length-short");
  });

  it("calls 60 to 120 seconds a good length", () => {
    expect(line(analyseAnswer(plainWords(130), 60), "length-good")).toBe(
      "You spoke for 60 seconds. That is a good length.",
    );
    expect(rules(analyseAnswer(plainWords(260), 120))).toContain("length-good");
    expect(rules(analyseAnswer(plainWords(120), 59))).not.toContain("length-good");
    expect(rules(analyseAnswer(plainWords(260), 121))).not.toContain("length-good");
  });

  it("calls a spoken answer over 150 seconds long", () => {
    expect(line(analyseAnswer(plainWords(330), 151), "length-long")).toBe(
      "You spoke for 151 seconds. That is long: aim for about 90 seconds.",
    );
    expect(rules(analyseAnswer(plainWords(330), 150))).not.toContain("length-long");
  });

  it("says nothing about length between the bands", () => {
    const analysis = analyseAnswer(plainWords(90), 45);
    expect(rules(analysis).filter((rule) => rule.startsWith("length"))).toEqual([]);
  });

  it("uses words instead of seconds for a typed answer", () => {
    expect(line(analyseAnswer(plainWords(59), null), "length-short")).toBe(
      "You wrote 59 words. That is short: add one example.",
    );
    expect(rules(analyseAnswer(plainWords(60), null))).not.toContain("length-short");
    expect(line(analyseAnswer(plainWords(301), null), "length-long")).toBe(
      "You wrote 301 words. That is long: said aloud, aim for about 90 seconds (around 200 words).",
    );
    expect(rules(analyseAnswer(plainWords(300), null))).not.toContain("length-long");
    expect(line(analyseAnswer(plainWords(200), null), "length-good")).toBe(
      "You wrote 200 words. That is a good length.",
    );
  });

  it("says '1 second', not '1 seconds'", () => {
    expect(line(analyseAnswer("Yes I did", 1), "length-short")).toContain("for 1 second.");
  });

  it("does not ask for an example on a question that calls for a brief answer", () => {
    const analysis = analyseAnswer(
      "My notice period is 60 days and I can join in May.",
      12,
      "brief",
    );
    expect(rules(analysis)).not.toContain("length-short");
    expect(rules(analyseAnswer(plainWords(400), 180, "brief"))).toContain("length-long");
  });
});

describe("analyseAnswer: pace", () => {
  it("calls under 100 words a minute slow, quoting the pace", () => {
    expect(line(analyseAnswer(plainWords(99), 60), "pace-slow")).toBe(
      "Your pace was 99 words a minute, pauses included. That is on the slow side: 110 to 160 is easy to follow.",
    );
    expect(rules(analyseAnswer(plainWords(100), 60))).not.toContain("pace-slow");
  });

  it("calls 110 to 160 words a minute a good pace", () => {
    expect(line(analyseAnswer(plainWords(110), 60), "pace-good")).toBe(
      "Your pace was 110 words a minute. That is easy to follow.",
    );
    expect(rules(analyseAnswer(plainWords(160), 60))).toContain("pace-good");
    expect(rules(analyseAnswer(plainWords(109), 60))).not.toContain("pace-good");
    expect(rules(analyseAnswer(plainWords(161), 60))).not.toContain("pace-good");
  });

  it("calls over 175 words a minute fast", () => {
    expect(line(analyseAnswer(plainWords(176), 60), "pace-fast")).toBe(
      "Your pace was 176 words a minute. That is fast: slow down a little and pause between points.",
    );
    expect(rules(analyseAnswer(plainWords(175), 60))).not.toContain("pace-fast");
  });

  it("says nothing about pace for a typed answer", () => {
    const analysis = analyseAnswer(plainWords(200), null);
    expect(rules(analysis).filter((rule) => rule.startsWith("pace"))).toEqual([]);
  });

  it("does not judge pace on a few seconds of speech", () => {
    const analysis = analyseAnswer("Yes, I can relocate.", 3);
    expect(rules(analysis).filter((rule) => rule.startsWith("pace"))).toEqual([]);
  });
});

describe("analyseAnswer: filler words", () => {
  const nineFillers =
    "basically basically basically basically like like like um um " + plainWords(120);

  it("flags more than 4 fillers a minute and names the top two with counts", () => {
    expect(line(analyseAnswer(nineFillers, 60), "fillers-many")).toBe(
      "9 filler words in 60 seconds: 'basically' 4, 'like' 3. A short pause works better.",
    );
  });

  it("does not flag exactly 4 fillers a minute", () => {
    const four = "basically basically like um " + plainWords(120);
    expect(rules(analyseAnswer(four, 60))).not.toContain("fillers-many");
    const five = "basically basically like um um " + plainWords(120);
    expect(rules(analyseAnswer(five, 60))).toContain("fillers-many");
  });

  it("uses a share of words for a typed answer: more than 5% is flagged", () => {
    const six = "basically basically basically like like um " + plainWords(94);
    expect(line(analyseAnswer(six, null), "fillers-many")).toBe(
      "6 filler words in 100 words: 'basically' 3, 'like' 2. A short pause works better.",
    );
    const five = "basically basically basically like like " + plainWords(95);
    expect(rules(analyseAnswer(five, null))).not.toContain("fillers-many");
  });

  it("does not flag one or two fillers in a very short answer", () => {
    expect(rules(analyseAnswer("Um, yes, basically.", 10))).not.toContain("fillers-many");
  });

  it("names a single filler when only one kind was used", () => {
    const text = "um um um um um um " + plainWords(100);
    expect(line(analyseAnswer(text, 60), "fillers-many")).toBe(
      "6 filler words in 60 seconds: 'um' 6. A short pause works better.",
    );
  });

  it("notes when the transcript has very few fillers", () => {
    expect(line(analyseAnswer("um " + plainWords(130), 60), "fillers-few")).toBe(
      "The transcript has 1 filler word in 60 seconds. That is low.",
    );
    expect(line(analyseAnswer(plainWords(130), 60), "fillers-few")).toBe(
      "The transcript has no filler words in 60 seconds.",
    );
  });

  it("does not praise few fillers on a typed or very short answer", () => {
    expect(rules(analyseAnswer(plainWords(130), null))).not.toContain("fillers-few");
    expect(rules(analyseAnswer(plainWords(20), 12))).not.toContain("fillers-few");
  });
});

describe("analyseAnswer: a number", () => {
  it("says a number was given and quotes it", () => {
    expect(
      line(analyseAnswer("I cut the cycle time by 32% in six months.", 20), "number-yes"),
    ).toBe('You gave a number ("32%"). That makes it concrete.');
  });

  it("asks for one number when there is none", () => {
    expect(line(analyseAnswer("I improved the process a lot.", 20), "number-no")).toBe(
      "No number in this answer. Add one number to make it concrete.",
    );
  });

  it("does not count a year as a number", () => {
    const analysis = analyseAnswer("I joined the firm in 2019 and led the launch.", 20);
    expect(rules(analysis)).toContain("number-no");
    expect(rules(analysis)).not.toContain("number-yes");
  });

  it("does not ask for a number on a brief question, but still notes one", () => {
    expect(rules(analyseAnswer("I am open to moving.", 8, "brief"))).not.toContain("number-no");
    expect(rules(analyseAnswer("My notice is 60 days.", 8, "brief"))).toContain("number-yes");
  });
});

describe("analyseAnswer: I versus we", () => {
  const weHeavy = "We planned it. We built it. We tested it. We launched it. I helped.";

  it("asks for what you did when 'we' is more than twice 'I'", () => {
    const analysis = analyseAnswer(weHeavy, 20, "story");
    expect(analysis.weCount).toBe(4);
    expect(analysis.iCount).toBe(1);
    expect(line(analysis, "ownership-we")).toBe(
      'You said "we" 4 times and "I" once. Say what you did, not only what the team did.',
    );
  });

  it("does not fire when 'we' is exactly twice 'I'", () => {
    const balanced = "We planned it. We built it. We tested it. We launched it. I led. I decided.";
    expect(rules(analyseAnswer(balanced, 20, "story"))).not.toContain("ownership-we");
  });

  it("says 'not at all' when 'I' was never used", () => {
    expect(line(analyseAnswer("We planned. We built. We shipped.", 20), "ownership-we")).toBe(
      'You said "we" 3 times and "I" not at all. Say what you did, not only what the team did.',
    );
  });

  it("does not fire on one or two uses of 'we'", () => {
    expect(rules(analyseAnswer("We shipped it and we were glad.", 20))).not.toContain(
      "ownership-we",
    );
  });

  it("only applies to questions that ask for a story", () => {
    expect(rules(analyseAnswer(weHeavy, 20, "explain"))).not.toContain("ownership-we");
    expect(rules(analyseAnswer(weHeavy, 20, "brief"))).not.toContain("ownership-we");
  });
});

describe("analyseAnswer: the result", () => {
  it("notes a result and quotes the words that showed it", () => {
    expect(
      line(analyseAnswer("I rewrote the script, which led to fewer calls.", 20), "result-yes"),
    ).toBe('You said what changed ("which led to").');
  });

  it("asks for the result when a story has none", () => {
    expect(line(analyseAnswer("I was in charge of the weekly reports.", 20), "result-no")).toBe(
      'No result words such as "as a result", "reduced" or "saved" in this answer. End with what changed because of it.',
    );
  });

  it("does not ask for a result when the question did not ask for a story", () => {
    const text = "I want a larger scope and a team to build.";
    expect(rules(analyseAnswer(text, 20, "explain"))).not.toContain("result-no");
    expect(rules(analyseAnswer(text, 20, "brief"))).not.toContain("result-no");
  });
});

describe("analyseAnswer: every line comes from a rule", () => {
  it("gives a strong spoken story only lines that its own words support", () => {
    const text =
      "I led the billing migration for our largest client. I mapped every report, trained 12 " +
      "people and ran both systems side by side for a month. As a result, month-end closing " +
      "went from nine days to four. " +
      plainWords(120);
    const analysis = analyseAnswer(text, 75, "story");
    expect(rules(analysis)).toEqual([
      "shape-good",
      "length-good",
      "pace-good",
      "fillers-few",
      "number-yes",
      "result-yes",
    ]);
    expect(analysis.feedback.every((entry) => entry.tone === "good")).toBe(true);
  });

  it("marks each line as good, to work on, or a plain note", () => {
    const analysis = analyseAnswer("We did it. We tried. We learned. " + plainWords(10), null);
    const tones = Object.fromEntries(analysis.feedback.map((entry) => [entry.rule, entry.tone]));
    expect(tones).toEqual({
      typed: "note",
      "length-short": "improve",
      "number-no": "improve",
      "ownership-we": "improve",
      "result-no": "improve",
    });
  });
});

describe("secondsForPace", () => {
  it("keeps the spoken time when the words were only tidied", () => {
    expect(secondsForPace({ heardWords: 100, finalWords: 104, seconds: 48 })).toBe(48);
    expect(secondsForPace({ heardWords: 100, finalWords: 90, seconds: 48 })).toBe(48);
  });

  it("drops the time when much of the answer was typed afterwards", () => {
    expect(secondsForPace({ heardWords: 20, finalWords: 180, seconds: 9 })).toBeNull();
  });

  it("drops the time when much of what was said was deleted", () => {
    expect(secondsForPace({ heardWords: 200, finalWords: 60, seconds: 90 })).toBeNull();
  });

  it("has no time when nothing was spoken", () => {
    expect(secondsForPace({ heardWords: 0, finalWords: 80, seconds: 0 })).toBeNull();
    expect(secondsForPace({ heardWords: 0, finalWords: 80, seconds: 30 })).toBeNull();
  });
});

describe("summarise", () => {
  const strong =
    "I led the billing migration. I trained 12 people. As a result, closing went from nine days to four. " +
    plainWords(130);
  const weak = "We did the project together and it went fine " + plainWords(21);

  it("adds up the totals and works out the average pace over spoken answers", () => {
    const summary = summarise([
      analyseAnswer(plainWords(130), 60),
      analyseAnswer(plainWords(90), 60),
      analyseAnswer(plainWords(100), null),
    ]);
    expect(summary.questions).toBe(3);
    expect(summary.answered).toBe(3);
    expect(summary.spoken).toBe(2);
    expect(summary.typed).toBe(1);
    expect(summary.totalSeconds).toBe(120);
    expect(summary.totalWords).toBe(320);
    expect(summary.averageWordsPerMinute).toBe(110);
  });

  it("has no average pace when every answer was typed", () => {
    expect(summarise([analyseAnswer(plainWords(100), null)]).averageWordsPerMinute).toBeNull();
  });

  it("totals the fillers across answers and names the most used", () => {
    const summary = summarise([
      analyseAnswer("um basically um " + plainWords(40), 30),
      analyseAnswer("basically like basically " + plainWords(40), 30),
    ]);
    expect(summary.totalFillers).toBe(6);
    expect(summary.topFillers.slice(0, 2)).toEqual([
      { word: "basically", count: 3 },
      { word: "um", count: 2 },
    ]);
  });

  it("names the two most common things to work on, with how often they came up", () => {
    const summary = summarise([
      analyseAnswer(weak, 20, "story"),
      analyseAnswer(weak, 20, "story"),
      analyseAnswer(strong, 70, "story"),
    ]);
    expect(summary.workOn).toHaveLength(2);
    expect(summary.workOn.map((point) => point.count)).toEqual([2, 2]);
    expect(summary.workOn.map((point) => point.rule)).toEqual(["result-no", "number-no"]);
    expect(summary.workOn[0]?.text).toBe(
      "2 of 3 answers did not say what changed. End with the result.",
    );
    expect(summary.workOn[1]?.text).toBe(
      "2 of 3 answers had no number. Add one to make each answer concrete.",
    );
  });

  it("puts the more frequent problem first", () => {
    const noResult = "I rewrote 3 reports " + plainWords(40);
    const withResult = "I rewrote 3 reports, which led to faster reviews " + plainWords(40);
    const summary = summarise([
      analyseAnswer(noResult, 20),
      analyseAnswer(noResult, 20),
      analyseAnswer(withResult, 20),
    ]);
    expect(summary.workOn.map((point) => [point.rule, point.count])).toEqual([
      ["length-short", 3],
      ["result-no", 2],
    ]);
    expect(summary.workOn[0]?.text).toBe("3 of 3 answers were short. Add one example to each.");
  });

  it("names one thing that went well, only when a rule supports it", () => {
    const summary = summarise([analyseAnswer(strong, 70, "story"), analyseAnswer(strong, 70)]);
    expect(summary.wentWell?.rule).toBe("shape-good");
    expect(summary.wentWell?.text).toBe(
      "2 of 2 answers had a clear story: background, what you did, what changed.",
    );
  });

  it("names nothing that went well when no rule supports it", () => {
    const summary = summarise([analyseAnswer(weak, 20, "story")]);
    expect(summary.wentWell).toBeNull();
  });

  it("has nothing to work on when no rule asked for a change", () => {
    const summary = summarise([analyseAnswer(strong, 70, "story")]);
    expect(summary.workOn).toEqual([]);
  });

  it("counts skipped questions but does not draw feedback from them", () => {
    const summary = summarise([analyseAnswer("", null), analyseAnswer(strong, 70)]);
    expect(summary.questions).toBe(2);
    expect(summary.answered).toBe(1);
    expect(summary.workOn).toEqual([]);
    expect(summary.wentWell?.text).toBe(
      "1 of 1 answer had a clear story: background, what you did, what changed.",
    );
  });

  it("copes with no answers at all", () => {
    const summary = summarise([]);
    expect(summary.questions).toBe(0);
    expect(summary.averageWordsPerMinute).toBeNull();
    expect(summary.workOn).toEqual([]);
    expect(summary.wentWell).toBeNull();
  });
});

describe("the code itself", () => {
  it("avoids regular-expression lookbehind, which older iPhones cannot run", () => {
    const sources = import.meta.glob<string>("./*.ts", {
      query: "?raw",
      import: "default",
      eager: true,
    });
    const checked = Object.entries(sources).filter(([path]) => !/\.(test|fakes)\.ts$/.test(path));
    expect(checked.length).toBeGreaterThan(0);
    for (const [path, source] of checked) {
      expect(source.includes("(?<!") || source.includes("(?<="), path).toBe(false);
    }
  });
});
