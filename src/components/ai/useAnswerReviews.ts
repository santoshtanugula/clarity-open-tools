import { useCallback, useEffect, useRef, useState } from "react";

import { useAiClient } from "./context";
import { messageFor, ownAccountHelps } from "@/lib/ai/client";
import { consentStore, useAiConsent } from "@/lib/ai/consent";
import { useOwnAi } from "@/lib/ai/own-ai";
import { retryWhenBusy } from "@/lib/ai/retry";
import type { Review } from "@/lib/ai/types";
import { fullQuestion, type RoundId } from "@/lib/interview/questions";
import type { RecordedAnswer } from "@/lib/interview/useInterview";

export type ReviewState =
  /** `again`: the AI was busy, and is about to be asked once more. */
  | { status: "loading"; again?: boolean }
  | { status: "done"; review: Review; adjusted: boolean }
  | { status: "error"; message: string; ownHelps: boolean };

/** How many reviews are asked for at once, to be gentle with the free models. */
const AT_ONCE = 2;

/**
 * AI reviews for a finished interview, one request per answered question.
 *
 * Reviews load by themselves once the person has agreed to AI for this visit. Until then
 * `ask()` shows the consent question. A failed review affects that answer only, and can be
 * tried again; connecting an own account, or choosing another AI for it, tries every
 * failed one again.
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

  const load = useCallback(
    (wanted: number[]) => {
      const queue = [...wanted];
      const put = (i: number, state: ReviewState) => {
        if (!mounted.current) return;
        setReviews((current) =>
          current.for === answers
            ? { for: answers, items: { ...current.items, [i]: state } }
            : current,
        );
      };
      setReviews((current) => {
        const items = current.for === answers ? { ...current.items } : {};
        for (const i of wanted) items[i] = { status: "loading" };
        return { for: answers, items };
      });

      const worker = async () => {
        for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
          const index = i;
          const answer = answers[index];
          if (!answer) continue;
          const followup = answer.followup?.text ? answer.followup : undefined;
          const result = await retryWhenBusy(
            () =>
              client.review({
                round: setup?.round ?? "general",
                role: setup?.role ?? "",
                question: fullQuestion(answer.question),
                answer: answer.text,
                followup: followup?.question,
                followupAnswer: followup?.text,
              }),
            () => put(index, { status: "loading", again: true }),
          );
          put(
            index,
            result.ok
              ? { status: "done", review: result.data, adjusted: result.adjusted }
              : {
                  status: "error",
                  message: messageFor(result.code),
                  ownHelps: ownAccountHelps(result.code),
                },
          );
        }
      };
      for (let n = 0; n < AT_ONCE; n += 1) void worker();
    },
    [answers, client, setup],
  );

  useEffect(() => {
    if (!enabled || consent !== "granted" || !answered) return;
    if (requestedFor.current === answers) return;
    requestedFor.current = answers;
    load(answers.flatMap((answer, i) => (answer.text.trim() ? [i] : [])));
  }, [enabled, consent, answered, answers, load]);

  const items = reviews.for === answers ? reviews.items : {};
  const failed = Object.entries(items).flatMap(([i, item]) =>
    item.status === "error" ? [Number(i)] : [],
  );

  const { key, model } = useOwnAi();
  const using = key && `${key} ${model?.id ?? ""}`;
  const usingBefore = useRef(using);
  useEffect(() => {
    const changed = using !== null && usingBefore.current !== using;
    usingBefore.current = using;
    if (changed && failed.length > 0) load(failed);
  });

  return {
    items,
    /** True when a review failed in a way that the person's own AI account gets past. */
    ownHelps: Object.values(items).some((item) => item.status === "error" && item.ownHelps),
    retry: (i: number) => load([i]),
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
