/**
 * Prints every interview question as it is recorded: the role left as "this role".
 * Used by scripts/record-voice.py. Run with: bun scripts/voice-lines.ts
 */
import { fillRole, QUESTIONS } from "../src/lib/interview/questions";

console.log(JSON.stringify(QUESTIONS.map((q) => ({ id: q.id, text: fillRole(q.text, "") }))));
