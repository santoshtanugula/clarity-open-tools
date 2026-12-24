import { describe, expect, it } from "vitest";

import { ABROAD } from "./abroad.fixtures";
import { withCapitals } from "./capitals";
import { buildDraft, draftToText, leftOut } from "./draft";
import { EVERYDAY } from "./everyday.fixtures";
import { analyseFit, experienceMonths } from "./fit";
import { matchKeywords } from "./keywords";
import { letterFacts } from "./letter";
import { MESSY } from "./messy.fixtures";
import { parseCv } from "./parse";
import { pointsFromProse } from "./role-lines";

const NOW = new Date(2026, 11, 24);

describe("CVs and job posts as people paste them", () => {
  describe.each([...MESSY, ...ABROAD, ...EVERYDAY])("$id", (it_) => {
    const cv = parseCv(it_.cv);
    const draft = buildDraft(cv);
    const text = draftToText(draft);

    it("finds every job, and nothing that is not one", () => {
      expect(cv.roles.map((r) => r.bullets.length)).toEqual(it_.roles.map(([, n]) => n));
      cv.roles.forEach((r, i) => expect(r.heading).toContain(it_.roles[i]?.[0]));
    });

    it("counts the years worked", () => {
      const months = experienceMonths(cv.roles, NOW)?.months ?? 0;
      expect(Math.floor(months / 12)).toBe(it_.years);
    });

    it("is fair about what the CV shows", () => {
      const fit = analyseFit(it_.job, cv, it_.cv, NOW);
      const missing = fit.requirements.filter((r) => r.kind === "must" && r.status !== "met");
      expect(missing.map((r) => r.text)).toEqual(it_.mustMissing);
      const { keywords } = matchKeywords(it_.job, fit, it_.cv);
      const status = (word: string) => keywords.find((k) => k.text === word)?.status;
      for (const word of it_.shows) expect([word, status(word)]).not.toEqual([word, "missing"]);
      for (const word of it_.shows) expect([word, status(word)]).not.toEqual([word, undefined]);
      for (const word of it_.lacks) expect([word, status(word)]).toEqual([word, "missing"]);
      // Neither how to apply nor an address is something the job asks for.
      expect(keywords.map((k) => k.text).join(" ")).not.toMatch(/example|\bDM\b|resume|whatsapp/i);
    });

    it("makes a clean CV without losing a word", () => {
      expect(draft.name).toBe(it_.name);
      expect(leftOut(it_.cv, draft, cv)).toEqual([]);
      for (const line of it_.clean) expect(text).toContain(line);
      // Reading the clean CV again finds the same jobs.
      expect(parseCv(text).roles.map((r) => r.bullets)).toEqual(cv.roles.map((r) => r.bullets));
    });

    it("never says in the letter that a client was the employer", () => {
      expect(letterFacts(draft, it_.job, NOW).opening?.text ?? "").not.toMatch(/client|\.\./i);
    });
  });
});

describe("years in the letter", () => {
  it("takes the lower number when the CV gives no months", () => {
    const pm = MESSY.find((m) => m.name === "Rohan D'Souza");
    const draft = buildDraft(parseCv(pm?.cv ?? ""));
    expect(letterFacts(draft, pm?.job ?? "", NOW).opening?.text).toContain("I have 9 years");
  });
});

describe("found in review", () => {
  const cvWith = (experience: string) => parseCv(`Asha Rao\n\nEXPERIENCE\n${experience}`);

  it("keeps a sentence that stands beside a paragraph", () => {
    const cv = cvWith(
      "Accountant, Contoso Foods\nJan 2020 – Present\nReconciled bank accounts every month.\n\n" +
        "Closed the books for 3 plants within 5 days of each month end. Trained 2 juniors on SAP and GST returns.",
    );
    expect(cv.roles[0]?.bullets).toHaveLength(3);
  });

  it("does not take a company's own story for work", () => {
    const cv = cvWith(
      "Accountant, Contoso Foods\nJan 2020 – Present\n" +
        "Contoso Foods is a chain of 40 bakeries in the south. It was founded in 1998 and is listed.\n" +
        "• Closed the books for 3 plants",
    );
    expect(cv.roles[0]?.bullets).toEqual(["Closed the books for 3 plants"]);
  });

  it.each([
    ["Excel (Python required for automation)", "missing"],
    ["Excel (Python, SQL)", "missing"],
    ["Excel (VLOOKUP, pivot tables)", "met"],
  ])("reads %s with Excel alone as %s", (line, status) => {
    const cv = "Made 20 reports in Excel";
    const fit = analyseFit(`Requirements\n- ${line}`, parseCv(cv), cv, NOW);
    expect(fit.requirements[0]?.status).toBe(status);
  });

  it("knows a company called Gap from a gap", () => {
    const months = (heading: string) =>
      experienceMonths(cvWith(`${heading}\nJan 2020 – Dec 2023\n• Ran 4 stores`).roles, NOW)
        ?.months;
    expect(months("Store Manager, Gap Retail")).toBe(48);
    expect(months("Career Break, Family")).toBeUndefined();
    expect(months("Maternity Break")).toBeUndefined();
  });
});

