import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AiProvider } from "./ai/AiProvider";
import { AI_CONSENT_TEXT } from "./ai/AiConsentNotice";
import { CVCheckTool } from "./CVCheckTool";
import { openStep } from "./open-step";
import { AI_MESSAGES, type AiClient } from "@/lib/ai/client";
import type { FreeUse } from "@/lib/ai/free-use";
import { consentStore } from "@/lib/ai/consent";
import { ownAi } from "@/lib/ai/own-ai";
import { RETRY } from "@/lib/ai/retry";
import type { AiResult, Debrief, FitExplanation, Rewrite } from "@/lib/ai/types";

// Every name, firm and number here is made up.
const CV_TEXT = `Meera Iyer
Pune | meera.iyer@example.com

EXPERIENCE
Senior Manager, Northwind Retail    Apr 2019 – Present
• Led a team of 8 area managers across 40 stores, cutting stock-outs from 12% to 5%.
• Responsible for weekly reporting and stakeholder updates.
• Negotiated new transport contracts for the west region.`;

const JOB_TEXT = `Requirements
- 8+ years in retail operations
- Experience with SAP
- Strong stakeholder management`;

const WEAK_LINE = "Responsible for weekly reporting and stakeholder updates.";

const REWRITE: Rewrite = {
  versions: [
    "Ran weekly reporting for [how many] stakeholders, cutting [what] by [by what %].",
    "Led weekly stakeholder updates that [result].",
  ],
};

const FIT: FitExplanation = {
  summary: "You have retail operations leadership. SAP is not shown. Stakeholder work is there.",
  gaps: [
    {
      requirement: "SAP",
      why: "The job runs its stock planning on it.",
      how_to_show: "If you have used SAP, name the module in a line, such as [module].",
    },
  ],
  tailored_bullets: ["Led 8 area managers across 40 stores, cutting stock-outs to [number]."],
};

function mockClient(overrides: Partial<AiClient> = {}) {
  return {
    status: vi.fn(async () => true),
    freeUse: vi.fn(async (): Promise<FreeUse> => ({ status: "unknown" })),
    followup: vi.fn(async () => ({ ok: false, code: "failed" }) as const),
    review: vi.fn(async () => ({ ok: false, code: "failed" }) as const),
    debrief: vi.fn(async (): Promise<AiResult<Debrief>> => ({ ok: false, code: "failed" })),
    rewrite: vi.fn(async (): Promise<AiResult<Rewrite>> => ({
      ok: true,
      data: REWRITE,
      adjusted: false,
    })),
    explainFit: vi.fn(async (): Promise<AiResult<FitExplanation>> => ({
      ok: true,
      data: FIT,
      adjusted: true,
    })),
    ...overrides,
  };
}

async function renderTool(client: AiClient | null) {
  render(
    client ? (
      <AiProvider client={client}>
        <CVCheckTool />
      </AiProvider>
    ) : (
      <CVCheckTool />
    ),
  );
  await act(async () => {});
}

const results = () => within(screen.getByRole("region", { name: /your cv, a little clearer/i }));
const fitCard = () => within(screen.getByRole("region", { name: "Job fit" }));

function check() {
  fireEvent.change(screen.getByLabelText("or paste the text"), { target: { value: CV_TEXT } });
  fireEvent.click(screen.getByRole("button", { name: /check my cv/i }));
}

function checkFit() {
  fireEvent.change(screen.getByLabelText(/job description/i), { target: { value: JOB_TEXT } });
  fireEvent.click(screen.getByRole("button", { name: /check my fit/i }));
}

/** The card of the line that holds `text`. */
const lineCard = (text: string) => {
  openStep("Fix");
  // The same line can also appear as an example under "Fix first".
  const line = results()
    .getAllByText(text)
    .find((element) => element.closest("article.cv-line"));
  return within(line?.closest("article") as HTMLElement);
};

RETRY.waitMs = 0;

afterEach(() => {
  cleanup();
  ownAi.reset();
  consentStore.reset();
  vi.restoreAllMocks();
});

