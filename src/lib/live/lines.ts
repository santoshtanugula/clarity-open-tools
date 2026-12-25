/**
 * Everything the live interviewer can say that is not a question from the bank. Each line is
 * hand-written and recorded in the same voice as the questions (scripts/record-voice.py), so
 * a call sounds like one person from hello to goodbye, with or without AI.
 *
 * Changed the words? Record the lines again, or the voice and the captions will differ.
 */
export const LIVE_LINES = {
  "live-hello":
    "Hello, thanks for joining. I'm Kavita, and I'll be interviewing you today. I'm an AI, so take all the time you need. Can you hear me all right?",
  "live-hello-screening":
    "Hello, and welcome. I'm an automated interviewer. I'll ask you a few questions, one at a time. Are you ready to begin?",
  "live-hello-again": "Hello again. Let's go back to that question. Are you ready?",
  "live-begin": "Good. Let's begin.",
  "live-cannot-hear": "I can't hear you yet. Is your microphone on?",

  // Short sounds of listening. None of them is praise: empty praise makes people trust it less.
  "live-ack-okay": "Okay.",
  "live-ack-right": "Right.",
  "live-ack-see": "I see.",
  "live-on-thanks": "Okay, thank you. Let's move on.",
  "live-on-clear": "That's clear, thank you.",
  "live-on-understood": "Understood. Here's my next question.",

  // Follow-ups. The first nine say what nextQuestion() in structure.ts would ask.
  "live-example": "Can you give me one real example of that?",
  "live-own-part": "What was your own part in that?",
  "live-did-what": "So what did you do about it?",
  "live-came-of-it": "And what came of it?",
  "live-differently": "What would you do differently now?",
  "live-lesson-used": "Where have you used that lesson since?",
  "live-learned": "What did you learn from it?",
  "live-measured": "How did you measure that result?",
  "live-how-big": "How big was the difference?",
  "live-more": "Can you tell me a little more about that?",
  "live-hardest": "What was the hardest part?",
  "live-why-that-way": "Why did you do it that way?",
  "live-disagreed": "Did anyone disagree with you? What did you do?",
  "live-first-step": "What was the very first thing you did?",
  "live-considered": "What else did you consider?",
  "live-mattered": "Why did that matter to the business?",
  "live-connect-role": "How does that connect to this role?",

  // The same questions from an interviewer who pushes back.
  "live-tough-example": "That's quite general. Give me one real example.",
  "live-tough-own-part": "I'm hearing a lot of 'we'. What did you do yourself?",
  "live-tough-came-of-it": "And the result? What actually changed?",
  "live-tough-measured": "How do you know? How was that measured?",
  "live-tough-sure": "I'm not fully convinced. What makes you so sure?",

  // Giving people room.
  "live-take-time": "Of course. Take your time.",
  "live-ask-again": "Take your time. Or shall I ask it again?",
  "live-of-course": "Of course.",
  "live-go-ahead": "Go ahead.",
  "live-leave-it": "That's all right. Let's leave that one and move on.",
  "live-skip": "That's fine. Let's move to the next one.",
  "live-lost-you": "Sorry, I lost you for a moment. Please say that again.",

  // The end.
  "live-last-one": "We're nearly out of time, so this will be my last question.",
  "live-your-turn": "Those are my questions. What would you like to ask me?",
  "live-cannot-answer":
    "That's worth asking on the day. I'm only a practice interviewer, so I can't answer for the company.",
  "live-bye": "That's everything from me. Thank you for your time today. Your notes are ready.",
  "live-bye-early": "All right, we'll stop here. Thank you for your time.",
} as const satisfies Record<string, string>;

export type LiveLineId = keyof typeof LIVE_LINES;

export const isLiveLine = (id: unknown): id is LiveLineId =>
  typeof id === "string" && Object.hasOwn(LIVE_LINES, id);

/** One thing she says: the words for the caption, and the address of its recording. */
export interface SpokenLine {
  text: string;
  clip?: string | undefined;
  /** True when an AI wrote the words during the call. */
  ai?: boolean | undefined;
}

export const liveLine = (id: LiveLineId): SpokenLine => ({
  text: LIVE_LINES[id],
  clip: `/voice/${id}.mp3`,
});
