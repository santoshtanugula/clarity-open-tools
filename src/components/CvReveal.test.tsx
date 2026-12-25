import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CVCheckTool } from "./CVCheckTool";
import { DownloadBar } from "./DownloadButtons";
import { DEMO_CV } from "@/lib/cv/demo";
import { buildDraft } from "@/lib/cv/draft";
import { parseCv } from "@/lib/cv/parse";
import { sessionStore } from "@/lib/session";

vi.mock("@/lib/cv/download", () => ({ download: vi.fn(async () => "CV.pdf") }));

// Every name, firm and number here is made up.
const CV = `Rohan Pillai
EXPERIENCE
Executive, Contoso Traders    Jan 2020 – Present
• Responsible for daily sales reporting.
• Cut returns from 12% to 5% across 40 stores for retail clients.
• Handled customer queries.`;

const check = (text = CV) => {
  fireEvent.change(screen.getByLabelText("or paste the text"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: /check my cv/i }));
};
const share = () => screen.queryByRole("group", { name: "Share your result" });

afterEach(() => {
  cleanup();
  sessionStore.reset();
});

describe("the result of a CV check", () => {
  it("names how the CV reads, with its strongest line and the one to fix first", () => {
    render(<CVCheckTool />);
    check();
    expect(screen.getByRole("heading", { name: "a job description" })).toBeInTheDocument();
    const first = screen.getByRole("heading", { name: "Fix this one first" }).closest("div")!;
    expect(first).toHaveTextContent("Responsible for daily sales reporting.");
    const best = screen.getByRole("heading", { name: "Your strongest line" }).closest("div")!;
    expect(best).toHaveTextContent("Cut returns from 12% to 5%");
    fireEvent.click(within(first).getByRole("button", { name: /fix my lines/i }));
    expect(screen.getByRole("button", { name: "Fix" })).toHaveAttribute("aria-current", "step");
  });

  it("can be shared as text and links that hold no word of the CV", async () => {
    const writeText = vi.fn(async (_text: string) => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    render(<CVCheckTool />);
    check();
    fireEvent.click(within(share()!).getByRole("button", { name: /copy as text/i }));
    await waitFor(() => expect(screen.getByText("Copied. Paste it anywhere.")).toBeInTheDocument());
    const shared = [
      writeText.mock.calls[0]?.[0],
      ...within(share()!)
        .getAllByRole("link")
        .map((a) => decodeURIComponent(a.getAttribute("href") ?? "")),
    ].join(" ");
    expect(shared).toMatch(/My CV reads like a job description/);
    expect(shared).not.toMatch(/rohan|pillai|contoso|returns|retail/i);
    vi.unstubAllGlobals();
  });

  it("is not offered for sharing on the example or on the made-up CV", () => {
    render(<CVCheckTool />);
    expect(share()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /try a made-up one/i }));
    expect(share()).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Support the project" })).toBeNull();
    expect(screen.getByRole("link", { name: /now check your own cv/i })).toBeInTheDocument();
  });

  it("asks for a star only once there is a result", () => {
    render(<CVCheckTool />);
    const support = () => screen.queryByRole("complementary", { name: "Support the project" });
    expect(support()).toBeNull();
    expect(screen.getByText(/this page is from a made-up cv/i)).toBeInTheDocument();
    check();
    expect(support()).toBeInTheDocument();
    expect(screen.getByText(/this page is your cv/i)).toBeInTheDocument();
  });

  it("compares a job that is already in the box, without a second press", () => {
    render(<CVCheckTool />);
    fireEvent.change(screen.getByLabelText(/paste a job description/i), {
      target: { value: "Must have:\n- Excel and SQL\n- Sales reporting" },
    });
    check();
    expect(screen.getByText(/must-haves met/i)).toBeInTheDocument();
  });

  it("does not ask for a star when there was too little to score", () => {
    render(<CVCheckTool />);
    check("Asha Verma\nExperience\nClerk, Northwind   2019 - 2021\n- Managed 3 stores");
    expect(screen.getByText("Too few lines for a fair number.")).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Support the project" })).toBeNull();
  });

  it("shows the score to beat only when a link brought one", () => {
    const { rerender } = render(<CVCheckTool />);
    expect(screen.queryByText(/what does yours score/i)).toBeNull();
    rerender(<CVCheckTool beat={0} />);
    expect(screen.getByText(/scored 0\. What does yours score/)).toBeInTheDocument();
  });
});

describe("the follow card", () => {
  const page = buildDraft(parseCv(CV));
  const follow = () => screen.queryByRole("link", { name: /follow on linkedin/i });

  it("comes after a CV has been downloaded, not before", async () => {
    render(
      <DownloadBar page={page} what="CV">
        {null}
      </DownloadBar>,
    );
    expect(follow()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /pdf/i }));
    await waitFor(() => expect(follow()).toBeInTheDocument());
  });

  it("stays away from the made-up CV", async () => {
    render(
      <DownloadBar page={buildDraft(parseCv(DEMO_CV))} what="CV">
        {null}
      </DownloadBar>,
    );
    fireEvent.click(screen.getByRole("button", { name: /pdf/i }));
    await waitFor(() => expect(screen.getByText(/is in your downloads/)).toBeInTheDocument());
    expect(follow()).toBeNull();
  });

  it("stays away from other downloads", async () => {
    render(
      <DownloadBar page={page} what="Cover-Letter">
        {null}
      </DownloadBar>,
    );
    fireEvent.click(screen.getByRole("button", { name: /pdf/i }));
    await waitFor(() => expect(screen.getByText(/is in your downloads/)).toBeInTheDocument());
    expect(follow()).toBeNull();
  });
});
