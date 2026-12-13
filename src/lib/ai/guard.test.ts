import { describe, expect, it } from "vitest";

import { collectNumbers, createGuard, findNumbers, guardText, NUMBER_PLACEHOLDER } from "./guard";

const guard = (output: string, ...input: string[]) => guardText(output, collectNumbers(...input));

describe("finding numbers", () => {
  it("reads digits, currencies, scales and units as one number each", () => {
    const found = findNumbers(
      "Saved ₹2 crore, grew 35%, hired 1,200 people, 3x faster, 50k users, Rs. 40 lakh, $5 million in 2019",
    );
    expect(found.map((n) => n.text)).toEqual([
      "₹2 crore",
      "35%",
      "1,200",
      "3x",
      "50k",
      "Rs. 40 lakh",
      "$5 million",
      "2019",
    ]);
    expect(found[0]?.scaled).toBe(2e7);
    expect(found[2]?.bare).toBe(1200);
    expect(found[4]?.scaled).toBe(50_000);
    expect(found[5]?.scaled).toBe(4e6);
  });

  it("reads Indian digit grouping", () => {
    expect(findNumbers("a budget of 2,00,000")[0]?.bare).toBe(200_000);
  });

  it("does not take letters-and-digits names as numbers", () => {
    expect(findNumbers("Worked on SAP S4HANA, B2B sales and Q3 planning")).toEqual([]);
  });

  it("reads number words, but never 'one'", () => {
    const found = findNumbers("I led twelve people, one of the teams, over twenty-five days");
    expect(found.map((n) => [n.text, n.scaled])).toEqual([
      ["twelve", 12],
      ["twenty-five", 25],
    ]);
  });

  it("reads number words with a scale", () => {
    expect(findNumbers("five lakh rupees")[0]?.scaled).toBe(500_000);
  });
});

describe("the number guard", () => {
  it("keeps ₹2 crore when the person said ₹2 crore", () => {
    const result = guard("Cut costs by ₹2 crore in a year.", "I cut costs by ₹2 crore");
    expect(result).toEqual({ text: "Cut costs by ₹2 crore in a year.", removed: 0 });
  });

  it("keeps the same amount written another way", () => {
    expect(guard("Saved 2 cr", "saved ₹2 crore").removed).toBe(0);
    expect(guard("Saved ₹20 million", "saved ₹2 crore").removed).toBe(0);
    expect(guard("Saved ₹20,00,000", "saved 20 lakh").removed).toBe(0);
    expect(guard("grew 35 percent", "grew sales 35%").removed).toBe(0);
  });

  it("replaces an invented 35%", () => {
    const result = guard(
      "Led a team of 12 that raised sales by 35%.",
      "I led a team of 12 people and sales went up",
    );
    expect(result).toEqual({
      text: `Led a team of 12 that raised sales by ${NUMBER_PLACEHOLDER}.`,
      removed: 1,
    });
  });

  it("replaces an invented amount even when its bare figure is in the input", () => {
    // The person said 2 years; "2 crore" is a new claim.
    const result = guard("Managed a ₹2 crore budget", "I spent 2 years as manager");
    expect(result.text).toBe(`Managed a ${NUMBER_PLACEHOLDER} budget`);
  });

  it("keeps years the person gave and replaces years they did not", () => {
    const result = guard(
      "From 2019 to 2021 I ran the plant.",
      "I ran the plant from 2019 until we closed it",
    );
    expect(result.text).toBe(`From 2019 to ${NUMBER_PLACEHOLDER} I ran the plant.`);
  });

  it("replaces invented experience in years", () => {
    expect(guard("Over 10 years of experience", "I have worked in sales").text).toBe(
      `Over ${NUMBER_PLACEHOLDER} years of experience`,
    );
  });

  it("checks number words, both ways", () => {
    // A word in the output may stand for a figure in the input…
    expect(guard("I trained twelve people", "I trained 12 people").removed).toBe(0);
    // …and a figure in the output for a word in the input.
    expect(guard("Trained 12 people", "I trained twelve new joiners").removed).toBe(0);
    // An invented number word is replaced.
    expect(guard("I led five teams", "I led the teams").text).toBe(
      `I led ${NUMBER_PLACEHOLDER} teams`,
    );
  });

  it("can leave number words alone for advice", () => {
    const allowed = collectNumbers("I led the teams");
    expect(guardText("Add one or two numbers", allowed, { words: false })).toEqual({
      text: "Add one or two numbers",
      removed: 0,
    });
    // Digits are still checked.
    expect(guardText("Add 3 numbers", allowed, { words: false }).removed).toBe(1);
  });

  it("leaves bracketed placeholders alone", () => {
    const text = "Cut costs [by what %] for [how many] clients.";
    expect(guard(text, "I cut costs")).toEqual({ text, removed: 0 });
  });

  it("replaces several made-up numbers and counts them", () => {
    const result = guard(
      "Grew revenue 40% to $3 million across 6 markets.",
      "I grew revenue across markets",
    );
    expect(result.text).toBe(
      `Grew revenue ${NUMBER_PLACEHOLDER} to ${NUMBER_PLACEHOLDER} across ${NUMBER_PLACEHOLDER} markets.`,
    );
    expect(result.removed).toBe(3);
  });

  it("keeps a number at the end of a sentence intact", () => {
    expect(guard("It closed in 2019.", "in 2019").text).toBe("It closed in 2019.");
  });

  it("does nothing to text without numbers", () => {
    expect(guard("Led the migration and trained the team.", "")).toEqual({
      text: "Led the migration and trained the team.",
      removed: 0,
    });
  });

  it("keeps a decimal only when the same decimal was given", () => {
    expect(guard("rated 4.5", "rated 4.5 out of 5").removed).toBe(0);
    expect(guard("rated 4.8", "rated 4.5 out of 5").removed).toBe(1);
  });
});

describe("guarding many fields", () => {
  it("adds up what was removed across fields and can use a narrower set", () => {
    const all = collectNumbers("CV: 12 people", "Job: 10 years");
    const cvOnly = collectNumbers("CV: 12 people");
    const g = createGuard(all);
    expect(g.text("Needs 10 years")).toBe("Needs 10 years");
    expect(g.text("Led 12 people for 10 years", { only: cvOnly })).toBe(
      `Led 12 people for ${NUMBER_PLACEHOLDER} years`,
    );
    expect(g.removed).toBe(1);
  });
});
