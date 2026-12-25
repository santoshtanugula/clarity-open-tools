import { describe, expect, it } from "vitest";

import { hasMetric, lineScore } from "./line-score";

const ALL_MISSING = [
  "Start with what you did",
  "Add a number",
  "Show before and after",
  "Say what changed because of it",
  "Say how many people, users or stores",
  "Say who it was for",
];

describe("lineScore", () => {
  it("gives an empty line nothing and asks for it to be written", () => {
    expect(lineScore("")).toEqual({ score: 0, has: [], missing: ["Write the line"] });
    expect(lineScore("   ")).toEqual({ score: 0, has: [], missing: ["Write the line"] });
  });

  it("starts every written line at 1 and lists what is missing, most useful first", () => {
    expect(lineScore("Weekly reporting and regular updates")).toEqual({
      score: 1,
      has: [],
      missing: ALL_MISSING,
    });
  });

  it.each([
    ["Responsible for weekly reporting", "responsible for"],
    ["Worked on the warehouse rollout", "worked on"],
    ["Worked with the planning team", "worked with"],
    ["Helped the planning team", "helped"],
    ["Involved in the store audit", "involved in"],
    ["Assisted the regional head", "assisted"],
    ["Participated in monthly reviews", "participated"],
    ["Part of the launch team", "part of"],
    ["Duties included stock checks", "duties"],
    ["Tasked with vendor follow-ups", "tasked with"],
    ["Handled escalations", "handled"],
    ["RESPONSIBLE FOR weekly reporting", "responsible for"],
  ])("names the weak opener in %j", (line, opener) => {
    const result = lineScore(line);
    expect(result.score).toBe(1);
    expect(result.missing[0]).toBe(`Start with what you did, not "${opener}"`);
    expect(result.has).not.toContain("Starts with what you did");
  });

  it.each([
    "Built",
    "Led",
    "Ran",
    "Cut",
    "Grew",
    "Won",
    "Set up",
    "Launched",
    "Designed",
    "Drove",
    "Negotiated",
    "Automated",
    "Rebuilt",
  ])("gives 2 points for the strong verb %s", (verb) => {
    const result = lineScore(`${verb} the regional planning process`);
    expect(result.score).toBe(3);
    expect(result.has).toEqual(["Starts with what you did"]);
    expect(result.missing).toEqual(ALL_MISSING.slice(1));
  });

  it("gives the same 2 points for any past-tense verb", () => {
    expect(lineScore("Coordinated the regional planning process").score).toBe(3);
    expect(lineScore("Spent the year rebuilding the planning process").score).toBe(3);
    expect(lineScore("coordinated the regional planning process").score).toBe(3);
  });

  it.each([
    "Wrote the weekly newsletter",
    "Sold annual plans to schools",
    "Oversaw the plant shutdown",
    "Successfully led the regional rollout",
    "Personally trained every new joiner",
  ])("sees the verb in %j", (line) => {
    expect(lineScore(line).has).toContain("Starts with what you did");
  });

  it.each(["Run payroll every month", "Close monthly books", "Manage vendor reviews"])(
    "accepts the present tense, which is right for a current job, in %j",
    (line) => expect(lineScore(line).has).toContain("Starts with what you did"),
  );

  it.each([
    "Product roadmap and monthly reviews",
    "Support tickets and follow-ups",
    "Account management and renewals",
    "Client meetings every week",
    "Test: weekly checks",
    "Daily reports to the head office",
  ])("does not take a noun for a verb in %j", (line) => {
    expect(lineScore(line).missing[0]).toBe("Start with what you did");
  });

  it.each([
    "Hired 6 sales officers",
    "Grew sales by 12%",
    "Saved ₹ for the firm",
    "Saved $ for the firm",
    "Saved two crore a year",
    "Saved nine lakh a year",
    "Raised one million in funding",
    "Doubled the order book",
    "Halved the audit time",
    "Tripled repeat orders",
  ])("counts a number in %j", (line) => {
    expect(lineScore(line).has).toContain("Has a number");
    expect(hasMetric(line)).toBe(true);
  });

  it("does not count a year as a number", () => {
    expect(hasMetric("Joined the firm in 2019")).toBe(false);
    expect(hasMetric("Moved to Pune between 1998 and 2004")).toBe(false);
    const result = lineScore("Joined the planning team in 2019");
    expect(result.has).not.toContain("Has a number");
    expect(result.missing).toContain("Add a number");
  });

  it("still counts a number that sits next to a year", () => {
    expect(hasMetric("Hired 6 sales officers in 2019")).toBe(true);
  });

  it.each([
    "Cut stock-outs from 12% to 5%",
    "Moved response time 12 → 5 hours",
    "Moved response time 12->5 hours",
    "Grew the team from four to nine",
  ])("sees before and after in %j", (line) => {
    expect(lineScore(line).has).toContain("Shows before and after");
  });

  it("does not see before and after without both ends", () => {
    expect(lineScore("Moved from Pune").missing).toContain("Show before and after");
  });

  it.each([
    "Rewrote the rota so that stores opened on time",
    "Renegotiated rents, cutting costs",
    "Renegotiated rents, saving money",
    "Rebuilt the rota, reducing overtime",
    "Rebuilt the rota, resulting in fewer gaps",
    "Rebuilt the rota, which cut overtime",
    "Rebuilt the rota, which grew sales",
    "Rebuilt the rota, which saved money",
    "Rebuilt the rota, leading to fewer gaps",
    "Rebuilt the rota, so stores opened on time",
    "Rebuilt the rota, growing weekend sales",
  ])("sees what changed in %j", (line) => {
    expect(lineScore(line).has).toContain("Says what changed");
  });

  it.each([
    "Led a team of 8",
    "Ran 40 stores",
    "Ran sales in 12 countries",
    "Served 500+ customers",
    "Onboarded 120 users",
    "Managed 8 people",
    "Looked after 30 clients",
    "Saved ₹ in rent",
    "Saved two crore",
    "Saved nine lakh",
  ])("sees how big in %j", (line) => {
    expect(lineScore(line).has).toContain("Shows how big");
  });

  it("does not see size in a bare number", () => {
    expect(lineScore("Grew sales by 12%").missing).toContain(
      "Say how many people, users or stores",
    );
  });

  it.each([
    "Built a dashboard used by the client",
    "Fixed the top customer complaint",
    "Built a dashboard for a retailer",
    "Built a dashboard for the board",
    "Built a dashboard for Northwind",
  ])("sees who it was for in %j", (line) => {
    expect(lineScore(line).has).toContain("Says who it was for");
  });

  it("does not see who it was for when nobody is named", () => {
    expect(lineScore("Built a dashboard").missing).toContain("Say who it was for");
  });

  it("adds the points up", () => {
    // 1 to start + 2 verb + 2 number + 1 size
    expect(lineScore("Led a team of 8 area sales officers").score).toBe(6);
    // 1 to start + 2 verb + 2 number + 1 before/after + 2 what changed + 1 how big
    expect(lineScore("Improved forecast accuracy from 71% to 84%").score).toBe(9);
    // 1 to start + 2 number + 1 size, and nothing for the weak opener
    expect(lineScore("Responsible for 40 stores").score).toBe(4);
  });

  it("gives a line with everything the full 10, and never more", () => {
    const result = lineScore(
      "Led a team of 8 area managers across 40 stores for a national retailer, cutting stock-outs from 12% to 5% and saving ₹1.2 crore.",
    );
    expect(result).toEqual({
      score: 10,
      has: [
        "Starts with what you did",
        "Has a number",
        "Shows before and after",
        "Says what changed",
        "Shows how big",
        "Says who it was for",
      ],
      missing: [],
    });
  });

  it("ignores spaces around the line", () => {
    expect(lineScore("   Led a team of 8 area managers  ")).toEqual(
      lineScore("Led a team of 8 area managers"),
    );
  });

  it("stays fast on 100,000-character awkward strings", () => {
    const n = 100_000;
    const awkward = [
      "a".repeat(n),
      "1".repeat(n),
      " ".repeat(n) + "x",
      "from" + " ".repeat(n) + "to",
      "from ".repeat(n / 5),
      "1 ".repeat(n / 2),
      "1" + " ".repeat(n) + "→",
      "team of ".repeat(n / 8),
      "for a ".repeat(n / 6),
      "for A".repeat(n / 5),
      "which ".repeat(n / 6),
      "9".repeat(n) + " people",
      "A" + "a".repeat(n) + "ed",
    ];
    for (const text of awkward) {
      const started = performance.now();
      lineScore(text);
      const took = performance.now() - started;
      expect(took, `${text.slice(0, 12)}… took ${Math.round(took)} ms`).toBeLessThan(500);
    }
  });
});

