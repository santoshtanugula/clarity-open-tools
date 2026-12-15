import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CLOSING_QUESTION } from "./questions";
import { PROBLEM_MESSAGES, UNSUPPORTED_MESSAGE } from "./speech";
import { fakeInterviewAdapters } from "./speech.fakes";
import { useInterview, type InterviewAdapters } from "./useInterview";

/** Stand-ins for the browser's voice, so the hook can be driven without a browser. */
function fakeAdapters(options: { canListen?: boolean; canSpeak?: boolean } = {}) {
  const fakes = fakeInterviewAdapters(options);
  const adapters: InterviewAdapters = fakes.adapters;
  /** Plays what the browser's speech-to-text would send. */
  const hear = (finalText: string, interimText = "") =>
    act(() => fakes.listener.handlers?.onText(finalText, interimText));
  const wait = (seconds: number) => {
    fakes.clock.ms += seconds * 1000;
  };
  return { ...fakes, adapters, hear, wait };
}

function setup(options: { canListen?: boolean; canSpeak?: boolean } = {}) {
  const fakes = fakeAdapters(options);
  const hook = renderHook(() => useInterview(fakes.adapters));
  return { ...fakes, hook, interview: () => hook.result.current };
}

const config = { role: "Finance Controller", round: "manager", count: 3 } as const;

describe("useInterview: starting", () => {
  it("begins on the setup step with nothing recorded", () => {
    const { interview } = setup();
    expect(interview().phase).toBe("setup");
    expect(interview().answers).toEqual([]);
    expect(interview().question).toBeNull();
  });

  it("finds out after loading whether the browser can listen and speak", () => {
    expect(setup().interview().voice).toBe("available");
    expect(setup().interview().canSpeak).toBe(true);
    expect(setup({ canListen: false }).interview().voice).toBe("unavailable");
    expect(setup({ canSpeak: false }).interview().canSpeak).toBe(false);
  });

  it("picks the questions, puts the role in, and asks the first one aloud", () => {
    const { interview, speaker } = setup();
    act(() => interview().start({ role: "Finance Controller", round: "hr", count: 5 }));

    expect(interview().phase).toBe("asking");
    expect(interview().questions).toHaveLength(5);
    expect(interview().index).toBe(0);
    expect(interview().question?.text).toBe(
      "To begin, please walk me through your career so far and why you are looking at the Finance Controller role.",
    );
    expect(interview().questions.at(-1)?.id).toBe(CLOSING_QUESTION.id);
    expect(speaker.said).toEqual([interview().question?.text]);
    // The natural-voice recording of the same question, which says "this role".
    expect(speaker.recordings).toEqual([`/voice/${interview().question?.id}.mp3`]);
  });

  it("says 'this role' when no role was typed", () => {
    const { interview } = setup();
    act(() => interview().start({ role: "  ", round: "hr", count: 3 }));
    expect(interview().question?.text).toContain("why you are looking at this role.");
  });

  it("uses the injected random source, so the same source gives the same questions", () => {
    const first = setup();
    const second = setup();
    act(() => first.interview().start({ ...config, count: 8 }));
    act(() => second.interview().start({ ...config, count: 8 }));
    expect(first.interview().questions.map((question) => question.id)).toEqual(
      second.interview().questions.map((question) => question.id),
    );
  });
});

describe("useInterview: hearing the question", () => {
  it("says the question again on request", () => {
    const { interview, speaker } = setup();
    act(() => interview().start(config));
    act(() => interview().hearAgain());
    expect(speaker.said).toEqual([interview().question?.text, interview().question?.text]);
  });

  it("stays quiet when muted, and stops speaking the moment it is muted", () => {
    const { interview, speaker } = setup();
    act(() => interview().start(config));
    const cancelledBefore = speaker.cancelled;

    act(() => interview().toggleMute());
    expect(interview().muted).toBe(true);
    expect(speaker.cancelled).toBe(cancelledBefore + 1);

    act(() => interview().hearAgain());
    act(() => interview().typeInstead());
    act(() => interview().next());
    expect(speaker.said).toHaveLength(1); // only the first question, before muting

    act(() => interview().toggleMute());
    act(() => interview().hearAgain());
    expect(speaker.said).toHaveLength(2);
    expect(speaker.said[1]).toBe(interview().question?.text);
  });

  it("can be muted before the interview starts", () => {
    const { interview, speaker } = setup();
    act(() => interview().toggleMute());
    act(() => interview().start(config));
    expect(speaker.said).toEqual([]);
  });
});

