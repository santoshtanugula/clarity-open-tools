import { describe, expect, it } from "vitest";

import {
  CvReadError,
  MAX_FILE_BYTES,
  READ_MESSAGES,
  groupIntoLines,
  hasReadableText,
  htmlToText,
  readCvFile,
  sniffFileKind,
  type PositionedText,
} from "./read-file";

const bytes = (...values: number[]) => new Uint8Array(values);
const ascii = (text: string) => new Uint8Array(Array.from(text, (ch) => ch.charCodeAt(0)));

/** One piece of text as a PDF reader reports it: left edge, baseline, width and font height. */
const item = (str: string, x: number, y: number, width = str.length * 5, height = 10) =>
  ({ str, x, y, width, height }) satisfies PositionedText;

describe("sniffFileKind", () => {
  it("knows a PDF from its first bytes, whatever the file is called", () => {
    expect(sniffFileKind(ascii("%PDF-1.7\n"), "cv.docx")).toBe("pdf");
    expect(sniffFileKind(ascii("%PDF-1.4"), "")).toBe("pdf");
  });

  it("accepts a PDF whose marker comes after a few stray bytes", () => {
    expect(sniffFileKind(ascii("\n\n  %PDF-1.5"), "cv.pdf")).toBe("pdf");
  });

  it("knows a .docx (a zip file) from its first bytes", () => {
    expect(sniffFileKind(bytes(0x50, 0x4b, 0x03, 0x04, 0x14, 0x00), "cv.pdf")).toBe("docx");
  });

  it("knows an old Word .doc from its first bytes", () => {
    const oldWord = bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
    expect(sniffFileKind(oldWord, "cv.docx")).toBe("doc");
  });

  it("falls back to the name only to spot an old .doc", () => {
    expect(sniffFileKind(ascii("hello there"), "Meera-Iyer-CV.DOC")).toBe("doc");
  });

  it("does not trust the name when the bytes say otherwise", () => {
    expect(sniffFileKind(ascii("just some text"), "cv.pdf")).toBe("unknown");
    expect(sniffFileKind(ascii("just some text"), "cv.docx")).toBe("unknown");
    expect(sniffFileKind(bytes(), "cv.pdf")).toBe("unknown");
  });
});

describe("groupIntoLines", () => {
  it("puts pieces that share a baseline on one line, left to right", () => {
    const lines = groupIntoLines([
      item("Retail", 160, 700),
      item("Meera Iyer", 50, 720),
      item("Northwind", 100, 700),
      item("Manager,", 50, 700),
    ]);
    expect(lines).toEqual(["Meera Iyer", "Manager, Northwind Retail"]);
  });

  it("orders lines from the top of the page down", () => {
    const lines = groupIntoLines([
      item("third", 50, 100),
      item("first", 50, 300),
      item("second", 50, 200),
    ]);
    expect(lines).toEqual(["first", "second", "third"]);
  });

  it("treats a slightly raised or lowered piece as the same line", () => {
    const lines = groupIntoLines([item("•", 50, 501.5), item("Cut returns by 12%", 62, 500)]);
    expect(lines).toEqual(["• Cut returns by 12%"]);
  });

  it("keeps lines apart when they are a full line height apart", () => {
    const lines = groupIntoLines([item("Line one", 50, 500), item("Line two", 50, 488)]);
    expect(lines).toEqual(["Line one", "Line two"]);
  });

  it("does not add a space inside a word that was split into pieces", () => {
    const lines = groupIntoLines([item("North", 50, 500, 25), item("wind", 75.2, 500, 20)]);
    expect(lines).toEqual(["Northwind"]);
  });

  it("adds one space across a wide gap, such as a date pushed to the right edge", () => {
    const lines = groupIntoLines([
      item("Senior Manager", 50, 500, 70),
      item("Apr 2019 – Present", 400, 500, 90),
    ]);
    expect(lines).toEqual(["Senior Manager Apr 2019 – Present"]);
  });

  it("drops empty pieces and never returns blank lines", () => {
    const lines = groupIntoLines([item("  ", 50, 500), item("", 60, 480), item("Skills", 50, 460)]);
    expect(lines).toEqual(["Skills"]);
  });

  it("copes with pieces that report no height", () => {
    const lines = groupIntoLines([
      item("A", 50, 500, 5, 0),
      item("B", 60, 500, 5, 0),
      item("C", 50, 480, 5, 0),
    ]);
    expect(lines).toEqual(["A B", "C"]);
  });

  it("returns nothing for no pieces", () => {
    expect(groupIntoLines([])).toEqual([]);
  });
});

