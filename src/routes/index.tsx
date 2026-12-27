import { createFileRoute } from "@tanstack/react-router";
import { Check, LockKeyhole, Github, ArrowUpRight } from "lucide-react";
import { AiProvider } from "@/components/ai/AiProvider";
import { FreeAiStrip } from "@/components/ai/FreeAiMeter";
import { LiveBanner } from "@/components/live/LiveBanner";
import { GameBanner } from "@/components/GameBanner";
import { ToolCard } from "@/components/ToolCard";
import { siteAiClient } from "@/lib/ai/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Clarity Open Tools — Free career tools, no sign-up" },
      {
        name: "description",
        content:
          "Free, open-source CV and interview tools for mid-career professionals in India. Made by Clarity Lane.",
      },
      { property: "og:title", content: "Clarity Open Tools — Your next step, a little clearer" },
      {
        property: "og:description",
        content: "Two free career tools for mid-career professionals in India. No sign-up.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});
function Home() {
  return (
    <div className="container home">
      <section className="home-intro">
        <div className="intro-badge">
          <span /> SMALL TOOLS. CLEARER NEXT STEPS.
        </div>
        <h1>
          Free career tools.
          <br />
          <span>
            <span className="heading-phrase">Open source.</span>{" "}
            <span className="heading-phrase">No sign-up.</span>
          </span>
        </h1>
        <p>Made by Clarity Lane for mid-career professionals in India.</p>
        <div className="intro-detail">A little preparation can make a big difference.</div>
      </section>
      <section className="tools-grid" aria-label="Free career tools">
        <ToolCard />
        <ToolCard interview />
        <LiveBanner />
        <GameBanner />
      </section>
      <AiProvider client={siteAiClient}>
        <FreeAiStrip />
      </AiProvider>
      <section className="trust-row" aria-label="Our commitments">
        <span>
          <Check size={17} /> No sign-up
        </span>
        <span>
          <LockKeyhole size={16} /> Your CV stays in your browser unless you choose AI
        </span>
        <span>
          <Github size={17} /> Open source on GitHub
        </span>
      </section>
      <section className="home-bottom">
        <span className="eyebrow">BUILT FOR YOUR NEXT CHAPTER</span>
        <h2>You don’t have to figure it all out alone.</h2>
        <p>These tools are a starting point. A mentor can help you see the bigger picture.</p>
        <a href="https://claritylane.me">
          Meet Clarity Lane <ArrowUpRight size={16} />
        </a>
      </section>
    </div>
  );
}