describe("useInterview: answering by voice", () => {
  it("stops speaking and starts listening on the first tap", () => {
    const { interview, speaker, listener } = setup();
    act(() => interview().start(config));
    const cancelledBefore = speaker.cancelled;

    act(() => interview().startListening());

    expect(interview().phase).toBe("listening");
    expect(listener.starts).toBe(1);
    expect(speaker.cancelled).toBe(cancelledBefore + 1); // or the microphone hears the question
  });

  it("shows interim words live and keeps only the final words", () => {
    const { interview, hear } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());

    hear("", "i own the");
    expect(interview().text).toBe("");
    expect(interview().interim).toBe("i own the");

    hear("I own the month-end close", "for three");
    expect(interview().text).toBe("I own the month-end close");
    expect(interview().interim).toBe("for three");
  });

  it("waits for the browser's last words after 'done', then lets the person edit", () => {
    const { interview, listener, hear } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    hear("I own the close", "for three plants");

    act(() => interview().stopListening());
    expect(listener.stops).toBe(1);
    expect(interview().phase).toBe("answered");
    expect(interview().settling).toBe(true);

    // The last words arrive as final a moment after the tap.
    hear("I own the close for three plants");
    act(() => listener.handlers?.onEnd());

    expect(interview().settling).toBe(false);
    expect(interview().interim).toBe("");
    expect(interview().text).toBe("I own the close for three plants");
  });

  it("stops waiting after a few seconds if the browser never says it has finished", () => {
    vi.useFakeTimers();
    try {
      const { interview } = setup();
      act(() => interview().start(config));
      act(() => interview().startListening());
      act(() => interview().stopListening());
      expect(interview().settling).toBe(true);
      act(() => {
        vi.advanceTimersByTime(4_000);
      });
      expect(interview().settling).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("times the answer from the first tap to 'done'", () => {
    const { interview, listener, hear, wait } = setup();
    act(() => interview().start(config));
    wait(12); // reading the question is not counted
    act(() => interview().startListening());
    wait(38);
    hear("I own the month-end close for three plants and a team of six");
    act(() => interview().stopListening());
    act(() => listener.handlers?.onEnd());
    wait(20); // nor is the time spent checking the words
    act(() => interview().next());

    expect(interview().answers).toHaveLength(1);
    expect(interview().answers[0]?.seconds).toBe(38);
    expect(interview().answers[0]?.text).toBe(
      "I own the month-end close for three plants and a team of six",
    );
    expect(interview().answers[0]?.question.id).toBe("manager-opener");
  });

  it("does not count the pause when the person stops and then carries on", () => {
    const { interview, listener, hear, wait } = setup();
    act(() => interview().start(config));

    act(() => interview().startListening());
    wait(20);
    hear("I own the close");
    act(() => interview().stopListening());
    act(() => listener.handlers?.onEnd());

    wait(30); // a pause that must not be counted

    act(() => interview().startListening());
    expect(listener.starts).toBe(2);
    wait(10);
    hear("for three plants"); // the listener starts a fresh transcript each time
    expect(interview().text).toBe("I own the close for three plants");
    act(() => interview().stopListening());
    act(() => listener.handlers?.onEnd());

    act(() => interview().next());
    expect(interview().answers[0]?.seconds).toBe(30);
    expect(interview().answers[0]?.text).toBe("I own the close for three plants");
  });

  it("lets the person fix words the browser misheard, and keeps the timing", () => {
    const { interview, listener, hear, wait } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    wait(30);
    hear("I own the month and clothes for three plants and a team of six people");
    act(() => interview().stopListening());
    act(() => listener.handlers?.onEnd());

    act(() =>
      interview().setText("I own the month-end close for three plants and a team of six people"),
    );
    act(() => interview().next());

    expect(interview().answers[0]?.text).toBe(
      "I own the month-end close for three plants and a team of six people",
    );
    expect(interview().answers[0]?.seconds).toBe(30);
  });

  it("does not let late words from the browser overwrite an edit", () => {
    vi.useFakeTimers();
    try {
      const { interview, hear } = setup();
      act(() => interview().start(config));
      act(() => interview().startListening());
      hear("I own the clothes");
      act(() => interview().stopListening());
      act(() => {
        vi.advanceTimersByTime(4_000); // the browser never reported that it had finished
      });
      act(() => interview().setText("I own the close"));
      hear("I own the clothes for now");
      expect(interview().text).toBe("I own the close");
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not accept edits while the last words are still arriving", () => {
    const { interview, hear } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    hear("I own the close");
    act(() => interview().stopListening());
    act(() => interview().setText("something else"));
    expect(interview().text).toBe("I own the close");
  });

  it("treats the answer as typed when most of it was typed after speaking", () => {
    const { interview, listener, hear, wait } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    wait(4);
    hear("I own the close");
    act(() => interview().stopListening());
    act(() => listener.handlers?.onEnd());
    act(() =>
      interview().setText(
        "I own the close. " + "Then I typed a great deal more than I ever said aloud. ".repeat(5),
      ),
    );
    act(() => interview().next());
    expect(interview().answers[0]?.seconds).toBeNull();
  });

  it("does not move on while the microphone is on or the last words are arriving", () => {
    const { interview, listener } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    act(() => interview().next());
    expect(interview().index).toBe(0);
    expect(interview().phase).toBe("listening");

    act(() => interview().stopListening());
    act(() => interview().next());
    expect(interview().index).toBe(0);

    act(() => listener.handlers?.onEnd());
    act(() => interview().next());
    expect(interview().index).toBe(1);
  });
});

describe("useInterview: moving on", () => {
  it("asks the next question aloud and clears the answer box", () => {
    const { interview, speaker, listener, hear } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    hear("I own the close");
    act(() => interview().stopListening());
    act(() => listener.handlers?.onEnd());

    act(() => interview().next());

    expect(interview().phase).toBe("asking");
    expect(interview().index).toBe(1);
    expect(interview().text).toBe("");
    expect(interview().interim).toBe("");
    expect(speaker.said.at(-1)).toBe(interview().question?.text);
    expect(speaker.said).toHaveLength(2);
  });

  it("ignores words that arrive for a question that has already been left", () => {
    vi.useFakeTimers();
    try {
      const { interview, listener, hear } = setup();
      act(() => interview().start(config));
      act(() => interview().startListening());
      const firstHandlers = listener.handlers;
      hear("I own the close");
      act(() => interview().stopListening());
      act(() => {
        vi.advanceTimersByTime(4_000);
      });
      act(() => interview().next());
      act(() => firstHandlers?.onText("I own the close and more", ""));
      expect(interview().text).toBe("");
      expect(interview().answers[0]?.text).toBe("I own the close");
    } finally {
      vi.useRealTimers();
    }
  });

  it("records a skipped question as an empty answer", () => {
    const { interview } = setup();
    act(() => interview().start(config));
    act(() => interview().next());
    expect(interview().answers[0]).toMatchObject({ text: "", seconds: null });
    expect(interview().index).toBe(1);
  });

  it("shows the results after the last question and stops speaking", () => {
    const { interview, speaker } = setup();
    act(() => interview().start(config));
    act(() => interview().typeInstead());
    for (const answer of ["First answer.", "Second answer.", "Third answer."]) {
      act(() => interview().setText(answer));
      act(() => interview().next());
    }

    expect(interview().phase).toBe("results");
    expect(interview().answers.map((answer) => answer.text)).toEqual([
      "First answer.",
      "Second answer.",
      "Third answer.",
    ]);
    expect(interview().finished).toBe(interview().answers);
    expect(interview().answers.map((answer) => answer.question.id)).toEqual(
      interview().questions.map((question) => question.id),
    );
    expect(speaker.said).toHaveLength(3); // the three questions, nothing after the last
  });

  it("goes back to setup for another practice and forgets the answers", () => {
    const { interview, speaker } = setup();
    act(() => interview().start(config));
    act(() => interview().typeInstead());
    act(() => interview().setText("An answer."));
    act(() => interview().next());
    const cancelledBefore = speaker.cancelled;

    act(() => interview().restart());

    expect(interview().phase).toBe("setup");
    expect(interview().answers).toEqual([]);
    expect(interview().questions).toEqual([]);
    expect(interview().text).toBe("");
    expect(speaker.cancelled).toBeGreaterThan(cancelledBefore);
  });

  it("keeps the last finished practice to show until the next one is finished", () => {
    const { interview } = setup();
    expect(interview().finished).toBeNull();

    const practise = (answer: string) => {
      act(() => interview().start(config));
      act(() => interview().typeInstead());
      for (let i = 0; i < 3; i += 1) {
        expect(interview().phase).toBe("typing");
        act(() => interview().setText(`${answer} ${i + 1}`));
        act(() => interview().next());
      }
    };

    practise("First practice, answer");
    const first = interview().finished;
    expect(first?.map((answer) => answer.text)).toEqual([
      "First practice, answer 1",
      "First practice, answer 2",
      "First practice, answer 3",
    ]);

    act(() => interview().restart());
    expect(interview().finished).toBe(first);

    act(() => interview().start(config));
    act(() => interview().typeInstead());
    act(() => interview().setText("A new answer"));
    act(() => interview().next());
    expect(interview().finished).toBe(first); // not replaced half-way through

    act(() => interview().restart());
    practise("Second practice, answer");
    expect(interview().finished?.[0]?.text).toBe("Second practice, answer 1");
  });

  it("starts cleanly when Start is pressed in the middle of an interview", () => {
    const { interview, listener } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    act(() => interview().start({ ...config, round: "panel" }));

    expect(listener.aborts).toBe(1);
    expect(interview().phase).toBe("asking");
    expect(interview().index).toBe(0);
    expect(interview().question?.id).toBe("panel-opener");
    expect(interview().answers).toEqual([]);
  });
});

describe("useInterview: typing", () => {
  it("lets the person type instead, with no time measured", () => {
    const { interview, listener, wait } = setup();
    act(() => interview().start(config));
    act(() => interview().typeInstead());
    expect(interview().phase).toBe("typing");

    wait(90);
    act(() => interview().setText("I own the month-end close for three plants."));
    act(() => interview().next());

    expect(listener.starts).toBe(0);
    expect(interview().answers[0]).toMatchObject({
      text: "I own the month-end close for three plants.",
      seconds: null,
    });
  });

  it("keeps to typing on the next question, until the microphone is chosen again", () => {
    const { interview } = setup();
    act(() => interview().start(config));
    act(() => interview().typeInstead());
    act(() => interview().next());
    expect(interview().phase).toBe("typing");

    act(() => interview().useMicrophone());
    expect(interview().phase).toBe("asking");
    act(() => interview().next());
    expect(interview().phase).toBe("asking");
  });

  it("stops the microphone when the person switches to typing mid-answer", () => {
    const { interview, listener, hear, wait } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    wait(15);
    hear("I own the close for three plants");
    act(() => interview().typeInstead());

    expect(listener.stops).toBe(1);
    expect(interview().phase).toBe("typing");
    expect(interview().text).toBe("I own the close for three plants");
    act(() => listener.handlers?.onEnd());
    act(() => interview().next());
    expect(interview().answers[0]?.seconds).toBe(15);
  });

  it("goes straight to typing, with a plain reason, when the browser cannot listen", () => {
    const { interview, listener, speaker } = setup({ canListen: false });
    act(() => interview().start(config));

    expect(interview().phase).toBe("typing");
    expect(interview().notice).toBe(UNSUPPORTED_MESSAGE);
    expect(speaker.said).toHaveLength(1); // the question is still read aloud

    act(() => interview().startListening());
    act(() => interview().useMicrophone());
    expect(interview().phase).toBe("typing");
    expect(listener.starts).toBe(0);

    act(() => interview().setText("A typed answer."));
    act(() => interview().next());
    expect(interview().phase).toBe("typing");
    expect(interview().notice).toBe(UNSUPPORTED_MESSAGE);
    expect(interview().answers[0]?.text).toBe("A typed answer.");
  });
});

describe("useInterview: when voice goes wrong", () => {
  it("switches to typing with a plain message when the microphone is refused", () => {
    const { interview, listener } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());

    act(() => {
      listener.handlers?.onProblem("blocked");
      listener.handlers?.onEnd();
    });

    expect(interview().phase).toBe("typing");
    expect(interview().notice).toBe(PROBLEM_MESSAGES.blocked);
    expect(interview().settling).toBe(false);

    // The whole interview can still be finished by typing.
    act(() => interview().setText("A typed answer."));
    act(() => interview().next());
    expect(interview().phase).toBe("typing");
    expect(interview().notice).toBeNull();
    expect(interview().answers[0]).toMatchObject({ text: "A typed answer.", seconds: null });
  });

  it("keeps what was already heard when the speech service drops out", () => {
    const { interview, listener, hear, wait } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    wait(25);
    hear("I own the close for three plants and I lead a team of six people", "and");

    act(() => {
      listener.handlers?.onProblem("network");
      listener.handlers?.onEnd();
    });

    expect(interview().phase).toBe("typing");
    expect(interview().notice).toBe(PROBLEM_MESSAGES.network);
    expect(interview().text).toBe(
      "I own the close for three plants and I lead a team of six people",
    );
    expect(interview().interim).toBe("");
    act(() => interview().next());
    expect(interview().answers[0]?.seconds).toBe(25);
  });

  it("keeps listening, with a gentle note, when nothing has been heard yet", () => {
    const { interview, listener, hear } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());

    act(() => listener.handlers?.onProblem("no-speech"));
    expect(interview().phase).toBe("listening");
    expect(interview().notice).toBe(PROBLEM_MESSAGES["no-speech"]);

    hear("Now I am speaking");
    expect(interview().notice).toBeNull();
  });

  it("says so when the browser stays silent: nothing heard and no error", () => {
    vi.useFakeTimers();
    try {
      const { interview } = setup();
      act(() => interview().start(config));
      act(() => interview().startListening());
      act(() => {
        vi.advanceTimersByTime(9_000);
      });
      expect(interview().notice).toBeNull();
      act(() => {
        vi.advanceTimersByTime(4_000);
      });
      expect(interview().phase).toBe("listening");
      expect(interview().notice).toBe(PROBLEM_MESSAGES["no-speech"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not show that note once words have been heard, or after 'done'", () => {
    vi.useFakeTimers();
    try {
      const first = setup();
      act(() => first.interview().start(config));
      act(() => first.interview().startListening());
      first.hear("", "i own");
      act(() => {
        vi.advanceTimersByTime(20_000);
      });
      expect(first.interview().notice).toBeNull();

      const second = setup();
      act(() => second.interview().start(config));
      act(() => second.interview().startListening());
      act(() => second.interview().stopListening());
      act(() => {
        vi.advanceTimersByTime(20_000);
      });
      expect(second.interview().notice).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("lets the person try the microphone again after a problem", () => {
    const { interview, listener } = setup();
    act(() => interview().start(config));
    act(() => interview().startListening());
    act(() => {
      listener.handlers?.onProblem("failed");
      listener.handlers?.onEnd();
    });
    act(() => interview().useMicrophone());
    expect(interview().phase).toBe("asking");
    expect(interview().notice).toBeNull();
    act(() => interview().startListening());
    expect(interview().phase).toBe("listening");
    expect(listener.starts).toBe(2);
  });
});

describe("useInterview: leaving the page", () => {
  let fakes: ReturnType<typeof setup>;

  beforeEach(() => {
    fakes = setup();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stops speaking and listening when the page is left", () => {
    const { interview, speaker, listener, hook } = fakes;
    act(() => interview().start(config));
    act(() => interview().startListening());
    const cancelledBefore = speaker.cancelled;

    hook.unmount();

    expect(speaker.cancelled).toBeGreaterThan(cancelledBefore);
    expect(listener.aborts).toBe(1);
  });

  it("keeps nothing in the browser's storage", () => {
    const { interview } = fakes;
    act(() => interview().start(config));
    act(() => interview().typeInstead());
    act(() => interview().setText("A private answer."));
    act(() => interview().next());
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    expect(document.cookie).toBe("");
  });
});
