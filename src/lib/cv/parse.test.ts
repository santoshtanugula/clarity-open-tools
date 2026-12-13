import { describe, expect, it } from "vitest";

import { findDateRange, headingKind, monthIndex, parseCv, stripBullet } from "./parse";

// Every person, firm, phone number and address below is made up.
const SAMPLE = `Meera Iyer
Pune, Maharashtra
meera.iyer@example.com | +91 98765 43210 | linkedin.com/in/meera-iyer-example

PROFESSIONAL SUMMARY
Operations leader with 13 years in retail and consumer goods. I run store operations and supply planning for
large regions, and I am looking for a head of operations role in a growing retail firm.

WORK EXPERIENCE
Senior Manager, Regional Operations Apr 2019 – Present
Northwind Retail, Pune
• Led a team of 8 area managers across 40 stores, cutting stock-outs from 12% to 5% in one year.
• Negotiated new transport contracts for the west region, saving ₹1.2 crore a year.
• Responsible for weekly reporting and stakeholder updates.
Operations Manager Jun 2014 – Mar 2019
Contoso Foods, Mumbai
• Ran supply planning for 3 plants and 120 distributors.
• Reduced delivery delays by 22% by redesigning the dispatch schedule for the
Mumbai depot.

EDUCATION
MBA, Operations, Lakeside Institute of Management, 2011
B.Tech, Mechanical Engineering, Riverbend College of Engineering, 2009

SKILLS
Store operations, supply planning, vendor management, Excel, SAP

CERTIFICATIONS
Six Sigma Green Belt, 2016`;

describe("contact details", () => {
  it("finds email, phone, LinkedIn link and city near the top", () => {
    const { contact } = parseCv(SAMPLE);
    expect(contact.email).toBe("meera.iyer@example.com");
    expect(contact.phone).toBe("+91 98765 43210");
    expect(contact.linkedin).toBe("linkedin.com/in/meera-iyer-example");
    expect(contact.city).toBe("Pune");
  });

  it("leaves out what is not there instead of guessing", () => {
    const { contact } = parseCv(
      "Arjun Rao\nSales lead\n\nEXPERIENCE\nSales Lead, Northwind Retail 2019 - 2022",
    );
    expect(contact.email).toBeUndefined();
    expect(contact.phone).toBeUndefined();
    expect(contact.linkedin).toBeUndefined();
    expect(contact.city).toBeUndefined();
    expect(contact.linkedinMentioned).toBe(false);
  });

  it.each([
    ["98765 43210", "98765 43210"],
    ["Mobile: 9876543210", "9876543210"],
    ["Phone +91-98765-43210 (India)", "+91-98765-43210"],
    ["(+91) 98765 43210", "(+91) 98765 43210"],
    ["Tel: 022 5550 0142", "022 5550 0142"],
  ])("reads the phone number in %s", (line, phone) => {
    expect(parseCv(`Arjun Rao\n${line}\n`).contact.phone).toBe(phone);
  });

  it("does not mistake years, a PIN code or a short number for a phone", () => {
    const cv = parseCv("Arjun Rao\nPune 411001\n2015 - 2019 and 2019 - 2022\nEmployee no. 12345\n");
    expect(cv.contact.phone).toBeUndefined();
  });

  it("notes when LinkedIn is named but no link is written out", () => {
    const { contact } = parseCv("Arjun Rao\narjun.rao@example.com | LinkedIn | 98765 43210\n");
    expect(contact.linkedin).toBeUndefined();
    expect(contact.linkedinMentioned).toBe(true);
  });

  it("reads a full LinkedIn address with https and www", () => {
    const { contact } = parseCv("Arjun Rao\nhttps://www.linkedin.com/in/arjun-rao-example/\n");
    expect(contact.linkedin).toBe("https://www.linkedin.com/in/arjun-rao-example/");
  });

  it("reads a city given after a label", () => {
    expect(parseCv("Arjun Rao\nLocation: Rajkot\n").contact.city).toBe("Rajkot");
    expect(parseCv("Arjun Rao\nBhilai, India\n").contact.city).toBe("Bhilai");
  });

  it("does not take a city from further down the CV", () => {
    const cv = parseCv(
      "Arjun Rao\narjun.rao@example.com\n\nEXPERIENCE\nSales Lead, Northwind Retail, Mumbai 2019 - 2022",
    );
    expect(cv.contact.city).toBeUndefined();
  });

  it("finds an email or LinkedIn link that sits at the very end", () => {
    const cv = parseCv(
      `${SAMPLE.replace("meera.iyer@example.com | ", "")}\n\nContact: meera.iyer@example.com`,
    );
    expect(cv.contact.email).toBe("meera.iyer@example.com");
  });
});

