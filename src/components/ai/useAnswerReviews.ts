import { useCallback, useEffect, useRef, useState } from "react";

import { useAiClient } from "./context";
import { messageFor, ownAccountHelps } from "@/lib/ai/client";
import { consentStore, useAiConsent } from "@/lib/ai/consent";
import { useOwnAi } from "@/lib/ai/own-ai";
import { retryWhenBusy } from "@/lib/ai/retry";
import { AI_LIMITS, type Debrief, type Review } from "@/lib/ai/types";
import { AREAS, areaOf } from "@/lib/interview/areas";
import type { AiMark } from "@/lib/interview/scorecard";
import { fullQuestion, type RoundId } from "@/lib/interview/questions";
import type { RecordedAnswer } from "@/lib/interview/useInterview";

export type ReviewState =
  /** `again`: the AI was busy, and is about to be asked once more. */
  | { status: "loading"; again?: boolean }
  | { status: "done"; review: Review; adjusted: boolean }
  | { status: "error"; message: string; ownHelps: boolean };

const testsText = (id: keyof typeof AREAS) => `${AREAS[id].label}: ${AREAS[id].checks}`;

/** How many reviews are asked for at once, to be gentle with the free models. */
const AT_ONCE = 2;

/**
 * AI reviews for a finished interview, one request per answered question, then one more that
 * looks across all of them for the scorecard.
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
  const round = setup?.round ?? "general";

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
                round,
                role: setup?.role ?? "",
                question: fullQuestion(answer.question),
                answer: answer.text,
                followup: followup?.question,
                followupAnswer: followup?.text,
                looksFor: answer.question.lookFor,
                tests: testsText(areaOf(answer.question.id, round)),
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
    [answers, client, round, setup],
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

  // The look across the whole interview, once every answer has its mark.
  const [debrief, setDebrief] = useState<{ for: RecordedAnswer[]; result: Debrief | null }>();
  const debriefedFor = useRef<RecordedAnswer[] | null>(null);
  const marks = answers.map((_, i): AiMark | null => {
    const item = items[i];
    return item?.status === "done" && item.review.rating
      ? { rating: item.review.rating, improve: item.review.improve }
      : null;
  });
  const wanted = answers.filter((answer) => answer.text.trim()).length;
  const done = marks.filter(Boolean).length;
  const allMarked = wanted > 0 && done === wanted;
  // One answer has nothing to look across.
  const wantsDebrief = allMarked && wanted > 1;
  useEffect(() => {
    if (!wantsDebrief || debriefedFor.current === answers) return;
    debriefedFor.current = answers;
    const areaIds = answers.map((answer) => areaOf(answer.question.id, round));
    void retryWhenBusy(
      () =>
        client.debrief({
          round,
          role: setup?.role ?? "",
          areas: [...new Set(areaIds)].map((id) => ({ id, ...AREAS[id] })),
          answers: answers.map((answer, i) => ({
            question: fullQuestion(answer.question),
            answer: [answer.text, answer.followup?.text]
              .filter(Boolean)
              .join("\n")
              .slice(0, AI_LIMITS.debriefAnswer),
            area: areaIds[i] ?? "story",
            rating: marks[i]?.rating ?? 0,
          })),
        }),
      () => {},
    ).then((result) => {
      // Without it the scorecard still has every mark, so a failure is not worth a message.
      if (mounted.current && debriefedFor.current === answers)
        setDebrief({ for: answers, result: result.ok ? result.data : null });
    });
  });
  const debriefed = debrief?.for === answers;

  const { key, model } = useOwnAi();
  const using = key && `${key} ${model?.id ?? ""}`;
  const usingBefore = useRef(using);
  useEffect(() => {
    const changed = using !== null && usingBefore.current !== using;
    usingBefore.current = using;
    if (changed && failed.length > 0) load(failed);
  });

  const waiting =
    Object.keys(items).length < wanted ||
    Object.values(items).some((item) => item.status === "loading") ||
    (wantsDebrief && !debriefed);

  return {
    items,
    /** How far the marking is, while it is going on. */
    marking: enabled && consent === "granted" && answered && waiting ? { done, of: wanted } : null,
    /** Every answer's mark, once all of them are in. */
    scored: allMarked ? { marks, debrief: debriefed ? debrief.result : null } : null,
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
