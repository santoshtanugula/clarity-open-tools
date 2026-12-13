import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeading } from "@/components/PageHeading";
import { InterviewSetup } from "@/components/InterviewSetup";
import { InterviewSession } from "@/components/InterviewSession";
import { InterviewResults } from "@/components/InterviewResults";
export const Route = createFileRoute("/mock-interview")({
  head: () => ({
    meta: [
      { title: "Mock Interview — Clarity Open Tools" },
      {
        name: "description",
        content:
          "Preview interview practice for your next career move, with sample questions and feedback by Clarity Lane.",
      },
      { property: "og:title", content: "Mock Interview — Clarity Open Tools" },
      {
        property: "og:description",
        content: "A calm space to practise. Explore sample interview questions and feedback.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MockInterview,
});
function MockInterview() {
  const [session, setSession] = useState({ count: 5, started: false, id: 0 });
  return (
    <div className="container tool-page">
      <PageHeading
        eyebrow="FIND YOUR WORDS. BUILD YOUR CONFIDENCE."
        title="Mock Interview"
        description="A calm space to practise out loud, reflect on your answers, and feel a little more prepared."
      />
      <InterviewSetup
        onStart={(count) => {
          setSession({ count, started: true, id: session.id + 1 });
          document.getElementById("interview-session")?.scrollIntoView({ behavior: "instant" });
        }}
      />
      <InterviewSession key={session.id} count={session.count} started={session.started} />
      <InterviewResults />
    </div>
  );
}
