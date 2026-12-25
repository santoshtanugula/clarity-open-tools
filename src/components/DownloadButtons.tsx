import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";

import { download, type FileKind, type PageKind } from "@/lib/cv/download";
import { isMadeUp } from "@/lib/cv/demo";
import { draftToText, type CvDraft } from "@/lib/cv/draft";
import { FollowCard } from "./Support";

type Saving =
  { state: "idle" | "working" } | { state: "saved" | "failed"; message: string; page: CvDraft };

/** The bar above a page: something on the left, the two files on the right, and how it went. */
export function DownloadBar({
  page,
  what,
  children,
}: {
  page: CvDraft;
  what: PageKind;
  children: ReactNode;
}) {
  const [saving, setSaving] = useState<Saving>({ state: "idle" });
  const run = async (kind: FileKind) => {
    setSaving({ state: "working" });
    try {
      const name = await download(page, kind, what);
      setSaving({ state: "saved", message: `${name} is in your downloads.`, page });
    } catch (error) {
      // Only our own fixed message is shown: nothing from the CV is ever put into an error.
      const known = error instanceof Error && error.name === "PdfLettersError";
      setSaving({
        state: "failed",
        message: known ? error.message : "That did not work. Try again, or pick the other format.",
        page,
      });
    }
  };
  // The message is about the page as it was then, so it goes when something is edited.
  const message = "message" in saving && saving.page === page ? saving.message : "";
  return (
    <>
      <div className="clean-bar">
        {children}
        <div className="clean-downloads">
          {(["docx", "pdf"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              className={`button ${kind === "pdf" ? "primary" : "secondary"}`}
              disabled={saving.state === "working"}
              onClick={() => void run(kind)}
            >
              <Download size={15} aria-hidden="true" /> {kind === "pdf" ? "PDF" : "Word"}
              <span className="sr-only"> file: download</span>
            </button>
          ))}
        </div>
      </div>
      <p
        aria-live="polite"
        className={`clean-status${saving.state === "failed" ? " is-error" : ""}`}
      >
        {message}
      </p>
      {what === "CV" && message && saving.state === "saved" && !isMadeUp(draftToText(page)) && (
        <FollowCard />
      )}
    </>
  );
}
