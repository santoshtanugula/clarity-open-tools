import { describe, expect, it } from "vitest";

import {
  checkCv,
  hasNumber,
  overallSummary,
  overlap,
  scoreLines,
  weakOpener,
  type CheckItem,
} from "./checks";
import { parseCv, type CvRole, type ParsedCv } from "./parse";

// All people, firms and figures are made up.
const NOW = new Date(2026, 11, 13);

const role = (
  heading: string,
  startDate: string | undefined,
  endDate: string | undefined,
  bullets: string[] = [],
): CvRole => ({
  heading,
  startDate,
  endDate,
  bullets,
});

/** A tidy CV that trips none of the checks, to be altered one thing at a time. */
function tidy(change: Partial<ParsedCv> = {}): ParsedCv {
  const roles = change.roles ?? [
    role("Senior Manager, Northwind Retail", "Apr 2019", "Present", [
      "Led a team of 8 area managers across 40 stores",
      "Negotiated transport contracts, saving 12% a year",
    ]),
    role("Operations Manager, Contoso Foods", "Jun 2014", "Mar 2019", [
      "Reduced delivery delays by 22% for the Mumbai depot",
      "Trained 25 new supervisors on safety checks",
    ]),
  ];
  return {
    preamble: [],
    contact: {
      email: "meera.iyer@example.com",
      phone: "+91 98765 43210",
      linkedin: "linkedin.com/in/meera-iyer-example",
      linkedinMentioned: false,
      city: "Pune",
    },
    hasSummary: true,
    sections: [],
    roles,
    achievements: roles.flatMap((r) => r.bullets),
    experienceHeadingFound: true,
    truncated: false,
    ...change,
  };
}

const ids = (items: CheckItem[]) => items.map((i) => i.id);
const find = (items: CheckItem[], id: string) => items.find((i) => i.id === id);

describe("helpers", () => {
  it("weakOpener spots a duty at the start only", () => {
    expect(weakOpener("Responsible for weekly reporting")).toBe(true);
    expect(weakOpener("  worked on the rollout")).toBe(true);
    expect(weakOpener("Responsibilities include stock checks")).toBe(true);
    expect(weakOpener("Led the team responsible for reporting")).toBe(false);
  });

  it("hasNumber counts digits and number words", () => {
    expect(hasNumber("Hired 6 officers")).toBe(true);
    expect(hasNumber("Hired six officers")).toBe(true);
    expect(hasNumber("Saved two crore")).toBe(true);
    expect(hasNumber("Hired sales officers")).toBe(false);
  });

  it("overlap is the share of the shorter line's words found in the other", () => {
    expect(
      overlap(
        "Ran supply planning for three plants",
        "Ran supply planning for three plants in the west",
      ),
    ).toBe(1);
    expect(overlap("Ran supply planning", "Trained new supervisors")).toBe(0);
    expect(overlap("", "Trained new supervisors")).toBe(0);
    expect(overlap("Ran supply planning plants", "Ran supply planning depots")).toBe(0.75);
  });
});

