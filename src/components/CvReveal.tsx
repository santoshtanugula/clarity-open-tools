import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight, Check, Copy, Download, Share2 } from "lucide-react";
import { STRONG_LINE, type ScoredLine } from "@/lib/cv/checks";
import { bestAndFirst } from "@/lib/cv/reading";
import type { CvReview } from "@/lib/cv/review";
import {
  cardLink,
  cardText,
  cvCard,
  cvCardImage,
  shareLinks,
  strongLinesAre,
  type CvCard,
} from "@/lib/cv-card";
import { CvPage } from "./CvPage";

const FILE = "my-cv-reads-like.png";
/** How long the highlighter takes to run down the page. The same number is in cv-check.css. */
const SWEEP_MS = 1400;

/** Counts up to the score while the page is being marked. Shows it at once when nothing moves. */
function useCountUp(to: number, run: boolean): number {
  const [shown, setShown] = useState(run ? 0 : to);
  useEffect(() => {
    if (!run) {
      setShown(to);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const part = Math.min(1, (now - start) / SWEEP_MS);
      setShown(Math.round(to * (1 - (1 - part) ** 2)));
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, run]);
  return shown;
}

const mayMove = () =>
  typeof window !== "undefined" &&
  Boolean(window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches);

function ShareRow({ card }: { card: CvCard }) {
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [status, setStatus] = useState("");
  const links = shareLinks(card);
  const words = `${cardText(card)}\n${cardLink(card)}`;

  useEffect(() => {
    let live = true;
    let url = "";
    void cvCardImage(card).then((blob) => {
      if (!live || !blob) return;
      const file = new File([blob], FILE, { type: "image/png" });
      url = URL.createObjectURL(blob);
      setImage({ file, url });
      setCanShare(Boolean(navigator.canShare?.({ files: [file] })));
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [card]);

  const share = async () => {
    if (!image) return;
    try {
      await navigator.share({ files: [image.file], text: words });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error).name !== "AbortError")
        setStatus("Sharing did not work here. Save the picture instead.");
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(words);
      setStatus("Copied. Paste it anywhere.");
    } catch {
      setStatus("Copying did not work here. Save the picture instead.");
    }
  };

  return (
    <div className="reveal-share" role="group" aria-label="Share your result">
      <div className="reveal-buttons">
        {canShare && (
          <button type="button" className="reveal-main" onClick={() => void share()}>
            <Share2 size={17} aria-hidden="true" /> Share my result
          </button>
        )}
        <a
          className={canShare ? undefined : "reveal-main"}
          href={image?.url}
          download={FILE}
          onClick={() =>
            setStatus(
              image ? "The picture is in your downloads." : "Still drawing the picture. Try again.",
            )
          }
        >
          <Download size={17} aria-hidden="true" /> Save picture
        </a>
        <button type="button" onClick={() => void copy()}>
          <Copy size={16} aria-hidden="true" /> Copy as text
        </button>
      </div>
      <p className="reveal-links">
        Post it on{" "}
        <a href={links.linkedin} target="_blank" rel="noreferrer">
          LinkedIn
        </a>
        ,{" "}
        <a href={links.x} target="_blank" rel="noreferrer">
          X
        </a>{" "}
        or{" "}
        <a href={links.whatsapp} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        . Only your scores are shared: no name, no words from your CV.
      </p>
      <p className="reveal-status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

function Quote({
  title,
  line,
  children,
}: {
  title: string;
  line: ScoredLine;
  children: ReactNode;
}) {
  return (
    <div className="reveal-quote">
      <header>
        <h3>{title}</h3>
        <span>
          {line.score}
          <small>/10</small>
        </span>
      </header>
      <blockquote>
        <mark style={{ backgroundSize: `${line.score * 10}% 100%` }}>{line.text}</mark>
      </blockquote>
      {children}
    </div>
  );
}

/**
 * The first thing a person sees after a check: how the whole CV reads, on one page, with the
 * strongest line and the one to fix first. Everything in it comes from the line scores.
 */
export function CvReveal({
  review,
  mode,
  fresh = false,
  onFix,
}: {
  review: CvReview;
  /** Whose CV it is. Only a person's own result can be shared. */
  mode: "own" | "made-up" | "example";
  /** True just after a check, when the page is marked line by line. */
  fresh?: boolean;
  onFix?: (() => void) | undefined;
}) {
  const card = useMemo(() => cvCard(review), [review]);
  const pair = useMemo(() => bestAndFirst(review.lines), [review]);
  const [moves] = useState(() => fresh && mayMove());
  const score = useCountUp(card?.score ?? 0, moves);
  if (!card || review.overall.kind !== "scored") return null;
  const { overall } = review;

  return (
    <>
      <div className="reveal" id="cv-score">
        <CvPage page={card.page} sweep={moves} />
        <div className="reveal-name">
          <p>{mode === "own" ? "Your CV reads like" : "This made-up CV reads like"}</p>
          <h3>{card.reading.name}</h3>
          <p className="reveal-says">{card.reading.says}</p>
        </div>
        <div className="reveal-numbers">
          <p>
            <strong data-testid="overall-score" aria-label={String(card.score)}>
              {score}
            </strong>
            <span>out of 100</span>
          </p>
          <p>
            <strong>
              {card.strong} of {card.total}
            </strong>
            <span>{strongLinesAre(card.strong)}</span>
          </p>
        </div>
        {mode === "own" && <ShareRow card={card} />}
        {mode === "made-up" && (
          <a className="reveal-main reveal-own" href="#cv-step">
            Now check your own CV <ArrowRight size={17} aria-hidden="true" />
          </a>
        )}
      </div>
      <details className="reveal-how">
        <summary>How this is worked out</summary>
        <p>
          <b>AVERAGE LINE STRENGTH</b> {overall.explanation}
        </p>
        <p>
          {overall.linesChecked} lines checked · {overall.strongLines}{" "}
          {overall.strongLines === 1 ? "scores" : "score"} 7 or more
        </p>
        <p>
          The yellow on each line is its score. The name comes from what at least half of the lines
          show: an action first, a number, and what changed.
        </p>
      </details>
      {pair && (
        <div className="reveal-pair">
          <Quote
            title={`Your strongest line${pair.best.score >= STRONG_LINE ? "" : " so far"}`}
            line={pair.best}
          >
            <ul>
              {pair.best.has.slice(0, 3).map((has) => (
                <li key={has}>
                  <Check size={15} aria-hidden="true" /> {has}
                </li>
              ))}
            </ul>
          </Quote>
          <Quote title="Fix this one first" line={pair.first}>
            <ul className="is-missing">
              {pair.first.missing.slice(0, 3).map((missing) => (
                <li key={missing}>
                  <ArrowRight size={15} aria-hidden="true" /> {missing}
                </li>
              ))}
            </ul>
            {onFix && (
              <button type="button" className="button primary" onClick={onFix}>
                Fix my lines <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </Quote>
        </div>
      )}
    </>
  );
}
