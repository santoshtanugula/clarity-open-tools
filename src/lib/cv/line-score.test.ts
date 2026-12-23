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

  it("starts every written line at 2 and lists what is missing, most useful first", () => {
    expect(lineScore("Weekly reporting and regular updates")).toEqual({
      score: 2,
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
    expect(result.score).toBe(2);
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
    expect(result.score).toBe(4);
    expect(result.has).toEqual(["Starts with what you did"]);
    expect(result.missing).toEqual(ALL_MISSING.slice(1));
  });

  it("gives the same 2 points for any past-tense verb", () => {
    expect(lineScore("Coordinated the regional planning process").score).toBe(4);
    expect(lineScore("Spent the year rebuilding the planning process").score).toBe(4);
    expect(lineScore("coordinated the regional planning process").score).toBe(4);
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
    // 2 to start + 2 verb + 2 number + 1 size
    expect(lineScore("Led a team of 8 area managers").score).toBe(7);
    // 2 to start + 2 verb + 2 number + 1 before/after
    expect(lineScore("Improved forecast accuracy from 71% to 84%").score).toBe(7);
    // 2 to start + 2 number + 1 size, and nothing for the weak opener
    expect(lineScore("Responsible for 40 stores").score).toBe(5);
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
