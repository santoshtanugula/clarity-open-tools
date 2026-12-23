/**
 * Looks inside a Word file for the things that simple hiring software trips over: text in
 * the page header, text boxes, tables and pictures. Loaded only in the browser, on demand.
 */
import { strFromU8, unzipSync } from "fflate";

export interface DocxLayout {
  /** Words in the page header or footer, which many readers skip. */
  headerText: string;
  textBoxes: number;
  tables: number;
  pictures: number;
}

const MAX_PART_BYTES = 20 * 1024 * 1024;

const textOf = (xml: string) => {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return Array.from(doc.getElementsByTagName("w:p"))
    .map((p) =>
      Array.from(p.getElementsByTagName("*"))
        .map((el) =>
          el.tagName === "w:t" ? (el.textContent ?? "") : el.tagName === "w:tab" ? " " : "",
        )
        .join("")
        .trim(),
    )
    .filter(Boolean)
    .join("\n");
};

export function readDocxLayout(bytes: Uint8Array): DocxLayout {
  const parts = unzipSync(bytes, {
    // A huge part would only slow the page down: a CV never has one.
    filter: (f) =>
      f.originalSize <= MAX_PART_BYTES &&
      /^word\/(document|header\d*|footer\d*)\.xml$/.test(f.name),
  });
  const body = parts["word/document.xml"] ? strFromU8(parts["word/document.xml"]) : "";
  const headerText = Object.keys(parts)
    .filter((name) => /header|footer/.test(name))
    .map((name) => textOf(strFromU8(parts[name] as Uint8Array)))
    .filter((text) => /\p{L}{2}|\d{5}/u.test(text))
    .filter((text, i, all) => all.indexOf(text) === i)
    .join("\n");
  const count = (pattern: RegExp) => (body.match(pattern) ?? []).length;
  return {
    headerText,
    // Word writes each box twice, once for old versions.
    textBoxes: count(/<mc:Choice[\s\S]*?<w:txbxContent>/g) || count(/<w:txbxContent>/g),
    tables: count(/<w:tbl>/g),
    pictures: count(/<pic:pic[ >]/g),
  };
}
