import { Check, RotateCw, Sparkles, X } from "lucide-react";

import { AiConsentNotice } from "./ai/AiConsentNotice";
import { AdjustedNote, AiText, CopyButton } from "./ai/AiText";
import type { ReviewState } from "./ai/useAnswerReviews";
import { hasPlaceholder } from "@/lib/ai/placeholders";
import type { Review } from "@/lib/ai/types";

/** The offer shown above the answers when AI is on but the person has not said yes yet. */
export function AiReviewOffer({
  asking,
  onAsk,
  onAccept,
  onDecline,
}: {
  asking: boolean;
  onAsk: () => void;
  onAccept: () => void;
  onDecline: () => void;
}) {
  if (asking) return <AiConsentNotice onAccept={onAccept} onDecline={onDecline} />;
  return (
    <div className="ai-offer">
      <p>
        <Sparkles size={14} aria-hidden="true" /> Want a second opinion? A free AI model can check
        each answer for situation, task, action and result, and suggest a stronger version.
      </p>
      <button type="button" className="button secondary" onClick={onAsk}>
        <Sparkles size={15} aria-hidden="true" /> Review my answers with AI
      </button>
    </div>
  );
}

const STAR_PARTS: { key: keyof Review["star"]; label: string }[] = [
  { key: "situation", label: "Situation" },
  { key: "task", label: "Task" },
  { key: "action", label: "Action" },
  { key: "result", label: "Result" },
];

/** One answer's AI review: STAR ticks, what worked, what to improve, a stronger version. */
export function AiReviewBlock({ state, onRetry }: { state: ReviewState; onRetry: () => void }) {
  return (
    <section className="ai-block" aria-label="AI review">
      <p className="ai-label">
        <Sparkles size={13} aria-hidden="true" /> AI REVIEW
        <small>Check it before you use it</small>
      </p>
      <div aria-live="polite">
        {state.status === "loading" && (
          <p className="muted" role="status">
            <span className="ai-dots" aria-hidden="true" />{" "}
            {state.again ? "The free AI is busy. Trying again…" : "Reviewing this answer…"}
          </p>
        )}
        {state.status === "error" && (
          <>
            <p className="muted" role="status">
              {state.message}
            </p>
            <button type="button" className="text-button" onClick={onRetry}>
              <RotateCw size={14} aria-hidden="true" /> Try again
            </button>
          </>
        )}
        {state.status === "done" && <ReviewBody review={state.review} adjusted={state.adjusted} />}
      </div>
    </section>
  );
}

function ReviewBody({ review, adjusted }: { review: Review; adjusted: boolean }) {
  return (
    <>
      <ul className="star-list" aria-label="STAR checklist">
        {STAR_PARTS.map(({ key, label }) => {
          const has = review.star[key];
          return (
            <li key={key} className={has ? "has" : "missing"}>
              {has ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
              {label}
              <span className="sr-only">{has ? ": in your answer" : ": missing"}</span>
            </li>
          );
        })}
      </ul>
      <h4 className="field-label mt-4">What worked</h4>
      <p className="muted">{review.strongest}</p>
      <h4 className="field-label mt-4">To improve</h4>
      <p className="muted">{review.improve}</p>
      <div className="mt-4 flex items-center justify-between gap-2">
        <h4 className="field-label mb-0!">A stronger version</h4>
        <CopyButton text={review.stronger_answer} label="Copy the stronger version" />
      </div>
      <p className="ai-suggestion">
        <AiText text={review.stronger_answer} />
      </p>
      {hasPlaceholder(review.stronger_answer) && (
        <p className="input-hint mt-2!">
          Fill in the highlighted parts with your own facts before you use it.
        </p>
      )}
      {adjusted && <AdjustedNote />}
    </>
  );
}
