import { createFileRoute } from "@tanstack/react-router";
import { PageHeading } from "@/components/PageHeading";
import { CVInput } from "@/components/CVInput";
import { CVResults } from "@/components/CVResults";
export const Route = createFileRoute("/cv-check")({
  head: () => ({
    meta: [
      { title: "CV Check — Clarity Open Tools" },
      {
        name: "description",
        content:
          "Preview a private, line-by-line CV review and job-fit check. Free career tools by Clarity Lane.",
      },
      { property: "og:title", content: "CV Check — Clarity Open Tools" },
      {
        property: "og:description",
        content: "Make your experience and impact clearer. Explore the sample CV review.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CVCheck,
});
function CVCheck() {
  return (
    <div className="container tool-page">
      <PageHeading
        eyebrow="A CLEARER STORY, LINE BY LINE"
        title="CV Check"
        description="See what’s working in your CV, what’s missing, and whether a job is worth applying to."
      />
      <CVInput />
      <CVResults />
    </div>
  );
}
