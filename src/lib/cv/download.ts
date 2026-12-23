/** Makes a Word or PDF file here in the browser and hands it to the person. */
import { fileNameFor, type CvDraft } from "./draft";

export type FileKind = "docx" | "pdf";
/** What the page is: it goes in the file's name. */
export type PageKind = "CV" | "Cover-Letter" | "Interview-Practice";

function save(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The writers are loaded the first time they are needed. Gives back the file's name. */
export async function download(page: CvDraft, kind: FileKind, what: PageKind): Promise<string> {
  const name = `${fileNameFor(page, what)}.${kind}`;
  if (import.meta.env.SSR) return name;
  if (kind === "docx") {
    const { draftToDocx } = await import("./export-docx");
    save(
      draftToDocx(page),
      name,
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
  } else {
    const { draftToPdf, loadFonts } = await import("./export-pdf");
    save(
      await draftToPdf(page, await loadFonts(), what.replace("-", " ")),
      name,
      "application/pdf",
    );
  }
  return name;
}