describe("hasReadableText", () => {
  it("says no for empty text or a few stray marks", () => {
    expect(hasReadableText("")).toBe(false);
    expect(hasReadableText("  \n \n 1 \n 2 ")).toBe(false);
    expect(hasReadableText("Page 1")).toBe(false);
  });

  it("says yes once there are real words", () => {
    expect(hasReadableText("Meera Iyer\nSenior Manager, Northwind Retail")).toBe(true);
  });
});

describe("htmlToText", () => {
  it("gives each paragraph and heading its own line", () => {
    const text = htmlToText("<h1>Meera Iyer</h1><p>Pune</p><p>meera.iyer@example.com</p>");
    expect(text.split("\n")).toEqual(["Meera Iyer", "Pune", "meera.iyer@example.com"]);
  });

  it("marks list items so bullets survive", () => {
    const text = htmlToText(
      "<p>Experience</p><ul><li>Cut returns by 12%</li><li>Led a team of 8</li></ul>",
    );
    expect(text.split("\n")).toEqual(["Experience", "• Cut returns by 12%", "• Led a team of 8"]);
  });

  it("keeps a line break inside a paragraph", () => {
    expect(htmlToText("<p>Senior Manager<br />Northwind Retail</p>").split("\n")).toEqual([
      "Senior Manager",
      "Northwind Retail",
    ]);
  });

  it("puts short table cells from one row on one line", () => {
    const text = htmlToText(
      "<table><tr><td><p>Senior Manager, Northwind Retail</p></td><td><p>Apr 2019 – Present</p></td></tr></table>",
    );
    expect(text).toBe("Senior Manager, Northwind Retail\tApr 2019 – Present");
  });

  it("reads a table cell holding several paragraphs one after another", () => {
    const text = htmlToText(
      "<table><tr><td><p>Skills</p><p>Excel</p></td><td><p>Experience</p><ul><li>Led a team of 8</li></ul></td></tr></table>",
    );
    expect(text.split("\n")).toEqual(["Skills", "Excel", "Experience", "• Led a team of 8"]);
  });

  it("returns text only, never markup or scripts", () => {
    const text = htmlToText(
      '<p>Hello <strong>there</strong></p><script>alert("x")</script><style>p{}</style>',
    );
    expect(text).toBe("Hello there");
  });
});

describe("readCvFile limits", () => {
  it("refuses a file over 5 MB before reading it", async () => {
    const big = new File([new Uint8Array(MAX_FILE_BYTES + 1)], "cv.pdf", {
      type: "application/pdf",
    });
    await expect(readCvFile(big)).rejects.toMatchObject({
      code: "too-big",
      message: READ_MESSAGES["too-big"],
    });
  });

  it("allows a file of exactly 5 MB through the size check", async () => {
    const edge = new File([new Uint8Array(MAX_FILE_BYTES)], "cv.txt");
    await expect(readCvFile(edge)).rejects.toMatchObject({ code: "unsupported" });
  });

  it("explains what to do with an old .doc file", async () => {
    const oldWord = new File(
      [bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0)],
      "cv.doc",
    );
    const error = await readCvFile(oldWord).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CvReadError);
    expect((error as CvReadError).message).toBe(
      "This is an old Word format. Save it as .docx or PDF, or paste the text.",
    );
  });

  it("says plainly when the file is neither PDF nor Word", async () => {
    const picture = new File([bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a)], "cv.pdf");
    await expect(readCvFile(picture)).rejects.toMatchObject({ code: "unsupported" });
  });

  it("says plainly when the file is empty", async () => {
    await expect(readCvFile(new File([], "cv.pdf"))).rejects.toMatchObject({ code: "damaged" });
  });

  it("uses the exact wording for a PDF with no text", () => {
    expect(READ_MESSAGES["no-text"]).toBe(
      "We could not find any text in this PDF. It may be a scan. Paste the text instead.",
    );
  });
});
