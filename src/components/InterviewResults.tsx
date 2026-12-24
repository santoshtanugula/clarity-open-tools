import { StarPrompt } from "./StarPrompt";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Copy, Info, MessageSquare, RotateCcw } from "lucide-react";

import { useAnswerReviews, type ReviewState } from "./ai/useAnswerReviews";
import { QuestionQuoteBlock } from "./QuestionQuoteBlock";
import { ConnectAi } from "./ai/ConnectAi";
import { AiReviewBlock, AiReviewOffer } from "./InterviewAiReview";
import { DownloadBar } from "./DownloadButtons";
import { ModelAnswerBlock } from "./ModelAnswerBlock";
import { ProgressPanel } from "./ProgressPanel";
import { ShareCard } from "./ShareCard";
import { SampleNotice } from "./PageHeading";
import type { FeedbackLine, OverallSummary } from "@/lib/interview/delivery";
import {
  answersAsText,
  buildReport,
  formatDuration,
  PART_LABELS,
  PARTS,
  shapeAsText,
} from "@/lib/interview/report";
import { modelAnswers, type AnswerSource, type ModelAnswer } from "@/lib/interview/model-answer";
import { practicePage } from "@/lib/interview/practice-page";
import type { ReportItem } from "@/lib/interview/report";
import type { StoryShape } from "@/lib/interview/structure";
import { interviewEntries, useProgress } from "@/lib/progress";
import { interviewFacts } from "@/lib/share-card";
import { ROUNDS, type RoundId } from "@/lib/interview/questions";
import type { RecordedAnswer } from "@/lib/interview/useInterview";

/** Example results, shown only before the first interview. They are not about the reader. */
const sampleAnswers = [
  {
    title: "Tell me about yourself",
    seconds: 68,
    pace: 132,
    fillers: 3,
    feedback: [
      "You gave a clear picture of your experience and current role.",
      "Lead with your strongest achievement, then add context.",
      "Finish by connecting your experience to the role you want.",
    ],
  },
  {
    title: "Leading through change",
    seconds: 94,
    pace: 145,
    fillers: 5,
    feedback: [
      "Your example showed ownership and team leadership.",
      "Spend less time on the background and more on what you did.",
      "Include the outcome so the interviewer can see the impact.",
    ],
  },
  {
    title: "Choosing priorities",
    seconds: 52,
    pace: 128,
    fillers: 2,
    feedback: [
      "Your answer was concise and easy to follow.",
      "Add one real example of a trade-off you made.",
      "Explain how you kept stakeholders aligned.",
    ],
  },
];

const TITLE_ID = "interview-results-title";

export function InterviewResults({
  answers,
  setup = null,
  current,
  aiEnabled = false,
  source = null,
  onAddCv,
  onPractiseAgain,
}: {
  /** The last finished interview, or `null` before the first one. */
  answers: RecordedAnswer[] | null;
  /** The round and role of that interview, for the AI review. */
  setup?: { round: RoundId; role: string } | null;
  /** False once the person has gone on to practise again. */
  current: boolean;
  /** True when AI is switched on for the site. */
  aiEnabled?: boolean;
  /** The CV and job from CV Check. Null when there is no CV yet. */
  source?: AnswerSource | null;
  /** Goes to CV Check, to add a CV. */
  onAddCv?: (() => void) | undefined;
  onPractiseAgain: () => void;
}) {
  return (
    <section id="interview-results" className="results-section" aria-labelledby={TITLE_ID}>
      <div className="section-title">
        <h2 id={TITLE_ID} tabIndex={-1}>
          A little reflection goes a long way
        </h2>
        {answers === null && <span className="sample-badge">EXAMPLE RESULTS</span>}
      </div>
      {answers === null ? (
        <SampleResults />
      ) : (
        <RealResults
          answers={answers}
          setup={setup}
          current={current}
          aiEnabled={aiEnabled}
          source={source}
          onAddCv={onAddCv}
          onPractiseAgain={onPractiseAgain}
        />
      )}
      {answers !== null && <StarPrompt />}
    </section>
  );
}

