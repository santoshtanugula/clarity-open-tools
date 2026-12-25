/**
 * One practice as a page to keep: each question with the person's answer, what the rules
 * found, and the answer their own CV gives. The Word and PDF writers print it.
 */
import type { CvDraft, DraftLine, DraftRole } from "@/lib/cv/draft";

import type { ModelAnswer } from "./model-answer";
import { fullQuestion } from "./questions";
import { scorecardLines, type Scorecard } from "./scorecard";
import { measurements, PARTS, type InterviewReport } from "./report";

export function practicePage(
  report: InterviewReport,
  models: readonly (ModelAnswer | null)[],
  about: { name: string; role: string; round: string },
  card?: Scorecard,
): CvDraft {
  let n = 0;
  const line = (text: string, bullet = false): DraftLine => ({ id: `n${(n += 1)}`, text, bullet });
  const block = (heading: string, lines: DraftLine[], dates = ""): DraftRole[] =>
    lines.length ? [{ id: `n${(n += 1)}`, heading, dates, lines }] : [];

  const { summary } = report;
  const first = [
    line(`You answered ${summary.answered} of ${summary.questions} questions.`),
    ...summary.workOn.map((p) => line(p.text, true)),
  ];
  return {
    name: about.name,
    title: "Interview practice",
    contact: [about.role, about.round].filter(Boolean),
    sections: [
      ...(card
        ? [
            {
              id: "card",
              kind: "other" as const,
              heading: "Your scorecard",
              lines: scorecardLines(card).map((text, i) => line(text, i > 0)),
              roles: [],
            },
          ]
        : []),
      { id: "all", kind: "other", heading: "What to work on", lines: first, roles: [] },
      ...report.items.map(({ answer, analysis, againstCv }, i) => {
        const model = models[i];
        const spoken = analysis.words > 0;
        return {
          id: `q${i + 1}`,
          kind: "other" as const,
          heading: `${i + 1}. ${fullQuestion(answer.question)}`,
          lines: [],
          roles: [
            ...block(
              "Your answer",
              [
                line(answer.text || "(no answer)"),
                ...(answer.followup
                  ? [
                      line(`Follow-up: ${answer.followup.question}`),
                      line(answer.followup.text || "(no answer)"),
                    ]
                  : []),
              ],
              spoken ? measurements(analysis, !answer.fillersUnknown) : "",
            ),
            ...block(
              "What we noticed",
              spoken
                ? [...(againstCv ? [againstCv] : []), ...analysis.feedback].map((f) =>
                    line(f.text, true),
                  )
                : [],
            ),
            ...(model
              ? block(
                  "An answer from your own CV",
                  PARTS.flatMap((part) => {
                    const said = model.parts.filter((p) => p.part === part);
                    if (!said.length) return [];
                    const text = said.map((p) => (p.from === null ? `[${p.text}]` : p.text));
                    return [line(`${model.labels[part]}: ${text.join(" ")}`, true)];
                  }),
                )
              : block("What a good answer contains", [line(answer.question.lookFor)])),
          ],
        };
      }),
    ],
  };
}
