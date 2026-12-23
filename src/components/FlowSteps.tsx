import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useSession } from "@/lib/session";

/** Where the person is on the way from CV to job to interview. Shown on both tools. */
export function FlowSteps({ current }: { current: "cv" | "interview" }) {
  const session = useSession();
  const at = current === "interview" ? "interview" : session.review ? "job" : "cv";
  const steps = [
    { id: "cv", label: "Your CV", to: "/cv-check", hash: "cv-step", done: !!session.review },
    { id: "job", label: "The job", to: "/cv-check", hash: "job-step", done: !!session.fit },
    {
      id: "interview",
      label: "The interview",
      to: "/mock-interview",
      hash: "",
      done: session.practised,
    },
  ] as const;
  return (
    <nav className="flow-steps" aria-label="From CV to interview">
      <ol>
        {steps.map((step, i) => (
          <li
            key={step.id}
            className={`${step.done ? "is-done" : ""} ${at === step.id ? "is-current" : ""}`}
          >
            <Link
              to={step.to}
              {...(step.hash ? { hash: step.hash } : {})}
              aria-current={at === step.id ? "step" : undefined}
            >
              <span className="flow-dot">{step.done ? <Check size={14} /> : i + 1}</span>
              {step.label}
              {step.done && <span className="sr-only"> (done)</span>}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
