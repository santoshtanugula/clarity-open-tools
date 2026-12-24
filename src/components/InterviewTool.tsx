import { useEffect, useMemo, useRef, useState } from "react";

import { useAiClient, useAiEnabled } from "./ai/context";
import { InterviewResults } from "./InterviewResults";
import { InterviewSession } from "./InterviewSession";
import { InterviewSetup } from "./InterviewSetup";
import { buildDraft } from "@/lib/cv/draft";
import { askFollowup } from "@/lib/interview/ai-followup";
import { buildReport } from "@/lib/interview/report";
import type { Scorecard } from "@/lib/interview/scorecard";
import { pickTailored } from "@/lib/interview/tailored";
import { useInterview, type InterviewAdapters } from "@/lib/interview/useInterview";
import { progressStore } from "@/lib/progress";
import { sessionStore, useSession } from "@/lib/session";

/**
 * The whole Mock Interview tool: setup, the interview itself, and the results.
 * `adapters` is only for tests; in the browser the tool uses the browser's own voice.
 */
export function InterviewTool({
  adapters,
  onAddCv,
}: {
  adapters?: Partial<InterviewAdapters>;
  /** Goes to CV Check, to add a CV and a job. */
  onAddCv?: () => void;
}) {
  const interview = useInterview(adapters);
  const { phase } = interview;
  const client = useAiClient();
  const aiEnabled = useAiEnabled();
  const session = useSession();

  const withFollowups = useRef(false);
  const followups = () =>
    withFollowups.current
      ? (request: Parameters<typeof askFollowup>[1]) => askFollowup(client, request)
      : undefined;
  /** The scorecard that a second go at the weak answers is compared with. */
  const [before, setBefore] = useState<Scorecard | null>(null);

  const { draft, review, jobText } = session;
  const source = useMemo(
    () => (review ? { draft: draft ?? buildDraft(review.parsed), job: jobText } : null),
    [draft, review, jobText],
  );

  // When the last answer is in, bring the results into view and tell screen readers.
  useEffect(() => {
    if (phase !== "results") return;
    document.getElementById("interview-results")?.scrollIntoView?.({ behavior: "instant" });
    document.getElementById("interview-results-title")?.focus({ preventScroll: true });
  }, [phase]);

  const personalDone = Boolean(interview.finished?.some((answer) => answer.question.quote));
  useEffect(() => {
    if (personalDone) sessionStore.set({ practised: true });
  }, [personalDone]);

  // Each finished interview counts once.
  const { finished } = interview;
  const counted = useRef(finished);
  useEffect(() => {
    if (!finished || counted.current === finished) return;
    counted.current = finished;
    const { summary } = buildReport(finished);
    if (summary.answered === 0) return;
    progressStore.add({
      kind: "interview",
      at: Date.now(),
      answered: summary.answered,
      words: summary.totalWords,
      fillers: summary.totalFillers,
      pace: summary.averageWordsPerMinute,
    });
  }, [finished]);

  return (
    <>
      <InterviewSetup
        inProgress={phase !== "setup" && phase !== "results"}
        aiEnabled={aiEnabled}
        session={session}
        onAddCv={onAddCv}
        onStart={({ aiFollowup, personal, ...config }) => {
          const { review, fit, overrides } = session;
          withFollowups.current = aiFollowup;
          setBefore(null);
          interview.start({
            ...config,
            pick:
              personal && review
                ? (rng) =>
                    pickTailored(
                      { review, fit: fit?.analysis ?? null, overrides },
                      config.round,
                      config.count,
                      rng,
                    )
                : undefined,
            askFollowup: followups(),
          });
          document.getElementById("interview-session")?.scrollIntoView?.({ behavior: "instant" });
        }}
      />
      <InterviewSession interview={interview} />
      <InterviewResults
        answers={interview.finished}
        setup={interview.finishedSetup}
        current={phase === "results"}
        aiEnabled={aiEnabled}
        source={source}
        onAddCv={onAddCv}
        before={before}
        onPractiseWeak={(questions, card) => {
          const setup = interview.finishedSetup ?? { round: "general", role: "" };
          setBefore(card);
          interview.start({
            ...setup,
            count: questions.length,
            pick: () => questions.map((question) => ({ ...question, round: setup.round })),
            askFollowup: followups(),
          });
          document.getElementById("interview-session")?.scrollIntoView?.({ behavior: "instant" });
        }}
        onPractiseAgain={() => {
          interview.restart();
          document.getElementById("role-title")?.focus();
        }}
      />
    </>
  );
}
