import { useState } from "react";
import { HardDriveDownload, Trash2 } from "lucide-react";
import {
  cvEntries,
  fillerRate,
  interviewEntries,
  progressStore,
  useProgress,
  type ProgressEntry,
} from "@/lib/progress";

const day = (at: number) =>
  new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

interface Point {
  at: number;
  value: number;
}

const W = 460;
const H = 270;
const PAD = { left: 34, right: 40, top: 26, bottom: 30 };
/** More points than this would crowd the line; the newest are shown. */
const MAX_POINTS = 20;

/** One line over time. Each point can be hovered, tapped or reached with the keyboard. */
function TrendLine({ points, top, name }: { points: Point[]; top: number; name: string }) {
  const [active, setActive] = useState<number | null>(null);
  const shown = points.slice(-MAX_POINTS);
  const step = (W - PAD.left - PAD.right) / Math.max(1, shown.length - 1);
  const x = (i: number) => PAD.left + i * step;
  const y = (v: number) => H - PAD.bottom - (v / top) * (H - PAD.top - PAD.bottom);
  const last = shown.length - 1;
  const at = active ?? last;
  const point = shown[at];
  if (!point) return null;
  const labels = new Set([0, last, at]);

  return (
    <div className="trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${name} over time`}>
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="trend-grid" />
            <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <polyline
          className="trend-line"
          points={shown.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")}
        />
        {active !== null && (
          <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={H - PAD.bottom} className="trend-cross" />
        )}
        {shown.map((p, i) => (
          <g
            key={i}
            tabIndex={0}
            role="img"
            aria-label={`${day(p.at)}: ${p.value}`}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(i)}
          >
            <rect
              x={x(i) - Math.min(step, 60) / 2}
              y={0}
              width={Math.min(step, 60)}
              height={H}
              fill="transparent"
            />
            <circle cx={x(i)} cy={y(p.value)} r={i === at ? 6 : 4} className="trend-dot" />
            {labels.has(i) && (
              <text x={x(i)} y={y(p.value) - 13} textAnchor="middle" className="trend-value">
                {p.value}
              </text>
            )}
          </g>
        ))}
        <text x={PAD.left} y={H - 8}>
          {day(shown[0]?.at ?? 0)}
        </text>
        <text x={W - PAD.right} y={H - 8} textAnchor="end">
          {active !== null && active !== last ? day(point.at) : day(shown[last]?.at ?? 0)}
        </text>
      </svg>
    </div>
  );
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Scores over time, and the choice to keep them on this device. */
export function ProgressPanel({ kind }: { kind: ProgressEntry["kind"] }) {
  const progress = useProgress();
  const [failed, setFailed] = useState(false);
  const checks = cvEntries(progress);
  const practices = interviewEntries(progress);
  const isCv = kind === "cv";
  const points: Point[] = isCv
    ? checks.map((e) => ({ at: e.at, value: e.score }))
    : practices.map((e) => ({ at: e.at, value: fillerRate(e) }));
  if (!points.length) return null;

  const first = points[0]?.value ?? 0;
  const latest = points.at(-1)?.value ?? 0;
  const answers = practices.reduce((sum, e) => sum + e.answered, 0);
  const pace = practices.at(-1)?.pace ?? null;
  const tiles: [string | number, string][] = isCv
    ? [
        [latest, "CV score now"],
        [
          points.length < 2 ? "–" : `${latest >= first ? "+" : "−"}${Math.abs(latest - first)}`,
          "since the first check",
        ],
        [points.length, plural(points.length, "version checked", "versions checked")],
      ]
    : [
        [practices.length, plural(practices.length, "practice", "practices")],
        [answers, plural(answers, "answer", "answers")],
        pace === null
          ? [practices.reduce((sum, e) => sum + e.words, 0), "words"]
          : [pace, "words a minute"],
      ];
  const chart = isCv ? "CV score" : "Filler words in every 100";
  const top = isCv ? 100 : Math.max(4, Math.ceil(Math.max(...points.map((p) => p.value)) / 2) * 2);

  return (
    <section className="panel progress-panel" aria-labelledby={`progress-${kind}`}>
      <h3 id={`progress-${kind}`}>Your progress</h3>
      <dl className="progress-tiles">
        {tiles.map(([value, label]) => (
          <div key={label}>
            <dd>{value}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
      {points.length > 1 ? (
        <>
          <p className="progress-chart-title">
            {chart}
            {!isCv && <small>Lower is better</small>}
          </p>
          <TrendLine points={points} top={top} name={chart} />
        </>
      ) : (
        <p className="progress-empty">
          {isCv
            ? "Improve a line in your clean CV and check it again. Your line starts here."
            : "Practise once more and your line starts here."}
        </p>
      )}
      <div className="progress-keep">
        {progress.kept ? (
          <>
            <p>Kept on this device: dates and numbers only.</p>
            <button type="button" className="text-button" onClick={progressStore.forget}>
              <Trash2 size={14} aria-hidden="true" /> Delete my history
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="button secondary"
              onClick={() => setFailed(!progressStore.keep())}
            >
              <HardDriveDownload size={15} aria-hidden="true" /> Keep my scores on this device
            </button>
            <p>
              {failed
                ? "This browser does not allow it, so your scores last until you close the page."
                : "Dates and numbers only, never your CV or answers. Otherwise they go when you close the page."}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