describe("headingKind", () => {
  it.each([
    ["SUMMARY", "summary"],
    ["Professional Summary", "summary"],
    ["Profile:", "summary"],
    ["Career Objective", "summary"],
    ["EXPERIENCE", "experience"],
    ["Work Experience", "experience"],
    ["WORK HISTORY", "experience"],
    ["Employment History:", "experience"],
    ["Professional Experience", "experience"],
    ["E X P E R I E N C E", "experience"],
    ["Education", "education"],
    ["ACADEMIC QUALIFICATIONS", "education"],
    ["Skills", "skills"],
    ["Key Skills:", "skills"],
    ["CORE COMPETENCIES", "skills"],
    ["Projects", "projects"],
    ["Key Projects", "projects"],
    ["Certifications", "certifications"],
    ["Licenses & Certifications", "certifications"],
    ["Awards", "awards"],
    ["AWARDS AND RECOGNITION", "awards"],
    ["— Work Experience —", "experience"],
    ["Languages", "other"],
  ])("reads %s as a %s heading", (line, kind) => {
    expect(headingKind(line)).toBe(kind);
  });

  it.each([
    "Experience in retail and consumer goods for 13 years.",
    "skills",
    "Senior Manager, Northwind Retail",
    "• Education",
    "Led education programmes for 40 schools",
    "",
  ])("does not read %j as a heading", (line) => {
    expect(headingKind(line)).toBeNull();
  });
});

describe("sections and summary", () => {
  it("splits the CV into sections by heading", () => {
    const cv = parseCv(SAMPLE);
    expect(cv.sections.map((s) => s.kind)).toEqual([
      "summary",
      "experience",
      "education",
      "skills",
      "certifications",
    ]);
    expect(cv.sections[2]?.lines).toHaveLength(2);
    expect(cv.sections[3]?.heading).toBe("SKILLS");
    expect(cv.hasSummary).toBe(true);
    expect(cv.experienceHeadingFound).toBe(true);
  });

  it("reads a heading that shares its line with the content", () => {
    const cv = parseCv(
      "Arjun Rao\n\nSkills: Excel, SAP, vendor management\nEducation: MBA, Lakeside Institute, 2011\n",
    );
    expect(cv.sections.map((s) => s.kind)).toEqual(["skills", "education"]);
    expect(cv.sections[0]?.lines).toEqual(["Excel, SAP, vendor management"]);
  });

  it("says there is no summary when there is none", () => {
    const cv = parseCv(
      "Arjun Rao\narjun.rao@example.com\n\nEXPERIENCE\nSales Lead, Northwind Retail 2019 - 2022\n• Grew sales by 12%",
    );
    expect(cv.hasSummary).toBe(false);
  });

  it("counts an opening paragraph without a heading as a summary", () => {
    const cv = parseCv(
      "Arjun Rao\narjun.rao@example.com\nSales leader with ten years in consumer goods, now looking for a regional head role where I can build a larger team.\n\nEXPERIENCE\nSales Lead, Northwind Retail 2019 - 2022\n• Grew sales by 12%",
    );
    expect(cv.hasSummary).toBe(true);
  });

  it("does not count an empty summary heading", () => {
    const cv = parseCv(
      "Arjun Rao\n\nSUMMARY\n\nEXPERIENCE\nSales Lead, Northwind Retail 2019 - 2022\n• Grew sales by 12%",
    );
    expect(cv.hasSummary).toBe(false);
  });
});

