/**
 * Finds side-by-side columns on a PDF page.
 *
 * Simple hiring software reads straight across a page, so two columns come out as jumbled
 * lines. Knowing where the gap between them runs lets the tools read each column on its own,
 * and show the person what the simpler reading looks like.
 */
import type { PositionedText } from "./read-file";
import { findDateRange } from "./parse";

export interface Gutter {
  /** Where the right-hand column starts. */
  x: number;
  top: number;
  bottom: number;
}

interface Segment {
  start: number;
  end: number;
  y: number;
  text: string;
}

/** Runs of text on one line with no wide gap inside them. */
function segmentsOf(items: PositionedText[]): Segment[] {
  const rows = new Map<number, PositionedText[]>();
  for (const it of items) {
    if (!it.str.trim()) continue;
    const y = Math.round(it.y / 2) * 2;
    const row = rows.get(y);
    if (row) row.push(it);
    else rows.set(y, [it]);
  }
  const out: Segment[] = [];
  for (const [y, row] of rows) {
    row.sort((a, b) => a.x - b.x);
    let open: Segment | null = null;
    for (const it of row) {
      const gap = open ? it.x - open.end : Infinity;
      if (open && gap < 1.2 * (it.height || 10)) {
        open.text += (gap > 1 ? " " : "") + it.str;
        open.end = it.x + it.width;
      } else {
        open = { start: it.x, end: it.x + it.width, y, text: it.str };
        out.push(open);
      }
    }
  }
  return out;
}

const MIN_LINES = 6;

/** The gap between two columns, or null for an ordinary one-column page. */
export function findGutter(items: PositionedText[]): Gutter | null {
  // Dates and places set at the right-hand edge are not a column.
  const segments = segmentsOf(items).filter((s) => !findDateRange(s.text));
  if (segments.length < MIN_LINES * 2) return null;
  const left = Math.min(...segments.map((s) => s.start));
  const width = Math.max(...segments.map((s) => s.end)) - left;

  const starts = [...new Set(segments.map((s) => Math.round(s.start)))];
  let best: { gutter: Gutter; lines: number } | null = null;
  for (const x of starts) {
    if (x < left + 0.2 * width) continue;
    const right = segments.filter((s) => s.start >= x - 3);
    const onEdge = right.filter((s) => s.start <= x + 3);
    if (onEdge.length < MIN_LINES) continue;
    const top = Math.max(...onEdge.map((s) => s.y));
    const bottom = Math.min(...onEdge.map((s) => s.y));
    const beside = segments.filter((s) => s.start < x - 3 && s.y <= top + 4 && s.y >= bottom - 4);
    const crossing = beside.filter((s) => s.end > x - 2);
    // Both sides need real lines, and almost nothing may run across the gap.
    if (beside.length < MIN_LINES || crossing.length > 0.1 * beside.length) continue;
    if (!best || onEdge.length > best.lines)
      best = { gutter: { x: x - 3, top: top + 4, bottom: bottom - 4 }, lines: onEdge.length };
  }
  return best?.gutter ?? null;
}

/** The page's text in reading order: above the columns, left, right, then below. */
export function splitAtGutter(items: PositionedText[], gutter: Gutter): PositionedText[][] {
  const above = items.filter((i) => i.y > gutter.top);
  const below = items.filter((i) => i.y < gutter.bottom && i.x < gutter.x);
  const beside = items.filter((i) => i.y <= gutter.top && !below.includes(i));
  const left = beside.filter((i) => i.x < gutter.x);
  const right = beside.filter((i) => i.x >= gutter.x);
  // The name is the largest text on a CV. When it tops the right-hand column, the left one is
  // a sidebar, and is read second.
  const largest = (part: PositionedText[]) => Math.max(0, ...part.map((i) => i.height));
  const sidebar = largest(right) > 1.2 * Math.max(largest(left), largest(above));
  return [above, ...(sidebar ? [right, left] : [left, right]), below].filter(
    (part) => part.length > 0,
  );
}