describe("checkCv", () => {
  it("finds nothing to fix in a tidy CV", () => {
    expect(checkCv(tidy(), 2, NOW)).toEqual([]);
  });

  it("flags more than two pages, but only when the page count is known", () => {
    expect(find(checkCv(tidy(), 3, NOW), "length")).toMatchObject({
      level: "fix",
      title: "Your CV runs to 3 pages. Keep it to 2.",
    });
    expect(ids(checkCv(tidy(), 2, NOW))).not.toContain("length");
    expect(ids(checkCv(tidy(), null, NOW))).not.toContain("length");
  });

  it("names the contact details it could not find", () => {
    const base = tidy().contact;
    const item = find(
      checkCv(tidy({ contact: { ...base, phone: undefined, city: undefined } }), null, NOW),
      "contact",
    );
    expect(item?.level).toBe("fix");
    expect(item?.title).toBe("We could not find your phone and city at the top of your CV.");
  });

  it("treats a missing LinkedIn link or city as something to improve, not fix", () => {
    const base = tidy().contact;
    const item = find(
      checkCv(tidy({ contact: { ...base, linkedin: undefined } }), null, NOW),
      "contact",
    );
    expect(item?.level).toBe("improve");
    expect(item?.title).toBe("We could not find your LinkedIn link at the top of your CV.");
  });

  it("lists three or more missing details with commas and 'and'", () => {
    const item = find(
      checkCv(
        tidy({
          contact: {
            email: undefined,
            phone: undefined,
            linkedin: undefined,
            linkedinMentioned: false,
            city: undefined,
          },
        }),
        null,
        NOW,
      ),
      "contact",
    );
    expect(item?.title).toBe(
      "We could not find your phone, email, LinkedIn link and city at the top of your CV.",
    );
  });

  it("says so when LinkedIn is named but the link is not written out", () => {
    const base = tidy().contact;
    const item = find(
      checkCv(
        tidy({ contact: { ...base, linkedin: undefined, linkedinMentioned: true } }),
        null,
        NOW,
      ),
      "contact",
    );
    expect(item?.detail).toContain("We saw the word LinkedIn but no link");
  });

  it("asks for a summary when there is none", () => {
    const item = find(checkCv(tidy({ hasSummary: false }), null, NOW), "summary");
    expect(item).toMatchObject({
      level: "improve",
      title: "Add a 2 to 3 line summary at the top.",
    });
  });

  it("flags lines that start with a duty and quotes them", () => {
    const cv = tidy({
      roles: [
        role("Senior Manager, Northwind Retail", "Apr 2019", "Present", [
          "Responsible for weekly reporting to 3 regional heads",
          "Led a team of 8 area managers",
          "Worked on the rollout of 12 new stores",
        ]),
      ],
    });
    const item = find(checkCv(cv, null, NOW), "weak");
    expect(item?.level).toBe("fix");
    expect(item?.title).toBe('2 lines start with a duty ("Responsible for", "Worked on").');
    expect(item?.examples).toEqual([
      "Responsible for weekly reporting to 3 regional heads",
      "Worked on the rollout of 12 new stores",
    ]);
  });

  it("uses the singular for one line", () => {
    const cv = tidy({
      roles: [
        role("Manager, Northwind Retail", "Apr 2019", "Present", [
          "Helped 4 teams plan",
          "Led a team of 8",
        ]),
      ],
    });
    expect(find(checkCv(cv, null, NOW), "weak")?.title).toBe(
      '1 line starts with a duty ("Responsible for", "Worked on").',
    );
  });

  it("flags missing numbers only when more than half of four or more lines have none", () => {
    const lines = (withNumber: number, without: number) =>
      tidy({
        roles: [
          role("Manager, Northwind Retail", "Apr 2019", "Present", [
            ...Array.from(
              { length: withNumber },
              (_, i) => `Opened ${i + 3} stores in region ${"abcdefgh"[i]}`,
            ),
            ...Array.from(
              { length: without },
              (_, i) =>
                `Rebuilt the ${["rota", "audit", "planning", "pricing", "hiring"][i]} process`,
            ),
          ]),
        ],
      });
    const flagged = find(checkCv(lines(1, 3), null, NOW), "numbers");
    expect(flagged).toMatchObject({ level: "improve", title: "3 of 4 lines have no number." });
    expect(flagged?.examples).toHaveLength(3);
    // Exactly half is not "more than half".
    expect(ids(checkCv(lines(2, 2), null, NOW))).not.toContain("numbers");
    // Fewer than four lines is too few to judge.
    expect(ids(checkCv(lines(0, 3), null, NOW))).not.toContain("numbers");
    expect(ids(checkCv(lines(0, 4), null, NOW))).toContain("numbers");
  });

  it("flags a line that repeats an earlier one", () => {
    const cv = tidy({
      roles: [
        role("Manager, Northwind Retail", "Apr 2019", "Present", [
          "Ran supply planning for 3 plants and 120 distributors",
          "Trained 25 new supervisors on safety checks",
          "Ran supply planning for 3 plants and 120 distributors in the west",
        ]),
      ],
    });
    const item = find(checkCv(cv, null, NOW), "repeats");
    expect(item).toMatchObject({ level: "fix", title: "1 line repeats another one." });
    expect(item?.examples).toEqual([
      "Ran supply planning for 3 plants and 120 distributors in the west",
    ]);
  });

  it("does not call two different lines a repeat", () => {
    expect(ids(checkCv(tidy(), null, NOW))).not.toContain("repeats");
  });

  it("flags a line longer than 230 characters and shortens the quote", () => {
    const long = `Led 8 managers ${"and improved the weekly planning rhythm ".repeat(6)}`.trim();
    expect(long.length).toBeGreaterThan(230);
    const cv = tidy({
      roles: [role("Manager, Northwind Retail", "Apr 2019", "Present", [long, "Led a team of 8"])],
    });
    const item = find(checkCv(cv, null, NOW), "long");
    expect(item).toMatchObject({ level: "improve", title: "1 line is longer than two lines." });
    expect(item?.examples?.[0]?.length).toBeLessThanOrEqual(90);
    expect(item?.examples?.[0]?.endsWith("…")).toBe(true);
    const short = "x".repeat(230);
    const fine = tidy({
      roles: [
        role("Manager, Northwind Retail", "Apr 2019", "Present", [`Led 8 ${short}`.slice(0, 230)]),
      ],
    });
    expect(ids(checkCv(fine, null, NOW))).not.toContain("long");
  });

  it("flags a role whose start date cannot be read", () => {
    const cv = tidy({
      roles: [
        role("Senior Manager, Northwind Retail", "Apr 2019", "Present", ["Led a team of 8"]),
        role("Operations Manager, Contoso Foods", undefined, undefined, ["Trained 25 supervisors"]),
      ],
    });
    const item = find(checkCv(cv, null, NOW), "undated");
    expect(item).toMatchObject({ level: "fix", title: "1 role has no start date we could read." });
    expect(item?.examples).toEqual(["Operations Manager, Contoso Foods"]);
  });

  it("flags an end date that comes before its start", () => {
    const cv = tidy({
      roles: [role("Manager, Northwind Retail", "Apr 2019", "Mar 2017", ["Led a team of 8"])],
    });
    const item = find(checkCv(cv, null, NOW), "backwards");
    expect(item).toMatchObject({ level: "fix", title: "An end date comes before its start date." });
    expect(item?.examples).toEqual(["Manager, Northwind Retail"]);
  });

  it("does not call a role that starts and ends in the same year backwards", () => {
    const cv = tidy({
      roles: [role("Manager, Northwind Retail", "2019", "2019", ["Led a team of 8"])],
    });
    expect(ids(checkCv(cv, null, NOW))).not.toContain("backwards");
  });

  it("flags a current role that is not listed first", () => {
    const cv = tidy({
      roles: [
        role("Operations Manager, Contoso Foods", "Jun 2014", "Mar 2019", [
          "Trained 25 supervisors",
        ]),
        role("Senior Manager, Northwind Retail", "Apr 2019", "Present", ["Led a team of 8"]),
      ],
    });
    const item = find(checkCv(cv, null, NOW), "order");
    expect(item).toMatchObject({ level: "fix", title: "Your current role is not listed first." });
    expect(item?.examples).toEqual(["Senior Manager, Northwind Retail"]);
    expect(ids(checkCv(tidy(), null, NOW))).not.toContain("order");
  });

  it("flags a gap of more than 6 months and says how long", () => {
    const cv = tidy({
      roles: [
        role("Senior Manager, Northwind Retail", "Apr 2019", "Present", ["Led a team of 8"]),
        role("Operations Manager, Contoso Foods", "Jun 2014", "Aug 2018", [
          "Trained 25 supervisors",
        ]),
      ],
    });
    const item = find(checkCv(cv, null, NOW), "gaps");
    expect(item).toMatchObject({
      level: "improve",
      title: "A gap of more than 6 months between roles.",
    });
    expect(item?.examples).toEqual([
      "8 months between Operations Manager, Contoso Foods and Senior Manager, Northwind Retail",
    ]);
  });

  it("does not flag a gap of exactly 6 months", () => {
    const cv = tidy({
      roles: [
        role("Senior Manager, Northwind Retail", "Apr 2019", "Present", ["Led a team of 8"]),
        role("Operations Manager, Contoso Foods", "Jun 2014", "Oct 2018", [
          "Trained 25 supervisors",
        ]),
      ],
    });
    expect(ids(checkCv(cv, null, NOW))).not.toContain("gaps");
  });

  it("does not make up a gap between roles dated by year only", () => {
    const cv = tidy({
      roles: [
        role("Senior Manager, Northwind Retail", "2018", "2022", ["Led a team of 8"]),
        role("Operations Manager, Contoso Foods", "2015", "2017", ["Trained 25 supervisors"]),
      ],
    });
    expect(ids(checkCv(cv, null, NOW))).not.toContain("gaps");
  });

  it("does not make up a gap when another role covers the time", () => {
    const cv = tidy({
      roles: [
        role("Director, Northwind Retail", "Jan 2019", "Present", ["Led a team of 8"]),
        role("Adviser, Fabrikam Goods", "Jan 2012", "Dec 2013", ["Advised 3 founders"]),
        role("Operations Manager, Contoso Foods", "Jan 2010", "Dec 2018", [
          "Trained 25 supervisors",
        ]),
      ],
    });
    expect(ids(checkCv(cv, null, NOW))).not.toContain("gaps");
  });

  it("flags present tense in a role that has ended, and leaves the current role alone", () => {
    const cv = tidy({
      roles: [
        role("Senior Manager, Northwind Retail", "Apr 2019", "Present", [
          "Manage 8 area managers",
          "Leading 40 stores",
        ]),
        role("Operations Manager, Contoso Foods", "Jun 2014", "Mar 2019", [
          "Coordinating with 15 suppliers",
          "Manage 3 plants",
          "Trained 25 supervisors",
        ]),
      ],
    });
    const item = find(checkCv(cv, null, NOW), "tense");
    expect(item).toMatchObject({
      level: "improve",
      title: "2 lines in past roles are in present tense.",
    });
    expect(item?.examples).toEqual(["Coordinating with 15 suppliers", "Manage 3 plants"]);
  });

  it("puts things to fix before things to improve", () => {
    const base = tidy().contact;
    const cv = tidy({
      hasSummary: false,
      contact: { ...base, phone: undefined },
      roles: [
        role("Manager, Northwind Retail", "Apr 2019", "Mar 2017", [
          "Responsible for 40 stores",
          "Led a team of 8",
        ]),
      ],
    });
    const levels = checkCv(cv, 4, NOW).map((i) => i.level);
    expect(levels).toContain("fix");
    expect(levels).toContain("improve");
    expect(levels.join(",")).toMatch(/^(fix,)*fix(,improve)+$/);
  });

  it("never quotes more than three examples", () => {
    const cv = tidy({
      roles: [
        role(
          "Manager, Northwind Retail",
          "Apr 2019",
          "Present",
          ["a", "b", "c", "d", "e"].map((x) => `Responsible for region ${x} with 4 stores`),
        ),
      ],
    });
    expect(find(checkCv(cv, null, NOW), "weak")?.examples).toHaveLength(3);
  });

  it("only quotes lines that are in the CV", () => {
    const text = `Meera Iyer
meera.iyer@example.com

EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
• Responsible for weekly reporting and stakeholder updates
• Led a team of 8 area managers
Operations Manager, Contoso Foods    Jun 2014 – Mar 2018
• Coordinating with 15 suppliers on purchase orders
• Handled customer complaints and escalations`;
    const parsed = parseCv(text);
    const items = checkCv(parsed, 1, NOW);
    expect(ids(items)).toEqual(["contact", "weak", "summary", "gaps", "tense"]);
    for (const item of items) {
      for (const example of item.examples ?? []) {
        const quoted =
          example.replace(/^\d+ months between /, "").split(" and Senior Manager")[0] ?? "";
        expect(text).toContain(quoted.replace(/…$/, ""));
      }
    }
  });
});

