import { ChevronDown, FileText, PencilLine } from "lucide-react";

import type { ModelAnswer, ModelPart } from "@/lib/interview/model-answer";
import { PARTS } from "@/lib/interview/report";

/** The answer the person's own CV gives, part by part, with a gap where only they know. */
export function ModelAnswerBlock({ model, open }: { model: ModelAnswer; open: boolean }) {
  const said = model.parts.filter((p) => p.from !== null).length;
  const toAdd = model.parts.length - said;
  return (
    <details className="model-answer" open={open}>
      <summary>
        <span className="model-title">
          <FileText size={16} aria-hidden="true" /> An answer from your own CV
        </span>
        <small>{toAdd === 0 ? "Ready to say" : `${toAdd} for you to add`}</small>
        <ChevronDown className="model-chevron" size={18} aria-hidden="true" />
      </summary>
      <dl>
        {PARTS.map((part) => {
          const lines = model.parts.filter((p) => p.part === part);
          return lines.length ? (
            <div key={part} data-part={part}>
              <dt>{model.labels[part]}</dt>
              <dd>
                {lines.map((p) => (
                  <Said key={p.text} part={p} />
                ))}
              </dd>
            </div>
          ) : null;
        })}
      </dl>
    </details>
  );
}

function Said({ part }: { part: ModelPart }) {
  if (part.from !== null) return <p>{part.text}</p>;
  return (
    <p className="model-gap">
      <PencilLine size={14} aria-hidden="true" />
      <span>
        <span className="sr-only">For you to add: </span>
        {part.text}
      </span>
    </p>
  );
}
