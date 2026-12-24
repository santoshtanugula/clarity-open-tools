import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InterviewTool } from "./InterviewTool";
import { PROBLEM_MESSAGES, UNSUPPORTED_MESSAGE } from "@/lib/interview/speech";
import { fakeInterviewAdapters } from "@/lib/interview/speech.fakes";

const VOICE_NOTE =
  "Your browser turns your voice into text. In Chrome, the audio goes to Google for that. Nothing is sent to us or saved.";

type Fakes = ReturnType<typeof fakeInterviewAdapters>;

function renderTool(options: { canListen?: boolean; canSpeak?: boolean } = {}) {
  const fakes = fakeInterviewAdapters(options);
  render(<InterviewTool adapters={fakes.adapters} />);
  return fakes;
}

function startInterview(choices: { role?: string; round?: string; count?: string } = {}) {
  if (choices.role !== undefined) {
    fireEvent.change(screen.getByLabelText("Role title"), { target: { value: choices.role } });
  }
  if (choices.round) fireEvent.click(screen.getByRole("radio", { name: choices.round }));
  fireEvent.click(screen.getByRole("radio", { name: choices.count ?? "3" }));
  fireEvent.click(screen.getByRole("button", { name: /start interview/i }));
}

const hear = (fakes: Fakes, finalText: string, interimText = "") =>
  act(() => fakes.listener.handlers?.onText(finalText, interimText));
const browserFinished = (fakes: Fakes) => act(() => fakes.listener.handlers?.onEnd());
const wait = (fakes: Fakes, seconds: number) => {
  fakes.clock.ms += seconds * 1000;
};

const session = () => within(screen.getByRole("region", { name: "Your interview" }));
const results = () => within(screen.getByRole("region", { name: /a little reflection/i }));
const answerBox = () => screen.getByLabelText("Your answer") as HTMLTextAreaElement;
const typeAnswer = (text: string) => fireEvent.change(answerBox(), { target: { value: text } });
const next = () =>
  fireEvent.click(screen.getByRole("button", { name: /next question|see my results/i }));

