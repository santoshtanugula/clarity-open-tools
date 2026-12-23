import { describe, expect, it } from "vitest";

import { DEMO_CV, DEMO_JOB } from "./demo";
import { buildDraft, draftToText } from "./draft";
import { firstPerson } from "./first-person";
import { jobAbout } from "./job-about";
import { JOB_POSTS, UNSEEN_POSTS } from "./job-posts.fixtures";
import {
  addPoint,
  headingParts,
  letterFacts,
  letterPage,
  letterText,
  picksOf,
  removePoint,
  swapPoint,
  writeLetter,
} from "./letter";
import { parseCv } from "./parse";
import { LAYOUTS, UNSEEN_LAYOUTS } from "./real-layouts.fixtures";

const NOW = new Date(2026, 11, 1);
const words = (text: string) =>
  text.toLowerCase().match(/[\p{L}\p{N}+#%₹.]*[\p{L}\p{N}+#%]/gu) ?? [];

describe("a CV line, said by the person", () => {
  it.each([
    ["Led a team of 24 across 6 warehouses.", "I led a team of 24 across 6 warehouses"],
    ["Successfully launched 3 stores", "I successfully launched 3 stores"],
    ["Run payroll for 3 plants.", "I run payroll for 3 plants"],
    ["Manages 12 stores in Pune.", "I manage 12 stores in Pune"],
    ["Managing 12 stores in Pune.", "I am managing 12 stores in Pune"],
    ["Responsible for weekly reports.", "I am responsible for weekly reports"],
    ["Support 450 employees.", "I support 450 employees"],
    ["Promoted to team lead in 8 months.", "I was promoted to team lead in 8 months"],
    ["Selected 9 vendors for packaging.", "I selected 9 vendors for packaging"],
    ["Selected for the leadership course.", "I was selected for the leadership course"],
    ["Hired the best engineers for 3 teams.", "I hired the best engineers for 3 teams"],
    ["Selected the best vendors for packaging.", "I selected the best vendors for packaging"],
    ["Promoted the brand in 9 cities.", "I promoted the brand in 9 cities"],
    ["Assigned to lead the Pune launch.", "I was assigned to lead the Pune launch"],
    ["Cost control: Reduced waste by 9%.", "I reduced waste by 9%"],
    ["Cut dues from Rs. 80 lakh to Rs. 22 lakh.", "I cut dues from Rs. 80 lakh to Rs. 22 lakh"],
    ["Built the billing API. Used by 40 merchants.", "I built the billing API"],
    ["I led the 2024 audit.", "I led the 2024 audit"],
  ])("%s", (line, said) => expect(firstPerson(line, true)).toBe(said));

  it.each([
    ["Run payroll for 3 plants.", "my work was to run payroll for 3 plants"],
    ["Manages 12 stores in Pune.", "my work was to manage 12 stores in Pune"],
    ["Handling claims for 9 branches.", "I was handling claims for 9 branches"],
    ["Responsible for weekly reports.", "I was responsible for weekly reports"],
  ])("does not claim a job they have left: %s", (line, said) =>
    expect(firstPerson(line, false)).toBe(said),
  );

  it.each([
    "Certified Scrum Master with 6 years",
    "Marketing and brand strategy",
    "Spend of ₹40 lakh a month",
    "Support desk and ticketing",
    "Saved [X] hours a week",
    "LED THE NATIONAL SALES TEAM",
    "Awarded contracts to 12 vendors",
    "Ranked 40 suppliers by price",
    "Selected for 3 projects in a row",
    "Tally Prime, GST and TDS",
    "Dedicated professional with a passion for people",
    "",
  ])("leaves out a line that is not something they did: %s", (line) =>
    expect(firstPerson(line, true)).toBeNull(),
  );

  // Written after the rules.
  it.each([
    ["Personally closed 14 enterprise deals.", "I personally closed 14 enterprise deals"],
    ["Co-founded a tuition centre with 60 pupils.", "I co-founded a tuition centre with 60 pupils"],
    ["Awarded Employee of the Year in 2023.", "I was awarded Employee of the Year in 2023"],
    ["Rewrote the refund policy for 5 countries.", "I rewrote the refund policy for 5 countries"],
    ["Answers 40 chats a day.", "I answer 40 chats a day"],
    ["Sourcing Specialist, North Zone", null],
    ["Advanced Excel and Power BI", null],
  ])("unseen: %s", (line, said) => expect(firstPerson(line, true)).toBe(said));
});

describe("which job, at which company", () => {
  const about = (id: string) =>
    jobAbout([...JOB_POSTS, ...UNSEEN_POSTS].find((p) => p.id === id)?.text ?? "");

  it.each([
    [
      "a job-site post with a candidate profile and key skills",
      "Area Sales Manager",
      "Contoso Retail",
    ],
    ["paragraphs under friendly headings, with a legal notice at the end", "", ""],
    ["a forwarded message", "Accounts Executive", ""],
    ["emoji for headings and bullets", "Growth Marketer", ""],
    ["one paragraph with no headings", "Staff Nurse", "The Example Hospital"],
    ["a remote role with a day in the life", "Customer Support Specialist", "Tailspin Maps"],
    ["a government style notice", "Project Officer", ""],
    ["a one-line opening with facts", "Data Analyst", ""],
  ])("%s", (id, title, company) => expect(about(id)).toEqual({ title, company }));

  // Written after the rules.
  it.each([
    [
      "Product Designer\nFabrikam Labs · Pune (Hybrid)\n\nAbout the job\nYou will design.",
      "Product Designer",
      "Fabrikam Labs",
    ],
    ["Company: Adatum Foods\nPosition: Plant Head\nLocation: Nashik", "Plant Head", "Adatum Foods"],
    [
      "At Wingtip Toys, we make puzzles.\nWe are looking for a Warehouse Supervisor to join us.",
      "Warehouse Supervisor",
      "Wingtip Toys",
    ],
    ["Backend Engineer\nFull-time, Remote\nRequirements\n- Go", "Backend Engineer", ""],
    ["Why join us\nWe are growing.\nRequirements\n- SQL", "", ""],
  ])("unseen: %s", (text, title, company) => expect(jobAbout(text)).toEqual({ title, company }));
});

describe("a job heading", () => {
  it.each([
    [
      "Senior Operations Manager, Northwind Retail",
      "Senior Operations Manager",
      "Northwind Retail",
    ],
    ["Engineering Manager at Tailspin Pay", "Engineering Manager", "Tailspin Pay"],
    [
      "Senior Staff Nurse – ICU | Example Hospital, Kochi",
      "Senior Staff Nurse – ICU",
      "Example Hospital",
    ],
    ["LITWARE STEEL, LUDHIANA, Engineer – Mechanical", "Engineer", "Litware Steel"],
    ["Freelance Content Strategist (Self-employed)", "Freelance Content Strategist", ""],
    ["Category Head, Home", "Category Head", ""],
    ["Lab Technician, Sample Diagnostics", "Lab Technician", "Sample Diagnostics"],
    ["Career Break", "", ""],
  ])("%s", (heading, title, company) => expect(headingParts(heading)).toEqual({ title, company }));
});

/** Every word the letter may use that is in neither the CV nor the job post. */
const OURS = new Set(
  words(`Dear hiring team, I would like to apply for the this role at. I have year years of experience and now
    work as a an, most recently worked as. Here is what some of what I have done that fits what you ask for:
    Also there, I am was my work was to. My background also includes and. You also ask for. I know which does the
    same kind of work. I would be glad to talk about how I can help. Thank you for your time. Kind regards,`),
);

describe("the letter", () => {
  const CVS = [
    { id: "the demo CV", text: DEMO_CV },
    ...[...LAYOUTS, ...UNSEEN_LAYOUTS].map(({ id, text }) => ({ id, text })),
  ];
  const JOBS = [DEMO_JOB, ...[...JOB_POSTS, ...UNSEEN_POSTS].map((p) => p.text)];

  it.each(CVS)("claims nothing that $id does not say", ({ text }) => {
    const draft = buildDraft(parseCv(text));
    const own = new Set(words(draftToText(draft)));
    for (const job of JOBS) {
      const facts = letterFacts(draft, job, NOW);
      const post = new Set(words(`${facts.title} ${facts.company} ${facts.near?.asked ?? ""}`));
      const years = facts.opening?.text.match(/I have (\d+) years?/)?.[1];
      for (const line of writeLetter(facts)) {
        for (const word of words(line.text)) {
          const known = own.has(word) || OURS.has(word) || post.has(word) || word === years;
          // "Manages" is said as "manage".
          expect(known || own.has(`${word}s`), `${word} in “${line.text}”`).toBe(true);
        }
        if (line.kind === "fact") expect(line.from, line.text).toBeTruthy();
        if (line.bullet) expect(draftToText(draft)).toContain(line.from);
      }
    }
  });

  const facts = letterFacts(buildDraft(parseCv(DEMO_CV)), DEMO_JOB, NOW);

  it("answers what is asked with the lines that show it", () => {
    const points = writeLetter(facts).filter((l) => l.bullet);
    expect(points.map((p) => p.answers)).toEqual([
      ["People management", "warehouse"],
      ["Vendor management", "last-mile delivery"],
      ["inventory", "stock"],
    ]);
    expect(letterText(writeLetter(facts), facts.name)).toMatchInlineSnapshot(`
      "Dear hiring team,

      I would like to apply for the Supply Chain Manager role at Contoso Fresh. I have 9 years of experience and now work as a Senior Operations Manager at Northwind Retail.

      Here is what I have done at Northwind Retail that fits what you ask for:
      • I led a team of 24 across 6 warehouses and cut order delays from 11% to 4% in one year.
      • I managed vendors for packaging and last-mile delivery.
      • I reduced inventory write-offs by ₹1.8 crore by changing how stock was counted.

      My background also includes Power BI.

      I would be glad to talk about how I can help. Thank you for your time.

      Kind regards,
      Kavya Raman"
    `);
  });

  it("says what it did not claim", () => {
    expect(facts.notClaimed).toContain("SAP");
    expect(letterText(writeLetter(facts), "")).not.toContain("SAP");
  });

  it("offers a tool of the same kind without claiming the one asked for", () => {
    const cv = buildDraft(
      parseCv(
        "Asha Rao\n\nExperience\nAccountant, Contoso    Jan 2016 – Present\n• Closed books in Tally Prime for 3 plants.",
      ),
    );
    const letter = writeLetter(letterFacts(cv, "Requirements\n- Zoho Books", NOW));
    expect(letter.find((l) => l.id === "more")?.text).toBe(
      "You also ask for Zoho Books. I know Tally Prime, which does the same kind of work.",
    );
  });

  it("takes the person's own words for who, where and why", () => {
    const text = letterText(
      writeLetter(facts, {
        to: "Asha",
        company: "Litware",
        why: "I grew up near your first store",
      }),
      facts.name,
    );
    expect(text).toMatch(
      /^Dear Asha,\n\nI would like to apply for the Supply Chain Manager role at Litware\./,
    );
    expect(text).toContain("\n\nI grew up near your first store.\n\n");
  });

  it.each([
    [
      "oldest job first",
      "Clerk, Contoso    Jan 2016 – Dec 2019\n• Filed 90 claims a day.\nManager, Litware    Jan 2020 – Present\n• Led 9 people.",
      "I have 11 years of experience and now work as a Manager at Litware.",
    ],
    [
      "a job whose dates cannot be read",
      "Clerk, Contoso    Jan 2016 – Dec 2019\n• Filed 90 claims a day.\nManager, Litware    since the merger\n• Led 9 people.",
      undefined,
    ],
  ])("says which job is the latest only from the dates: %s", (_, jobs, text) => {
    const cv = buildDraft(parseCv(`Asha Rao\n\nExperience\n${jobs}`));
    const said = letterFacts(cv, "Requirements\n- Kafka", NOW).opening?.text;
    if (text) expect(said).toBe(text);
    else expect(said ?? "").not.toMatch(/recently as a Manager|now work/);
  });

  it("swaps, adds and removes lines, and never uses one twice", () => {
    const start = picksOf(facts, {}).map((p) => p.id);
    const swapped = swapPoint(facts, {}, start[0] as string);
    expect(swapped?.picks?.slice(1)).toEqual(start.slice(1));
    expect(start).not.toContain(swapped?.picks?.[0]);
    const added = addPoint(facts, swapped ?? {});
    expect(new Set(added?.picks).size).toBe(4);
    const removed = removePoint(facts, added ?? {}, start[1] as string);
    expect(removed.picks).not.toContain(start[1]);
    expect(writeLetter(facts, { picks: [] }).some((l) => l.bullet)).toBe(false);
  });

  it("does not say “also there” after a line the person has rewritten", () => {
    const cv = buildDraft(
      parseCv(
        "Asha Rao\n\nExperience\nLead, Contoso    Jan 2020 – Present\n• Led 9 people.\n• Cut costs by 9%.\nClerk, Litware    Jan 2016 – Dec 2019\n• Filed 90 claims a day.",
      ),
    );
    const f = letterFacts(cv, "Requirements\n- Kafka", NOW);
    const [first, second] = f.points.filter((p) => p.company === "Contoso");
    const picks = [
      first?.id ?? "",
      second?.id ?? "",
      f.points.find((p) => p.company === "Litware")?.id ?? "",
    ];
    const said = (edits?: Record<string, string>) =>
      writeLetter(f, { picks, ...(edits ? { edits } : {}) }).find((l) => l.pointId === picks[1])
        ?.text;
    expect(said()).toMatch(/^Also there, I /);
    expect(said({ [`point:${picks[0]}`]: "Mine." })).toMatch(/^At Contoso, I /);
  });

  it("is a page without headings for Word and PDF, and leaves out emptied lines", () => {
    const page = letterPage(writeLetter(facts, { edits: { close: " " } }), facts);
    expect(page.sections.every((s) => s.heading === "")).toBe(true);
    expect(page.sections.flatMap((s) => s.lines).map((l) => l.text)).not.toContain("");
    expect(page.sections.find((s) => s.lines.length > 1)?.lines.map((l) => l.bullet)).toEqual([
      false,
      true,
      true,
      true,
    ]);
  });
});
