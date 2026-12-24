import { createFileRoute } from "@tanstack/react-router";
import { ConnectAiReturn } from "@/components/ConnectAiReturn";

export const Route = createFileRoute("/connect-ai")({
  head: () => ({
    meta: [
      { title: "Connect your own AI — Clarity Open Tools" },
      { name: "description", content: "Finishes connecting your own AI account." },
      { name: "robots", content: "noindex" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: ConnectAiReturn,
});
