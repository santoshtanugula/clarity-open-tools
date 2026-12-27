/**
 * The result a link to the game carries: the month, then the day, hearts and money of whoever
 * sent it. Money below zero means they went broke. Anyone can write a link, so a number that cannot be true is left out. The game
 * itself, with its own check of the same link, is in games/last-the-month.
 */
export interface Result {
  m?: number;
  d?: number;
  h?: number;
  l?: number;
}

export const DAYS = 30;

const whole = (value: unknown, least: number, most: number): number | undefined => {
  const text = String(value ?? "");
  if (!/^-?\d{1,5}$/.test(text)) return undefined;
  const n = Number(text);
  return n >= least && n <= most ? n : undefined;
};

export function readResult(search: Record<string, unknown>): Result {
  const m = whole(search["m"], 1, 99999);
  if (m === undefined) return {};
  const d = whole(search["d"], 1, DAYS);
  const h = whole(search["h"], -20, 40);
  const l = whole(search["l"], -9999, 9999);
  // Half a result says nothing, so then only the month is kept.
  if (d === undefined || h === undefined || l === undefined) return { m };
  if (l >= 0 && d < DAYS) return { m };
  return { m, d, h, l };
}

/** Where the game starts, with the month and the result it was sent. */
export function gameAddress({ m, d, h, l }: Result): string {
  const page = "/games/last-the-month/index.html";
  if (m === undefined) return page;
  return `${page}#/month/${m}${d === undefined ? "" : `/${d}/${h}/${l}`}`;
}

/** What a link to this page says when it is posted. */
export function titleFor({ d, h, l }: Result): string {
  if (d === undefined || h === undefined || l === undefined)
    return "Can you make your first salary last 30 days?";
  if (l < 0) return `Broke on day ${d}. Can you make a first salary last 30 days?`;
  return `Lasted all 30 days with ${h} ${h === 1 ? "heart" : "hearts"}. Can you do better?`;
}
