/**
 * Writes the clean CV as a Word file, in the browser.
 *
 * The layout is as plain as Word gets, on purpose: one column, real headings, real bullets,
 * and no tables, boxes, columns or header, so that people and hiring software read the same.
 */
import { strToU8, zipSync } from "fflate";

import { printable, type CvDraft, type DraftLine } from "./draft";

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g; // eslint-disable-line no-control-regex
const xml = (text: string) =>
  text
    .replace(CONTROL, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const run = (text: string) => `<w:r><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
const paragraph = (style: string, body: string) =>
  `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${body}</w:p>`;

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
/** Page size (A4) and margins, in twentieths of a point. */
const PAGE = { width: 11906, height: 16838, side: 1000, top: 900 };

function documentXml(whole: CvDraft): string {
  const draft = printable(whole);
  const body: string[] = [];
  const line = (l: DraftLine) => {
    const text = l.text.trim();
    if (text) body.push(paragraph(l.bullet ? "ListBullet" : "Normal", run(text)));
  };
  if (draft.name) body.push(paragraph("Title", run(draft.name)));
  if (draft.title) body.push(paragraph("Subtitle", run(draft.title)));
  const contact = draft.contact.filter(Boolean).join("  |  ");
  if (contact) body.push(paragraph("Contact", run(contact)));
  for (const section of draft.sections) {
    if (section.heading) {
      body.push(paragraph("Heading1", run(section.heading)));
      section.lines.forEach(line);
    } else {
      // A letter: paragraphs with space between them, and nothing above them.
      section.lines.forEach((l, i) =>
        i === 0 && !l.bullet ? body.push(paragraph("BodyText", run(l.text))) : line(l),
      );
    }
    for (const role of section.roles) {
      const dates = role.dates ? `<w:r><w:tab/></w:r>${run(role.dates)}` : "";
      body.push(paragraph("Heading2", run(role.heading) + dates));
      role.lines.forEach(line);
    }
  }
  return `${HEAD}<w:document ${NS}><w:body>${body.join("")}<w:sectPr><w:pgSz w:w="${PAGE.width}" w:h="${PAGE.height}"/><w:pgMar w:top="${PAGE.top}" w:right="${PAGE.side}" w:bottom="${PAGE.top}" w:left="${PAGE.side}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
}

const style = (id: string, name: string, p: string, r: string, basedOn = "Normal") =>
  `<w:style w:type="paragraph" w:styleId="${id}"${id === "Normal" ? ' w:default="1"' : ""}><w:name w:val="${name}"/>${id === "Normal" ? "" : `<w:basedOn w:val="${basedOn}"/>`}<w:qFormat/><w:pPr>${p}</w:pPr><w:rPr>${r}</w:rPr></w:style>`;
const size = (points: number) => `<w:sz w:val="${points * 2}"/><w:szCs w:val="${points * 2}"/>`;

const STYLES = `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:lang w:val="en-IN"/></w:rPr></w:rPrDefault></w:docDefaults>${[
  style(
    "Normal",
    "Normal",
    '<w:spacing w:before="0" w:after="60" w:line="264" w:lineRule="auto"/>',
    size(10.5),
  ),
  style("Title", "Title", '<w:spacing w:after="20"/>', `<w:b/>${size(20)}`),
  style("Subtitle", "Subtitle", '<w:spacing w:after="20"/>', size(12)),
  style("Contact", "Contact", '<w:spacing w:after="80"/>', size(10)),
  style("BodyText", "Body Text", '<w:spacing w:before="160" w:after="60"/>', ""),
  style(
    "Heading1",
    "heading 1",
    '<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="888888"/></w:pBdr><w:spacing w:before="220" w:after="90"/><w:outlineLvl w:val="0"/>',
    `<w:b/>${size(12)}`,
  ),
  style(
    "Heading2",
    "heading 2",
    `<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="${PAGE.width - 2 * PAGE.side}"/></w:tabs><w:spacing w:before="120" w:after="50"/><w:outlineLvl w:val="1"/>`,
    `<w:b/>${size(10.5)}`,
  ),
  style(
    "ListBullet",
    "List Bullet",
    '<w:numPr><w:numId w:val="1"/></w:numPr><w:spacing w:after="40"/><w:ind w:left="340" w:hanging="240"/>',
    "",
  ),
].join("")}</w:styles>`;

const NUMBERING = `${HEAD}<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="340" w:hanging="240"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;

const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";
const TYPES = `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${TYPE}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${TYPE}.numbering+xml"/></Types>`;
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const RELS = `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`;
const DOC_RELS = `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/numbering" Target="numbering.xml"/></Relationships>`;

export function draftToDocx(draft: CvDraft): Uint8Array {
  return zipSync({
    "[Content_Types].xml": strToU8(TYPES),
    "_rels/.rels": strToU8(RELS),
    "word/document.xml": strToU8(documentXml(draft)),
    "word/styles.xml": strToU8(STYLES),
    "word/numbering.xml": strToU8(NUMBERING),
    "word/_rels/document.xml.rels": strToU8(DOC_RELS),
  });
}