describe("findDateRange", () => {
  it.each([
    ["Apr 2019 - Mar 2022", "Apr 2019", "Mar 2022"],
    ["April 2019 – Present", "April 2019", "Present"],
    ["04/2019 - 03/2022", "04/2019", "03/2022"],
    ["2019-04 to 2022-03", "2019-04", "2022-03"],
    ["2019 - 2022", "2019", "2022"],
    ["2019-2022", "2019", "2022"],
    ["Jun 2014 — Current", "Jun 2014", "Current"],
    ["Jan 2020 - Till date", "Jan 2020", "Till date"],
    ["Jan 2020 to date", "Jan 2020", "date"],
    ["Jan 2020 – To Date", "Jan 2020", "To Date"],
    ["Sept 2018 - Now", "Sept 2018", "Now"],
    ["March 2021 until Ongoing", "March 2021", "Ongoing"],
    ["Apr'19 - Mar'22", "Apr'19", "Mar'22"],
    ["Apr. 2019 – Mar. 2022", "Apr. 2019", "Mar. 2022"],
    ["01/04/2019 - 31/03/2022", "01/04/2019", "31/03/2022"],
    ["Senior Manager, Northwind Retail (Apr 2019 – Present)", "Apr 2019", "Present"],
  ])("reads %s", (line, start, end) => {
    const range = findDateRange(line);
    expect(range?.start).toBe(start);
    expect(range?.end).toBe(end);
  });

  it.each([
    "Six Sigma Green Belt, 2016",
    "Grew sales by 2019%",
    "Summary 2019",
    "Call 98765 43210",
    "Room 2019-2022A",
    "",
  ])("finds no range in %j", (line) => {
    expect(findDateRange(line)).toBeNull();
  });
});

describe("monthIndex", () => {
  const now = new Date(2026, 11, 13);
  it("reads the month and year from each way of writing a date", () => {
    const april2019 = 2019 * 12 + 3;
    expect(monthIndex("Apr 2019", now)).toBe(april2019);
    expect(monthIndex("April 2019", now)).toBe(april2019);
    expect(monthIndex("04/2019", now)).toBe(april2019);
    expect(monthIndex("2019-04", now)).toBe(april2019);
    expect(monthIndex("Apr'19", now)).toBe(april2019);
    expect(monthIndex("01/04/2019", now)).toBe(april2019);
    expect(monthIndex("Sept 1998", now)).toBe(1998 * 12 + 8);
  });

  it("reads a bare year as January for a start and December for an end", () => {
    expect(monthIndex("2019", now, "start")).toBe(2019 * 12);
    expect(monthIndex("2019", now, "end")).toBe(2019 * 12 + 11);
  });

  it("reads every word for 'still here' as this month", () => {
    for (const word of ["Present", "current", "Till date", "To date", "date", "Now", "Ongoing"]) {
      expect(monthIndex(word, now)).toBe(2026 * 12 + 11);
    }
  });

  it("returns null when the date cannot be read", () => {
    expect(monthIndex("", now)).toBeNull();
    expect(monthIndex("last summer", now)).toBeNull();
    expect(monthIndex(undefined, now)).toBeNull();
  });
});

