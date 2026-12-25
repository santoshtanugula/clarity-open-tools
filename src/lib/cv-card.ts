/**
 * What a person can share after a CV check: a picture, and the same result as a few squares of
 * text. Both come from the scores alone. They never carry a name, a job or a word of the CV.
 */
import { pageOf, readingOf, type Mark, type PageLine, type Reading } from "./cv/reading";
import type { CvReview } from "./cv/review";

export interface CvCard {
  reading: Reading;
  score: number;
  strong: number;
  total: number;
  page: PageLine[];
  alt: string;
}

export const strongLinesAre = (n: number) => `lines ${n === 1 ? "is" : "are"} strong`;

/** Null when the CV has too few lines for a fair number. */
export function cvCard(review: Pick<CvReview, "lines" | "parsed" | "overall">): CvCard | null {
  const reading = readingOf(review.lines);
  if (!reading || review.overall.kind !== "scored") return null;
  const { score, strongLines: strong, linesChecked: total } = review.overall;
  return {
    reading,
    score,
    strong,
    total,
    page: pageOf(review),
    alt: `My CV reads like ${reading.name}: ${score} out of 100. ${strong} of ${total} ${strongLinesAre(strong)}.`,
  };
}

export const SITE = "clarity-open-tools.lovable.app";

const SQUARE: Record<Mark, string> = { strong: "🟩", nearly: "🟨", weak: "⬜" };
const SQUARES_A_ROW = 8;
/** More squares than this is a wall, and too long for a post on X. */
const MOST_SQUARES = 48;

/** One square for each line, in the order of the CV. */
export function squares(page: PageLine[]): string {
  if (page.length > MOST_SQUARES) return "";
  const rows: string[] = [];
  for (let i = 0; i < page.length; i += SQUARES_A_ROW)
    rows.push(
      page
        .slice(i, i + SQUARES_A_ROW)
        .map((l) => SQUARE[l.mark])
        .join(""),
    );
  return rows.join("\n");
}

/** The link carries the score, so that the next person has a number to beat. */
export const cardLink = (card: CvCard) => `https://${SITE}/cv-check?beat=${card.score}`;

export const cardText = (card: CvCard) =>
  [card.alt, squares(card.page), "What does yours say?"].filter(Boolean).join("\n\n");

/** A score that came in a link. Anything that is not a whole number from 0 to 100 is ignored. */
export function beatFrom(value: unknown): number | undefined {
  const text = String(value ?? "");
  if (!/^\d{1,3}$/.test(text)) return undefined;
  const score = Number(text);
  return score <= 100 ? score : undefined;
}

export function shareLinks(card: CvCard) {
  const text = encodeURIComponent(cardText(card));
  const url = encodeURIComponent(cardLink(card));
  return {
    whatsapp: `https://wa.me/?text=${text}%0A${url}`,
    x: `https://x.com/intent/post?text=${text}&url=${url}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
  };
}

/** Taller than wide: the shape that takes the most room in a phone feed. */
export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const DESK = "#063c50";
const PAPER = "#ffffff";
const RULE = "#dfe6ea";
const MARKER = "#ffd23f";
const PALE = "#b9d9e3";
const DISPLAY = '"Bricolage Grotesque", Inter, Arial, sans-serif';
const PLAIN = "Inter, Arial, sans-serif";

/** Where each line of the page goes: as thick as the space allows, with a gap before each job. */
export function layPage(page: PageLine[], height: number) {
  const units = page.reduce((sum, l) => sum + (l.opens ? 1.9 : 1), 0);
  const step = Math.min(58, height / units);
  let y = 0;
  return page.map((line) => {
    if (line.opens) y += step * 0.9;
    const at = { line, y, thick: step * 0.52 };
    y += step;
    return at;
  });
}

export function drawCvCard(ctx: CanvasRenderingContext2D, card: CvCard) {
  const M = 80;
  const W = CARD_WIDTH;
  const H = CARD_HEIGHT;
  const text = (value: string, x: number, y: number, font: string, color: string) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = DESK;
  ctx.fillRect(0, 0, W, H);

  text("My CV reads like", M, 142, `500 46px ${PLAIN}`, PALE);
  // The name, as large as it fits on one line.
  let size = 118;
  ctx.font = `700 ${size}px ${DISPLAY}`;
  while (size > 60 && ctx.measureText(card.reading.name).width > W - 2 * M)
    ctx.font = `700 ${(size -= 2)}px ${DISPLAY}`;
  text(card.reading.name, M, 254, ctx.font, PAPER);

  // The page, a little askew, as it would lie on a desk.
  const pw = 500;
  const ph = 700;
  ctx.save();
  ctx.translate(M + pw / 2 + 8, 350 + ph / 2);
  ctx.rotate(-0.035);
  ctx.translate(-pw / 2, -ph / 2);
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 22;
  box(0, 0, pw, ph, 10, PAPER);
  ctx.shadowColor = "transparent";
  const inset = 46;
  box(inset, 50, 190, 24, 4, DESK);
  box(inset, 88, 280, 11, 4, RULE);
  for (const { line, y, thick } of layPage(card.page, ph - 190)) {
    const w = (pw - 2 * inset) * line.width;
    box(inset, 142 + y, w, thick, 3, RULE);
    box(inset, 142 + y, (w * line.score) / 10, thick, 3, MARKER);
  }
  ctx.restore();

  const x = 680;
  text(String(card.score), x - 8, 580, `700 250px ${DISPLAY}`, MARKER);
  text("out of 100", x, 640, `500 40px ${PLAIN}`, PALE);
  text(`${card.strong} of ${card.total}`, x, 800, `700 84px ${DISPLAY}`, PAPER);
  text(strongLinesAre(card.strong), x, 852, `500 40px ${PLAIN}`, PALE);

  ctx.fillStyle = MARKER;
  ctx.fillRect(0, H - 180, W, 180);
  text("What does yours say?", M, H - 98, `700 58px ${DISPLAY}`, DESK);
  text(`${SITE}/cv-check`, M, H - 46, `600 32px ${PLAIN}`, DESK);
  ctx.textAlign = "right";
  text("Free. No sign-up.", W - M, H - 46, `500 32px ${PLAIN}`, DESK);
  ctx.textAlign = "left";
}

/** Draws the card as a PNG. Null when this browser cannot. */
export async function cvCardImage(card: CvCard): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx || !ctx.roundRect) return null;
  try {
    await Promise.all([
      document.fonts.load('700 40px "Bricolage Grotesque"'),
      ...[500, 600].map((w) => document.fonts.load(`${w} 40px Inter`)),
    ]);
  } catch {
    // Arial will do.
  }
  drawCvCard(ctx, card);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
