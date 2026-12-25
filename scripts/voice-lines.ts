/**
 * Prints every interview question as it is recorded: the role left as "this role", and
 * questions about the person's own CV and job without the quote they are asked about.
 * Then every line of the live interviewer. Used by scripts/record-voice.py. Run with: bun scripts/voice-lines.ts
 */
import { fillRole, QUESTIONS } from "../src/lib/interview/questions";
import { TAILORED } from "../src/lib/interview/tailored";
import { LIVE_LINES } from "../src/lib/live/lines";

console.log(
  JSON.stringify([
    ...[...QUESTIONS, ...TAILORED].map((q) => ({ id: q.id, text: fillRole(q.text, "") })),
    ...Object.entries(LIVE_LINES).map(([id, text]) => ({ id, text })),
  ]),
);
