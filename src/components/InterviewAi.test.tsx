import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AiProvider } from "./ai/AiProvider";
import { AI_CONSENT_TEXT } from "./ai/AiConsentNotice";
import { InterviewTool } from "./InterviewTool";
import { AI_MESSAGES, type AiClient } from "@/lib/ai/client";
import type { FreeUse } from "@/lib/ai/free-use";
import { consentStore } from "@/lib/ai/consent";
import { ownAi } from "@/lib/ai/own-ai";
import { RETRY } from "@/lib/ai/retry";
import type { AiErrorCode, AiResult, Debrief, Followup, Review, ReviewInput } from "@/lib/ai/types";
import { fakeInterviewAdapters } from "@/lib/interview/speech.fakes";

const FOLLOWUP = "You said the team was 12 people. What did they change first?";

const REVIEW: Review = {
  rating: 2,
  star: { situation: true, task: false, action: true, result: false },
  strongest: 'You said "I run a plant of 400 people", which sets the scene.',
  improve: "Say what changed because of your work.",
  stronger_answer: "I run a plant of 400 people. I cut scrap by [number] through [what you did].",
};

function mockClient(overrides: Partial<AiClient> = {}) {
  const client = {
    status: vi.fn(async () => true),
    freeUse: vi.fn(async (): Promise<FreeUse> => ({ status: "unknown" })),
    followup: vi.fn(async (): Promise<AiResult<Followup>> => ({
      ok: true,
      data: { followup: FOLLOWUP },
      adjusted: false,
    })),
    review: vi.fn(async (): Promise<AiResult<Review>> => ({
      ok: true,
      data: REVIEW,
      adjusted: true,
    })),
    debrief: vi.fn(async (): Promise<AiResult<Debrief>> => ({ ok: false, code: "failed" })),
    rewrite: vi.fn(async () => ({ ok: false, code: "failed" }) as const),
    explainFit: vi.fn(async () => ({ ok: false, code: "failed" }) as const),
    ...overrides,
  };
  return client;
}

async function renderTool(client: AiClient | null, options: { canListen?: boolean } = {}) {
  const fakes = fakeInterviewAdapters({ canListen: options.canListen ?? false });
  const tool = <InterviewTool adapters={fakes.adapters} />;
  render(client ? <AiProvider client={client}>{tool}</AiProvider> : tool);
  // Let the status check come back.
  await act(async () => {});
  return fakes;
}

const session = () => within(screen.getByRole("region", { name: "Your interview" }));
const results = () => within(screen.getByRole("region", { name: /a little reflection/i }));
const aiSwitch = () => screen.queryByRole("switch", { name: /AI interviewer/i });
const start = () => {
  fireEvent.click(screen.getByRole("radio", { name: "3" }));
  fireEvent.click(screen.getByRole("button", { name: /start interview/i }));
};
const typeAnswer = (text: string) =>
  fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: text } });
const press = (name: RegExp) => fireEvent.click(session().getByRole("button", { name }));

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

RETRY.waitMs = 0;

afterEach(() => {
  cleanup();
  ownAi.reset();
  consentStore.reset();
  vi.restoreAllMocks();
});

describe("when AI is not switched on", () => {
  it("shows no AI switch without a client", async () => {
    await renderTool(null);
    expect(aiSwitch()).not.toBeInTheDocument();
  });

  it("shows no AI switch when the server says AI is off, and asks no follow-up", async () => {
    const client = mockClient({ status: vi.fn(async () => false) });
    await renderTool(client);
    expect(aiSwitch()).not.toBeInTheDocument();
    start();
    expect(screen.queryByText(AI_CONSENT_TEXT)).not.toBeInTheDocument();
    typeAnswer("I run a plant of 400 people.");
    press(/next question/i);
    expect(session().getByText("QUESTION 2 OF 3")).toBeInTheDocument();
    expect(client.followup).not.toHaveBeenCalled();
  });
});

