/**
 * Reads a CV file inside the browser and hands back plain text.
 *
 * Nothing here talks to a server. The PDF and Word readers are heavy and only
 * work in a browser, so they are loaded on demand, the first time a file of
 * that kind is picked. The small pure helpers (file type from the first bytes,
 * turning positioned PDF text into lines, the size limit) carry the tests.
 */

import { fromLinkedInFile } from "./linkedin-file";
import { findGutter, splitAtGutter } from "./columns";
import type { FileLayout } from "./robot";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** We stop reading text after this many pages. The page count still reports the full length. */
const MAX_PAGES_READ = 30;

export type FileKind = "pdf" | "docx" | "doc" | "unknown";

export type ReadErrorCode =
  "too-big" | "old-word" | "unsupported" | "no-text" | "locked" | "damaged" | "not-in-browser";

export const READ_MESSAGES: Record<ReadErrorCode, string> = {
  "too-big": "This file is larger than 5 MB. Save a smaller copy, or paste the text instead.",
  "old-word": "This is an old Word format. Save it as .docx or PDF, or paste the text.",
  unsupported: "We can only read PDF and Word (.docx) files. Paste the text instead.",
  "no-text": "We could not find any text in this PDF. It may be a scan. Paste the text instead.",
  locked: "This file is locked with a password. Remove the password, or paste the text instead.",
  damaged:
    "We could not open this file. It may be damaged. Save it again, or paste the text instead.",
  "not-in-browser": "Files can only be read in your browser. Paste the text instead.",
};

/** A problem reading the file, with a message that is safe to show as it is. */
export class CvReadError extends Error {
  readonly code: ReadErrorCode;
  constructor(code: ReadErrorCode) {
    super(READ_MESSAGES[code]);
    this.name = "CvReadError";
    this.code = code;
  }
}

export interface CvFileText {
  text: string;
  /** Page count for a PDF. Word files do not record one, so it is null. */
  pages: number | null;
  kind: "pdf" | "docx";
  /** How the file is laid out, for the robot view. */
  layout?: FileLayout;
}

const startsWith = (bytes: Uint8Array, signature: number[], at = 0) =>
  signature.every((value, i) => bytes[at + i] === value);

const PDF_MARK = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const ZIP_MARK = [0x50, 0x4b, 0x03, 0x04]; // PK.. (a .docx is a zip file)
const OLD_OFFICE_MARK = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

/**
 * Works out the file type from its first bytes. The name is used for one thing
 * only: recognising an old ".doc" so we can give the right advice.
 */
export function sniffFileKind(bytes: Uint8Array, name = ""): FileKind {
  // A PDF may carry a little junk before its marker, so look a short way in.
  const scan = Math.min(bytes.length - PDF_MARK.length, 1024);
  for (let i = 0; i <= scan; i++) {
    if (startsWith(bytes, PDF_MARK, i)) return "pdf";
  }
  if (startsWith(bytes, ZIP_MARK)) return "docx";
  if (startsWith(bytes, OLD_OFFICE_MARK)) return "doc";
  if (/\.doc$/i.test(name.trim())) return "doc";
  return "unknown";
}

/** One run of text from a PDF page: left edge, baseline, width and font height. */
export interface PositionedText {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const FALLBACK_HEIGHT = 10;

/**
 * Rebuilds the lines of a PDF page. Pieces of text that sit on (nearly) the
 * same baseline become one line, read left to right; lines are returned from
 * the top of the page down. A gap wider than a sliver becomes one space.
 */
export function groupIntoLines(items: PositionedText[]): string[] {
  const pieces = items.filter((it) => it.str.trim() !== "");
  // PDF pages measure upwards from the bottom, so a larger y is higher up.
  const byHeight = [...pieces].sort((a, b) => b.y - a.y);

  const rows: { y: number; height: number; items: PositionedText[] }[] = [];
  for (const piece of byHeight) {
    const height = piece.height > 0 ? piece.height : FALLBACK_HEIGHT;
    const row = rows[rows.length - 1];
    const reach = row ? Math.max(2, 0.4 * Math.min(height, row.height)) : 0;
    if (row && Math.abs(row.y - piece.y) <= reach) row.items.push(piece);
    else rows.push({ y: piece.y, height, items: [piece] });
  }

  const lines: string[] = [];
  for (const row of rows) {
    const ordered = [...row.items].sort((a, b) => a.x - b.x);
    let line = "";
    let end = 0;
    ordered.forEach((piece, i) => {
      const height = piece.height > 0 ? piece.height : FALLBACK_HEIGHT;
      const gap = piece.x - end;
      const touching = /\s$/.test(line) || /^\s/.test(piece.str);
      if (i > 0 && !touching && gap > 0.15 * height) line += " ";
      line += piece.str;
      end = piece.x + piece.width;
    });
    const tidy = line.replace(/\s{2,}/g, " ").trim();
    if (tidy) lines.push(tidy);
  }
  return lines;
}

/** True when the text holds real words, not just a page number or a stray mark. */
export function hasReadableText(text: string): boolean {
  const letters = text.match(/\p{L}/gu);
  return (letters?.length ?? 0) >= 20;
}

const BLOCK_TAGS = new Set([
  "P",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "DIV",
  "TR",
  "TABLE",
  "UL",
  "OL",
  "LI",
]);
const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "IMG", "HEAD"]);

