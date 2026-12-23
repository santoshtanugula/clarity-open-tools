import { useEffect, useRef, useState } from "react";

import { useAiClient } from "./context";
import { messageFor } from "@/lib/ai/client";
import { consentStore, useAiConsent } from "@/lib/ai/consent";
import type { Review } from "@/lib/ai/types";
import { fullQuestion, type RoundId } from "@/lib/interview/questions";
import type { RecordedAnswer } from "@/lib/interview/useInterview";

export type ReviewState =
  | { status: "loading" }
  | { status: "done"; review: Review; adjusted: boolean }
  | { status: "error"; message: string };

/** How many reviews are asked for at once, to be gentle with the free models. */
const AT_ONCE = 2;

/**
 * AI reviews for a finished interview, one request per answered question.
 *
 * Reviews load by themselves once the person has agreed to AI for this visit. Until then
 * `ask()` shows the consent question. A failed review affects that answer only.
 */
export function useAnswerReviews(
  answers: RecordedAnswer[],
  setup: { round: RoundId; role: string } | null,
  enabled: boolean,
) {
  const client = useAiClient();
  const consent = useAiConsent();
  const [reviews, setReviews] = useState<{
    for: RecordedAnswer[] | null;
    items: Record<number, ReviewState>;
  }>({ for: null, items: {} });
  const [asking, setAsking] = useState(false);
  const requestedFor = useRef<RecordedAnswer[] | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const answered = answers.some((answer) => answer.text.trim());

  useEffect(() => {
    if (!enabled || consent !== "granted" || !answered) return;
    if (requestedFor.current === answers) return;
    requestedFor.current = answers;

    const queue = answers.flatMap((answer, i) => (answer.text.trim() ? [i] : []));
    const loading: Record<number, ReviewState> = {};
    for (const i of queue) loading[i] = { status: "loading" };
    setReviews({ for: answers, items: loading });

    const put = (i: number, state: ReviewState) => {
      if (!mounted.current) return;
      setReviews((current) =>
        current.for === answers
          ? { for: answers, items: { ...current.items, [i]: state } }
          : current,
      );
    };

    const worker = async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
        const answer = answers[i];
        if (!answer) continue;
        const followup = answer.followup?.text ? answer.followup : undefined;
        const result = await client.review({
          round: setup?.round ?? "general",
          role: setup?.role ?? "",
          question: fullQuestion(answer.question),
          answer: answer.text,
          followup: followup?.question,
          followupAnswer: followup?.text,
        });
        put(
          i,
          result.ok
            ? { status: "done", review: result.data, adjusted: result.adjusted }
            : { status: "error", message: messageFor(result.code) },
        );
      }
    };
    for (let n = 0; n < AT_ONCE; n += 1) void worker();
  }, [enabled, consent, answered, answers, client, setup]);

  const items = reviews.for === answers ? reviews.items : {};
  return {
    items,
    /** Show the "Review my answers with AI" offer: AI is on, but not agreed to yet. */
    offer: enabled && answered && consent !== "granted",
    asking,
    ask: () => setAsking(true),
    accept: () => {
      setAsking(false);
      consentStore.set("granted");
    },
    decline: () => {
      setAsking(false);
      consentStore.set("declined");
    },
  };
}
