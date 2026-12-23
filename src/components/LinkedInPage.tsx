import { useMemo, type ReactNode } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";

import type { CvDraft } from "@/lib/cv/draft";
import {
  aboutOf,
  firstLook,
  headlineOf,
  LIMITS,
  linkedInProfile,
  type LinkedInChoices,
} from "@/lib/cv/linkedin";
import { CopyButton } from "./CopyButton";
import { PaperText } from "./PaperText";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

function Part({
  title,
  text,
  limit,
  children,
}: {
  title: string;
  text: string;
  limit?: number;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className="profile-part-head">
        <h4>
          {title}
          {limit && (
            <small className={text.length > limit ? "is-over" : ""}>
              {text.length.toLocaleString("en-IN")} of {limit.toLocaleString("en-IN")} characters
            </small>
          )}
        </h4>
        <CopyButton text={text} what={title} />
      </div>
      {children}
    </section>
  );
}

/** A LinkedIn profile made of the person's own CV, to copy across part by part. */
export function LinkedInPage({
  draft,
  job,
  choices,
  onChoices,
}: {
  draft: CvDraft;
  /** The job on the page, or "". Its skills come first. */
  job: string;
  choices: LinkedInChoices;
  onChoices: (choices: LinkedInChoices) => void;
}) {
  const profile = useMemo(() => linkedInProfile(draft, job), [draft, job]);
  const headline = headlineOf(profile, choices);
  const about = aboutOf(profile, choices);
  if (!profile.headlines.length || !profile.about.length) return null;

  const chosen =
    choices.headline === undefined ? (choices.headlineId ?? profile.headlines[0]?.id) : null;
  const look = firstLook(about);

  return (
    <section id="linkedin" className="panel clean-panel" aria-labelledby="linkedin-title">
      <div className="clean-head">
        <div>
          <h3 id="linkedin-title">Your LinkedIn profile</h3>
          <p className="muted">Written from your CV. Your phone number and email are left out.</p>
        </div>
        {Object.keys(choices).length > 0 && (
          <button type="button" className="text-button" onClick={() => onChoices({})}>
            <RotateCcw size={14} aria-hidden="true" /> Start again
          </button>
        )}
      </div>
      <div className="clean-body profile-body">
        <div className="profile-parts">
          <Part title="Headline" text={headline} limit={LIMITS.headline}>
            <fieldset className="profile-options">
              <legend className="sr-only">Pick a headline</legend>
              {profile.headlines.map((h) => (
                <label
                  key={h.id}
                  className={`profile-option${chosen === h.id ? " is-chosen" : ""}`}
                >
                  <input
                    type="radio"
                    name="linkedin-headline"
                    checked={chosen === h.id}
                    onChange={() => {
                      const { headline: _typed, ...rest } = choices;
                      onChoices({ ...rest, headlineId: h.id });
                    }}
                  />
                  <span>{h.text}</span>
                  <small>{h.why}</small>
                </label>
              ))}
            </fieldset>
            <p className="profile-hint">Or write your own</p>
            <div className="profile-box">
              <PaperText
                value={headline}
                label="Your headline"
                onChange={(value) => onChoices({ ...choices, headline: value })}
              />
            </div>
          </Part>

          <Part title="About" text={about} limit={LIMITS.about}>
            <div className="profile-box">
              <PaperText
                value={about}
                label="Your About section"
                paragraphs
                onChange={(value) => onChoices({ ...choices, about: value })}
              />
            </div>
            {choices.about === undefined && (
              <label className="letter-field">
                What do you want next?
                <textarea
                  rows={2}
                  maxLength={400}
                  value={choices.next ?? ""}
                  placeholder="One line only you can write."
                  onChange={(e) => onChoices({ ...choices, next: e.target.value })}
                />
              </label>
            )}
          </Part>

          {profile.skills.length > 0 && (
            <Part title="Skills" text={profile.skills.join(", ")}>
              <ul className="tailor-chips">
                {profile.skills.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </Part>
          )}

          {profile.jobs.some((j) => j.text) && (
            <section aria-label="Experience">
              <div className="profile-part-head">
                <h4>Experience</h4>
              </div>
              <div className="profile-jobs">
                {profile.jobs
                  .filter((j) => j.text)
                  .map((j) => (
                    <details key={j.id} className="profile-job">
                      <summary>
                        <span>
                          {j.title}
                          <small>{[j.company, j.dates].filter(Boolean).join(", ")}</small>
                        </span>
                        <ChevronDown size={18} aria-hidden="true" />
                      </summary>
                      <div>
                        <p>{j.text}</p>
                        <CopyButton text={j.text} what={j.title} />
                      </div>
                    </details>
                  ))}
              </div>
            </section>
          )}
        </div>

        <aside className="clean-side profile-side" aria-label="Preview">
          <p>What people see first on a phone</p>
          <div className="profile-card">
            <div>
              <span className="profile-face" aria-hidden="true">
                {initials(profile.name)}
              </span>
              <strong>{profile.name}</strong>
              {headline}
              <h5>About</h5>
              {look.text}
              {look.more && <em>… see more</em>}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
