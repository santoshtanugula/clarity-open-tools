import { useEffect } from "react";

import { InterviewResults } from "./InterviewResults";
import { InterviewSession } from "./InterviewSession";
import { InterviewSetup } from "./InterviewSetup";
import { useInterview, type InterviewAdapters } from "@/lib/interview/useInterview";

/**
 * The whole Mock Interview tool: setup, the interview itself, and the results.
 * `adapters` is only for tests; in the browser the tool uses the browser's own voice.
 */
export function InterviewTool({ adapters }: { adapters?: Partial<InterviewAdapters> }) {
  const interview = useInterview(adapters);
  const { phase } = interview;

  // When the last answer is in, bring the results into view and tell screen readers.
  useEffect(() => {
    if (phase !== "results") return;
    document.getElementById("interview-results")?.scrollIntoView?.({ behavior: "instant" });
    document.getElementById("interview-results-title")?.focus({ preventScroll: true });
  }, [phase]);

  return (
    <>
      <InterviewSetup
        inProgress={phase !== "setup" && phase !== "results"}
        onStart={(config) => {
          interview.start(config);
          document.getElementById("interview-session")?.scrollIntoView?.({ behavior: "instant" });
        }}
      />
      <InterviewSession interview={interview} />
      <InterviewResults
        answers={interview.finished}
        current={phase === "results"}
        onPractiseAgain={() => {
          interview.restart();
          document.getElementById("role-title")?.focus();
        }}
      />
    </>
  );
}