/** A spoken answer of about `words` words that trips no filler or "we" rule. */
function story(words: number) {
  const opening =
    "I led the billing migration for our largest client and trained 12 people. As a result closing went from nine days to four.";
  const filler = Array.from(
    { length: Math.max(0, words - 23) },
    (_, i) =>
      ["the", "team", "met", "every", "morning", "and", "planned", "work", "with", "care"][i % 10],
  ).join(" ");
  return `${opening} ${filler}`.trim();
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("before an interview", () => {
  it("shows the sample results, clearly labelled as an example", () => {
    renderTool();
    expect(results().getByText("EXAMPLE RESULTS")).toBeInTheDocument();
    expect(results().getByText(/this is an example/i)).toBeInTheDocument();
    expect(results().getByText("Nearly ready for a hiring manager")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /weak answers/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Practise again" })).not.toBeInTheDocument();
  });

  it("no longer says that nothing is connected", () => {
    renderTool();
    const page = document.body.textContent ?? "";
    expect(page).not.toMatch(/preview only/i);
    expect(page).not.toMatch(/not connected/i);
    expect(page).not.toMatch(/visual only/i);
    expect(page).not.toMatch(/no audio is played or recorded/i);
    expect(page).not.toMatch(/sample interview/i);
  });

  it("is honest about where the voice goes", () => {
    renderTool();
    expect(session().getByText(VOICE_NOTE)).toBeInTheDocument();
  });

  it("says before starting when the browser cannot listen", () => {
    renderTool({ canListen: false });
    expect(session().getByText(UNSUPPORTED_MESSAGE)).toBeInTheDocument();
    expect(session().queryByText(VOICE_NOTE)).not.toBeInTheDocument();
  });

  it("offers the five rounds and three lengths with real labels", () => {
    renderTool();
    for (const round of ["General", "HR screen", "Hiring manager", "Panel", "CXO / final round"]) {
      expect(screen.getByRole("radio", { name: round })).toBeInTheDocument();
    }
    for (const count of ["3", "5", "8"]) {
      expect(screen.getByRole("radio", { name: count })).toBeInTheDocument();
    }
    expect(screen.getByRole("radio", { name: "General" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "5" })).toBeChecked();
  });

  it("can be drawn on the server, where there is no window", () => {
    // Remove `window` outright, as on the server, where even reading the name throws.
    const realWindow = globalThis.window;
    Reflect.deleteProperty(globalThis, "window");
    try {
      expect(() => window).toThrow(ReferenceError);
      const html = renderToString(<InterviewTool />);
      expect(html).toContain("Start interview");
      expect(html).toContain("EXAMPLE RESULTS");
    } finally {
      globalThis.window = realWindow;
    }
  });
});

describe("a whole interview by typing", () => {
  it("works from start to real results in a browser with no speech recognition", () => {
    const fakes = renderTool({ canListen: false });
    startInterview({ role: "Plant Head", round: "Hiring manager", count: "3" });

    // The question is shown and spoken, with the role filled in.
    expect(session().getByText("QUESTION 1 OF 3")).toBeInTheDocument();
    const firstQuestion = "Tell me about yourself, and about what you own in your current role.";
    expect(session().getByRole("heading", { name: firstQuestion })).toBeInTheDocument();
    expect(fakes.speaker.said).toEqual([firstQuestion]);

    // A plain message, a box to type in, and no microphone button.
    expect(session().getByRole("status")).toHaveTextContent(UNSUPPORTED_MESSAGE);
    expect(session().queryByRole("button", { name: /tap to answer/i })).not.toBeInTheDocument();
    expect(session().getByText("Nothing you type is sent to us or saved.")).toBeInTheDocument();

    typeAnswer("I run a plant of 400 people and I reduced scrap by 12% last year.");
    next();
    expect(session().getByText("QUESTION 2 OF 3")).toBeInTheDocument();
    expect(answerBox().value).toBe("");
    typeAnswer("We changed the shift plan. We trained the supervisors. We watched the numbers.");
    next();
    expect(session().getByRole("button", { name: /see my results/i })).toBeInTheDocument();
    next(); // the last question is skipped

    // Only real results now.
    expect(results().queryByText("EXAMPLE RESULTS")).not.toBeInTheDocument();
    expect(results().queryByText("Leading through change")).not.toBeInTheDocument();
    expect(results().getByText(/^You answered 2 of 3 questions\./)).toBeInTheDocument();

    const cards = results().getAllByRole("article");
    expect(cards).toHaveLength(3);
    const first = within(cards[0] as HTMLElement);
    expect(first.getByRole("heading", { name: firstQuestion })).toBeInTheDocument();
    expect(
      first.getByText("I run a plant of 400 people and I reduced scrap by 12% last year."),
    ).toBeInTheDocument();
    expect(first.getByText("Typed answer, so pace is not measured.")).toBeInTheDocument();
    expect(first.getByText(/You gave a number \("12%"\)/)).toBeInTheDocument();
    expect(first.getByText("What a good answer contains")).toBeInTheDocument();
    expect(
      first.getByText(/Who you are in a line, what you are responsible for today/),
    ).toBeInTheDocument();

    const third = within(cards[2] as HTMLElement);
    expect(third.getByText("No answer was recorded for this question.")).toBeInTheDocument();
  });

  it("lets the person choose typing even when voice is available", () => {
    const fakes = renderTool();
    startInterview();
    expect(session().getByRole("button", { name: "Tap to answer" })).toBeInTheDocument();

    fireEvent.click(session().getByRole("button", { name: "Type instead" }));
    expect(session().queryByRole("button", { name: "Tap to answer" })).not.toBeInTheDocument();
    typeAnswer("A typed answer.");
    expect(fakes.listener.starts).toBe(0);

    fireEvent.click(session().getByRole("button", { name: "Use the microphone" }));
    expect(
      session().getByRole("button", { name: /tap to add to your answer/i }),
    ).toBeInTheDocument();
  });
});

describe("a whole interview by voice", () => {
  it("shows the live transcript, times the answer and gives measured feedback", () => {
    const fakes = renderTool();
    startInterview({ role: "", round: "Hiring manager", count: "3" });

    const mic = session().getByRole("button", { name: "Tap to answer" });
    expect(session().getByText("Your words will appear here as you speak.")).toBeInTheDocument();
    expect(session().getByText(VOICE_NOTE)).toBeInTheDocument();

    // First tap: listening.
    fireEvent.click(mic);
    expect(fakes.listener.starts).toBe(1);
    expect(session().getByText("Listening...")).toBeInTheDocument();
    const done = session().getByRole("button", { name: "Tap when done" });
    expect(session().getByRole("button", { name: /next question/i })).toBeDisabled();

    // Interim words appear live.
    hear(fakes, "", "i led the billing");
    expect(session().getByText("i led the billing")).toBeInTheDocument();

    const spoken = story(140);
    wait(fakes, 70);
    hear(fakes, spoken, "");
    expect(session().getByText(spoken)).toBeInTheDocument();

    // Second tap: done. The words become editable.
    fireEvent.click(done);
    expect(fakes.listener.stops).toBe(1);
    expect(session().getByText("Finishing your last words...")).toBeInTheDocument();
    browserFinished(fakes);
    expect(answerBox().value).toBe(spoken);
    expect(session().getByText("Fix any words the browser misheard.")).toBeInTheDocument();

    next();
    // Second answer: short, with fillers.
    fireEvent.click(session().getByRole("button", { name: "Tap to answer" }));
    wait(fakes, 20);
    hear(
      fakes,
      "basically we um did the project basically and we like finished it and we were happy",
    );
    fireEvent.click(session().getByRole("button", { name: "Tap when done" }));
    browserFinished(fakes);
    next();
    // Third: skipped.
    next();

    const cards = results().getAllByRole("article");
    const first = within(cards[0] as HTMLElement);
    expect(first.getByText(spoken)).toBeInTheDocument();
    expect(first.getByText("70")).toBeInTheDocument(); // seconds
    expect(first.getByText("120")).toBeInTheDocument(); // words per minute
    expect(first.getByText("You spoke for 70 seconds. That is a good length.")).toBeInTheDocument();
    expect(
      first.getByText("Your pace was 120 words a minute. That is easy to follow."),
    ).toBeInTheDocument();
    // The number in the ending ("from nine days to four"), not the 12 people trained.
    expect(
      first.getByText('You gave a number ("nine"). That makes it concrete.'),
    ).toBeInTheDocument();

    const second = within(cards[1] as HTMLElement);
    expect(second.getByText("20")).toBeInTheDocument();
    expect(second.getByText("48")).toBeInTheDocument();
    expect(second.getByText("3")).toBeInTheDocument(); // filler words
    expect(
      second.getByText(
        "3 filler words in 20 seconds: 'basically' 2, 'um' 1. A short pause works better.",
      ),
    ).toBeInTheDocument();
    expect(
      second.getByText("You spoke for 20 seconds. That is short: add one example."),
    ).toBeInTheDocument();

    // The scorecard sits above the answers and uses the same measurements.
    expect(results().getByText(/^You answered 2 of 3 questions\./)).toBeInTheDocument();
    expect(results().getByText(/1 min 30 sec/)).toBeInTheDocument();
    expect(results().getByText(/104 words a minute/)).toBeInTheDocument();
    expect(results().getByText("Fix these first")).toBeInTheDocument();
    expect(results().getByText("How you came across")).toBeInTheDocument();
    expect(results().getByTestId("interview-score")).toHaveTextContent(/^\d+$/);
    expect(results().getByText(/cannot tell if it was right/)).toBeInTheDocument();
  });

  it("keeps the edited words, not the misheard ones", () => {
    const fakes = renderTool();
    startInterview();
    fireEvent.click(session().getByRole("button", { name: "Tap to answer" }));
    wait(fakes, 15);
    hear(fakes, "I own the month and clothes for three plants");
    fireEvent.click(session().getByRole("button", { name: "Tap when done" }));
    browserFinished(fakes);
    typeAnswer("I own the month-end close for three plants");
    next();
    next();
    next();
    const first = within(results().getAllByRole("article")[0] as HTMLElement);
    expect(first.getByText("I own the month-end close for three plants")).toBeInTheDocument();
    expect(first.getByText("15")).toBeInTheDocument();
  });

  it("switches to typing with a plain message when the microphone is refused", () => {
    const fakes = renderTool();
    startInterview();
    fireEvent.click(session().getByRole("button", { name: "Tap to answer" }));
    act(() => {
      fakes.listener.handlers?.onProblem("blocked");
      fakes.listener.handlers?.onEnd();
    });

    expect(session().getByRole("status")).toHaveTextContent(PROBLEM_MESSAGES.blocked);
    typeAnswer("I can still answer by typing.");
    next();
    expect(session().getByText("QUESTION 2 OF 3")).toBeInTheDocument();
    expect(answerBox()).toBeInTheDocument(); // still typing on the next question
  });

  it("says the question again, and can be muted", () => {
    const fakes = renderTool();
    startInterview();
    expect(fakes.speaker.said).toHaveLength(1);

    fireEvent.click(session().getByRole("button", { name: "Hear the question again" }));
    expect(fakes.speaker.said).toHaveLength(2);

    fireEvent.click(session().getByRole("button", { name: "Turn sound off" }));
    expect(
      session().queryByRole("button", { name: "Hear the question again" }),
    ).not.toBeInTheDocument();
    next();
    expect(fakes.speaker.said).toHaveLength(2);
    expect(session().getByRole("button", { name: "Turn sound on" })).toBeInTheDocument();
  });

  it("hides the sound controls where the browser cannot speak", () => {
    renderTool({ canSpeak: false });
    startInterview();
    expect(session().queryByRole("button", { name: /sound/i })).not.toBeInTheDocument();
    expect(session().queryByRole("button", { name: /hear the question/i })).not.toBeInTheDocument();
  });

  it("announces status changes to screen readers", () => {
    renderTool();
    startInterview();
    expect(session().getByText("Tap to answer", { selector: "strong" })).toHaveAttribute(
      "aria-live",
      "polite",
    );
    expect(session().getByRole("status")).toBeInTheDocument();
  });
});

describe("after an interview", () => {
  /** Gives the test browser a clipboard, or takes it away. */
  function setClipboard(clipboard: { writeText: (text: string) => Promise<void> } | undefined) {
    Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
  }

  function finishByTyping() {
    const fakes = renderTool({ canListen: false });
    startInterview({ round: "HR screen" });
    typeAnswer("My notice period is 60 days.");
    next();
    next();
    next();
    return fakes;
  }

  it("moves to the results and focuses their heading", () => {
    finishByTyping();
    expect(screen.getByRole("heading", { name: /a little reflection/i })).toHaveFocus();
    expect(session().getByText("INTERVIEW COMPLETE")).toBeInTheDocument();
  });

  it("copies the answers to the clipboard", async () => {
    finishByTyping();
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    try {
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy my answers" }));
      });
      expect(writeText).toHaveBeenCalledTimes(1);
      const copied = writeText.mock.calls[0]?.[0] as string;
      expect(copied).toContain("My answer: My notice period is 60 days.");
      expect(copied).toContain("What a good answer contains:");
      expect(results().getByText(/copied/i)).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows the text to copy by hand when the clipboard is not available", async () => {
    finishByTyping();
    setClipboard(undefined);
    try {
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy my answers" }));
      });
      const fallback = screen.getByLabelText("Your answers as text") as HTMLTextAreaElement;
      expect(fallback.value).toContain("My answer: My notice period is 60 days.");
      expect(fallback).toHaveAttribute("readonly");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows the text to copy by hand when the browser refuses the clipboard", async () => {
    finishByTyping();
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    setClipboard({ writeText });
    try {
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy my answers" }));
      });
      expect(screen.getByLabelText("Your answers as text")).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("lets the person practise again, keeping the last results until the next ones", () => {
    finishByTyping();
    fireEvent.click(screen.getByRole("button", { name: "Practise again" }));

    expect(screen.getByLabelText("Role title")).toHaveFocus();
    expect(session().getByText("Your first question will appear here.")).toBeInTheDocument();
    // Real results stay; the example does not come back.
    expect(results().queryByText("EXAMPLE RESULTS")).not.toBeInTheDocument();
    expect(results().getByText("My notice period is 60 days.")).toBeInTheDocument();
    expect(results().getByText(/from your last practice/i)).toBeInTheDocument();
  });

  it("sends nothing over the network and stores nothing", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const beacon = vi.fn();
    Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
    const xhr = vi.spyOn(XMLHttpRequest.prototype, "send").mockImplementation(() => {});
    const store = vi.spyOn(Storage.prototype, "setItem");
    try {
      finishByTyping();
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(beacon).not.toHaveBeenCalled();
      expect(xhr).not.toHaveBeenCalled();
      expect(store).not.toHaveBeenCalled();
      expect(document.cookie).toBe("");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