function SampleResults() {
  return (
    <>
      <SampleNotice>
        This is an example of the feedback you will see. It is not about you. Start an interview
        above to get your own.
      </SampleNotice>
      <div className="summary-card interview-summary">
        <span className="tool-icon">
          <MessageSquare size={25} />
        </span>
        <div>
          <p className="eyebrow">OVERALL SUMMARY</p>
          <h3>Clear experience. Bring your impact to the front.</h3>
          <p>
            You sound thoughtful and prepared. Use specific examples, keep the background brief, and
            end with what changed.
          </p>
        </div>
      </div>
      <div className="answer-results">
        {sampleAnswers.map((answer, i) => (
          <article className="panel answer-card" key={answer.title}>
            <span className="eyebrow">ANSWER {i + 1}</span>
            <h3>{answer.title}</h3>
            <div className="answer-metrics">
              <div>
                <strong>
                  {answer.seconds}
                  <small> sec</small>
                </strong>
                <span>Answer length</span>
              </div>
              <div>
                <strong>{answer.pace}</strong>
                <span>Words per minute</span>
              </div>
              <div>
                <strong>{answer.fillers}</strong>
                <span>Filler words</span>
              </div>
            </div>
            <ul className="feedback-list">
              {answer.feedback.map((text) => (
                <li key={text}>
                  <Check size={14} />
                  {text}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </>
  );
}

function RealResults({
  answers,
  setup,
  current,
  aiEnabled,
  source,
  onAddCv,
  onPractiseAgain,
}: {
  answers: RecordedAnswer[];
  setup: { round: RoundId; role: string } | null;
  current: boolean;
  aiEnabled: boolean;
  source: AnswerSource | null;
  onAddCv: (() => void) | undefined;
  onPractiseAgain: () => void;
}) {
  const report = useMemo(() => buildReport(answers), [answers]);
  const models = useMemo(
    () =>
      source
        ? modelAnswers(
            answers.map((a) => a.question),
            source,
          )
        : answers.map(() => null),
    [answers, source],
  );
  const firstModel = models.findIndex(Boolean);
  const page = useMemo(
    () =>
      practicePage(report, models, {
        name: source?.draft.name ?? "",
        role: setup?.role ?? "",
        round: ROUNDS.find((r) => r.id === setup?.round)?.label ?? "",
      }),
    [report, models, source, setup],
  );
  const shareFacts = interviewFacts(interviewEntries(useProgress()));
  const reviews = useAnswerReviews(answers, setup, aiEnabled);
  const [copyState, setCopyState] = useState<{
    for: RecordedAnswer[];
    result: "copied" | "manual";
  }>();
  // A copy message belongs to the results it was made from, not to a later practice.
  const copied = copyState?.for === answers ? copyState.result : undefined;

  const copy = async () => {
    const text = answersAsText(report);
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(text);
      setCopyState({ for: answers, result: "copied" });
    } catch {
      // No clipboard, or the browser refused: show the text so it can be copied by hand.
      setCopyState({ for: answers, result: "manual" });
    }
  };

  return (
    <>
      {!current && (
        <div className="sample-notice">
          <p>
            These results are from your last practice. They will be replaced when you finish the
            next one.
          </p>
        </div>
      )}
      <Summary summary={report.summary} />
      {reviews.offer && (
        <AiReviewOffer
          asking={reviews.asking}
          onAsk={reviews.ask}
          onAccept={reviews.accept}
          onDecline={reviews.decline}
        />
      )}
      {reviews.ownHelps && <ConnectAi open lead="Get these reviews with your own free AI" />}
      {!source && onAddCv && report.summary.answered > 0 && (
        <div className="panel add-cv-band">
          <div>
            <h3>See what you could have said</h3>
            <p className="muted">Add your CV, and each answer is built from your own lines.</p>
          </div>
          <button type="button" className="button secondary" onClick={onAddCv}>
            Add my CV <ArrowRight size={16} />
          </button>
        </div>
      )}
      <div className="answer-grid">
        {report.items.map((item, i) => (
          <AnswerCard
            item={item}
            number={i + 1}
            key={item.answer.question.id}
            review={reviews.items[i]}
            onRetryReview={() => reviews.retry(i)}
            model={models[i] ?? null}
            openModel={i === firstModel}
          />
        ))}
      </div>
      {report.summary.answered > 0 && (
        <div className="panel practice-file">
          <DownloadBar page={page} what="Interview-Practice">
            <div>
              <h3>Keep this practice</h3>
              <p className="muted">Your answers, what to work on, and the answers from your CV.</p>
            </div>
          </DownloadBar>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="button primary" onClick={onPractiseAgain}>
          <RotateCcw size={16} /> Practise again
        </button>
        <button type="button" className="button secondary" onClick={copy}>
          <Copy size={16} /> Copy my answers
        </button>
      </div>
      <p role="status" className="input-hint">
        {copied === "copied" && "Copied. You can paste your answers into your notes."}
        {copied === "manual" &&
          "Copying did not work in this browser. Select the text below and copy it."}
      </p>
      {copied === "manual" && (
        <div className="typed-answer">
          <label className="field-label" htmlFor="answers-as-text">
            Your answers as text
          </label>
          <textarea
            id="answers-as-text"
            rows={8}
            readOnly
            value={answersAsText(report)}
            onFocus={(event) => event.target.select()}
          />
        </div>
      )}
      {report.summary.answered > 0 && shareFacts && (
        <div className="results-pair">
          <ProgressPanel kind="interview" />
          <ShareCard facts={shareFacts} />
        </div>
      )}
    </>
  );
}

function fillerList(summary: OverallSummary): string {
  return summary.topFillers
    .slice(0, 3)
    .map((filler) => `'${filler.word}' ${filler.count}`)
    .join(", ");
}

/** The totals in a sentence or two. Every figure comes straight from the summary. */
function totalsText(summary: OverallSummary): string {
  if (summary.answered === 0) {
    return "No answers were recorded. Practise again, and answer out loud or by typing.";
  }
  const parts: string[] = [];
  if (summary.spoken > 0 && summary.averageWordsPerMinute !== null) {
    parts.push(
      `You spoke for ${formatDuration(summary.totalSeconds)} in all, at about ${summary.averageWordsPerMinute} words a minute.`,
    );
    if (summary.typed > 0) {
      parts.push(
        summary.typed === 1
          ? "1 answer was typed, so its pace is not measured."
          : `${summary.typed} answers were typed, so their pace is not measured.`,
      );
    }
  } else {
    parts.push(
      `Your answers were typed (${summary.totalWords} words in all), so pace is not measured.`,
    );
  }
  parts.push(
    summary.totalFillers === 0
      ? "No filler words were found."
      : `${summary.totalFillers} filler ${summary.totalFillers === 1 ? "word" : "words"} in all: ${fillerList(summary)}.`,
  );
  return parts.join(" ");
}

function Summary({ summary }: { summary: OverallSummary }) {
  return (
    <div className="summary-card interview-summary items-start!">
      <span className="tool-icon">
        <MessageSquare size={25} />
      </span>
      <div>
        <p className="eyebrow">OVERALL SUMMARY</p>
        <h3>
          You answered {summary.answered} of {summary.questions}{" "}
          {summary.questions === 1 ? "question" : "questions"}.
        </h3>
        <p className="muted">{totalsText(summary)}</p>
        {summary.workOn.length > 0 && (
          <>
            <h4 className="field-label mt-4">To work on</h4>
            <ul className="feedback-list">
              {summary.workOn.map((point) => (
                <li key={point.rule}>
                  <ArrowRight size={14} />
                  {point.text}
                </li>
              ))}
            </ul>
          </>
        )}
        {summary.wentWell && (
          <>
            <h4 className="field-label mt-4">What went well</h4>
            <ul className="feedback-list">
              <li>
                <Check size={14} />
                {summary.wentWell.text}
              </li>
            </ul>
          </>
        )}
        {summary.spoken > 0 && (
          <p className="input-hint">
            Filler words are counted from the transcript. Speech-to-text can leave out sounds like
            “um”, so the true count may be higher.
          </p>
        )}
      </div>
    </div>
  );
}

const TONE_LABEL: Record<FeedbackLine["tone"], string> = {
  good: "Went well: ",
  improve: "To work on: ",
  note: "Note: ",
};

function ToneIcon({ tone }: { tone: FeedbackLine["tone"] }) {
  if (tone === "good") return <Check size={14} aria-hidden="true" />;
  if (tone === "improve") return <ArrowRight size={14} aria-hidden="true" />;
  return <Info size={14} aria-hidden="true" />;
}

/** The person's own words, coloured by what each part does, with a bar of the shares. */
function ShapedAnswer({ shape }: { shape: StoryShape }) {
  return (
    <>
      <div className="story-bar" role="img" aria-label={shapeAsText(shape.share)}>
        {PARTS.map((part) =>
          shape.share[part] > 0 ? (
            <span key={part} data-part={part} style={{ flexGrow: shape.share[part] }} />
          ) : null,
        )}
      </div>
      <ul className="story-key" aria-hidden="true">
        {PARTS.map((part) => (
          <li key={part} data-part={part}>
            <strong>{shape.share[part]}%</strong>
            {PART_LABELS[part]}
          </li>
        ))}
      </ul>
      <p className="story-text break-words whitespace-pre-wrap">
        {shape.pieces.map((piece, i) => (
          <span key={i} data-part={piece.part}>
            {piece.text}
          </span>
        ))}
      </p>
    </>
  );
}

function AnswerCard({
  item,
  number,
  review,
  onRetryReview,
  model,
  openModel,
}: {
  item: ReportItem;
  number: number;
  /** The AI review of this answer, when AI is on and the person agreed to it. */
  review?: ReviewState | undefined;
  onRetryReview: () => void;
  /** What the CV has to say to this question. */
  model: ModelAnswer | null;
  openModel: boolean;
}) {
  const { answer, analysis, againstCv } = item;
  const answered = analysis.words > 0;
  return (
    <article className="panel answer-card">
      <span className="eyebrow">ANSWER {number}</span>
      {answer.question.quote && <QuestionQuoteBlock quote={answer.question.quote} />}
      <h3>{answer.question.text}</h3>
      {answered && (
        <div className="answer-metrics">
          <div>
            {analysis.seconds !== null ? (
              <strong>
                {Math.round(analysis.seconds)}
                <small> sec</small>
              </strong>
            ) : (
              <strong>
                {analysis.words}
                <small> words</small>
              </strong>
            )}
            <span>Answer length</span>
          </div>
          <div>
            <strong>{analysis.wordsPerMinute ?? "–"}</strong>
            <span>
              {analysis.wordsPerMinute === null
                ? "Words per minute (not measured)"
                : "Words per minute"}
            </span>
          </div>
          <div>
            <strong>{analysis.fillerTotal}</strong>
            <span>Filler words</span>
          </div>
        </div>
      )}
      {answered && (
        <div className="transcript-box">
          <span className="mini-label">YOUR ANSWER</span>
          {analysis.shape ? (
            <ShapedAnswer shape={analysis.shape} />
          ) : (
            <p className="break-words whitespace-pre-wrap">{answer.text}</p>
          )}
        </div>
      )}
      {answer.followup && (
        <div className="transcript-box mt-3">
          <span className="mini-label">AI FOLLOW-UP</span>
          <p className="break-words font-medium text-foreground!">{answer.followup.question}</p>
          <span className="mini-label mt-3 block">YOUR ANSWER</span>
          <p className="break-words whitespace-pre-wrap">
            {answer.followup.text || "You did not answer the follow-up."}
          </p>
        </div>
      )}
      <ul className="feedback-list">
        {againstCv && (
          <li className="against-cv">
            <ToneIcon tone={againstCv.tone} />
            <span className="sr-only">{TONE_LABEL[againstCv.tone]}</span>
            {againstCv.text}
          </li>
        )}
        {analysis.feedback.map((line) => (
          <li key={line.rule}>
            <ToneIcon tone={line.tone} />
            <span className="sr-only">{TONE_LABEL[line.tone]}</span>
            {line.text}
          </li>
        ))}
      </ul>
      {analysis.next && (
        <div className="next-question">
          <span className="mini-label">THEY MAY ASK NEXT</span>
          <p>{analysis.next.text}</p>
          <small>{analysis.next.why}</small>
        </div>
      )}
      {model && <ModelAnswerBlock model={model} open={openModel} />}
      <h4 className="field-label mt-5">What a good answer contains</h4>
      <p className="muted">{answer.question.lookFor}</p>
      {review && <AiReviewBlock state={review} onRetry={onRetryReview} />}
    </article>
  );
}