describe("overallSummary", () => {
  it("shows the average line score out of 100 with honest wording", () => {
    const lines = scoreLines([
      "Led a team of 8 area managers", // 7
      "Improved forecast accuracy from 71% to 84%", // 7
      "Responsible for weekly reporting", // 2
      "Rebuilt the planning process", // 4
    ]);
    expect(lines.map((l) => l.score)).toEqual([7, 7, 2, 4]);
    const summary = overallSummary(lines, tidy());
    expect(summary).toMatchObject({
      kind: "scored",
      score: 50,
      linesChecked: 4,
      strongLines: 2,
      label: "Average line strength",
    });
    if (summary.kind !== "scored") throw new Error("expected a score");
    expect(summary.explanation).toBe(
      "This is the average of your 4 line scores, shown out of 100. Each line is scored out of 10 by the fixed rules listed under it.",
    );
  });

  it("rounds the average to a whole number", () => {
    const lines = scoreLines([
      "Led a team of 8 area managers",
      "Rebuilt the planning process",
      "Rebuilt the audit process",
    ]);
    // (7 + 4 + 4) / 3 = 5, times 10
    expect(overallSummary(lines, tidy())).toMatchObject({ kind: "scored", score: 50 });
    const uneven = scoreLines([
      "Led a team of 8 area managers",
      "Led a team of 9 area managers",
      "Rebuilt the audit process",
    ]);
    // (7 + 7 + 4) / 3 = 6, times 10
    expect(overallSummary(uneven, tidy())).toMatchObject({ kind: "scored", score: 60 });
    const thirds = scoreLines([
      "Led a team of 8 area managers",
      "Rebuilt the audit process",
      "Weekly reporting and updates",
    ]);
    // (7 + 4 + 2) / 3 = 4.33, times 10 = 43.3
    expect(overallSummary(thirds, tidy())).toMatchObject({ kind: "scored", score: 43 });
  });

  it("points at the most useful thing that most lines lack", () => {
    const lines = scoreLines([
      "Rebuilt the planning process",
      "Rebuilt the audit process",
      "Rebuilt the hiring process",
      "Led a team of 8 area managers",
    ]);
    const summary = overallSummary(lines, tidy());
    if (summary.kind !== "scored") throw new Error("expected a score");
    expect(summary.advice).toBe("3 of 4 lines have no number. Start there.");
  });

  it("words the headline by the score: under 50, 50 to 69, and 70 or more", () => {
    const headline = (texts: string[]) => {
      const summary = overallSummary(scoreLines(texts), tidy());
      if (summary.kind !== "scored") throw new Error("expected a score");
      return [summary.score, summary.headline];
    };
    expect(headline(["Led a team of 8", "Led a team of 9", "Led a team of 7"])).toEqual([
      70,
      "Strong lines. Keep them this clear.",
    ]);
    expect(headline(["Led a team of 8", "Led a team of 9", "Rebuilt the audit process"])).toEqual([
      60,
      "A good foundation. Make the impact clearer.",
    ]);
    expect(
      headline(["Led a team of 8", "Rebuilt the rota process", "Rebuilt the audit process"]),
    ).toEqual([50, "A good foundation. Make the impact clearer."]);
    expect(
      headline([
        "Rebuilt the rota process",
        "Rebuilt the audit process",
        "Weekly reporting and updates",
      ]),
    ).toEqual([33, "The experience is there. The lines do not show it yet."]);
  });

  it("gives general advice when no single gap is shared by most lines", () => {
    const full =
      "Led a team of 8 area managers across 40 stores for a national retailer, cutting stock-outs from 12% to 5%.";
    const summary = overallSummary(scoreLines([full, full, full]), tidy());
    if (summary.kind !== "scored") throw new Error("expected a score");
    expect(summary.score).toBe(100);
    expect(summary.strongLines).toBe(3);
    expect(summary.advice).toBe(
      "Most lines already show what you did and how much. Work through the weakest lines below.",
    );
  });

  it("gives no number when fewer than 3 lines were found, and says what was found", () => {
    const cv = tidy({
      roles: [
        role("Manager, Northwind Retail", "Apr 2019", "Present", [
          "Led a team of 8",
          "Opened 4 stores",
        ]),
      ],
      sections: [
        { kind: "experience", heading: "EXPERIENCE", lines: [] },
        { kind: "education", heading: "Education", lines: [] },
      ],
    });
    const summary = overallSummary(scoreLines(cv.achievements), cv);
    expect(summary.kind).toBe("too-few");
    expect(summary).not.toHaveProperty("score");
    if (summary.kind !== "too-few") throw new Error("expected no score");
    expect(summary.message).toBe(
      "We found 2 achievement lines under 1 role, and these sections: EXPERIENCE, Education. That is too few to give a fair number. If your CV has more, paste the text with each achievement on its own line.",
    );
  });

  it("says plainly when nothing was found", () => {
    const cv = tidy({ roles: [], sections: [] });
    const summary = overallSummary([], cv);
    if (summary.kind !== "too-few") throw new Error("expected no score");
    expect(summary.message).toBe(
      "We could not find any achievement lines or roles in this text. If your CV has them, paste the text with each achievement on its own line.",
    );
  });

  it("gives a number from exactly 3 lines", () => {
    const lines = scoreLines(["Led a team of 8", "Opened 4 stores", "Hired 6 officers"]);
    expect(overallSummary(lines, tidy()).kind).toBe("scored");
  });
});
