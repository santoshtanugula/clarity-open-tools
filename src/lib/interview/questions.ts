/**
 * The question bank for the Mock Interview tool.
 *
 * Every question is written by hand for mid-career and senior professionals in India.
 * Nothing here is generated at run time: the tool only picks from this list.
 */

export type RoundId = "general" | "hr" | "manager" | "panel" | "cxo";

export const ROUNDS: readonly { id: RoundId; label: string }[] = [
  { id: "general", label: "General" },
  { id: "hr", label: "HR screen" },
  { id: "manager", label: "Hiring manager" },
  { id: "panel", label: "Panel" },
  { id: "cxo", label: "CXO / final round" },
];

/**
 * What kind of answer the question calls for. The feedback rules use this so that
 * they only give advice that fits the question:
 * - "story": asks for a real example ("Tell me about a time..."). All rules apply.
 * - "explain": asks for a view, a plan or an introduction. No advice about "I" versus "we"
 *   or about ending with a result, because the question did not ask for a story.
 * - "brief": a factual or closing question where a short answer is the right answer.
 */
export type AnswerStyle = "story" | "explain" | "brief";

/** A line from the person's own CV, or from the job post, that a question is about. */
export interface QuestionQuote {
  from: "cv" | "job";
  text: string;
}

export interface Question {
  id: string;
  round: RoundId;
  /** May contain `{role}`, which `fillRole` replaces with the role the person typed. */
  text: string;
  /** One sentence on what a good answer contains. Shown only in the results. */
  lookFor: string;
  style: AnswerStyle;
  /** True for the "tell me about yourself" style question that opens the round. */
  opener?: true;
  /** Shown above the question. Only on questions built from the person's CV and job. */
  quote?: QuestionQuote | undefined;
}

