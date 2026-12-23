/**
 * The picture a person can share after a check or a practice. What it says comes from their
 * own numbers. It never carries their name, their CV or a job.
 */
import type { CvEntry, InterviewEntry } from "./progress";

export interface ShareFacts {
  title: string;
  /** The number it is all about. */
  big: string;
  unit: string;
  /** Where that number started, when it went up. */
  from: string | null;
  /** How full the ring is, from 0 to 1. Null for no ring. */
  ring: number | null;
  facts: string[];
  alt: string;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Compares the latest check with the first one, and only ever claims a rise. */
export function cvFacts(entries: CvEntry[]): ShareFacts | null {
  const last = entries.at(-1);
  const first = entries[0];
  if (!last || !first) return null;
  const rise = last.score - first.score;
  const facts = [
    `${count(last.lines, "line", "lines")} checked`,
    rise > 0 ? `Up ${count(rise, "point", "points")}` : "Scored by fixed, open rules",
  ];
  return {
    title: rise > 0 ? "My CV just got stronger" : "I checked my CV, line by line",
    big: String(last.score),
    unit: "out of 100",
    from: rise > 0 ? String(first.score) : null,
    ring: last.score / 100,
    facts,
    alt: `${rise > 0 ? `CV line strength went from ${first.score} to ${last.score}` : `CV line strength: ${last.score}`} out of 100. ${facts.join(". ")}.`,
  };
}

export function interviewFacts(entries: InterviewEntry[]): ShareFacts | null {
  const last = entries.at(-1);
  if (!last) return null;
  const total = entries.reduce((sum, e) => sum + e.answered, 0);
  const facts = [
    entries.length > 1 ? count(entries.length, "practice", "practices") : "One mock interview",
    last.pace === null
      ? count(
          entries.reduce((sum, e) => sum + e.words, 0),
          "word",
          "words",
        )
      : `${last.pace} words a minute`,
  ];
  const unit = total === 1 ? "question answered" : "questions answered";
  return {
    title: "I practised for my interview",
    big: String(total),
    unit,
    from: null,
    ring: null,
    facts,
    alt: `${total} ${unit}. ${facts.join(". ")}.`,
  };
}

/** Square, so that it fits WhatsApp, LinkedIn and Instagram alike. */
export const CARD_SIZE = 1080;
const SITE = "clarity-open-tools.lovable.app";
const INK = "#0d2b3a";
const DEEP = "#0b5a78";
const PALE = "#d9f0f4";
const WHITE = "#ffffff";

export function drawCard(ctx: CanvasRenderingContext2D, facts: ShareFacts) {
  const S = CARD_SIZE;
  const M = 84;
  const font = (weight: number, size: number) =>
    (ctx.font = `${weight} ${size}px Inter, Arial, sans-serif`);
  const text = (value: string, x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = DEEP;
  ctx.fillRect(0, 0, S, S);

  // The title, on as many lines as it needs.
  font(700, 78);
  let y = 158;
  let line = "";
  for (const word of facts.title.split(" ")) {
    const longer = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(longer).width > S - 2 * M) {
      text(line, M, y, WHITE);
      y += 92;
      line = word;
    } else line = longer;
  }
  text(line, M, y, WHITE);

  // The number, in a ring when it is out of 100.
  const cy = 590;
  if (facts.ring !== null) {
    const r = 188;
    const cx = facts.from ? S - M - r - 14 : M + r + 14;
    ctx.lineWidth = 30;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    ctx.stroke();
    if (facts.ring > 0) {
      ctx.strokeStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * facts.ring);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    font(800, 172);
    text(facts.big, cx, cy + 44, WHITE);
    font(500, 36);
    text(facts.unit, cx, cy + 104, PALE);
    if (facts.from) {
      const fx = M + 132;
      font(700, 150);
      text(facts.from, fx, cy + 44, "rgba(255,255,255,0.55)");
      font(500, 36);
      text("before", fx, cy + 104, PALE);
      // An arrow from the old number to the new one.
      const a = M + 292;
      const b = cx - r - 62;
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 12;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(a, cy);
      ctx.lineTo(b, cy);
      ctx.moveTo(b - 30, cy - 30);
      ctx.lineTo(b, cy);
      ctx.lineTo(b - 30, cy + 30);
      ctx.stroke();
      ctx.textAlign = "left";
    } else {
      ctx.textAlign = "left";
      const x = cx + r + 70;
      // All facts share one size: the largest at which the longest still fits.
      let size = 44;
      font(600, size);
      while (size > 24 && facts.facts.some((f) => ctx.measureText(f).width > S - M - x))
        font(600, (size -= 2));
      facts.facts.forEach((fact, i) => text(fact, x, cy - 14 + i * 64, WHITE));
    }
  } else {
    font(800, 340);
    text(facts.big, M - 14, cy + 60, "#ffd166");
    font(600, 54);
    text(facts.unit, M, cy + 146, WHITE);
  }
  if (facts.ring === null || facts.from) {
    font(500, 40);
    text(facts.facts.join("   ·   "), M, 862, PALE);
  }

  ctx.fillStyle = WHITE;
  ctx.fillRect(0, S - 150, S, 150);
  font(700, 36);
  text("Clarity Open Tools", M, S - 82, INK);
  font(500, 28);
  text("Free. No sign-up. Open source.", M, S - 40, "#4a5f6b");
  ctx.textAlign = "right";
  font(600, 28);
  text(SITE, S - M, S - 82, DEEP);
  ctx.textAlign = "left";
}

/** Draws the card as a PNG. Null when this browser cannot. */
export async function cardImage(facts: ShareFacts): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = CARD_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  try {
    await Promise.all([500, 600, 700, 800].map((w) => document.fonts.load(`${w} 40px Inter`)));
  } catch {
    // Arial will do.
  }
  drawCard(ctx, facts);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
