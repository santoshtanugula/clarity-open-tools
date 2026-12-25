import { useEffect, useState, type FormEvent } from "react";
import { FileText, Phone } from "lucide-react";

import { AiConsentNotice } from "../ai/AiConsentNotice";
import { ConnectAi } from "../ai/ConnectAi";
import { consentStore } from "@/lib/ai/consent";
import { loadCatalog, TOP_PICKS, type AiModel } from "@/lib/ai/models";
import { useOwnAi } from "@/lib/ai/own-ai";
import { callCents } from "@/lib/ai/own-voice";
import { jobTitle } from "@/lib/cv/keywords";
import { ROUNDS, type RoundId } from "@/lib/interview/questions";
import { LENGTHS, type Format, type Manner, type Minutes } from "@/lib/live/interviewer";
import type { Preset } from "@/lib/live/preset";
import type { CareerSession } from "@/lib/session";

export interface LiveChoice {
  role: string;
  round: RoundId;
  manner: Manner;
  format: Format;
  minutes: Minutes;
  /** True to ask about the person's own CV and job. */
  personal: boolean;
  /** True to hear and speak through the person's own account, which costs a little. */
  voice: boolean;
}

const FIRST: LiveChoice = {
  role: "",
  round: "manager",
  manner: "friendly",
  format: "person",
  minutes: 5,
  personal: true,
  voice: false,
};

const MANNERS: { id: Manner; label: string; says: string }[] = [
  { id: "friendly", label: "Friendly", says: "Relaxed. Thanks you and asks a little more." },
  { id: "quiet", label: "Quiet", says: "Says very little and lets you fill the silence." },
  { id: "tough", label: "Tough", says: "Presses you on anything vague, up to three times." },
];

const FORMATS: { id: Format; label: string }[] = [
  { id: "person", label: "A person" },
  { id: "screening", label: "An AI screening call" },
];

function centsText(cents: number): string {
  if (cents < 1) return "under 1 US cent";
  const rounded = Math.ceil(cents);
  return `about ${rounded} US ${rounded === 1 ? "cent" : "cents"}`;
}

/** Today's price of the model they chose. Null until it is known, or for free models. */
function useChosenModel(id: string | undefined): AiModel | null {
  const [model, setModel] = useState<AiModel | null>(null);
  useEffect(() => {
    let live = true;
    setModel(TOP_PICKS.find((pick) => pick.id === id) ?? null);
    if (id)
      void loadCatalog().then((list) => {
        const found = list.find((one) => one.id === id);
        if (live && found) setModel(found);
      });
    return () => {
      live = false;
    };
  }, [id]);
  return model;
}

function Choice<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="live-options">
        {options.map(({ id, label }) => (
          <label className={`picker ${value === id ? "selected" : ""}`} key={id}>
            <input
              type="radio"
              name={name}
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function LiveSetup({
  session,
  last,
  preset,
  onStart,
  onAddCv,
}: {
  session: CareerSession;
  /** What was chosen for the last call. */
  last: LiveChoice | null;
  /** What the link that brought them here had already chosen. */
  preset?: Preset | undefined;
  onStart: (choice: LiveChoice) => void;
  onAddCv?: (() => void) | undefined;
}) {
  const own = useOwnAi();
  const job = session.fit?.job ?? "";
  const [choice, setChoice] = useState<LiveChoice>(
    () => last ?? { ...FIRST, ...preset, role: jobTitle(job) },
  );
  /** Null until they touch the switch: then it follows whether they chose a paid AI. */
  const [voiceChoice, setVoiceChoice] = useState<boolean | null>(last ? last.voice : null);
  const [asking, setAsking] = useState(false);
  const model = useChosenModel(own.model?.id);
  const voice = Boolean(own.key) && (voiceChoice ?? own.model !== null);
  const change = (changes: Partial<LiveChoice>) => setChoice((now) => ({ ...now, ...changes }));
  const cents = centsText(callCents(choice.minutes, own.model ? model : null));

  const go = () => onStart({ ...choice, voice, role: choice.role.trim() });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (own.key && consentStore.get() !== "granted") {
      setAsking(true);
      return;
    }
    go();
  };

  return (
    <form className="live-setup" onSubmit={submit}>
      <div className="live-setup-main">
        <Choice
          legend="Who is interviewing you?"
          name="round"
          options={ROUNDS}
          value={choice.round}
          onChange={(round) => change({ round })}
        />
        <Choice
          legend="It should feel like"
          name="format"
          options={FORMATS}
          value={choice.format}
          onChange={(format) => change({ format })}
        />
        <div>
          <Choice
            legend="Interviewer"
            name="manner"
            options={MANNERS}
            value={choice.manner}
            onChange={(manner) => change({ manner })}
          />
          <p className="live-note">{MANNERS.find((m) => m.id === choice.manner)?.says}</p>
        </div>
        <Choice
          legend="How long"
          name="minutes"
          options={LENGTHS.map(({ minutes }) => ({ id: minutes, label: `${minutes} min` }))}
          value={choice.minutes}
          onChange={(minutes) => change({ minutes })}
        />
        {session.review ? (
          <label className="ai-switch live-switch">
            <input
              type="checkbox"
              role="switch"
              checked={choice.personal}
              onChange={(event) => change({ personal: event.target.checked })}
            />
            <span className="ai-switch-track" aria-hidden="true" />
            <span>{job ? "Ask about my CV and this job" : "Ask about my CV"}</span>
          </label>
        ) : (
          onAddCv && (
            <button type="button" className="live-link" onClick={onAddCv}>
              <FileText size={18} aria-hidden="true" /> Get asked about my own CV and job
            </button>
          )
        )}
      </div>

      <div className="live-setup-side">
        <h2>Whose AI should run it?</h2>
        <p className="live-note">
          {own.key
            ? "Yours is connected. It listens to each answer and asks about what you said."
            : "It works without any. With your own, she asks about exactly what you said."}
        </p>
        <ConnectAi lead="Connect my own AI" shared={false} />
        {own.key && (
          <>
            <label className="ai-switch live-switch">
              <input
                type="checkbox"
                role="switch"
                checked={voice}
                onChange={(event) => setVoiceChoice(event.target.checked)}
              />
              <span className="ai-switch-track" aria-hidden="true" />
              <span>Let it hear me and speak its own words</span>
            </label>
            <p className="live-note" role="status">
              {voice
                ? `This ${choice.minutes}-minute call costs ${cents}. An estimate, paid from your OpenRouter credit.`
                : own.model
                  ? "It picks from her recorded questions, and your browser does the listening."
                  : "Free: it picks from her recorded questions, and your browser does the listening."}
            </p>
          </>
        )}
      </div>
      {asking ? (
        <AiConsentNotice
          voice={voice}
          onAccept={() => {
            consentStore.set("granted");
            setAsking(false);
            go();
          }}
          onDecline={() => setAsking(false)}
        />
      ) : (
        <button type="submit" className="button primary live-start">
          <Phone size={19} aria-hidden="true" />
          <span>
            Start the interview
            {voice && <small>{cents}, from your credit</small>}
          </span>
        </button>
      )}
    </form>
  );
}