describe("what a job asks in one line", () => {
  const asked = (job: string) =>
    analyseFit(job, parseCv(""), "", NOW).requirements.map((r) => r.text);

  it("takes several things apart", () => {
    expect(
      asked("Required: NEBOSH IGC, minimum 5 years in construction, and a valid driving licence"),
    ).toEqual(["NEBOSH IGC", "minimum 5 years in construction", "a valid driving licence"]);
  });

  it.each([
    "Skills: Excel, SAP, Tally",
    "Required: Java, strong SQL skills, or solid Python experience",
  ])("keeps a list or a choice whole: %s", (line) => expect(asked(line)).toHaveLength(1));

  it("does not take the title, the employer or the place of a short message for a need", () => {
    const job = "Java Developer\nContoso Labs\nRemote\nAt least 3 years of experience\nJava";
    expect(asked(job)).toEqual(["At least 3 years of experience", "Java"]);
    expect(asked("Office Assistant\nKnowledge of Tally\n2 yrs experience preferred")).toEqual([
      "Knowledge of Tally",
      "2 yrs experience preferred",
    ]);
  });

  it("does not take the pay for something asked", () => {
    const job =
      "Requirements\n- $21.50/hr\n- Salary: £34,000 - £37,000 per annum\n- ₹8 lakh per year";
    expect(asked(job)).toEqual([]);
    expect(asked("Requirements\n- Managed a budget of $1M+ a year")).toHaveLength(1);
  });
});

describe("capitals", () => {
  it("leaves a CV that uses capitals exactly as it is", () => {
    const text = MESSY.find((m) => m.name === "Anitha Krishnan")?.cv ?? "";
    expect(withCapitals(text)).toBe(text);
  });

  it("changes only the size of letters", () => {
    for (const { cv } of MESSY) expect(withCapitals(cv).toLowerCase()).toBe(cv.toLowerCase());
  });

  it("gives the same text when run twice", () => {
    for (const { cv } of MESSY) expect(withCapitals(withCapitals(cv))).toBe(withCapitals(cv));
  });

  const sample = (line: string) =>
    withCapitals(`asha rao\npune\n\nskills\nword\n\nother\nplain line of words here\n${line}`)
      .split("\n")
      .pop();
  it.each([
    ["made reports in excel every week", "Made reports in Excel every week"],
    ["helped the team excel at sales", "Helped the team excel at sales"],
    ["raised csat, it was low before", "Raised CSAT, it was low before"],
    ["ran google ads and power bi reports", "Ran Google Ads and Power BI reports"],
    ["asha.rao@example.com", "asha.rao@example.com"],
  ])("%s", (line, want) => expect(sample(line)).toBe(want));
});

describe("work told in paragraphs", () => {
  it("makes a point of each sentence, also when a PDF has cut the lines", () => {
    const lines = [
      "I ran the canteen for 400 workers and cut food waste by a third in one",
      "year. I also trained 6 cooks. The company saved Rs. 9 lakh because of it.",
    ];
    expect(pointsFromProse(lines, 75)).toEqual([
      "• I ran the canteen for 400 workers and cut food waste by a third in one year.",
      "• I also trained 6 cooks.",
      "• The company saved Rs. 9 lakh because of it.",
    ]);
  });

  it.each([
    [["Senior Accountant, Contoso Exports, Kochi"]],
    [["Project: Loan system for a bank. Built on Java and used by customers in 3 countries."]],
    [["• Led a team. Won an award for the best team in the whole of the south region."]],
    [["One long sentence about work that goes on and on without ever coming to a full stop here"]],
  ])("leaves %j alone", (lines) => expect(pointsFromProse(lines, 80)).toEqual(lines));
});

describe("titles that open like something done", () => {
  it.each(["Lead Software Engineer", "Head of Engineering", "Support Engineer", "Design Lead"])(
    "%s under its dates is the job's title",
    (title) => {
      const text = `Asha Rao\nasha.rao@example.com\n\nExperience\n\nJan 2020 – Present\n${title}\nContoso Ltd\n• Cut the release time from 9 days to 2 for 40 customers`;
      const [role] = parseCv(text).roles;
      expect(role?.heading).toContain(title);
      expect(role?.heading).toContain("Contoso Ltd");
      expect(role?.bullets).toHaveLength(1);
    },
  );

  it.each(["Lead a team of engineers across the south", "Taught classes VIII to X"])(
    "%s is still something done",
    (deed) => {
      const text = `Asha Rao\nasha.rao@example.com\n\nExperience\n\nTeacher, Contoso School\nJan 2020 – Present\n${deed}\n• Raised the pass rate from 70% to 92% in 2 years`;
      expect(parseCv(text).roles[0]?.heading).not.toContain(deed);
    },
  );
});

it("keeps every part of a first line with more than one dash", () => {
  const draft = buildDraft(parseCv("Asha Rao — Software Engineer — Python\nasha.rao@example.com"));
  expect(draft.name).toBe("Asha Rao");
  expect(draft.title).toBe("Software Engineer — Python");
});
