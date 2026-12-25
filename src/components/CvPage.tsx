import type { CSSProperties } from "react";
import type { PageLine } from "@/lib/cv/reading";

/** The CV as a sheet of paper with a highlighter run over it. Shapes only, never the words. */
export function CvPage({ page, sweep = false }: { page: PageLine[]; sweep?: boolean }) {
  return (
    <div
      className={`cv-page${sweep ? " is-sweeping" : ""}`}
      style={{ "--lines": page.length } as CSSProperties}
      aria-hidden="true"
    >
      <i className="cv-page-name" />
      <i className="cv-page-contact" />
      <div className="cv-page-lines">
        {page.map((line, i) => (
          <i
            key={i}
            className={line.opens ? "opens-job" : undefined}
            style={
              {
                width: `${line.width * 100}%`,
                "--marked": line.score / 10,
                "--at": i / page.length,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