export const QUESTIONS: readonly Question[] = [
  // ── General: a mix ────────────────────────────────────────────────────────────
  {
    id: "general-opener",
    round: "general",
    opener: true,
    style: "explain",
    text: "Tell me about yourself and what brings you to {role}.",
    lookFor:
      "A two-minute story with where you are now, two or three highlights with results, and why this move makes sense.",
  },
  {
    id: "general-next-role",
    round: "general",
    style: "explain",
    text: "What are you looking for in your next role that you do not have today?",
    lookFor:
      "One or two specific things you want more of, such as scope or learning, said without running down your current job.",
  },
  {
    id: "general-proud-work",
    round: "general",
    style: "story",
    text: "Tell me about a piece of work you are proud of. What was your part in it?",
    lookFor:
      "The situation in one line, what you personally did, and the result with a number if you have one.",
  },
  {
    id: "general-led-change",
    round: "general",
    style: "story",
    text: "Tell me about a time you led people through a difficult change.",
    lookFor:
      "What changed, how people reacted, the steps you took to bring them along, and how it ended.",
  },
  {
    id: "general-urgent",
    round: "general",
    style: "explain",
    text: "How do you decide what to do first when everything feels urgent?",
    lookFor:
      "A simple way of sorting work by impact and deadline, with one real example of something you chose to delay.",
  },
  {
    id: "general-setback",
    round: "general",
    style: "story",
    text: "Tell me about a setback or a failure, and what you learned from it.",
    lookFor: "A real setback that you own, what you did about it, and what you do differently now.",
  },
  {
    id: "general-disagreement",
    round: "general",
    style: "story",
    text: "Describe a time you disagreed with a colleague or a stakeholder. What did you do?",
    lookFor:
      "What the disagreement was about, how you listened and made your case, and how you worked together afterwards.",
  },
  {
    id: "general-strengths",
    round: "general",
    style: "explain",
    text: "What are your strengths, and where would your manager say you still need to grow?",
    lookFor:
      "Two strengths with proof, and one honest area to grow along with what you are doing about it.",
  },
  {
    id: "general-why-leave",
    round: "general",
    style: "explain",
    text: "Why do you want to leave your current organisation?",
    lookFor:
      "A reason that looks forward to what you want next, said with respect for your current employer.",
  },
  {
    id: "general-first-90",
    round: "general",
    style: "explain",
    text: "What would you focus on in your first 90 days in {role}?",
    lookFor:
      "Listening first, then one or two early wins, and how you would agree priorities with your manager.",
  },
  {
    id: "general-learn-fast",
    round: "general",
    style: "story",
    text: "Tell me about a time you had to learn something new quickly.",
    lookFor:
      "What you had to learn and why, how you went about it, and how soon you were able to use it.",
  },
  {
    id: "general-incomplete-info",
    round: "general",
    style: "story",
    text: "Tell me about a decision you made without having all the information.",
    lookFor:
      "What you knew and did not know, how you weighed the risk, what you decided, and how it turned out.",
  },
  {
    id: "general-keep-informed",
    round: "general",
    style: "explain",
    text: "How do you keep your manager and stakeholders informed without being asked?",
    lookFor:
      "A regular habit such as a weekly note, what you put in it, and how you raise bad news early.",
  },
  {
    id: "general-five-years",
    round: "general",
    style: "explain",
    text: "Where do you see your career in the next three to five years?",
    lookFor:
      "A direction that fits this role and company, described as skills and scope you want to grow rather than a job title.",
  },
  {
    id: "general-why-you",
    round: "general",
    style: "explain",
    text: "Why should we choose you for {role} over someone with similar experience?",
    lookFor:
      "Two or three things you have done that match what this role needs, each backed by a result.",
  },

  // ── HR screen ─────────────────────────────────────────────────────────────────
  {
    id: "hr-opener",
    round: "hr",
    opener: true,
    style: "explain",
    text: "To begin, please walk me through your career so far and why you are looking at {role}.",
    lookFor:
      "A short path through your career with the reason for each move, ending with why this role is the natural next step.",
  },
  {
    id: "hr-why-move",
    round: "hr",
    style: "explain",
    text: "Why are you looking to move from your current organisation now?",
    lookFor:
      "A forward-looking reason about what you want next, said without criticising your current employer or manager.",
  },
  {
    id: "hr-notice-period",
    round: "hr",
    style: "brief",
    text: "What is your notice period, and is your employer open to an early release or a buy-out?",
    lookFor:
      "The exact notice period, whether an early release or a buy-out is realistic, and the earliest date you could join.",
  },
  {
    id: "hr-current-ctc",
    round: "hr",
    style: "brief",
    text: "Can you tell me about your current CTC and how it is structured?",
    lookFor:
      "A calm, factual answer that separates fixed pay, variable pay and other benefits, without inflating anything.",
  },
  {
    id: "hr-expected-ctc",
    round: "hr",
    style: "explain",
    text: "What are your expectations on compensation for {role}?",
    lookFor:
      "A range based on the role and the market, your reasoning for it, and openness to discuss the whole package.",
  },
  {
    id: "hr-relocation",
    round: "hr",
    style: "brief",
    text: "This role is based in a different city. How do you feel about relocating?",
    lookFor:
      "A clear yes, no or condition, with the practical points such as family, timing and the support you would need.",
  },
  {
    id: "hr-career-gap",
    round: "hr",
    style: "explain",
    text: "I can see a gap in your career. Can you tell me about it?",
    lookFor:
      "An honest reason in a sentence or two, what you did in that time, and why you are ready now.",
  },
  {
    id: "hr-job-changes",
    round: "hr",
    style: "explain",
    text: "You have changed jobs a few times in recent years. What was behind those moves?",
    lookFor:
      "One clear reason for each move, what you gained from it, and why you plan to stay longer this time.",
  },
  {
    id: "hr-culture",
    round: "hr",
    style: "explain",
    text: "What kind of work culture brings out your best, and what kind does not?",
    lookFor:
      "Two or three specifics about how you like to work, each with a short example, including one thing that does not suit you.",
  },
  {
    id: "hr-why-company",
    round: "hr",
    style: "explain",
    text: "Why do you want to work for our company in particular?",
    lookFor:
      "Something specific you have learned about the company, and how it connects with your own experience and plans.",
  },
  {
    id: "hr-know-about-us",
    round: "hr",
    style: "explain",
    text: "What do you know about us and about {role}?",
    lookFor:
      "What the company does, who its customers are, something recent about it, and how you understand the role.",
  },
  {
    id: "hr-other-interviews",
    round: "hr",
    style: "brief",
    text: "Are you interviewing anywhere else, and how far along are you?",
    lookFor:
      "An honest, brief answer that shows you are serious about this role without naming other companies or bluffing.",
  },
  {
    id: "hr-manager-view",
    round: "hr",
    style: "explain",
    text: "How would your current manager describe you?",
    lookFor:
      "Two or three qualities backed by feedback you have actually received, and one thing they have asked you to work on.",
  },
  {
    id: "hr-office-days",
    round: "hr",
    style: "brief",
    text: "This role needs you in the office on most days. How does that fit with your life?",
    lookFor:
      "A direct answer on whether it works for you, your commute or family situation, and any flexibility you would ask for.",
  },
  {
    id: "hr-counter-offer",
    round: "hr",
    style: "explain",
    text: "If your current employer makes you a counter-offer, what will you do?",
    lookFor:
      "Why your reasons for moving are about more than money, so a counter-offer would not change your decision.",
  },

  // ── Hiring manager ────────────────────────────────────────────────────────────
  {
    id: "manager-opener",
    round: "manager",
    opener: true,
    style: "explain",
    text: "Tell me about yourself, and about what you own in your current role.",
    lookFor:
      "Who you are in a line, what you are responsible for today with its size, and the result you are best known for.",
  },
  {
    id: "manager-scope",
    round: "manager",
    style: "explain",
    text: "How big is the scope you handle today, in terms of team, budget, targets or customers?",
    lookFor:
      "Plain numbers for team size, budget or revenue, and where your responsibility starts and stops.",
  },
  {
    id: "manager-hard-decision",
    round: "manager",
    style: "story",
    text: "Tell me about the hardest decision you made in the last year. How did you make it?",
    lookFor:
      "The choices you had, what you weighed, who you consulted, what you decided, and what happened next.",
  },
  {
    id: "manager-best-result",
    round: "manager",
    style: "story",
    text: "Which result from the last two years are you most proud of, and how do you measure it?",
    lookFor:
      "One result with a before and after number, your own part in it, and why it mattered to the business.",
  },
  {
    id: "manager-conflict",
    round: "manager",
    style: "story",
    text: "Tell me about a conflict within your team or with a peer. How did you handle it?",
    lookFor:
      "What the conflict was really about, the conversation you had, and how the working relationship is now.",
  },
  {
    id: "manager-first-90",
    round: "manager",
    style: "explain",
    text: "What would you do in your first 90 days in {role}?",
    lookFor:
      "A plan in three parts for the first, second and third month, covering people to meet, early wins and what you would not change yet.",
  },
  {
    id: "manager-prioritise",
    round: "manager",
    style: "explain",
    text: "How do you prioritise when you have more work than your team can deliver?",
    lookFor:
      "How you rank work by business impact, what you say no to, and how you explain that to stakeholders.",
  },
  {
    id: "manager-failure",
    round: "manager",
    style: "story",
    text: "Tell me about a failure that was your responsibility. What happened afterwards?",
    lookFor:
      "A real failure that you own without blaming others, what it cost, how you fixed it, and what you changed.",
  },
  {
    id: "manager-missed-target",
    round: "manager",
    style: "story",
    text: "Tell me about a time you missed a deadline or a target.",
    lookFor:
      "What was missed and by how much, when you told people, what you did to recover, and what you learned.",
  },
  {
    id: "manager-low-performer",
    round: "manager",
    style: "story",
    text: "Tell me about a time someone in your team was not performing. What did you do?",
    lookFor:
      "How you found the cause, the clear feedback and support you gave, the time you allowed, and how it ended.",
  },
  {
    id: "manager-how-managed",
    round: "manager",
    style: "explain",
    text: "How do you like to be managed, and what should I know about working with you?",
    lookFor:
      "How you prefer to agree goals and give updates, where you need support, and one honest thing about your working style.",
  },
  {
    id: "manager-push-back",
    round: "manager",
    style: "story",
    text: "Tell me about a time you pushed back on your manager.",
    lookFor:
      "What you disagreed with, the facts you brought, how you raised it respectfully, and what was decided.",
  },
  {
    id: "manager-improved-process",
    round: "manager",
    style: "story",
    text: "Describe a process or a way of working that you improved.",
    lookFor:
      "What was slow or broken, the change you made, how you got people to adopt it, and the time or cost it saved.",
  },
  {
    id: "manager-delegate",
    round: "manager",
    style: "explain",
    text: "How do you delegate, and how do you check on work without micromanaging?",
    lookFor:
      "How you match work to people, what you agree at the start, and the check-in rhythm you use, with one example.",
  },
  {
    id: "manager-hardest-part",
    round: "manager",
    style: "explain",
    text: "Which part of {role} do you expect to find hardest?",
    lookFor:
      "One honest gap that is not central to the role, and a clear plan for how you would close it.",
  },

  // ── Panel ─────────────────────────────────────────────────────────────────────
  {
    id: "panel-opener",
    round: "panel",
    opener: true,
    style: "explain",
    text: "Please introduce yourself to the panel, and tell us what you would bring to {role}.",
    lookFor:
      "A short introduction, then two or three strengths that matter to different people on the panel, each with a result.",
  },
  {
    id: "panel-depth",
    round: "panel",
    style: "story",
    text: "Walk us through a piece of work that shows your depth in your function. What did you do that a less experienced person would not have?",
    lookFor:
      "A specific problem, the expert judgement you applied, the alternatives you ruled out, and the result.",
  },
  {
    id: "panel-explain-simply",
    round: "panel",
    style: "explain",
    text: "Explain a complex idea from your field as you would to someone outside it.",
    lookFor:
      "Plain words with no jargon, one everyday comparison, and why the idea matters to the business.",
  },
  {
    id: "panel-cross-functional",
    round: "panel",
    style: "story",
    text: "Tell us about a project where you depended on teams that did not report to you.",
    lookFor:
      "Who you needed, what each team cared about, how you got their commitment, and what was delivered.",
  },
  {
    id: "panel-opposing-stakeholders",
    round: "panel",
    style: "explain",
    text: "How do you handle two senior stakeholders who want opposite things?",
    lookFor:
      "How you find the real need behind each request, bring both sides together with facts, and get a clear decision.",
  },
  {
    id: "panel-pressure",
    round: "panel",
    style: "story",
    text: "Tell us about a time you worked under serious pressure. What did you do first?",
    lookFor:
      "What was at stake, your first steps, how you kept the team and yourself steady, and the outcome.",
  },
  {
    id: "panel-disagree-senior",
    round: "panel",
    style: "story",
    text: "Tell us about a time you disagreed with someone senior to you. How did you raise it?",
    lookFor:
      "The point of disagreement, the evidence you brought, how and where you raised it, and what happened after.",
  },
  {
    id: "panel-data-changed-mind",
    round: "panel",
    style: "story",
    text: "Describe a decision where the data changed your mind.",
    lookFor:
      "What you first believed, the data you looked at, what it showed, and what you did differently because of it.",
  },
  {
    id: "panel-weekly-numbers",
    round: "panel",
    style: "explain",
    text: "Which numbers do you look at every week in your work, and why those?",
    lookFor:
      "Three or four measures, what each one tells you, and an action you took when one of them moved.",
  },
  {
    id: "panel-unclear-data",
    round: "panel",
    style: "story",
    text: "Tell us about a time the data was incomplete or conflicting, and you still had to decide.",
    lookFor:
      "What was missing, the assumptions you made and tested, the decision you took, and how you limited the risk.",
  },
  {
    id: "panel-field-changing",
    round: "panel",
    style: "explain",
    text: "What is changing in your field, and how are you keeping up with it?",
    lookFor:
      "One or two real shifts, what they mean for this business, and something concrete you have learned or tried recently.",
  },
  {
    id: "panel-bad-news",
    round: "panel",
    style: "story",
    text: "Tell us about a time you had to give bad news to a customer or a senior leader.",
    lookFor:
      "What the news was, how early and how directly you shared it, the options you offered, and how they responded.",
  },
  {
    id: "panel-win-over",
    round: "panel",
    style: "explain",
    text: "How do you win over people who are not convinced by your proposal?",
    lookFor:
      "How you find out what worries them, change the proposal where they are right, and use evidence or a small trial to build support.",
  },
  {
    id: "panel-functional-mistake",
    round: "panel",
    style: "story",
    text: "Tell us about a mistake you made in your own area of expertise, and how you fixed it.",
    lookFor:
      "What went wrong and why, how quickly you owned it, the fix, and the check you added so it does not happen again.",
  },
  {
    id: "panel-hard-to-work-with",
    round: "panel",
    style: "explain",
    text: "If we asked your colleagues in other functions, what would they say is hard about working with you?",
    lookFor:
      "One honest piece of feedback you have received, an example of it, and what you have changed since.",
  },

  // ── CXO / final round ─────────────────────────────────────────────────────────
  {
    id: "cxo-opener",
    round: "cxo",
    opener: true,
    style: "explain",
    text: "Tell me your story in two minutes: what you have built, and why {role} is the right next step.",
    lookFor:
      "Two or three things you built with their business results, the thread that connects them, and why this role is next.",
  },
  {
    id: "cxo-strategy",
    round: "cxo",
    style: "explain",
    text: "How would you describe the strategy of your current business in a few sentences, and the part your function plays in it?",
    lookFor:
      "Where the business is going and how it wins, in plain words, and the two or three ways your function moves it forward.",
  },
  {
    id: "cxo-business-impact",
    round: "cxo",
    style: "story",
    text: "Which piece of your work has had the biggest effect on the business? How do you know?",
    lookFor:
      "One piece of work tied to revenue, cost, risk or customers, with numbers and your own role in it.",
  },
  {
    id: "cxo-unpopular-call",
    round: "cxo",
    style: "story",
    text: "Tell me about a judgement call you made as a leader that was unpopular.",
    lookFor:
      "Why you made the call, how you explained it to people, how you handled the reaction, and whether you would make it again.",
  },
  {
    id: "cxo-build-team",
    round: "cxo",
    style: "explain",
    text: "How do you build a team? Who do you hire first, and what do you look for?",
    lookFor:
      "The roles you fill first and why, what you look for beyond skills, and one example of a team you built.",
  },
  {
    id: "cxo-three-years",
    round: "cxo",
    style: "explain",
    text: "Where should this function be in three years, and what would you do in the first year to get there?",
    lookFor:
      "A clear picture of the function in three years, linked to business goals, and three priorities for the first year.",
  },
  {
    id: "cxo-let-go",
    round: "cxo",
    style: "story",
    text: "Tell me about a time you had to let someone go, or move a senior person out of their role.",
    lookFor:
      "How you reached the decision, how you treated the person with respect, and what it did for the team.",
  },
  {
    id: "cxo-budget-cut",
    round: "cxo",
    style: "explain",
    text: "If you had to cut your budget by 20 per cent, how would you decide what to stop?",
    lookFor:
      "The principles you would use, what you would protect, what you would stop first, and how you would tell the team.",
  },
  {
    id: "cxo-biggest-risk",
    round: "cxo",
    style: "explain",
    text: "What is the biggest risk you see for a business like ours, and what would you do about it in {role}?",
    lookFor:
      "One well-reasoned risk that shows you have studied the business, and a practical first step you would take.",
  },
  {
    id: "cxo-failed-bet",
    round: "cxo",
    style: "story",
    text: "Tell me about a bet that did not work. What did it cost, and what did you change?",
    lookFor:
      "The bet and why it made sense then, what it cost in money or time, when you stopped it, and what you changed.",
  },
  {
    id: "cxo-disagree-ceo",
    round: "cxo",
    style: "explain",
    text: "How do you make decisions when the CEO, the founder or the board disagrees with you?",
    lookFor:
      "How you argue your case with facts, when you commit to a decision you disagreed with, and an example of each.",
  },
  {
    id: "cxo-grow-leaders",
    round: "cxo",
    style: "story",
    text: "How do you develop leaders under you? Tell me about one person you helped to grow.",
    lookFor:
      "Where the person started, the stretch work and feedback you gave, and where they are today.",
  },
  {
    id: "cxo-what-you-need",
    round: "cxo",
    style: "explain",
    text: "What would you need from me and from the leadership team to succeed here?",
    lookFor:
      "Two or three specific needs such as decision rights or access, and what you would give in return.",
  },
  {
    id: "cxo-short-long-term",
    round: "cxo",
    style: "explain",
    text: "How do you balance this quarter's numbers with what the business needs in the long run?",
    lookFor:
      "A real trade-off you made, how you decided, and how you explained the short-term cost to others.",
  },
  {
    id: "cxo-legacy",
    round: "cxo",
    style: "explain",
    text: "What do you want your team to say about you after three years here?",
    lookFor:
      "Two or three things about how you lead and what you leave behind, linked to how you actually work today.",
  },
];

