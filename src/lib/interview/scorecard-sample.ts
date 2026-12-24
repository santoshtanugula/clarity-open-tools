/** The example shown before the first interview. Made up, and always labelled as an example. */
import { AREAS, type AreaId } from "./areas";
import { levelOf, type AreaMark, type Scorecard } from "./scorecard";

const area = (
  id: AreaId,
  index: number,
  score: number,
  question: string,
  why: string,
  fix: string,
): AreaMark => {
  const level = levelOf(score);
  const answer = { index, question, area: id, score, level, skipped: false, fix };
  return { id, ...AREAS[id], score, level, why, answers: [answer] };
};

const areas: AreaMark[] = [
  area(
    "story",
    0,
    92,
    "Tell me about yourself, and about what you own in your current role.",
    "You said what you run, how big it is and one result in under two minutes.",
    "End with why this role is the next step.",
  ),
  area(
    "results",
    1,
    72,
    "Describe a process or a way of working that you improved.",
    "The month-end close went from nine days to four, and you said how you know.",
    "Say what the business did with the five days it got back.",
  ),
  area(
    "learning",
    2,
    50,
    "Tell me about a time you missed a deadline or a target.",
    "You explained why the audit was late, but not what you did about it.",
    "Say the first thing you did when you knew it would be late.",
  ),
  {
    id: "delivery",
    label: "How you came across",
    checks: "Are you easy to follow, and sure of yourself?",
    score: 80,
    level: 4,
    why: "Your pace was 132 words a minute. That is easy to follow.",
    answers: [],
  },
];

export const SAMPLE_SCORECARD: Scorecard = {
  source: "ai",
  score: 72,
  verdict: {
    id: "nearly",
    title: "Nearly ready for a hiring manager",
    why: "You are clear about what you own and you back it up with numbers. When something went wrong, you described the problem and left yourself out of it.",
  },
  areas,
  answers: areas.flatMap((a) => a.answers),
  untested: ["Working with people", "Decisions"],
  priorities: [
    "Tell one story of a mistake that starts with what you did.",
    "Say what each result was worth to the business.",
    "Finish your introduction with why you want this role.",
  ],
};
