import { describe, expect, it } from "vitest";
import { buildDraft, leftOut } from "./draft";
import { findDateRange, monthIndex, parseCv } from "./parse";
import { LAYOUTS, UNSEEN_LAYOUTS } from "./real-layouts.fixtures";

describe.each([...LAYOUTS, ...UNSEEN_LAYOUTS])("a CV with $id", (layout) => {
  const cv = parseCv(layout.text);
  const draft = buildDraft(cv);

  it("gives the person, their contact details and the parts", () => {
    expect(draft.name).toBe(layout.name);
    if (layout.city) expect(cv.contact.city).toBe(layout.city);
    expect(cv.contact.email).toBeTruthy();
    expect(cv.contact.phone).toBeTruthy();
    expect(cv.sections.map((s) => s.kind)).toEqual(expect.arrayContaining(layout.sections));
  });

  it("gives every job with its dates and its lines", () => {
    expect(
      cv.roles.map((r) => ({ start: r.startDate, end: r.endDate, lines: r.bullets.length })),
    ).toEqual(layout.roles.map(({ start, end, lines }) => ({ start, end, lines })));
    layout.roles.forEach((role, i) => {
      for (const words of role.has) expect(cv.roles[i]?.heading).toContain(words);
    });
  });

  it("puts each job in the clean CV once, with its dates and lines", () => {
    const roles = draft.sections.flatMap((s) => s.roles);
    expect(roles.every((r) => r.heading)).toBe(true);
    expect(roles.filter((r) => r.lines.length).map((r) => r.dates)).toEqual(
      layout.roles.map(({ start, end }) => `${start} – ${end}`),
    );
  });

  it("loses nothing the person wrote", () => {
    expect(leftOut(layout.text, draft, cv)).toEqual([]);
  });
});

describe("dates people write", () => {
  const read = (line: string) => {
    const range = findDateRange(line);
    return range && [range.start, range.end];
  };

  it.each([
    ["Since June 2020", "June 2020", "Present"],
    ["2019 onwards", "2019", "Present"],
    ["01-Apr-2019 to 31-Mar-2021", "01-Apr-2019", "31-Mar-2021"],
    ["Apr-19 to Mar-22", "Apr-19", "Mar-22"],
    ["2016–20", "2016", "2020"],
    ["Summer 2023", "Summer 2023", "Summer 2023"],
  ])("reads %s", (line, start, end) => {
    expect(read(line)).toEqual([start, end]);
    expect(monthIndex(start)).not.toBeNull();
  });

  it.each(["Opened 2016-11 on a Tuesday", "Saved 2019–07 units", "Call 98765-43210", "May 2019"])(
    "does not see a range in %s",
    (line) => expect(read(line)).toBeNull(),
  );
});

describe("roles written as forms and sentences", () => {
  const roles = (body: string) =>
    parseCv(`Asha Rao\nasha@example.com\n\nExperience\n${body}`).roles.map((r) => r.heading);

  it("leaves a real sentence about work alone", () => {
    expect(
      roles(
        "Lead, Contoso\nJan 2016 - Present\nWorked with Adatum from May 2018 to June 2021 to rebuild billing for 4 countries.",
      ),
    ).toEqual(["Lead, Contoso"]);
  });

  it("does not take a project's role and dates for a job", () => {
    expect(
      roles("Lead, Contoso\nJan 2016 - Present\n- Ran 4 sites.\nRole: Tester\nEnvironment: Java"),
    ).toEqual(["Lead, Contoso"]);
  });
});