describe("CV Check with AI off", () => {
  it("shows no AI buttons without a client", async () => {
    await renderTool(null);
    check();
    checkFit();
    expect(screen.queryByRole("button", { name: /\(AI\)/ })).not.toBeInTheDocument();
  });

  it("shows no AI buttons when the server says AI is off", async () => {
    await renderTool(mockClient({ status: vi.fn(async () => false) }));
    check();
    checkFit();
    expect(screen.queryByRole("button", { name: /\(AI\)/ })).not.toBeInTheDocument();
  });

  it("never offers AI on the example results", async () => {
    await renderTool(mockClient());
    expect(screen.getByText("EXAMPLE RESULTS")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /\(AI\)/ })).not.toBeInTheDocument();
  });
});

describe("Make it stronger (AI)", () => {
  it("asks for consent first, then shows two versions with copy buttons and marked placeholders", async () => {
    const client = mockClient();
    await renderTool(client);
    check();
    const card = lineCard(WEAK_LINE);
    fireEvent.click(card.getByRole("button", { name: "Make it stronger (AI)" }));

    expect(card.getByText(AI_CONSENT_TEXT)).toBeInTheDocument();
    expect(client.rewrite).not.toHaveBeenCalled();
    fireEvent.click(card.getByRole("button", { name: "Use AI" }));

    expect(client.rewrite).toHaveBeenCalledWith({
      line: WEAK_LINE,
      role: expect.stringContaining("Senior Manager, Northwind Retail"),
    });
    await waitFor(() => expect(card.getByText("TWO STRONGER VERSIONS")).toBeInTheDocument());
    const versions = card.getByRole("region", { name: "Stronger versions of this line" });
    expect(within(versions).getAllByRole("listitem")).toHaveLength(2);
    expect(card.getByRole("button", { name: "Copy version 1" })).toBeInTheDocument();
    expect(card.getByRole("button", { name: "Copy version 2" })).toBeInTheDocument();
    const marks = [...versions.querySelectorAll("mark.ai-placeholder")].map((m) => m.textContent);
    expect(marks).toEqual(["[how many]", "[what]", "[by what %]", "[result]"]);
    expect(card.getByText(/Fill in the highlighted parts/)).toBeInTheDocument();
    expect(card.queryByText(/We removed a number/)).not.toBeInTheDocument();
  });

  it("copies a version", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    consentStore.set("granted");
    await renderTool(mockClient());
    check();
    const card = lineCard(WEAK_LINE);
    fireEvent.click(card.getByRole("button", { name: "Make it stronger (AI)" }));
    await waitFor(() => card.getByRole("button", { name: "Copy version 1" }));
    fireEvent.click(card.getByRole("button", { name: "Copy version 1" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(REWRITE.versions[0]));
    expect(card.getByText("Copied")).toBeInTheDocument();
  });

  it("leaves things as they were after 'No thanks'", async () => {
    const client = mockClient();
    await renderTool(client);
    check();
    const card = lineCard(WEAK_LINE);
    fireEvent.click(card.getByRole("button", { name: "Make it stronger (AI)" }));
    fireEvent.click(card.getByRole("button", { name: "No thanks" }));
    expect(client.rewrite).not.toHaveBeenCalled();
    expect(card.queryByText(AI_CONSENT_TEXT)).not.toBeInTheDocument();
    expect(card.getByRole("button", { name: "Make it stronger (AI)" })).toBeInTheDocument();
    // The fixed-rule score is still there.
    expect(card.getByTestId("line-score")).toBeInTheDocument();
  });

  it("says when the number guard removed a made-up number", async () => {
    consentStore.set("granted");
    await renderTool(
      mockClient({
        rewrite: vi.fn(async () => ({
          ok: true as const,
          data: {
            versions: ["Ran reporting for [number] teams.", "Led updates."] as [string, string],
          },
          adjusted: true,
        })),
      }),
    );
    check();
    const card = lineCard(WEAK_LINE);
    fireEvent.click(card.getByRole("button", { name: "Make it stronger (AI)" }));
    await waitFor(() =>
      expect(card.getByText(/We removed a number the AI made up/)).toBeInTheDocument(),
    );
  });

  it("shows the plain message when the AI is busy, and the line keeps its score", async () => {
    consentStore.set("granted");
    await renderTool(
      mockClient({ rewrite: vi.fn(async () => ({ ok: false, code: "busy" }) as const) }),
    );
    check();
    const card = lineCard(WEAK_LINE);
    fireEvent.click(card.getByRole("button", { name: "Make it stronger (AI)" }));
    await waitFor(() => expect(card.getByText(AI_MESSAGES.busy)).toBeInTheDocument());
    expect(card.getByTestId("line-score")).toBeInTheDocument();
  });
});

describe("Explain my fit (AI)", () => {
  it("sends the CV, the job and the fixed-rule results, and shows the summary, gaps and tailored lines", async () => {
    consentStore.set("granted");
    const client = mockClient();
    await renderTool(client);
    check();
    checkFit();
    // The fixed-rule verdict is there before any AI.
    expect(fitCard().getByTestId("fit-verdict")).toBeInTheDocument();
    fireEvent.click(fitCard().getByRole("button", { name: "Explain my fit (AI)" }));

    const sent = vi.mocked(client.explainFit).mock.calls[0]![0];
    expect(sent.cv).toBe(CV_TEXT);
    expect(sent.job).toBe(JOB_TEXT);
    expect(sent.verdict).toBe(fitCard().getByTestId("fit-verdict").textContent);
    expect(sent.requirements.length).toBeGreaterThan(0);
    expect(sent.requirements.some((r) => r.text.includes("SAP"))).toBe(true);

    const card = fitCard();
    await waitFor(() => expect(card.getByText("YOUR FIT, EXPLAINED")).toBeInTheDocument());
    expect(card.getByText(FIT.summary)).toBeInTheDocument();
    expect(card.getByText("SAP")).toBeInTheDocument();
    expect(card.getByText(FIT.gaps[0]!.why)).toBeInTheDocument();
    expect(card.getByText("[module]")).toBeInTheDocument();
    expect(card.getByText("Lines from your CV, tailored to this job")).toBeInTheDocument();
    expect(card.getByRole("button", { name: "Copy tailored line 1" })).toBeInTheDocument();
    expect(card.getByText(/We removed a number the AI made up/)).toBeInTheDocument();
  });

  it("sends the person's own corrections", async () => {
    consentStore.set("granted");
    const client = mockClient();
    await renderTool(client);
    check();
    checkFit();
    const sap = fitCard().getByText("Experience with SAP").closest("li") as HTMLElement;
    fireEvent.click(within(sap).getByRole("button", { name: "I have this" }));
    fireEvent.click(fitCard().getByRole("button", { name: "Explain my fit (AI)" }));
    const sent = vi.mocked(client.explainFit).mock.calls[0]![0];
    expect(sent.requirements.find((r) => r.text === "Experience with SAP")?.status).toBe("have");
  });

  it("asks for consent before sending anything", async () => {
    const client = mockClient();
    await renderTool(client);
    check();
    checkFit();
    fireEvent.click(fitCard().getByRole("button", { name: "Explain my fit (AI)" }));
    expect(fitCard().getByText(AI_CONSENT_TEXT)).toBeInTheDocument();
    expect(client.explainFit).not.toHaveBeenCalled();
  });

  it("shows the plain message when no private model is free", async () => {
    consentStore.set("granted");
    await renderTool(
      mockClient({
        explainFit: vi.fn(async () => ({ ok: false, code: "no_private_model" }) as const),
      }),
    );
    check();
    checkFit();
    fireEvent.click(fitCard().getByRole("button", { name: "Explain my fit (AI)" }));
    await waitFor(() =>
      expect(fitCard().getByText(AI_MESSAGES.no_private_model)).toBeInTheDocument(),
    );
  });
});

it("puts an AI version into the clean CV when the person picks it", async () => {
  await renderTool(mockClient());
  fireEvent.change(document.querySelector("#cv-text")!, { target: { value: CV_TEXT } });
  fireEvent.click(screen.getByRole("button", { name: /check my cv/i }));
  openStep("Fix");
  const row = screen
    .getAllByText(WEAK_LINE)
    .map((el) => el.closest("article"))
    .find(Boolean)!;
  fireEvent.click(await within(row).findByRole("button", { name: /make it stronger/i }));
  const agree = within(row).queryByRole("button", { name: "Use AI" });
  if (agree) fireEvent.click(agree);
  fireEvent.click(await within(row).findByRole("button", { name: "Use version 1 in my clean CV" }));
  const clean = within(screen.getByRole("region", { name: "Your clean CV" }));
  expect(clean.getByDisplayValue(REWRITE.versions[0]!)).toBeInTheDocument();
  expect(clean.queryByDisplayValue(WEAK_LINE)).toBeNull();
  expect(clean.getByText(/3 parts in \[brackets\] still need/)).toBeInTheDocument();
});
