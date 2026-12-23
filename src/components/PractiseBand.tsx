import { ArrowRight, Mic } from "lucide-react";
import { QuestionQuoteBlock } from "./QuestionQuoteBlock";
import type { Question } from "@/lib/interview/questions";

/** The step from CV Check into Mock Interview, with the first few questions to expect. */
export function PractiseBand({
  questions,
  withJob,
  onPractise,
}: {
  questions: Question[];
  withJob: boolean;
  onPractise: () => void;
}) {
  if (!questions.length) return null;
  return (
    <section className="practise-band" aria-labelledby="practise-title">
      <div className="practise-head">
        <div>
          <h3 id="practise-title">
            {withJob ? "Now practise the interview for this job" : "Now practise talking about it"}
          </h3>
          <p>
            {withJob
              ? "Questions about your own lines and the gaps an interviewer will spot."
              : "Questions about your own CV lines. Add a job above to be asked about that too."}
          </p>
        </div>
        <button type="button" className="button practise-button" onClick={onPractise}>
          <Mic size={16} /> Start the mock interview <ArrowRight size={16} />
        </button>
      </div>
      <ul>
        {questions.map((question) => (
          <li key={question.id}>
            {question.quote && <QuestionQuoteBlock quote={question.quote} />}
            <p>{question.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