/**
 * Turns the Word reader's simple HTML into plain lines. Paragraphs, headings
 * and line breaks each start a new line, list items are marked with "•" so
 * bullets survive, and a table row of one-line cells is kept on one line.
 */
export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const out: string[] = [];
  let current = "";

  const breakLine = () => {
    const tidy = current.replace(/[ \u00a0]{2,}/g, " ").trim();
    if (tidy) out.push(tidy);
    current = "";
  };

  const isOneLiner = (cell: Element) =>
    cell.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, br, table").length <= 1;

  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      current += node.textContent ?? "";
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const tag = el.tagName.toUpperCase();
    if (SKIPPED_TAGS.has(tag)) return;
    if (tag === "BR") {
      breakLine();
      return;
    }
    if (tag === "TR") {
      const cells = Array.from(el.children).filter((c) => /^T[DH]$/i.test(c.tagName));
      if (cells.length > 1 && cells.every(isOneLiner)) {
        breakLine();
        const texts = cells
          .map((c) => (c.textContent ?? "").replace(/\s+/g, " ").trim())
          .filter(Boolean);
        if (texts.length) out.push(texts.join("\t"));
        return;
      }
    }
    const block = BLOCK_TAGS.has(tag) || tag === "TD" || tag === "TH";
    if (block) breakLine();
    if (tag === "LI") current = "• ";
    el.childNodes.forEach(walk);
    if (block) {
      if (current.trim() === "•") current = "";
      breakLine();
    }
  };

  walk(doc.body);
  breakLine();
  return out.join("\n");
}

/** Reads a file's bytes, with a fallback for browsers without Blob.arrayBuffer. */
function readBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") {
    return blob.arrayBuffer().then((buffer) => new Uint8Array(buffer));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * The two readers below only ever run in a browser. Checking the build-time
 * flag here lets the server build leave both libraries out altogether.
 */
const loadPdfReader = () =>
  import.meta.env.SSR
    ? null
    : Promise.all([
        import("pdfjs-dist/legacy/build/pdf.mjs"),
        import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
      ]);

const loadWordReader = () => (import.meta.env.SSR ? null : import("mammoth/mammoth.browser"));

/** Draws the first page as a small picture. Null when it cannot: the text is what matters. */
async function firstPagePicture(
  pdfjs: typeof import("pdfjs-dist/legacy/build/pdf.mjs"),
  bytes: Uint8Array,
): Promise<string | null> {
  const canvas = document.createElement("canvas");
  if (typeof canvas.toDataURL !== "function" || !window.CanvasRenderingContext2D) return null;
  const task = pdfjs.getDocument({
    data: bytes,
    useWorkerFetch: false,
    useWasm: false,
    enableXfa: false,
    verbosity: 0,
  });
  try {
    const page = await (await task.promise).getPage(1);
    const viewport = page.getViewport({ scale: 1000 / page.getViewport({ scale: 1 }).width });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return null;
  } finally {
    await task.destroy().catch(() => undefined);
  }
}