/** Judged by hand first: what a fair reader would still ask for, and nothing already there. */
describe("advice on lines from everyday CVs", () => {
  const VERB = "Start with what you did";
  const NUMBER = "Add a number";
  const CHANGE = "Say what changed because of it";
  const SIZE = "Say how many people, users or stores";
  const WHO = "Say who it was for";
  it.each<[string, string[], string[]]>([
    // line, already there, still missing
    ["Pass marks rose from 71% to 89% in two years", [NUMBER, CHANGE], [VERB]],
    ["Reduced loan approval time from 3 days to 4 hours", [VERB, NUMBER, CHANGE, SIZE], [WHO]],
    ["Grew subscribers 3x (40k → 120k) in 18 months", [NUMBER, CHANGE, WHO], []],
    ["Cut the AWS bill 31% with spot nodes", [NUMBER, CHANGE], [WHO]],
    ["Shipped the booking flow; bookings up 18%", [CHANGE], [WHO]],
    ["Moved 42 services to EKS with zero downtime", [CHANGE, SIZE], []],
    ["Zero accidents in two years", [CHANGE, NUMBER], [VERB, SIZE]],
    ["Closed $1.2M in new business, 118% of quota", [CHANGE, SIZE], []],
    ["Prepared 40 students for JEE, 6 selected", [CHANGE, SIZE, WHO], []],
    ["We saved Rs. 12 lakh by catching duplicate invoices", [CHANGE, SIZE], []],
    ["Trained 14 other teachers to record lessons", [SIZE, WHO], [CHANGE]],
    ["Taking 90 calls per day for bank customers", [SIZE, WHO], [CHANGE]],
    ["Pick 110 units an hour", [VERB, SIZE], [CHANGE]],
    ["Lead shifts across a 38-bed home", [VERB, SIZE], [CHANGE]],
    ["I led two juniors", [VERB, NUMBER, SIZE], [CHANGE]],
    ["Won £85,000 of funding", [SIZE], [CHANGE]],
    ["Payroll: Run payroll for 620 employees", [VERB, SIZE, WHO], [CHANGE]],
    ["Managed 2000 users", [VERB, NUMBER, SIZE, WHO], [CHANGE]],
    ["Grew to 2000 active users", [NUMBER, SIZE, WHO], []],
    ["Led a team of 8 members", [VERB, NUMBER, SIZE], [CHANGE, WHO]],
    ["Hired 12 team members for a new shift", [VERB, SIZE], [CHANGE]],
    // Nothing here may be praised.
    ["Opened the office in 2019 across stores", [VERB], [NUMBER, SIZE]],
    ["Fixed production bugs in 3 weeks", [VERB], [CHANGE, SIZE]],
    ["Closed the books by the 4th of every month", [VERB], [CHANGE, SIZE]],
    ["Taught class 10 physics", [VERB], [CHANGE, SIZE]],
    ["Joined the team in 2019 as an analyst", [], [NUMBER, CHANGE, SIZE]],
    ["Set up the warehouse and the finance desk", [VERB], [NUMBER, CHANGE, SIZE]],
    ["Travelled on a two wheeler to every site", [], [NUMBER, SIZE]],
    ["Moved up to the head office role", [], [NUMBER, CHANGE]],
  ])("%s", (line, there, lacking) => {
    const { missing } = lineScore(line);
    const asks = (what: string) => missing.some((m) => m.startsWith(what));
    expect(there.filter(asks)).toEqual([]);
    expect(lacking.filter((what) => !asks(what))).toEqual([]);
  });

  it("quotes the word to change", () => {
    expect(lineScore("Conducting safety talks").missing[0]).toBe(
      'Start with what you did, not "conducting"',
    );
  });

  it("does not call a line strong for its size alone", () => {
    expect(lineScore("Led a team of 8").score).toBeLessThan(7);
    expect(lineScore("Set up 60 dark stores in 11 months").score).toBeLessThan(7);
    expect(lineScore("Reduced medication errors from 9 to 2").score).toBeGreaterThanOrEqual(7);
  });

  it("credits a hyphenated first verb and a size given in words", () => {
    const line = lineScore("Co-founded student organisations and led hundreds of volunteers");
    expect(line.score).toBe(4);
    expect(line.has).toEqual(["Starts with what you did", "Shows how big"]);
    // A rough size is not a number, so the real one is still asked for.
    expect(line.missing[0]).toBe("Add a number");
  });

  it.each(["Re-designed the store layout", "Pre-sold tickets", "Co-led the audit"])(
    "reads %j as something done",
    (text) => expect(lineScore(text).has).toContain("Starts with what you did"),
  );

  it.each(["Co-founder of a student club", "Pre-sales for retail"])(
    "does not take the title in %j for a verb",
    (text) => expect(lineScore(text).has).not.toContain("Starts with what you did"),
  );

  it.each(["Led hundreds of hours of training", "Tried hundreds of different things"])(
    "does not read %j as a head count",
    (text) => expect(lineScore(text).has).not.toContain("Shows how big"),
  );

  it.each([
    "Proficient in Excel, Word and PowerPoint",
    "Hardworking individual seeking to contribute to a dynamic organisation",
  ])("still gives %j one out of ten", (text) => expect(lineScore(text).score).toBe(1));
});