describe("roles", () => {
  it("reads each role with its heading, dates as written and bullets", () => {
    const { roles } = parseCv(SAMPLE);
    expect(roles).toHaveLength(2);
    expect(roles[0]).toMatchObject({
      heading: "Senior Manager, Regional Operations, Northwind Retail, Pune",
      startDate: "Apr 2019",
      endDate: "Present",
    });
    expect(roles[0]?.bullets).toHaveLength(3);
    expect(roles[1]?.heading).toBe("Operations Manager, Contoso Foods, Mumbai");
    expect(roles[1]?.startDate).toBe("Jun 2014");
    expect(roles[1]?.endDate).toBe("Mar 2019");
  });

  it("joins a wrapped line back onto its bullet", () => {
    const { roles } = parseCv(SAMPLE);
    expect(roles[1]?.bullets[1]).toBe(
      "Reduced delivery delays by 22% by redesigning the dispatch schedule for the Mumbai depot.",
    );
  });

  it("lists every bullet in one flat list of achievement lines", () => {
    const { achievements } = parseCv(SAMPLE);
    expect(achievements).toHaveLength(5);
    expect(achievements[0]).toBe(
      "Led a team of 8 area managers across 40 stores, cutting stock-outs from 12% to 5% in one year.",
    );
  });

  it("reads a company line that sits above the title and dates", () => {
    const { roles } = parseCv(`EXPERIENCE
Northwind Retail, Pune
Senior Manager    Apr 2019 – Present
- Led a team of 8 area managers
- Cut stock-outs from 12% to 5%
Contoso Foods, Mumbai
Operations Manager    Jun 2014 – Mar 2019
- Ran supply planning for 3 plants`);
    expect(roles.map((r) => r.heading)).toEqual([
      "Northwind Retail, Pune, Senior Manager",
      "Contoso Foods, Mumbai, Operations Manager",
    ]);
    expect(roles[0]?.bullets).toEqual([
      "Led a team of 8 area managers",
      "Cut stock-outs from 12% to 5%",
    ]);
    expect(roles[1]?.bullets).toEqual(["Ran supply planning for 3 plants"]);
  });

  it("reads dates on their own line under the title and company", () => {
    const { roles } = parseCv(`Work History
Senior Manager
Northwind Retail | Pune
04/2019 - Present
* Led a team of 8 area managers
Operations Manager
Contoso Foods | Mumbai
06/2014 - 03/2019
* Ran supply planning for 3 plants`);
    expect(roles).toHaveLength(2);
    expect(roles[0]).toMatchObject({ startDate: "04/2019", endDate: "Present" });
    expect(roles[0]?.heading).toBe("Senior Manager, Northwind Retail | Pune");
    expect(roles[1]?.heading).toBe("Operations Manager, Contoso Foods | Mumbai");
    expect(roles[1]?.bullets).toEqual(["Ran supply planning for 3 plants"]);
  });

  it("reads dates that come before the title", () => {
    const { roles } = parseCv(`EMPLOYMENT
2019 - 2022: Senior Manager, Northwind Retail
1. Led a team of 8 area managers
2. Cut stock-outs from 12% to 5%
2014 - 2019: Operations Manager, Contoso Foods
1. Ran supply planning for 3 plants`);
    expect(roles.map((r) => [r.heading, r.startDate, r.endDate])).toEqual([
      ["Senior Manager, Northwind Retail", "2019", "2022"],
      ["Operations Manager, Contoso Foods", "2014", "2019"],
    ]);
    expect(roles[0]?.bullets).toEqual([
      "Led a team of 8 area managers",
      "Cut stock-outs from 12% to 5%",
    ]);
  });

  it("treats sentence lines as bullets when a role has no bullet marks", () => {
    const { roles, achievements } = parseCv(`EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
Led a team of 8 area managers across 40 stores.
Negotiated new transport contracts for the west region,
saving a large amount each year.
Key Responsibilities:
Managed weekly reporting for the regional head.
Operations Manager, Contoso Foods    Jun 2014 – Mar 2019
Ran supply planning for 3 plants and 120 distributors.`);
    expect(roles[0]?.bullets).toEqual([
      "Led a team of 8 area managers across 40 stores.",
      "Negotiated new transport contracts for the west region, saving a large amount each year.",
      "Managed weekly reporting for the regional head.",
    ]);
    expect(roles[1]?.bullets).toEqual(["Ran supply planning for 3 plants and 120 distributors."]);
    expect(achievements).toHaveLength(4);
  });

  it.each(["•", "-", "*", "·", "▪", "–", "◦", "1.", "2)", "➢", "\uF0B7"])(
    "accepts %s as a bullet mark",
    (mark) => {
      const { roles } = parseCv(
        `EXPERIENCE\nSales Lead, Northwind Retail 2019 - 2022\n${mark} Grew sales by 12% in two years`,
      );
      expect(roles[0]?.bullets).toEqual(["Grew sales by 12% in two years"]);
    },
  );

  it("joins a bullet mark that sits on a line of its own to the text after it", () => {
    const { roles } = parseCv(
      "EXPERIENCE\nSales Lead, Northwind Retail 2019 - 2022\n•\nGrew sales by 12% in two years\n•\nHired 6 sales officers",
    );
    expect(roles[0]?.bullets).toEqual(["Grew sales by 12% in two years", "Hired 6 sales officers"]);
  });

  it("reads a dash and a space as a bullet even before a number", () => {
    expect(stripBullet("- 40 stores opened across the west")).toBe(
      "40 stores opened across the west",
    );
    expect(stripBullet("-Led a team of 8")).toBe("Led a team of 8");
    expect(stripBullet("-5% change in costs")).toBe("-5% change in costs");
  });

  it("does not treat a number such as 1.2 crore as a bullet mark", () => {
    expect(stripBullet("1.2 crore saved in a year")).toBe("1.2 crore saved in a year");
    expect(stripBullet("1. Saved 1.2 crore in a year")).toBe("Saved 1.2 crore in a year");
  });

  it("keeps a sub-heading inside a role from ending the role", () => {
    const { roles } = parseCv(`EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
Key Achievements:
• Led a team of 8 area managers
• Cut stock-outs from 12% to 5%
Operations Manager, Contoso Foods    Jun 2014 – Mar 2019
Responsibilities
• Ran supply planning for 3 plants`);
    expect(roles).toHaveLength(2);
    expect(roles[0]?.bullets).toHaveLength(2);
    expect(roles[1]?.bullets).toEqual(["Ran supply planning for 3 plants"]);
  });

  it("does not glue a label line such as 'Client: …' onto the bullet above", () => {
    const { roles } = parseCv(`EXPERIENCE
Consultant, Northwind Retail    Apr 2019 – Present
• Built a store audit checklist used by 40 stores
Client: Contoso Foods
• Trained 25 new supervisors`);
    expect(roles[0]?.bullets).toEqual([
      "Built a store audit checklist used by 40 stores",
      "Trained 25 new supervisors",
    ]);
  });

  it("leaves the dates empty when a role has none it can read", () => {
    const { roles } = parseCv(`EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
• Led a team of 8 area managers`);
    expect(roles[0]?.startDate).toBe("Apr 2019");
    const undated = parseCv(`EXPERIENCE
Senior Manager, Northwind Retail
• Led a team of 8 area managers
• Cut stock-outs from 12% to 5%`);
    expect(undated.roles).toEqual([
      {
        heading: "Senior Manager, Northwind Retail",
        startDate: undefined,
        endDate: undefined,
        bullets: ["Led a team of 8 area managers", "Cut stock-outs from 12% to 5%"],
      },
    ]);
  });

  it("does not call a plain sub-heading inside a role a role of its own", () => {
    const { roles } = parseCv(`EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
• Led a team of 8 area managers
Supply Planning
• Ran supply planning for 3 plants`);
    expect(roles).toHaveLength(1);
    expect(roles[0]?.bullets).toHaveLength(2);
  });

  it("keeps bullets that sit under no role at all", () => {
    const cv = parseCv(
      "EXPERIENCE\n• Led a team of 8 area managers\n• Cut stock-outs from 12% to 5%",
    );
    expect(cv.roles).toEqual([]);
    expect(cv.achievements).toEqual([
      "Led a team of 8 area managers",
      "Cut stock-outs from 12% to 5%",
    ]);
  });

  it("does not glue the next role's company line onto the bullet above it", () => {
    const { roles } = parseCv(`EXPERIENCE
Northwind Retail, Pune
Senior Manager    Apr 2019 – Present
• Led a team of 8 area managers and
their 40 stores
Contoso Foods, Mumbai
Operations Manager    Jun 2014 – Mar 2019
• Ran supply planning for 3 plants`);
    expect(roles[0]?.bullets).toEqual(["Led a team of 8 area managers and their 40 stores"]);
    expect(roles[1]?.heading).toBe("Contoso Foods, Mumbai, Operations Manager");
  });

  it("folds a company line that only spans its roles into the roles under it", () => {
    const { roles } = parseCv(`EXPERIENCE
Northwind Retail    2014 – Present
Senior Manager    Apr 2019 – Present
• Led a team of 8 area managers
Manager    Jun 2014 – Mar 2019
• Ran supply planning for 3 plants`);
    expect(roles.map((r) => r.heading)).toEqual(["Senior Manager", "Manager"]);
  });

  it("does not take a sentence with years in it for a role", () => {
    const { roles } = parseCv(`EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
Grew like-for-like sales every year from 2019 to 2022 across 40 stores.
Opened 6 new stores in Pune and Nashik.`);
    expect(roles).toHaveLength(1);
    expect(roles[0]?.bullets).toHaveLength(2);
  });

  it("adds bullets from a projects or key achievements section to the flat list", () => {
    const cv = parseCv(`KEY ACHIEVEMENTS
• Cut stock-outs from 12% to 5% across 40 stores

EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
• Led a team of 8 area managers

PROJECTS
• Built a distributor scorecard for the west region

SKILLS
• Excel and SAP for planning`);
    expect(cv.achievements).toEqual([
      "Led a team of 8 area managers",
      "Cut stock-outs from 12% to 5% across 40 stores",
      "Built a distributor scorecard for the west region",
    ]);
  });

  it("falls back to bullet lines when there is no experience heading at all", () => {
    const cv = parseCv(`• Led a team of 8 area managers across 40 stores
• Responsible for weekly reporting and stakeholder updates
• Negotiated new transport contracts for the west region`);
    expect(cv.experienceHeadingFound).toBe(false);
    expect(cv.roles).toEqual([]);
    expect(cv.achievements).toHaveLength(3);
  });

  it("still reads roles by their dates when the experience heading is missing", () => {
    const cv = parseCv(`Arjun Rao
arjun.rao@example.com

Sales Lead, Northwind Retail    Apr 2019 – Present
• Grew sales by 12% in two years

EDUCATION
MBA, Lakeside Institute of Management, 2011 - 2013`);
    expect(cv.experienceHeadingFound).toBe(false);
    expect(cv.roles).toHaveLength(1);
    expect(cv.roles[0]?.bullets).toEqual(["Grew sales by 12% in two years"]);
  });

  it("drops page furniture and stray one-word bullets", () => {
    const { roles } = parseCv(`EXPERIENCE
Sales Lead, Northwind Retail    2019 - 2022
• Grew sales by 12% in two years
Page 1 of 2
• Hired 6 sales officers
• Excel`);
    expect(roles[0]?.bullets).toEqual(["Grew sales by 12% in two years", "Hired 6 sales officers"]);
  });

  it("copes with Windows line endings, tabs and non-breaking spaces", () => {
    const cv = parseCv(
      "EXPERIENCE\r\nSales Lead, Northwind Retail\t2019\u00A0-\u00A02022\r\n•\tGrew sales by 12% in two years\r\n",
    );
    expect(cv.roles[0]).toMatchObject({
      heading: "Sales Lead, Northwind Retail",
      startDate: "2019",
      endDate: "2022",
    });
    expect(cv.roles[0]?.bullets).toEqual(["Grew sales by 12% in two years"]);
  });
});

