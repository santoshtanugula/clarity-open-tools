import { describe, expect, it } from "vitest";

import { findNumbers } from "@/lib/ai/guard";
import { DEMO_CV, DEMO_JOB } from "./demo";
import { buildDraft, draftToText } from "./draft";
import { aboutOf, firstLook, FOLD, headlineOf, LIMITS, linkedInProfile } from "./linkedin";
import { MESSY } from "./messy.fixtures";
import { parseCv } from "./parse";

const NOW = new Date(2026, 11, 24);
const profileOf = (cv: string, job = "") => linkedInProfile(buildDraft(parseCv(cv)), job, NOW);
const textsOf = (p: ReturnType<typeof profileOf>) => [
  ...p.headlines.map((h) => h.text),
  ...p.about,
  ...p.skills,
  ...p.jobs.map((j) => j.text),
];

describe.each([{ id: "the made-up CV", cv: DEMO_CV, job: DEMO_JOB }, ...MESSY])(
  "the profile of $id",
  ({ cv, job }) => {
    const draft = buildDraft(parseCv(cv));
    const whole = draftToText(draft);
    for (const [name, post] of [
      ["with a job", job],
      ["without a job", ""],
    ] as const) {
      const profile = linkedInProfile(draft, post, NOW);
      it(`says no number that is not on the CV, ${name}`, () => {
        const written = new Set(findNumbers(whole, { words: false }).map((n) => n.bare));
        for (const text of textsOf(profile)) {
          // Years of experience are counted from the dates.
          const said = text.replace(/\b\d+ years? of experience/g, "");
          for (const n of findNumbers(said, { words: false }))
            expect(written, text).toContain(n.bare);
        }
      });
      it(`keeps to what LinkedIn accepts and leaves private details out, ${name}`, () => {
        expect(profile.headlines.length).toBeGreaterThan(0);
        for (const h of profile.headlines)
          expect(h.text.length).toBeLessThanOrEqual(LIMITS.headline);
        expect(aboutOf(profile, {}).length).toBeLessThanOrEqual(LIMITS.about);
        for (const j of profile.jobs) expect(j.text.length).toBeLessThanOrEqual(LIMITS.job);
        const all = textsOf(profile).join("\n");
        expect(all).not.toMatch(/@\w|\b[6-9]\d{4}\s?\d{5}\b/);
        expect(all).not.toMatch(/undefined|null|\.\.|\|\s*\||\s,/);
      });
    }
  },
);

const CV = (parts: string) => `Asha Pillai
asha@example.com | +91 98000 00077 | Kochi

EXPERIENCE
${parts}

SKILLS
MS Excel, Team player, English, Tally Prime, Excel

EDUCATION
Course Institute Year
B.Com, Example College, Kochi, 2015 – 71%`;

describe("linkedInProfile", () => {
  it("credits an older job with its own result", () => {
    const p = profileOf(
      CV(`Store Manager, Contoso Retail    Jan 2021 – Present
- Manage daily operations of the store
Shift Lead, Fabrikam Foods    Jan 2017 – Dec 2020
- Cut waste from 9% to 4% in one year by changing the order times`),
    );
    expect(p.about[0]).toContain(
      "now work as a Store Manager at Contoso Retail. At Fabrikam Foods, I cut waste",
    );
  });
  it("lists each skill once, without soft skills and languages", () => {
    const p = profileOf(
      CV(
        "Clerk, Contoso Retail    Jan 2021 – Present\n- Closed the books for 3 stores every month",
      ),
    );
    expect(p.skills).toEqual(["MS Excel", "TallyPrime"]);
  });
  it("offers the studies only to someone who is starting out, without the marks", () => {
    const start = profileOf(
      CV("Intern, Contoso Retail    Jan 2026 – Jun 2026\n- Entered 40 bills a day in Tally"),
    );
    expect(start.headlines.find((h) => h.id === "study")?.text).toMatch(
      /^B\.Com, Example College, Kochi \|/,
    );
    const later = profileOf(
      CV("Clerk, Contoso Retail    Jan 2018 – Present\n- Entered 40 bills a day in Tally"),
    );
    expect(later.headlines.some((h) => h.id === "study")).toBe(false);
  });
  it("keeps a line with a phone number or an email off the profile", () => {
    const p = profileOf(
      CV(
        "Clerk, Contoso Retail    Jan 2018 – Present\n- Answered 50 calls a day on 98000 00012\n- Wrote to 30 vendors a week from desk@example.com\n- Entered 40 bills a day in Tally",
      ),
    );
    expect(p.jobs[0]?.text).toBe("• Entered 40 bills a day in Tally");
  });
});

describe("what the person chooses", () => {
  const p = profileOf(DEMO_CV, DEMO_JOB);
  it("uses the chosen headline, then their own words", () => {
    expect(headlineOf(p, {})).toBe(p.headlines[0]?.text);
    expect(headlineOf(p, { headlineId: "proof" })).toContain("11% to 4%");
    expect(headlineOf(p, { headlineId: "proof", headline: "Mine" })).toBe("Mine");
  });
  it("ends About with what they want next, and only if they say it", () => {
    expect(aboutOf(p, { next: "I want to run a larger network" })).toMatch(
      /\n\nI want to run a larger network\.$/,
    );
    expect(aboutOf(p, { next: "  " })).toBe(aboutOf(p, {}));
  });
  it("cuts the first look between two words", () => {
    const { text, more } = firstLook(aboutOf(p, {}));
    expect(more).toBe(true);
    expect(text.length).toBeLessThanOrEqual(FOLD);
    expect(aboutOf(p, {}).replace(/\s+/g, " ")).toContain(`${text} `);
    expect(firstLook("Short.")).toEqual({ text: "Short.", more: false });
  });
});