describe("connecting an own account on a site without AI", () => {
  it("turns the AI on in a page that is already open", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}")),
    );
    await renderTool(mockClient({ status: vi.fn(async () => ownAi.get().key !== null) }));
    expect(aiSwitch()).not.toBeInTheDocument();
    await act(async () => ownAi.connect("sk-or-v1-made-up-key", false));
    expect(aiSwitch()).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

describe("the AI interviewer", () => {
  it("is offered, and on, when AI is switched on", async () => {
    await renderTool(mockClient());
    expect(aiSwitch()).toBeChecked();
    expect(screen.getByText(/AI interviewer: asks a follow-up on what you said/)).toBeVisible();
  });

  it("asks for consent before the interview starts, and starts nothing until then", async () => {
    const client = mockClient();
    await renderTool(client);
    start();
    expect(screen.getByText(AI_CONSENT_TEXT)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use AI" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "No thanks" })).toBeInTheDocument();
    expect(session().queryByText("QUESTION 1 OF 3")).not.toBeInTheDocument();
  });

  it("goes on with fixed rules only after 'No thanks'", async () => {
    const client = mockClient();
    await renderTool(client);
    start();
    fireEvent.click(screen.getByRole("button", { name: "No thanks" }));
    expect(consentStore.get()).toBe("declined");
    expect(aiSwitch()).not.toBeChecked();
    expect(session().getByText("QUESTION 1 OF 3")).toBeInTheDocument();
    typeAnswer("I run a plant of 400 people.");
    press(/next question/i);
    expect(session().getByText("QUESTION 2 OF 3")).toBeInTheDocument();
    expect(client.followup).not.toHaveBeenCalled();
  });

  it("asks a follow-up on the answer, speaks it, and keeps it with the answer", async () => {
    const client = mockClient();
    const fakes = await renderTool(client);
    fireEvent.change(screen.getByLabelText("Role title"), { target: { value: "Plant Head" } });
    fireEvent.click(screen.getByRole("radio", { name: "Hiring manager" }));
    start();
    fireEvent.click(screen.getByRole("button", { name: "Use AI" }));
    const firstQuestion = session().getByRole("heading", { level: 2 }).textContent ?? "";

    typeAnswer("I run a plant of 400 people and we cut scrap.");
    expect(session().getByRole("button", { name: "Continue" })).toBeInTheDocument();
    press(/continue/i);

    // While the follow-up loads, the person sees that it is coming and can skip it.
    expect(session().getByText(/thinking of a follow-up/)).toBeInTheDocument();
    expect(session().getByRole("button", { name: "Skip the follow-up" })).toBeInTheDocument();
    expect(client.followup).toHaveBeenCalledWith({
      round: "manager",
      role: "Plant Head",
      question: firstQuestion,
      answer: "I run a plant of 400 people and we cut scrap.",
    });

    await act(async () => {});
    expect(session().getByText("FOLLOW-UP · QUESTION 1 OF 3")).toBeInTheDocument();
    expect(session().getByRole("heading", { name: FOLLOWUP })).toBeInTheDocument();
    expect(session().getByText(/A follow-up from the AI interviewer/)).toBeInTheDocument();
    expect(fakes.speaker.said.at(-1)).toBe(FOLLOWUP);
    // The follow-up is written by the AI as the interview goes, so it has no recording.
    expect(fakes.speaker.recordings.at(-1)).toBeUndefined();

    // It is answered the same way as any question.
    typeAnswer("We changed the die settings first.");
    press(/next question/i);
    expect(session().getByText("QUESTION 2 OF 3")).toBeInTheDocument();

    // Finish without answering the rest.
    press(/next question/i);
    press(/see my results/i);
    await act(async () => {});

    const card = within(results().getAllByRole("article")[0] as HTMLElement);
    expect(card.getByText("AI FOLLOW-UP")).toBeInTheDocument();
    expect(card.getByText(FOLLOWUP)).toBeInTheDocument();
    expect(card.getByText("We changed the die settings first.")).toBeInTheDocument();
  });

  it("can skip the follow-up while it loads", async () => {
    let resolve: (value: AiResult<Followup>) => void = () => {};
    const client = mockClient({
      followup: vi.fn(() => new Promise<AiResult<Followup>>((r) => (resolve = r))),
    });
    await renderTool(client);
    start();
    fireEvent.click(screen.getByRole("button", { name: "Use AI" }));
    typeAnswer("An answer.");
    press(/continue/i);
    press(/skip the follow-up/i);
    expect(session().getByText("QUESTION 2 OF 3")).toBeInTheDocument();
    // A follow-up that arrives late is ignored.
    await act(async () => resolve({ ok: true, data: { followup: FOLLOWUP }, adjusted: false }));
    expect(session().queryByText(FOLLOWUP)).not.toBeInTheDocument();
    expect(session().getByText("QUESTION 2 OF 3")).toBeInTheDocument();
  });

  it("moves on to the next question with a plain message when the AI is busy", async () => {
    const client = mockClient({
      followup: vi.fn(async () => ({ ok: false, code: "busy" }) as const),
    });
    await renderTool(client);
    start();
    fireEvent.click(screen.getByRole("button", { name: "Use AI" }));
    typeAnswer("An answer.");
    press(/continue/i);
    await act(async () => {});
    expect(session().getByText("QUESTION 2 OF 3")).toBeInTheDocument();
    expect(session().getByRole("status")).toHaveTextContent(/The free AI is overloaded right now/);
  });

  it("asks no follow-up for an empty answer", async () => {
    const client = mockClient();
    await renderTool(client);
    start();
    fireEvent.click(screen.getByRole("button", { name: "Use AI" }));
    press(/next question/i);
    expect(session().getByText("QUESTION 2 OF 3")).toBeInTheDocument();
    expect(client.followup).not.toHaveBeenCalled();
  });

  it("does not ask for consent again in the same visit", async () => {
    consentStore.set("granted");
    await renderTool(mockClient());
    start();
    expect(screen.queryByText(AI_CONSENT_TEXT)).not.toBeInTheDocument();
    expect(session().getByText("QUESTION 1 OF 3")).toBeInTheDocument();
  });
});

describe("the AI review in the results", () => {
  async function finishWithAi(client: AiClient) {
    await renderTool(client);
    start();
    fireEvent.click(screen.getByRole("button", { name: "Use AI" }));
    typeAnswer("I run a plant of 400 people.");
    press(/continue/i);
    await act(async () => {});
    typeAnswer("We changed the die settings.");
    press(/next question/i);
    typeAnswer("A second answer.");
    press(/continue/i);
    await act(async () => {});
    press(/skip the follow-up/i);
    press(/see my results/i); // the third is left unanswered
  }

  it("loads one review per answered question, with STAR, what worked, a stronger version and the adjusted notice", async () => {
    const client = mockClient();
    await finishWithAi(client);
    await waitFor(() => expect(client.review).toHaveBeenCalledTimes(2));
    expect(client.review).toHaveBeenCalledWith(
      expect.objectContaining({
        answer: "I run a plant of 400 people.",
        followup: FOLLOWUP,
        followupAnswer: "We changed the die settings.",
      }),
    );

    const cards = results().getAllByRole("article");
    const first = within(cards[0] as HTMLElement);
    await waitFor(() => expect(first.getByText("What worked")).toBeInTheDocument());
    const star = within(first.getByRole("list", { name: "STAR checklist" }));
    expect(star.getByText("Situation")).toBeInTheDocument();
    expect(star.getAllByText(": missing")).toHaveLength(2);
    expect(first.getByText(REVIEW.strongest)).toBeInTheDocument();
    expect(first.getByText(REVIEW.improve)).toBeInTheDocument();
    await waitFor(() => expect(first.getByText("Needs work")).toBeInTheDocument());
    expect(first.getByText("A stronger version")).toBeInTheDocument();
    const marks = (cards[0] as HTMLElement).querySelectorAll("mark.ai-placeholder");
    expect([...marks].map((m) => m.textContent)).toEqual(["[number]", "[what you did]"]);
    expect(first.getByText(/We removed a number the AI made up/)).toBeInTheDocument();

    // The unanswered question gets no review.
    expect(within(cards[2] as HTMLElement).queryByLabelText("AI review")).not.toBeInTheDocument();
  });

  const scorecard = () => within(results().getByRole("region", { name: "Your scorecard" }));
  const DEBRIEF: Debrief = {
    summary: "You are clear about your plant. You leave out what changed.",
    areas: [{ id: "story", why: "You said how big the plant is." }],
    priorities: ["End each story with a result."],
  };

  it("shows no score while it is marking, then the AI's verdict with every area", async () => {
    let finish: (value: AiResult<Debrief>) => void = () => {};
    const debrief = vi.fn(() => new Promise<AiResult<Debrief>>((resolve) => (finish = resolve)));
    const client = mockClient({ debrief });
    await finishWithAi(client);
    await waitFor(() => expect(debrief).toHaveBeenCalledTimes(1));
    expect(results().getByText("Writing your verdict…")).toBeInTheDocument();
    expect(results().queryByTestId("interview-score")).not.toBeInTheDocument();
    await act(async () => finish({ ok: true, data: DEBRIEF, adjusted: false }));

    expect(scorecard().getByText("AI interviewer’s verdict")).toBeInTheDocument();
    expect(scorecard().getByText(DEBRIEF.summary)).toBeInTheDocument();
    expect(scorecard().getByText(DEBRIEF.priorities[0]!)).toBeInTheDocument();
    expect(scorecard().getByText("You said how big the plant is.")).toBeInTheDocument();
    expect(debrief).toHaveBeenCalledWith(
      expect.objectContaining({
        answers: [
          expect.objectContaining({ rating: 2, area: "story" }),
          expect.objectContaining({ rating: 2 }),
          expect.objectContaining({ rating: 0, answer: "" }),
        ],
      }),
    );
  });

  it("still gives the AI's verdict when the look across the answers fails", async () => {
    await finishWithAi(mockClient());
    await waitFor(() =>
      expect(scorecard().getByText("AI interviewer’s verdict")).toBeInTheDocument(),
    );
    expect(scorecard().getByText(/You skipped 1 question/)).toBeInTheDocument();
  });

  it("asks the weak answers again, and shows what moved", async () => {
    let rating: Review["rating"] = 2;
    const review = vi.fn(async (): Promise<AiResult<Review>> => ({
      ok: true,
      data: { ...REVIEW, rating },
      adjusted: false,
    }));
    await finishWithAi(mockClient({ review }));
    await waitFor(() =>
      expect(scorecard().getByText("AI interviewer’s verdict")).toBeInTheDocument(),
    );
    const asked = results()
      .getAllByRole("article")
      .map((card) => within(card).getByRole("heading", { level: 3 }).textContent);
    rating = 4;
    fireEvent.click(scorecard().getByRole("button", { name: /try my weak answers again/i }));
    // The skipped question comes first: it is the weakest.
    expect(session().getByText("QUESTION 1 OF 3")).toBeInTheDocument();
    expect(session().getByText(asked[2]!)).toBeInTheDocument();
    for (const last of [false, false, true]) {
      typeAnswer("I cut scrap from 9 to 4 percent.");
      press(/continue/i);
      await act(async () => {});
      press(/skip the follow-up/i);
      await act(async () => {});
      if (last && session().queryByRole("button", { name: /see my results/i }))
        press(/see my results/i);
    }
    await waitFor(() => expect(scorecard().getAllByText("Strong").length).toBeGreaterThan(2));
    const moved = document.querySelectorAll('.area-moved[data-up="true"]');
    expect([...moved].map((el) => el.textContent)).toEqual([
      expect.stringMatching(/^Needs work.*Strong$/),
      expect.stringMatching(/^Needs work.*Strong$/),
    ]);
  });

  const second = { ok: true, data: REVIEW, adjusted: false } as const;
  /** The first answer's review fails with `code`, however often it is asked for, until told to work. */
  function failingClient(code: AiErrorCode) {
    const now = { works: false };
    const review = vi.fn(async (input: ReviewInput): Promise<AiResult<Review>> =>
      now.works || input.answer === "A second answer." ? second : { ok: false, code },
    );
    return { client: mockClient({ review }), now, review };
  }
  const firstCard = () => within(results().getAllByRole("article")[0] as HTMLElement);

  it("tries a busy review once more by itself, then says so for that answer only", async () => {
    const { client, review } = failingClient("busy");
    await finishWithAi(client);
    await waitFor(() => expect(firstCard().getByText(AI_MESSAGES.busy)).toBeInTheDocument());
    await waitFor(() => expect(results().getByText("What worked")).toBeInTheDocument());
    expect(review).toHaveBeenCalledTimes(3);
  });

  it("tries again when the person asks", async () => {
    const { client, now } = failingClient("daily_limit");
    await finishWithAi(client);
    await waitFor(() =>
      expect(firstCard().getByText(/for everyone on this site are used up/)).toBeInTheDocument(),
    );
    now.works = true;
    fireEvent.click(firstCard().getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(firstCard().getByText("What worked")).toBeInTheDocument());
  });

  it("offers the person's own AI when the shared one ran out, and then loads the reviews by itself", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}")),
    );
    const { client, now, review } = failingClient("daily_limit");
    await finishWithAi(client);
    await waitFor(() =>
      expect(results().getByText("Get these reviews with your own AI")).toBeInTheDocument(),
    );
    now.works = true;
    act(() => ownAi.connect("sk-or-v1-made-up-key", false));
    await waitFor(() => expect(firstCard().getByText("What worked")).toBeInTheDocument());
    // Only the failed one was asked for again.
    expect(review).toHaveBeenCalledTimes(3);
    expect(results().queryByText(/with your own AI/)).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("lets a connected person pay for a better AI, and tries again with it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ data: { is_free_tier: true } })),
    );
    ownAi.connect("sk-or-v1-made-up-key", false);
    const { client, now, review } = failingClient("daily_limit");
    await finishWithAi(client);
    await waitFor(() => expect(firstCard().getByText(/or choose a paid AI/)).toBeInTheDocument());
    now.works = true;
    expect(results().getByRole("radio", { name: /^Free models/ })).toBeChecked();
    fireEvent.click(results().getByRole("radio", { name: /GPT-6\.2 Sol/ }));
    expect(ownAi.get().model).toEqual({ id: "openai/gpt-6.2-sol", name: "GPT-6.2 Sol" });
    await waitFor(() => expect(firstCard().getByText("What worked")).toBeInTheDocument());
    expect(review).toHaveBeenCalledTimes(3);
    vi.unstubAllGlobals();
  });

  it("does not offer it for a problem an own account would not fix", async () => {
    const { client } = failingClient("bad_output");
    await finishWithAi(client);
    await waitFor(() => expect(firstCard().getByText(AI_MESSAGES.bad_output)).toBeInTheDocument());
    expect(results().queryByText(/with your own AI/)).not.toBeInTheDocument();
  });

  it("offers a review, behind consent, when the AI interviewer was off", async () => {
    const client = mockClient();
    await renderTool(client);
    fireEvent.click(aiSwitch()!);
    start();
    expect(screen.queryByText(AI_CONSENT_TEXT)).not.toBeInTheDocument();
    typeAnswer("I run a plant of 400 people.");
    press(/next question/i);
    press(/next question/i);
    press(/see my results/i);
    await act(async () => {});
    expect(client.review).not.toHaveBeenCalled();

    fireEvent.click(results().getByRole("button", { name: /get my AI verdict/i }));
    expect(results().getByText(AI_CONSENT_TEXT)).toBeInTheDocument();
    fireEvent.click(results().getByRole("button", { name: "Use AI" }));
    await waitFor(() => expect(client.review).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(results().getByText("What worked")).toBeInTheDocument());
  });

  it("shows no review and no offer when AI is off", async () => {
    await renderTool(mockClient({ status: vi.fn(async () => false) }));
    start();
    typeAnswer("I run a plant of 400 people.");
    press(/next question/i);
    press(/next question/i);
    press(/see my results/i);
    await act(async () => {});
    expect(results().queryByRole("button", { name: /AI verdict/i })).not.toBeInTheDocument();
    expect(results().queryByLabelText("AI review")).not.toBeInTheDocument();
  });
});
