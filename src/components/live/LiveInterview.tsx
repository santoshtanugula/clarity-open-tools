import { useEffect, useMemo, useRef, useState } from "react";

import { useAiEnabled } from "../ai/context";
import { InterviewResults } from "../InterviewResults";
import { CallScreen } from "./CallScreen";
import { CallNotes } from "./CallNotes";
import { LiveSetup, type LiveChoice } from "./LiveSetup";
import { OpenOutside } from "./OpenOutside";
import { useLiveCall } from "./useLiveCall";
import { WaitingRoom } from "./WaitingRoom";
import { buildDraft } from "@/lib/cv/draft";
import { questionsFor } from "@/lib/live/interviewer";
import type { Preset } from "@/lib/live/preset";
import { pickQuestions, type Question } from "@/lib/interview/questions";
import { buildReport } from "@/lib/interview/report";
import { buildScorecard, type Scorecard } from "@/lib/interview/scorecard";
import { pickTailored } from "@/lib/interview/tailored";
import type { AskedQuestion } from "@/lib/interview/useInterview";
import { progressStore } from "@/lib/progress";
import { sessionStore, useSession } from "@/lib/session";

/** The live interview: setting it up, the call itself, and the notes afterwards. */
export function LiveInterview({ onAddCv, preset }: { onAddCv?: () => void; preset?: Preset }) {
  const live = useLiveCall();
  const session = useSession();
  const aiEnabled = useAiEnabled();
  const [choice, setChoice] = useState<LiveChoice | null>(null);
  /** The marks a second go at a question is compared with. */
  const [before, setBefore] = useState<Scorecard | null>(null);
  const { review, draft, jobText, fit, overrides } = session;
  const { result, stage } = live;

  const source = useMemo(
    () => (review ? { draft: draft ?? buildDraft(review.parsed), job: jobText } : null),
    [review, draft, jobText],
  );

  const begin = (next: LiveChoice, questions: readonly Question[], again = false) => {
    setChoice(next);
    live.prepare({ ...next, questions, again }, next.voice);
  };

  const start = (next: LiveChoice) => {
    const count = questionsFor(next.minutes);
    setBefore(null);
    begin(
      next,
      next.personal && review
        ? pickTailored({ review, fit: fit?.analysis ?? null, overrides }, next.round, count)
        : pickQuestions(next.round, count),
    );
  };

  const askAgain = (questions: AskedQuestion[], card: Scorecard | null) => {
    if (!choice) return;
    setBefore(card);
    begin(
      choice,
      questions.map((question) => ({ ...question, round: choice.round })),
      true,
    );
  };

  // When the call is over, bring the notes into view and tell screen readers.
  const counted = useRef(result);
  useEffect(() => {
    if (stage !== "ended" || !result || counted.current === result) return;
    counted.current = result;
    window.scrollTo({ top: 0, behavior: "instant" });
    document.getElementById("call-notes-title")?.focus({ preventScroll: true });
    if (result.answers.some((answer) => answer.question.quote))
      sessionStore.set({ practised: true });
    const { summary, fillersKnown } = buildReport(result.answers);
    // The progress lines draw filler words too, so a call that could not count them stays out.
    if (summary.answered === 0 || !fillersKnown) return;
    progressStore.add({
      kind: "interview",
      at: Date.now(),
      answered: summary.answered,
      words: summary.totalWords,
      fillers: summary.totalFillers,
      pace: summary.averageWordsPerMinute,
    });
  }, [stage, result]);

  if (stage === "waiting" && choice) return <WaitingRoom live={live} choice={choice} />;
  if (stage === "call" && live.state && choice)
    return <CallScreen live={live} state={live.state} choice={choice} />;
  if (stage === "ended" && result) {
    const answered = result.answers.some((answer) => answer.text);
    const card = buildScorecard(buildReport(result.answers), result.setup.round);
    return (
      <>
        <CallNotes
          result={result}
          card={card}
          before={before}
          onAgain={(question) => askAgain([question], card)}
          onNew={live.backToSetup}
        />
        {answered && (
          <InterviewResults
            answers={result.answers}
            setup={result.setup}
            current
            aiEnabled={aiEnabled}
            source={source}
            onAddCv={onAddCv}
            before={before}
            onPractiseWeak={(questions, weakCard) => askAgain(questions, weakCard)}
            onPractiseAgain={live.backToSetup}
          />
        )}
      </>
    );
  }
  return (
    <>
      <header className="live-heading">
        <h1>An interview that talks back</h1>
        <p>
          She asks, you answer out loud, and she picks up on what you said. No score until it ends.
        </p>
      </header>
      <OpenOutside />
      <LiveSetup
        session={session}
        last={choice}
        preset={preset}
        onStart={start}
        onAddCv={onAddCv}
      />
    </>
  );
}