describe("empty and hostile input", () => {
  it("returns an empty result for empty text", () => {
    const cv = parseCv("");
    expect(cv.roles).toEqual([]);
    expect(cv.achievements).toEqual([]);
    expect(cv.sections).toEqual([]);
    expect(cv.hasSummary).toBe(false);
  });

  it("stays fast on 100,000-character awkward strings", () => {
    const n = 100_000;
    const awkward = [
      "a".repeat(n),
      " ".repeat(n),
      "\n".repeat(n),
      "\t \t".repeat(n / 3),
      "from ".repeat(n / 5),
      "from" + " ".repeat(n) + "to",
      "2019 - ".repeat(n / 7),
      "jan ".repeat(n / 4),
      "Apr 2019 - ".repeat(n / 11),
      "@".repeat(n),
      "a@".repeat(n / 2),
      "a.b@c.".repeat(n / 6),
      "linkedin.com/in/".repeat(n / 16),
      "• ".repeat(n / 2),
      "- " + "x ".repeat(n / 2),
      "1. ".repeat(n / 3),
      "9 ".repeat(n / 2),
      "+91 ".repeat(n / 4),
      "(".repeat(n),
      "A B ".repeat(n / 4),
      "EXPERIENCE\n" + "Manager 2019 - 2022\n".repeat(n / 20),
      "EXPERIENCE\n" + "• Led a team\n".repeat(n / 13),
      "EXPERIENCE\nRole 2019 - 2022\n" + "word ".repeat(n / 5),
      "E X P E R I E N C E ".repeat(n / 20),
      "Skills: ".repeat(n / 8),
      ("x".repeat(99) + "\n").repeat(n / 100),
      "\u2019–—•".repeat(n / 4),
    ];
    for (const text of awkward) {
      const started = performance.now();
      parseCv(text);
      const took = performance.now() - started;
      expect(took, `${text.slice(0, 20)}… took ${Math.round(took)} ms`).toBeLessThan(2000);
    }
  });

  it("reads only the first part of an enormous text and says so", () => {
    const cv = parseCv(
      "EXPERIENCE\nSales Lead, Northwind Retail 2019 - 2022\n" +
        "• Grew sales by 12% in two years\n".repeat(20_000),
    );
    expect(cv.truncated).toBe(true);
    expect(parseCv(SAMPLE).truncated).toBe(false);
  });
});
