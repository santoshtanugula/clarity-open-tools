import {
  ArrowRight,
  Keyboard,
  Mic,
  SkipForward,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";

import { QuestionQuoteBlock } from "./QuestionQuoteBlock";
import { findMisheard, fixMisheard } from "@/lib/interview/misheard";
import { UNSUPPORTED_MESSAGE } from "@/lib/interview/speech";
import type { Interview } from "@/lib/interview/useInterview";

/** Shown next to the microphone. The wording is deliberate: do not soften it. */
const VOICE_NOTE =
  "Your browser turns your voice into text. In Chrome, the audio goes to Google for that. Nothing is sent to us or saved.";
const TYPING_NOTE = "Nothing you type is sent to us or saved.";

export function InterviewSession({ interview }: { interview: Interview }) {
  const { phase, question, questions, index, text, interim, settling, notice, muted } = interview;
  const { followup } = interview;
  const total = questions.length;
  const listening = phase === "listening";
  const typing = phase === "typing";
  const thinking = phase === "thinking";
  /** A question is waiting for an answer (not while the follow-up is being fetched). */
  const inInterview = question !== null && !thinking;
  const canUseVoice = interview.voice !== "unavailable";
  const hasText = text.trim().length > 0;
  /** The answer can be edited once the microphone is off and the last words are in. */
  const editable = (typing || phase === "answered") && !settling;
  /** Only for spoken answers: typed words are the person's own. */
  const misheard = phase === "answered" && !settling ? findMisheard(text) : [];
  const lastQuestion = index + 1 === total;
  /** Pressing on leads to an AI follow-up rather than to a new question. */
  const followupNext = interview.aiInterviewer && followup === null && hasText;
  const nextLabel = followupNext ? "Continue" : lastQuestion ? "See my results" : "Next question";

  const status = listening
    ? "Listening..."
    : settling
      ? "Finishing your last words..."
      : hasText
        ? "Tap to add to your answer"
        : "Tap to answer";

  const eyebrow = followup
    ? `FOLLOW-UP · QUESTION ${index + 1} OF ${total}`
    : question
      ? `QUESTION ${index + 1} OF ${total}`
      : phase === "results"
        ? "INTERVIEW COMPLETE"
        : "YOUR INTERVIEW";

  return (
    <section id="interview-session" className="panel interview-session" aria-label="Your interview">
      <div className="section-title">
        <span className="eyebrow">{eyebrow}</span>
        {interview.canSpeak && (
          <button type="button" className="text-button" onClick={interview.toggleMute}>
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            {muted ? "Turn sound on" : "Turn sound off"}
          </button>
        )}
      </div>

      <div aria-live="polite">
        {question?.quote && !followup && <QuestionQuoteBlock quote={question.quote} />}
        <h2 className="current-question">
          {followup ??
            question?.text ??
            (phase === "results"
              ? "That was the last question."
              : "Your first question will appear here.")}
        </h2>
      </div>
      <p className="muted question-hint">
        {followup ? (
          <span className="ai-label">
            <Sparkles size={13} aria-hidden="true" /> A follow-up from the AI interviewer, on what
            you said.
          </span>
        ) : question ? (
          "Take a breath. You don’t need a perfect answer."
        ) : phase === "results" ? (
          "Your results are just below."
        ) : (
          "Choose your round above, then press “Start interview”."
        )}
      </p>

      {thinking && (
        <div className="ai-thinking" role="status">
          <span className="ai-dots" aria-hidden="true" />
          <p>The interviewer is thinking of a follow-up on what you said…</p>
          <button type="button" className="text-button" onClick={interview.skipFollowup}>
            <SkipForward size={15} aria-hidden="true" />
            Skip the follow-up
          </button>
        </div>
      )}

      {inInterview && interview.canSpeak && !muted && (
        <div className="flex justify-center">
          <button
            type="button"
            className="text-button"
            onClick={interview.hearAgain}
            disabled={listening}
          >
            <Volume2 size={15} />
            Hear the question again
          </button>
        </div>
      )}

      {inInterview && canUseVoice && !typing && (
        <div className="mic-control">
          <button
            type="button"
            className={`microphone ${listening ? "mic-active" : ""}`}
            aria-label={listening ? "Tap when done" : status}
            disabled={settling || interview.voice === "checking"}
            onClick={listening ? interview.stopListening : interview.startListening}
          >
            {listening ? <Square size={24} /> : <Mic size={30} />}
          </button>
          <strong aria-live="polite">{status}</strong>
          <small>{listening ? "Tap when done" : " "}</small>
        </div>
      )}

      {phase !== "results" && !typing && !thinking && (
        <div className={`flex justify-center text-center ${inInterview ? "" : "mt-6"}`}>
          <p className="muted max-w-[460px]">{canUseVoice ? VOICE_NOTE : UNSUPPORTED_MESSAGE}</p>
        </div>
      )}

      <div role="status" className={notice ? "sample-notice mt-5" : undefined}>
        {notice && <p>{notice}</p>}
      </div>

      {inInterview && !editable && (
        <div className="transcript-box mt-5">
          <span className="mini-label">LIVE TRANSCRIPT</span>
          {hasText || interim ? (
            <p className="break-words">
              {text}
              {hasText && interim ? " " : ""}
              {interim && <span className="italic opacity-70">{interim}</span>}
            </p>
          ) : (
            <p>Your words will appear here as you speak.</p>
          )}
        </div>
      )}

      {inInterview && editable && (
        <div className="typed-answer">
          <label className="field-label" htmlFor="typed-answer">
            Your answer
          </label>
          <textarea
            id="typed-answer"
            rows={5}
            value={text}
            placeholder={typing ? "Write your answer here, as you would say it." : undefined}
            onChange={(event) => interview.setText(event.target.value)}
          />
          <p className="input-hint">
            {phase === "answered" ? "Fix any words the browser misheard." : TYPING_NOTE}
          </p>
          {misheard.length > 0 && (
            <div className="misheard" role="group" aria-label="Did you mean">
              <span className="mini-label">DID YOU MEAN</span>
              {misheard.map((words) => (
                <button
                  type="button"
                  key={words.heard}
                  aria-label={`Change “${words.heard}” to “${words.meant}”`}
                  onClick={() => interview.setText(fixMisheard(text, words))}
                >
                  <s>{words.heard}</s>
                  <ArrowRight size={13} aria-hidden="true" />
                  <strong>{words.meant}</strong>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {inInterview && (
        <div className="flex flex-wrap items-center gap-x-6">
          {!typing && (
            <button type="button" className="text-button type-link" onClick={interview.typeInstead}>
              <Keyboard size={15} />
              Type instead
            </button>
          )}
          {typing && interview.voice === "available" && (
            <button
              type="button"
              className="text-button type-link"
              onClick={interview.useMicrophone}
            >
              <Mic size={15} />
              Use the microphone
            </button>
          )}
          {followup && (
            <button
              type="button"
              className="text-button type-link"
              onClick={interview.skipFollowup}
              disabled={settling}
            >
              <SkipForward size={15} aria-hidden="true" />
              Skip the follow-up
            </button>
          )}
        </div>
      )}

      {inInterview && (
        <div className="session-bottom">
          <span>
            {listening
              ? "Tap the microphone when you are done."
              : "One question at a time. At your own pace."}
          </span>
          <button
            type="button"
            className="button secondary"
            disabled={listening || settling}
            onClick={interview.next}
          >
            {nextLabel}
            <ArrowRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