/** Asked last in every practice of five or more questions, whatever the round. */
export const CLOSING_QUESTION: Question = {
  id: "closing-your-questions",
  round: "general",
  style: "brief",
  text: "What questions do you have for us?",
  lookFor:
    "Two or three specific questions about the work, the team or what success looks like in the first year.",
};

export const quoteLabel = (quote: QuestionQuote) =>
  quote.from === "cv" ? "From your CV" : "From the job post";

/** The question with its quote in front, for places that show or send it as plain text. */
export function fullQuestion(question: {
  text: string;
  quote?: QuestionQuote | undefined;
}): string {
  const { quote, text } = question;
  return quote ? `${quoteLabel(quote)}: “${quote.text}” ${text}` : text;
}

/**
 * Puts the role the person typed into a question.
 * "Senior Product Manager" becomes "the Senior Product Manager role"; nothing typed becomes
 * "this role", so every question still reads as a normal sentence.
 */
export function fillRole(text: string, role: string): string {
  const title = role
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s+role$/i, "");
  const phrase = title ? `the ${title} role` : "this role";
  return text.replaceAll("{role}", phrase);
}

/**
 * Picks the questions for one practice.
 * - The round's opening ("tell me about yourself") question always comes first.
 * - No question is repeated.
 * - With five or more questions, the last one is "What questions do you have for us?".
 * - The same `rng` always gives the same questions, so tests can replay a pick.
 */
export function pickQuestions(
  round: RoundId,
  count: number,
  rng: () => number = Math.random,
): Question[] {
  const forRound = QUESTIONS.filter((question) => question.round === round);
  const opener = forRound.find((question) => question.opener);
  const pool = forRound.filter((question) => !question.opener);

  // Fisher–Yates shuffle of a copy, so the bank itself is never reordered.
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    const a = pool[i] as Question;
    pool[i] = pool[j] as Question;
    pool[j] = a;
  }

  const total = Math.max(1, Math.floor(count));
  const withClosing = total >= 5;
  const picked: Question[] = opener ? [opener] : [];
  const middle = total - picked.length - (withClosing ? 1 : 0);
  picked.push(...pool.slice(0, Math.max(0, middle)));
  if (withClosing) picked.push(CLOSING_QUESTION);
  return picked;
}
