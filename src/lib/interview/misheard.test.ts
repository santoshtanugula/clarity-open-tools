import { describe, expect, it } from "vitest";

import { findMisheard, fixMisheard, MAX_FIXES } from "./misheard";

const fixAll = (answer: string) => findMisheard(answer).reduce(fixMisheard, answer);

describe("words a browser often mishears", () => {
  it.each([
    ["I want a barrier path in planning.", "I want a career path in planning."],
    ["My carrier growth came from two moves.", "My career growth came from two moves."],
    ["Carrier goals matter to me.", "Career goals matter to me."],
    ["I met the steak holders weekly.", "I met the stakeholders weekly."],
    ["I ran supply change management.", "I ran supply chain management."],
    ["We did a root calls analysis.", "We did a root cause analysis."],
    ["We cut the nutrition rate by half.", "We cut the attrition rate by half."],
    ["I built it in power buy.", "I built it in Power BI."],
    ["I wrote sequel queries daily.", "I wrote SQL queries daily."],
    ["I owned the p and l.", "I owned the P&L."],
    ["We saved 40 lacks a year.", "We saved 40 lakh a year."],
    ["I ran a 5 core budget.", "I ran a 5 crore budget."],
  ])("%s", (heard, meant) => {
    expect(fixAll(heard)).toBe(meant);
  });

  it.each([
    "I removed a barrier for the team.",
    "We changed our freight carrier in March.",
    "I led a sales force of 40 people.",
    "I worked on 5 core processes.",
    "The supply changed every week.",
    "I am a Six Sigma black belt who owns the P&L.",
    "I managed stakeholders and dashboards.",
    "We made 3 crawls of the site.",
  ])("leaves real words alone: %s", (answer) => {
    expect(findMisheard(answer)).toEqual([]);
  });

  it("offers each misheard phrase once, fixes every copy, and offers only a few", () => {
    const answer = "A barrier path is a barrier path.";
    expect(findMisheard(answer)).toEqual([{ heard: "barrier path", meant: "career path" }]);
    expect(fixAll(answer)).toBe("A career path is a career path.");
    const many = "dash board, dead line, ware house, power buy, carrier goals";
    expect(findMisheard(many)).toHaveLength(MAX_FIXES);
  });
});
