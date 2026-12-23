/**
 * Prints every interview question as it is recorded: the role left as "this role", and
 * questions about the person's own CV and job without the quote they are asked about.
 * Used by scripts/record-voice.py. Run with: bun scripts/voice-lines.ts
 */
import { fillRole, QUESTIONS } from "../src/lib/interview/questions";
import { TAILORED } from "../src/lib/interview/tailored";

console.log(
  JSON.stringify(
    [...QUESTIONS, ...TAILORED].map((q) => ({ id: q.id, text: fillRole(q.text, "") })),
  ),
);