async function readPdf(bytes: Uint8Array): Promise<CvFileText> {
  const loaded = await loadPdfReader();
  if (!loaded) throw new CvReadError("not-in-browser");
  const [pdfjs, worker] = loaded;
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  // The reader takes the bytes for itself, so the picture of the page needs its own copy.
  const copy = bytes.slice();

  // The file is handed over as bytes we already hold. The extras that the
  // reader could otherwise fetch (fonts, colour tables, image decoders) are
  // only needed to draw a page, never to read its text, so they stay off.
  const task = pdfjs.getDocument({
    data: bytes,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: false,
    useWasm: false,
    enableXfa: false,
    verbosity: 0,
  });
  try {
    const pdf = await task.promise;
    const pageTexts: string[] = [];
    const acrossTexts: string[] = [];
    let columns = false;
    const last = Math.min(pdf.numPages, MAX_PAGES_READ);
    for (let n = 1; n <= last; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      const items: PositionedText[] = [];
      for (const raw of content.items) {
        if (!("str" in raw)) continue;
        const transform = raw.transform as number[];
        items.push({
          str: raw.str,
          x: Number(transform[4]) || 0,
          y: Number(transform[5]) || 0,
          width: raw.width,
          height: raw.height,
        });
      }
      // Side-by-side columns are read one after the other. Simple software reads straight
      // across, which is kept for the robot view.
      const across = groupIntoLines(items).join("\n");
      const gutter = findGutter(items);
      if (gutter) columns = true;
      acrossTexts.push(across);
      pageTexts.push(
        gutter
          ? splitAtGutter(items, gutter)
              .map((part) => groupIntoLines(part).join("\n"))
              .join("\n")
          : across,
      );
    }
    const text = fromLinkedInFile(pageTexts.filter(Boolean).join("\n\n"));
    if (!hasReadableText(text)) throw new CvReadError("no-text");
    const layout: FileLayout = {
      kind: "pdf",
      robotText: acrossTexts.filter(Boolean).join("\n\n"),
      picture: await firstPagePicture(pdfjs, copy),
      columns,
      headerText: "",
      textBoxes: 0,
      tables: 0,
      pictures: 0,
    };
    return { text, pages: pdf.numPages, kind: "pdf", layout };
  } catch (error) {
    if (error instanceof CvReadError) throw error;
    const name = (error as { name?: string } | null)?.name;
    throw new CvReadError(name === "PasswordException" ? "locked" : "damaged");
  } finally {
    await task.destroy().catch(() => undefined);
  }
}

async function readDocx(bytes: Uint8Array): Promise<CvFileText> {
  let html: string;
  try {
    const loaded = await loadWordReader();
    if (!loaded) throw new CvReadError("not-in-browser");
    // Depending on how the bundle is packed, the reader sits on the module itself or on its default.
    const mammoth = loaded.default ?? loaded;
    const arrayBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    // Pictures are of no use here, so they are dropped rather than embedded.
    const skipImages = mammoth.images.imgElement(() => Promise.resolve({ src: "" }));
    html = (await mammoth.convertToHtml({ arrayBuffer }, { convertImage: skipImages })).value;
  } catch {
    // A zip that is not a Word file, a locked file or a broken one all end here.
    throw new CvReadError("damaged");
  }
  const body = htmlToText(html);
  let found = { headerText: "", textBoxes: 0, tables: 0, pictures: 0 };
  try {
    found = (await import("./docx-layout")).readDocxLayout(bytes);
  } catch {
    // The words were read; only the layout notes are missing.
  }
  // Contact details are often typed in the page header, so read them too.
  const text = [found.headerText, body].filter(Boolean).join("\n");
  if (!hasReadableText(text)) throw new CvReadError("damaged");
  const layout: FileLayout = {
    kind: "docx",
    robotText: body,
    picture: null,
    columns: false,
    ...found,
  };
  return { text, pages: null, kind: "docx", layout };
}

/**
 * Reads a PDF or .docx CV and returns its text. Throws a CvReadError, whose
 * message can be shown as it is, when the file cannot be used.
 */
export async function readCvFile(file: File): Promise<CvFileText> {
  if (file.size > MAX_FILE_BYTES) throw new CvReadError("too-big");
  if (file.size === 0) throw new CvReadError("damaged");
  if (typeof window === "undefined") throw new CvReadError("not-in-browser");

  let bytes: Uint8Array;
  try {
    bytes = await readBytes(file);
  } catch {
    throw new CvReadError("damaged");
  }

  const kind = sniffFileKind(bytes, file.name);
  if (kind === "doc") throw new CvReadError("old-word");
  if (kind === "pdf") return readPdf(bytes);
  if (kind === "docx") return readDocx(bytes);
  throw new CvReadError("unsupported");
}
