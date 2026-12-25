import { describe, expect, it } from "vitest";

import {
  analyseFit,
  experienceMonths,
  extractRequirements,
  fitOutcome,
  verdictFor,
  type FitAnalysis,
  type Override,
  type RequirementResult,
} from "./fit";
import { stem } from "./words";
import { matchKeywords } from "./keywords";
import { MESSY } from "./messy.fixtures";
import { parseCv } from "./parse";

// The person, the firms and the job are all made up.
const NOW = new Date(2026, 11, 13);

const CV = `Meera Iyer
Pune | meera.iyer@example.com | +91 98765 43210

SUMMARY
Operations leader in retail and consumer goods with full P&L ownership for the west region.

EXPERIENCE
Senior Manager, Regional Operations, Northwind Retail    Apr 2019 – Present
• Led a team of 8 area managers across 40 stores, cutting stock-outs from 12% to 5%.
• Negotiated new transport contracts with vendors, saving ₹1.2 crore a year.
• Presented monthly reviews to senior stakeholders.
Operations Manager, Contoso Foods    Jun 2014 – Mar 2019
• Ran supply planning for 3 plants and 120 distributors.
• Trained 25 new supervisors on safety and quality checks.

EDUCATION
PGDM, Operations, Lakeside Institute of Management, 2014
B.Tech, Mechanical Engineering, Riverbend College of Engineering, 2012

SKILLS
Store operations, supply planning, Excel, SAP`;

const JOB = `Head of Operations, Fabrikam Stores

About us
Fabrikam Stores is a growing retail chain with 200 stores. We love Python and Kubernetes.

Responsibilities
- Own store operations across the region
- Build the annual operating plan with finance

Requirements:
- 10+ years of experience in retail operations
- People management experience
- Strong stakeholder management
- MBA from a recognised institute
- Experience with Salesforce dashboards

Nice to have
- Six Sigma certification
- Knowledge of SAP

Benefits
- Health cover and a learning budget`;

const fit = (job: string, cv = CV) => analyseFit(job, parseCv(cv), cv, NOW);
const byText = (analysis: FitAnalysis, start: string): RequirementResult => {
  const found = analysis.requirements.find((r) => r.text.startsWith(start));
  if (!found) throw new Error(`no requirement starting "${start}"`);
  return found;
};

describe("stem", () => {
  it("always gives back a word, even for words that are also built-in names", () => {
    for (const word of ["constructor", "toString", "valueOf", "hasOwnProperty", "__proto__"]) {
      expect(typeof stem(word)).toBe("string");
    }
  });

  it.each([
    [["manage", "manages", "managed", "managing", "manager", "managers", "management"]],
    [["lead", "leads", "led", "leading", "leader", "leadership"]],
    [["plan", "plans", "planned", "planning"]],
    [["negotiate", "negotiated", "negotiating", "negotiation", "negotiations"]],
    [["implement", "implemented", "implementing", "implementation"]],
    [["stakeholder", "stakeholders"]],
    [["analysis", "analyse", "analyze", "analytics", "analyst"]],
    [["strategy", "strategies", "strategic"]],
    [["budget", "budgets", "budgeting", "budgeted"]],
    [["control", "controls", "controlled", "controlling"]],
    [["build", "built", "building"]],
    [["supervise", "supervised", "supervisor", "supervision"]],
  ])("brings %j to one form", (family) => {
    expect(new Set(family.map(stem)).size).toBe(1);
  });

  it("keeps different words apart", () => {
    expect(stem("sales")).not.toBe(stem("sap"));
    expect(stem("retail")).not.toBe(stem("detail"));
    expect(stem("plan")).not.toBe(stem("plant"));
    expect(stem("store")).not.toBe(stem("story"));
  });
});

