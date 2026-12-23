import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { findGutter, splitAtGutter } from "./columns";
import { DEMO_CV } from "./demo";
import { readDocxLayout } from "./docx-layout";
import { parseCv } from "./parse";
import type { PositionedText } from "./read-file";
import { robotFields, robotLines, robotNotes, type FileLayout } from "./robot";

const PLAIN: FileLayout = {
  kind: "pdf",
  robotText: "",
  picture: null,
  columns: false,
  headerText: "",
  textBoxes: 0,
  tables: 0,
  pictures: 0,
};
const column = (x: number, words: string, height = 10, count = 10): PositionedText[] =>
  Array.from({ length: count }, (_, i) => ({
    str: `${words} ${i}`,
    x,
    y: 700 - i * 20,
    width: 130,
    height: i === 0 ? height : 10,
  }));

describe("two-column pages", () => {
  it("finds the gap and reads one column after the other", () => {
    const items = [...column(40, "left"), ...column(260, "right")];
    const gutter = findGutter(items)!;
    expect(gutter.x).toBeGreaterThan(170);
    const parts = splitAtGutter(items, gutter);
    expect(parts.map((p) => p[0]?.str)).toEqual(["left 0", "right 0"]);
  });

  it("reads a sidebar second when the name tops the right-hand column", () => {
    const items = [...column(40, "left"), ...column(260, "right", 26)];
    const parts = splitAtGutter(items, findGutter(items)!);
    expect(parts.map((p) => p[0]?.str)).toEqual(["right 0", "left 0"]);
  });

  it("does not take right-hand dates, or a plain page, for a column", () => {
    const dates = column(420, "Jan 2020 – Mar 2021").map((i) => ({
      ...i,
      str: "Jan 2020 – Mar 2021",
    }));
    expect(findGutter([...column(40, "left"), ...dates])).toBeNull();
    expect(findGutter(column(40, "left", 10, 30))).toBeNull();
  });
});

describe("Word file layout", () => {
  it("counts what hiring software trips over", () => {
    const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const found = readDocxLayout(
      zipSync({
        "word/document.xml": strToU8(
          `<w:document ${w}><w:body><w:tbl><w:tr/></w:tbl><w:p><w:r><w:drawing><a:blip/></w:drawing></w:r></w:p></w:body></w:document>`,
        ),
        "word/header1.xml": strToU8(
          `<w:hdr ${w}><w:p><w:r><w:t>Rahul &amp; Co</w:t></w:r></w:p></w:hdr>`,
        ),
      }),
    );
    expect(found.tables).toBe(1);
    expect(found.headerText).toBe("Rahul & Co");
    expect(found.textBoxes).toBe(0);
  });
});

describe("robotNotes", () => {
  const cv = parseCv(DEMO_CV);
  const bad = (layout: FileLayout | null, text = DEMO_CV) =>
    robotNotes(parseCv(text), text, layout)
      .filter((n) => !n.ok)
      .map((n) => n.id);

  it("finds nothing wrong with a plain CV", () => {
    expect(bad(PLAIN)).toEqual([]);
    expect(bad(null)).toEqual([]);
  });

  it("only speaks about layout when there was a file", () => {
    expect(robotNotes(cv, DEMO_CV, null).map((n) => n.id)).not.toContain("columns");
  });

  it("reports columns, headers, tables, boxes and pictures", () => {
    expect(bad({ ...PLAIN, columns: true })).toEqual(["columns"]);
    expect(
      bad({ ...PLAIN, kind: "docx", headerText: "x", tables: 1, textBoxes: 2, pictures: 1 }),
    ).toEqual(["header", "boxes", "tables", "pictures"]);
  });

  it("reports an unusual heading and symbols from an icon font", () => {
    expect(bad(null, DEMO_CV.replace(/EXPERIENCE/i, "MY JOURNEY"))).toEqual(["heading"]);
    expect(bad(null, `${DEMO_CV}\n\uf0e0 mail`)).toEqual(["symbols"]);
  });
});

it("fills in the form, and leaves blank what it did not find", () => {
  const fields = robotFields(parseCv("Kavya Raman\nkavya@example.com"));
  const get = (label: string) => fields.find((f) => f.label === label)?.values;
  expect(get("Email")).toEqual(["kavya@example.com"]);
  expect(get("Phone")).toEqual([]);
  expect(get("Jobs")).toEqual([]);
});

it("marks only the lines that mix two columns", () => {
  expect(robotLines("SQL Cut costs\nPune", "SQL\nCut costs\nPune")).toEqual([
    { text: "SQL Cut costs", mixed: true },
    { text: "Pune", mixed: false },
  ]);
});
