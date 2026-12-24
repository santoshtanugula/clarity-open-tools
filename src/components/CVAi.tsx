import { useState } from "react";
import { FileCheck2, Sparkles } from "lucide-react";

import { AiConsentNotice } from "./ai/AiConsentNotice";
import { ConnectAi } from "./ai/ConnectAi";
import { AdjustedNote, AiText, CopyButton } from "./ai/AiText";
import { useAiClient } from "./ai/context";
import { useAiRequest, type AiRequestState } from "./ai/useAiRequest";
import { hasPlaceholder } from "@/lib/ai/placeholders";
import type { FitExplainInput, FitExplanation, Rewrite } from "@/lib/ai/types";

const FILL_IN = "Fill in the highlighted parts with your own facts before you use it.";

function AiLabel({ children }: { children: string }) {
  return (
    <p className="ai-label">
      <Sparkles size={13} aria-hidden="true" /> {children}
      <small>Check it before you use it</small>
    </p>
  );
}

/** Loading and error lines for an AI request, read out to screen readers as they change. */
function RequestStatus<T>({ state, loading }: { state: AiRequestState<T>; loading: string }) {
  return (
    <>
      <p role="status" className="muted text-[12px]">
        {state.status === "loading" && (
          <>
            <span className="ai-dots" aria-hidden="true" />{" "}
            {state.again ? "The free AI is busy. Trying again…" : loading}
          </>
        )}
        {state.status === "error" && state.message}
      </p>
      {state.status === "error" && state.ownHelps && <ConnectAi />}
    </>
  );
}

/**
 * "Make it stronger (AI)" under one CV line: two stronger versions, each with a copy
 * button and its placeholders marked.
 */
export function CVAiLine({
  text,
  role,
  onUse,
}: {
  text: string;
  role?: string | undefined;
  /** Puts a version into the clean CV in place of this line. */
  onUse?: ((version: string) => void) | undefined;
}) {
  const [used, setUsed] = useState<string | null>(null);
  const client = useAiClient();
  const { state, run, accept, decline } = useAiRequest<Rewrite>();
  const ask = () => run(() => client.rewrite({ line: text, role }));

  return (
    <div className="ai-action">
      {state.status === "consent" ? (
        <AiConsentNotice onAccept={accept} onDecline={decline} />
      ) : (
        state.status !== "done" && (
          <button
            type="button"
            className="text-button"
            onClick={ask}
            disabled={state.status === "loading"}
          >
            <Sparkles size={14} aria-hidden="true" /> Make it stronger (AI)
          </button>
        )
      )}
      <div aria-live="polite">
        <RequestStatus state={state} loading="Writing two stronger versions…" />
        {state.status === "done" && (
          <section className="ai-block" aria-label="Stronger versions of this line">
            <AiLabel>TWO STRONGER VERSIONS</AiLabel>
            <ol className="ai-versions">
              {state.data.versions.map((version, i) => (
                <li key={i}>
                  <p>
                    <AiText text={version} />
                  </p>
                  <span className="flex flex-wrap items-center gap-x-5">
                    <CopyButton text={version} label={`Copy version ${i + 1}`} />
                    {onUse && (
                      <button
                        type="button"
                        className="text-button"
                        aria-label={`Use version ${i + 1} in my clean CV`}
                        onClick={() => {
                          onUse(version);
                          setUsed(version);
                        }}
                      >
                        <FileCheck2 size={14} aria-hidden="true" />
                        {used === version ? "In your clean CV" : "Use in my clean CV"}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ol>
            {state.data.versions.some(hasPlaceholder) && (
              <p className="input-hint mt-2!">{FILL_IN}</p>
            )}
            {state.adjusted && <AdjustedNote />}
            <button type="button" className="text-button" onClick={ask}>
              Try two more
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

/**
 * "Explain my fit (AI)" at the foot of the job-fit card: a short summary, the gaps with
 * how to show them, and CV lines tailored to the job. `input` is read when the button is
 * pressed, so it always uses the person's latest corrections.
 */
export function CVAiFit({ input }: { input: () => FitExplainInput }) {
  const client = useAiClient();
  const { state, run, accept, decline } = useAiRequest<FitExplanation>();
  const ask = () => run(() => client.explainFit(input()));

  return (
    <div className="ai-action mt-5">
      {state.status === "consent" ? (
        <AiConsentNotice onAccept={accept} onDecline={decline} />
      ) : (
        state.status !== "done" && (
          <button
            type="button"
            className="button secondary"
            onClick={ask}
            disabled={state.status === "loading"}
          >
            <Sparkles size={15} aria-hidden="true" /> Explain my fit (AI)
          </button>
        )
      )}
      <div aria-live="polite">
        <RequestStatus state={state} loading="Reading your CV against the job…" />
        {state.status === "done" && <FitBody fit={state.data} adjusted={state.adjusted} />}
      </div>
      {state.status === "done" && (
        <button type="button" className="text-button" onClick={ask}>
          Explain again
        </button>
      )}
    </div>
  );
}

function FitBody({ fit, adjusted }: { fit: FitExplanation; adjusted: boolean }) {
  const anyPlaceholder = fit.tailored_bullets.some(hasPlaceholder);
  return (
    <section className="ai-block" aria-label="AI explanation of your fit">
      <AiLabel>YOUR FIT, EXPLAINED</AiLabel>
      <p className="mt-2 text-[13px]">
        <AiText text={fit.summary} />
      </p>
      {fit.gaps.length > 0 && (
        <>
          <h4 className="field-label mt-4">Gaps, and how to show them if you have them</h4>
          <ul className="ai-gaps">
            {fit.gaps.map((gap, i) => (
              <li key={i}>
                <strong>{gap.requirement}</strong>
                <span>
                  <em className="not-italic font-medium text-foreground">Why it matters: </em>
                  {gap.why}
                </span>
                <span>
                  <em className="not-italic font-medium text-foreground">How to show it: </em>
                  <AiText text={gap.how_to_show} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {fit.tailored_bullets.length > 0 && (
        <>
          <h4 className="field-label mt-4">Lines from your CV, tailored to this job</h4>
          <ol className="ai-versions">
            {fit.tailored_bullets.map((bullet, i) => (
              <li key={i}>
                <p>
                  <AiText text={bullet} />
                </p>
                <CopyButton text={bullet} label={`Copy tailored line ${i + 1}`} />
              </li>
            ))}
          </ol>
          {anyPlaceholder && <p className="input-hint mt-2!">{FILL_IN}</p>}
        </>
      )}
      {adjusted && <AdjustedNote />}
    </section>
  );
}