describe("extractRequirements", () => {
  it("pulls bullets from requirement, preferred and responsibility sections only", () => {
    const { requirements, hadSections } = extractRequirements(JOB);
    expect(hadSections).toBe(true);
    expect(requirements.map((r) => [r.kind, r.source, r.text])).toEqual([
      ["nice", "responsibilities", "Own store operations across the region"],
      ["nice", "responsibilities", "Build the annual operating plan with finance"],
      ["must", "requirements", "10+ years of experience in retail operations"],
      ["must", "requirements", "People management experience"],
      ["must", "requirements", "Strong stakeholder management"],
      ["must", "requirements", "MBA from a recognised institute"],
      ["must", "requirements", "Experience with Salesforce dashboards"],
      ["nice", "preferred", "Six Sigma certification"],
      ["nice", "preferred", "Knowledge of SAP"],
    ]);
  });

  it("gives every requirement its own id", () => {
    const ids = extractRequirements(JOB).requirements.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each([
    "Requirements",
    "QUALIFICATIONS",
    "What you'll need",
    "What You Will Need:",
    "Must have",
    "Must-haves",
    "Skills",
    "Key Skills",
    "What we're looking for",
    "What we are looking for",
    "Required Skills and Experience",
    "Desired Candidate Profile",
    "Who you are",
  ])("treats lines under %j as must-haves", (heading) => {
    const { requirements } = extractRequirements(`${heading}\n- Vendor negotiation in retail`);
    expect(requirements).toHaveLength(1);
    expect(requirements[0]).toMatchObject({ kind: "must", source: "requirements" });
  });

  it.each([
    "Preferred qualifications",
    "Nice to have",
    "Good to have:",
    "Bonus points",
    "Desirable",
    "Preferred Skills",
  ])("treats lines under %j as nice-to-haves", (heading) => {
    const { requirements } = extractRequirements(`${heading}\n- Vendor negotiation in retail`);
    expect(requirements[0]).toMatchObject({ kind: "nice", source: "preferred" });
  });

  it.each([
    "Responsibilities",
    "Key Responsibilities:",
    "What you'll do",
    "Roles and Responsibilities",
    "The role",
  ])("treats lines under %j as nice-to-have signals, never must-haves", (heading) => {
    const { requirements } = extractRequirements(`${heading}\n- Vendor negotiation in retail`);
    expect(requirements[0]).toMatchObject({ kind: "nice", source: "responsibilities" });
  });

  it.each([
    "MBA preferred",
    "Six Sigma is nice to have",
    "Good to have: SAP exposure",
    "Bonus: retail analytics",
    "Retail analytics is a plus",
    "Exposure to SAP would be a plus.",
    "SAP exposure desirable",
  ])("downgrades the line %j to a nice-to-have inside a requirements section", (line) => {
    const { requirements } = extractRequirements(
      `Requirements\n- ${line}\n- Vendor negotiation in retail`,
    );
    expect(requirements.map((r) => r.kind)).toEqual(["nice", "must"]);
  });

  it("does not read a short requirement as a heading", () => {
    const { requirements } = extractRequirements(
      "Requirements\nExperience in retail operations\nVendor negotiation skills",
    );
    expect(requirements.map((r) => r.text)).toEqual([
      "Experience in retail operations",
      "Vendor negotiation skills",
    ]);
  });

  it("splits a paragraph into sentences and joins a wrapped bullet", () => {
    const { requirements } = extractRequirements(
      "Requirements\nYou have run retail operations at scale. You are fluent in vendor negotiation.\n- Deep knowledge of supply planning and\n  distributor networks",
    );
    expect(requirements.map((r) => r.text)).toEqual([
      "You have run retail operations at scale.",
      "You are fluent in vendor negotiation.",
      "Deep knowledge of supply planning and distributor networks",
    ]);
  });

  it("reads a heading that shares its line with the first requirement", () => {
    const { requirements } = extractRequirements(
      "Requirements: vendor negotiation in retail\nNice to have: SAP exposure",
    );
    expect(requirements.map((r) => [r.kind, r.text])).toEqual([
      ["must", "vendor negotiation in retail"],
      ["nice", "SAP exposure"],
    ]);
  });

  it("without headings, keeps only lines that say must, required, minimum or a number of years", () => {
    const { requirements, hadSections } = extractRequirements(
      `We are hiring a Head of Operations for our retail chain.
You must have run store operations for a large region.
A minimum of two vendor negotiations led end to end.
5+ years in retail.
SAP knowledge is required.
MBA preferred.
We offer health cover and a friendly office.`,
    );
    expect(hadSections).toBe(false);
    expect(requirements.map((r) => [r.kind, r.source, r.text])).toEqual([
      ["must", "keywords", "You must have run store operations for a large region."],
      ["must", "keywords", "A minimum of two vendor negotiations led end to end."],
      ["must", "keywords", "5+ years in retail."],
      ["must", "keywords", "SAP knowledge is required."],
      ["nice", "keywords", "MBA preferred."],
    ]);
  });

  it("drops lines with nothing in them to check", () => {
    const { requirements } = extractRequirements(
      "Requirements\n- Strong skills and a good attitude\n- Vendor negotiation",
    );
    expect(requirements.map((r) => r.text)).toEqual(["Vendor negotiation"]);
  });

  it("returns nothing for an empty or unrelated text", () => {
    expect(extractRequirements("").requirements).toEqual([]);
    expect(extractRequirements("Hello there.\nThanks for reading.").requirements).toEqual([]);
  });

  it("stays fast on 100,000-character awkward strings", () => {
    const n = 100_000;
    for (const text of [
      "a".repeat(n),
      "Requirements\n" + "- must ".repeat(n / 7),
      "5+ years ".repeat(n / 9),
      "1".repeat(n) + " years",
      "Requirements\n" + "word. ".repeat(n / 6),
      " ".repeat(n),
      "Requirements:".repeat(n / 13),
      "A. B. ".repeat(n / 6),
    ]) {
      const started = performance.now();
      analyseFit(text, parseCv(CV), CV, NOW);
      expect(performance.now() - started, text.slice(0, 16)).toBeLessThan(2000);
    }
  });
});

describe("experienceMonths", () => {
  const roles = (text: string) => parseCv(`EXPERIENCE\n${text}`).roles;

  it("adds up the months across roles", () => {
    // Jun 2014 to Mar 2019 is 58 months; Apr 2019 to Dec 2026 is 93 months.
    expect(experienceMonths(parseCv(CV).roles, NOW)).toEqual({ months: 151, complete: true });
  });

  it("counts overlapping roles once", () => {
    const overlapping = roles(
      "Manager, Northwind Retail    Jan 2018 – Dec 2019\n• Led a team of 8\nAdviser, Contoso Foods    Jul 2019 – Jun 2020\n• Advised 3 founders",
    );
    // Jan 2018 to Jun 2020 is 30 months, not 24 + 12.
    expect(experienceMonths(overlapping, NOW)).toEqual({ months: 30, complete: true });
  });

  it("returns null when no dates can be read", () => {
    expect(
      experienceMonths(
        roles("Manager, Northwind Retail\n• Led a team of 8\n• Opened 4 stores"),
        NOW,
      ),
    ).toBeNull();
    expect(experienceMonths([], NOW)).toBeNull();
  });

  it("says the total is incomplete when some roles have no dates", () => {
    const mixed = roles(
      "Manager, Northwind Retail    Jan 2018 – Dec 2019\n• Led a team of 8\nAdviser, Contoso Foods\n• Advised 3 founders\n• Opened 4 stores",
    );
    expect(experienceMonths(mixed, NOW)).toEqual({ months: 24, complete: false });
  });
});

describe("analyseFit", () => {
  it("shows which words were found and which were not for each requirement", () => {
    const analysis = fit(JOB);
    const salesforce = byText(analysis, "Experience with Salesforce");
    expect(salesforce.found).toEqual([]);
    expect(salesforce.notFound).toEqual(["Salesforce", "dashboards"]);
    expect(salesforce.status).toBe("missing");

    const sap = byText(analysis, "Knowledge of SAP");
    expect(sap.found).toEqual(["SAP"]);
    expect(sap.status).toBe("met");

    const sigma = byText(analysis, "Six Sigma");
    expect(sigma.notFound).toEqual(["Six Sigma", "certification"]);
    expect(sigma.status).toBe("missing");
  });

  it("does not take words from sections that are not requirements", () => {
    const analysis = fit(JOB);
    const all = analysis.requirements
      .flatMap((r) => [...r.found, ...r.notFound])
      .map((w) => w.toLowerCase());
    expect(all).not.toContain("python");
    expect(all).not.toContain("kubernetes");
    expect(all).not.toContain("health");
  });

  it("passes the years test from the role dates", () => {
    const years = byText(fit(JOB), "10+ years");
    expect(years.years).toEqual({ needed: 10, months: 151, ok: true });
    expect(years.found).toEqual(["retail", "operations"]);
    expect(years.status).toBe("met");
  });

  it("fails the years test when the dates add up to less", () => {
    const years = byText(fit(JOB.replace("10+ years", "15+ years")), "15+ years");
    expect(years.years).toEqual({ needed: 15, months: 151, ok: false });
    expect(years.status).toBe("missing");
  });

  it.each([
    ["8 years of retail experience", 8],
    ["8+ yrs in retail", 8],
    ["Minimum 8 years in retail", 8],
    ["8-10 years in retail", 8],
    ["8 to 10 years in retail", 8],
    ["At least eight years in retail", 8],
  ])("reads the years needed from %j", (line, needed) => {
    expect(byText(fit(`Requirements\n- ${line}`), line.slice(0, 6)).years?.needed).toBe(needed);
  });

  it("treats the years test as unknown, not met, when the dates cannot be read", () => {
    const undated = CV.replace("    Apr 2019 – Present", "").replace("    Jun 2014 – Mar 2019", "");
    const years = byText(fit(JOB, undated), "10+ years");
    expect(years.years).toEqual({ needed: 10, months: null, ok: null });
    expect(years.status).toBe("unknown");
  });

  it("still calls it missing when the words are not there, whatever the dates say", () => {
    const undated = CV.replace("    Apr 2019 – Present", "").replace("    Jun 2014 – Mar 2019", "");
    const line = byText(
      fit("Requirements\n- 10+ years of experience in aerospace welding", undated),
      "10+ years",
    );
    expect(line.status).toBe("missing");
  });

  it("matches plurals and -ing and -ed forms", () => {
    const analysis = fit(
      "Requirements\n- Negotiating contracts with a vendor\n- Supervising stores",
    );
    expect(byText(analysis, "Negotiating").found).toEqual(["negotiating", "contracts", "vendor"]);
    expect(byText(analysis, "Supervising").found).toEqual(["supervising", "stores"]);
  });

  it.each([
    ["Full profit and loss responsibility", "profit and loss"],
    ["P&L responsibility for a region", "P&L"],
    ["Strong stakeholder management", "stakeholder management"],
    ["People management experience", "People management"],
    ["MBA from a recognised institute", "MBA"],
    ["B.E. or B.Tech degree", "B.E."],
    ["Bachelor's degree in any field", "Bachelor's degree"],
    ["Master's degree in business", "Master's degree"],
  ])("uses the synonym table for %j", (line, term) => {
    const result = byText(fit(`Requirements\n- ${line}`), line.slice(0, 8));
    expect(result.found).toContain(term);
    expect(result.status).toBe("met");
  });

  it("does not find a degree or a synonym that is not there", () => {
    const noDegree = CV.replace(/EDUCATION[\s\S]*?SKILLS/, "SKILLS").replace(
      "with full P&L ownership ",
      "",
    );
    const analysis = fit(
      "Requirements\n- MBA from a recognised institute\n- P&L responsibility\n- Chartered Accountant",
      noDegree,
    );
    expect(byText(analysis, "MBA").status).toBe("missing");
    expect(byText(analysis, "MBA").notFound).toContain("MBA");
    expect(byText(analysis, "P&L").status).toBe("missing");
    expect(byText(analysis, "Chartered").status).toBe("missing");
  });

  it("does not read the word 'be' or a place called 'ca' as a degree", () => {
    const text =
      CV.replace(/EDUCATION[\s\S]*?SKILLS/, "SKILLS") + "\nHappy to be based in ca or anywhere.";
    const analysis = fit("Requirements\n- B.E. degree\n- CA qualification", text);
    expect(byText(analysis, "B.E.").status).toBe("missing");
    expect(byText(analysis, "CA").status).toBe("missing");
  });

  it("needs at least half of a requirement's words", () => {
    const half = byText(fit("Requirements\n- Vendor contracts for aerospace welding"), "Vendor");
    expect(half.found).toEqual(["vendor", "contracts"]);
    expect(half.notFound).toEqual(["aerospace", "welding"]);
    expect(half.status).toBe("met");
    const under = byText(fit("Requirements\n- Vendor audits for aerospace welding"), "Vendor");
    expect(under.found).toEqual(["vendor"]);
    expect(under.status).toBe("missing");
  });

  it("shows two words as one phrase only when they sit side by side in the CV too", () => {
    const analysis = fit(
      "Requirements\n- Supply planning for stores\n- Planning supply for stores",
    );
    expect(byText(analysis, "Supply planning").found).toEqual(["supply planning", "stores"]);
    expect(byText(analysis, "Planning supply").found).toEqual(["planning", "supply", "stores"]);
  });

  it("says when the job description had no clear requirements section", () => {
    expect(fit(JOB).hadSections).toBe(true);
    expect(fit("You must have run store operations.").hadSections).toBe(false);
  });
});

describe("verdictFor", () => {
  it.each([
    [100, 0, "Apply now"],
    [80, 0, "Apply now"],
    [79, 0, "Apply after one fix"],
    [80, 1, "Apply after one fix"],
    [100, 1, "Apply after one fix"],
    [65, 1, "Apply after one fix"],
    [65, 0, "Apply after one fix"],
    [64, 1, "Stretch"],
    [64, 0, "Stretch"],
    [90, 2, "Stretch"],
    [50, 2, "Stretch"],
    [49, 2, "Not this one"],
    [49, 0, "Not this one"],
    [90, 3, "Not this one"],
    [0, 5, "Not this one"],
  ] as const)("a score of %i with %i must-haves missing is %j", (score, missing, verdict) => {
    expect(verdictFor(score, missing)).toBe(verdict);
  });
});

describe("fitOutcome", () => {
  /** A made-up analysis with the given must-haves and nice-to-haves. */
  const analysis = (
    must: RequirementResult["status"][],
    nice: RequirementResult["status"][] = [],
  ): FitAnalysis => ({
    hadSections: true,
    experience: { months: 120, complete: true },
    requirements: [
      ...must.map((status, i) => ({ kind: "must" as const, status, i })),
      ...nice.map((status, i) => ({ kind: "nice" as const, status, i })),
    ].map(({ kind, status, i }) => ({
      id: `${kind}-${i}`,
      text: `${kind} requirement ${i + 1}`,
      kind,
      source: kind === "must" ? ("requirements" as const) : ("preferred" as const),
      found: [],
      notFound: [],
      years: null,
      status,
    })),
  });
  const none: Record<string, Override> = {};

  it("weighs must-haves 70% and nice-to-haves 30%", () => {
    // 3 of 4 must-haves and 1 of 2 nice-to-haves: 52.5 + 15 = 67.5, rounded to 68
    const outcome = fitOutcome(
      analysis(["met", "met", "met", "missing"], ["met", "missing"]),
      none,
    );
    expect(outcome).toMatchObject({
      score: 68,
      mustTotal: 4,
      mustMet: 3,
      niceTotal: 2,
      niceMet: 1,
    });
    expect(outcome.mustMissing.map((r) => r.id)).toEqual(["must-3"]);
    expect(outcome.verdict).toBe("Apply after one fix");
  });

  it("makes must-haves the whole score when there are no nice-to-haves", () => {
    expect(fitOutcome(analysis(["met", "met", "met", "missing"]), none).score).toBe(75);
    expect(fitOutcome(analysis(["met", "met"]), none)).toMatchObject({
      score: 100,
      verdict: "Apply now",
    });
  });

  it("scores on nice-to-haves alone when there are no must-haves", () => {
    expect(fitOutcome(analysis([], ["met", "missing"]), none)).toMatchObject({
      score: 50,
      mustTotal: 0,
    });
  });

  it("names the must-have to close first for 'Apply after one fix'", () => {
    const outcome = fitOutcome(analysis(["met", "met", "missing", "met"]), none);
    expect(outcome.verdict).toBe("Apply after one fix");
    expect(outcome.closeFirst?.id).toBe("must-2");
    expect(outcome.message).toContain("must requirement 3");
  });

  it("never tells a strong candidate who lacks one preferred item to give up", () => {
    for (let must = 1; must <= 8; must++) {
      for (let nice = 1; nice <= 8; nice++) {
        const statuses = (n: number, missing: number) =>
          Array.from({ length: n }, (_, i) =>
            i < missing ? ("missing" as const) : ("met" as const),
          );
        const outcome = fitOutcome(analysis(statuses(must, 0), statuses(nice, 1)), none);
        expect(["Apply now", "Apply after one fix"]).toContain(outcome.verdict);
        // Even with every preferred item missing, all must-haves met is never "Not this one".
        const worst = fitOutcome(analysis(statuses(must, 0), statuses(nice, nice)), none);
        expect(worst.verdict).toBe("Apply after one fix");
        expect(worst.closeFirst?.kind).toBe("nice");
      }
    }
  });

  it("gives Stretch for two missing must-haves and Not this one for three", () => {
    expect(fitOutcome(analysis(["met", "met", "met", "missing", "missing"]), none).verdict).toBe(
      "Stretch",
    );
    expect(
      fitOutcome(analysis(["met", "met", "met", "missing", "missing", "missing"]), none).verdict,
    ).toBe("Not this one");
  });

  it("lets the person say 'I have this', which counts the must-have as met at once", () => {
    const base = analysis(["met", "met", "missing", "missing", "missing"]);
    expect(fitOutcome(base, none)).toMatchObject({
      verdict: "Not this one",
      score: 40,
      mustMet: 2,
    });
    const one = fitOutcome(base, { "must-2": "have" });
    expect(one).toMatchObject({ verdict: "Stretch", score: 60, mustMet: 3 });
    const all = fitOutcome(base, { "must-2": "have", "must-3": "have", "must-4": "have" });
    expect(all).toMatchObject({ verdict: "Apply now", score: 100, mustMet: 5 });
    expect(all.mustMissing).toEqual([]);
  });

  it("lets the person say 'Doesn't apply', which takes the must-have out of the count", () => {
    const base = analysis(["met", "met", "met", "missing"]);
    expect(fitOutcome(base, none)).toMatchObject({
      verdict: "Apply after one fix",
      score: 75,
      mustTotal: 4,
    });
    expect(fitOutcome(base, { "must-3": "na" })).toMatchObject({
      verdict: "Apply now",
      score: 100,
      mustTotal: 3,
      mustMet: 3,
    });
  });

  it("counts an unknown must-have as not met, but not as missing", () => {
    const outcome = fitOutcome(analysis(["met", "met", "met", "unknown"]), none);
    expect(outcome).toMatchObject({
      score: 75,
      mustMet: 3,
      mustUnknown: 1,
      verdict: "Apply after one fix",
    });
    expect(outcome.mustMissing).toEqual([]);
    expect(outcome.closeFirst?.id).toBe("must-3");
    expect(
      fitOutcome(analysis(["met", "met", "met", "unknown"]), { "must-3": "have" }).verdict,
    ).toBe("Apply now");
  });

  it("gives no verdict when there is nothing to check", () => {
    const empty = fitOutcome(analysis([]), none);
    expect(empty.verdict).toBeNull();
    expect(empty.score).toBeNull();
    const allSetAside = fitOutcome(analysis(["missing"]), { "must-0": "na" });
    expect(allSetAside.verdict).toBeNull();
  });

  it("works end to end on the made-up job and CV", () => {
    const real = analyseFit(JOB, parseCv(CV), CV, NOW);
    const outcome = fitOutcome(real, none);
    // Must-haves: years + retail (met), people management (met), stakeholders (met), MBA via PGDM (met), Salesforce (missing).
    expect(outcome.mustTotal).toBe(5);
    expect(outcome.mustMet).toBe(4);
    expect(outcome.mustMissing.map((r) => r.text)).toEqual([
      "Experience with Salesforce dashboards",
    ]);
    // Nice-to-haves: 2 responsibilities + Six Sigma + SAP.
    expect(outcome.niceTotal).toBe(4);
    expect(outcome.score).toBe(Math.round(70 * (4 / 5) + 30 * (outcome.niceMet / 4)));
    expect(outcome.verdict).toBe("Apply after one fix");
    expect(outcome.closeFirst?.text).toBe("Experience with Salesforce dashboards");
    expect(fitOutcome(real, { [outcome.closeFirst?.id ?? ""]: "have" }).mustMet).toBe(5);
  });
});

describe("a line that only shares everyday words", () => {
  const NOW = new Date(2026, 11, 25);
  const text = (point: string) =>
    `Asha Verma\nExperience\nProject Manager, Lakeside Foods\nJan 2018 - Present\n- ${point}\n- Cut costs by 14%`;
  const check = (point: string, line: string) => {
    const job = `Project Manager\nRequirements\n- ${line}\n- Must know Excel`;
    const cv = text(point);
    const fit = analyseFit(job, parseCv(cv), cv, NOW);
    return { asked: fit.requirements[0], keywords: matchKeywords(job, fit, cv).keywords, fit };
  };

  it("is not met: managing a project does not show managing project budgets", () => {
    const { asked, fit } = check(
      "Managed a project to open 12 stores",
      "Must have experience managing project budgets",
    );
    expect(asked?.status).toBe("missing");
    expect(fitOutcome(fit, {}).mustMet).toBe(0);
  });

  it("is not turned down when one of several choices is fully shown", () => {
    const line = "Manage projects or recruit nurses or train staff";
    const { asked, keywords } = check("Managed projects", line);
    expect(asked?.status).toBe("met");
    expect(asked?.partly).toBeUndefined();
    expect(keywords.map((k) => k.text)).not.toContain("train staff");
    expect(check("Managed projects", line.replace("Manage", "Audit")).asked?.status).toBe(
      "missing",
    );
  });

  it("is met in part when one whole part of it is shown", () => {
    const { asked, keywords } = check("Managed projects", "Manage projects and recruit nurses");
    expect(asked).toMatchObject({ status: "met", partly: ["recruit nurses"] });
    expect(keywords.find((k) => k.text === "recruit nurses")?.status).toBe("missing");
  });

  it("is not turned down over a preference", () => {
    const cv = "Managed projects for 3 clients";
    expect(check(cv, "Manage projects, preferably in healthcare").asked?.status).toBe("met");
    expect(check(cv, "Manage project budgets, preferably in healthcare").asked?.status).toBe(
      "missing",
    );
  });

  it("is met once the CV names it", () => {
    const { asked, keywords } = check(
      "Managed project budgets of 2 crore",
      "Must have experience managing project budgets",
    );
    expect(asked?.status).toBe("met");
    expect(asked?.partly).toBeUndefined();
    expect(keywords.find((k) => k.text === "project budgets")?.status).toBe("same");
  });

  it("is met in part when one of two named skills is shown, and the keywords say the same", () => {
    const { asked, keywords } = check("Excel for weekly reports", "Excel and Python");
    expect(asked).toMatchObject({ status: "met", partly: ["Python"] });
    expect(keywords.find((k) => k.text === "Python")?.status).toBe("missing");
  });

  it("is met in full when either skill, or either degree, is enough", () => {
    expect(check("Excel for weekly reports", "Excel or Python").asked?.partly).toBeUndefined();
    const degree = check("MBA, Example University", "Bachelor's degree or MBA").asked;
    expect(degree?.status).toBe("met");
    expect(degree?.partly).toBeUndefined();
  });

  it("is met in part when one of two things is shown, and the keywords say the same", () => {
    const { asked, keywords } = check(
      "Managed a project to open 12 stores",
      "Strong project management and budget control",
    );
    expect(asked).toMatchObject({ status: "met", partly: ["budget control"] });
    expect(keywords.find((k) => k.text === "budget control")).toMatchObject({
      status: "missing",
      inPart: true,
    });
  });

  it("is not in part when another line asks for it alone, in other words", () => {
    const { fit, keywords } = check(
      "Managed projects for 3 clients",
      "Strong project management and budget control\n- Budget controls",
    );
    expect(fit.requirements.slice(0, 2).map((r) => r.status)).toEqual(["met", "missing"]);
    const keyword = keywords.find((k) => k.text === "budget control");
    expect(keyword?.status).toBe("missing");
    expect(keyword?.inPart).toBeUndefined();
  });

  it("never calls a whole must-have missing in one place and met in the other", () => {
    for (const { job, cv } of [...MESSY]) {
      const fit = analyseFit(job, parseCv(cv), cv, NOW);
      for (const k of matchKeywords(job, fit, cv).keywords) {
        if (k.status !== "missing" || k.kind !== "must" || k.inPart || k.oneOf) continue;
        const asking = fit.requirements.filter(
          (r) => r.kind === "must" && r.text.toLowerCase().includes(k.text.toLowerCase()),
        );
        expect([k.text, asking.some((r) => r.status !== "met")]).toEqual([k.text, true]);
      }
    }
  });
});
