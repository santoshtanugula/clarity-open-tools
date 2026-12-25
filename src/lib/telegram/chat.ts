/**
 * What the Telegram bot says. Pure: a message or a tap comes in, and the calls to make to
 * Telegram come out. The bot keeps nothing. What a person has picked so far travels inside
 * the buttons themselves, so there is no database and nothing to delete.
 */
import { QUESTIONS, ROUNDS, fillRole, type RoundId } from "@/lib/interview/questions";
import { VOICE_CLIPS } from "@/lib/interview/voice-clips";
import { LENGTHS, type Manner, type Minutes } from "@/lib/live/interviewer";
import { MANNER_IDS, presetLink } from "@/lib/live/preset";

/** The parts of a Telegram update that the bot reads. */
export interface Update {
  message?: {
    chat: { id: number; type: string };
    text?: string;
    voice?: unknown;
    audio?: unknown;
    video_note?: unknown;
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: { message_id: number; chat: { id: number; type: string } };
  };
}

export interface BotCall {
  method: "sendMessage" | "sendAudio" | "editMessageText" | "answerCallbackQuery";
  body: Record<string, unknown>;
}

type Button = { text: string; url: string } | { text: string; callback_data: string };
interface Screen {
  text: string;
  buttons: Button[][];
}

const MANNER_LABELS: Record<Manner, string> = {
  friendly: "Friendly",
  quiet: "Quiet",
  tough: "Tough",
};

const roundLabel = (round: RoundId) => ROUNDS.find(({ id }) => id === round)?.label ?? round;

const pairs = (buttons: Button[]): Button[][] =>
  buttons.reduce<Button[][]>((rows, button, i) => {
    if (i % 2 === 0) rows.push([button]);
    else rows[rows.length - 1]?.push(button);
    return rows;
  }, []);

const WHO: Screen = {
  text: "<b>Practise an interview out loud.</b>\nTake a call with Kavita, an AI interviewer. She listens and asks about what you said. Free, no sign-up.\n\nWho should interview you?",
  buttons: pairs(ROUNDS.map(({ id, label }) => ({ text: label, callback_data: `who:${id}` }))),
};

const howLong = (round: RoundId): Screen => ({
  text: `<b>${roundLabel(round)}</b>\n\nHow long have you got?`,
  buttons: [
    LENGTHS.map(({ minutes }) => ({
      text: `${minutes} min`,
      callback_data: `go:${round}:${minutes}:friendly`,
    })),
    [{ text: "Back", callback_data: "start" }],
  ],
});

const ready = (site: string, round: RoundId, minutes: Minutes, manner: Manner): Screen => ({
  text: `<b>${roundLabel(round)}, ${minutes} minutes, ${MANNER_LABELS[manner].toLowerCase()}</b>\n\nFind a quiet spot and have your microphone ready. You talk, she follows up, and your notes come at the end.`,
  buttons: [
    [{ text: "Start the call", url: presetLink(site, { round, minutes, manner }) }],
    MANNER_IDS.map((id) => ({
      text: id === manner ? `✓ ${MANNER_LABELS[id]}` : MANNER_LABELS[id],
      callback_data: `go:${round}:${minutes}:${id}`,
    })),
    [
      { text: "Hear a question", callback_data: `hear:${round}` },
      { text: "Start over", callback_data: "start" },
    ],
  ],
});

const HELP =
  "<b>How it works</b>\nPick an interviewer and a length, then tap Start the call. The call opens in your browser. You need a microphone, or you can type.\n\n<b>What this bot keeps</b>\nNothing. It does not store your name, your messages or what you picked. Please do not send your CV here: add it on the website, where it stays in your browser.\n\n/start picks an interview\n/question plays one question";

const screenBody = ({ text, buttons }: Screen) => ({
  text,
  parse_mode: "HTML",
  link_preview_options: { is_disabled: true },
  reply_markup: { inline_keyboard: buttons },
});

const isRound = (value: string | undefined): value is RoundId =>
  ROUNDS.some(({ id }) => id === value);

function question(site: string, chat: number, round: RoundId | null, random: () => number) {
  const list = QUESTIONS.filter((q) => (!round || q.round === round) && VOICE_CLIPS[q.id]);
  const picked = list[Math.floor(random() * list.length)] ?? list[0];
  if (!picked) return [];
  const { id, round: from } = picked;
  return [
    {
      method: "sendAudio",
      body: {
        chat_id: chat,
        audio: `${site}/voice/${id}.mp3`,
        title: `${roundLabel(from)} question`,
        performer: "Kavita",
        caption: `${fillRole(picked.text, "")}\n\nSay your answer out loud before you go on.`,
        reply_markup: {
          inline_keyboard: [
            [{ text: "Answer her in a call", callback_data: `new:${from}` }],
            [{ text: "Another question", callback_data: `hear:${from}` }],
          ],
        },
      },
    },
  ] satisfies BotCall[];
}

export function replyTo(
  update: Update,
  site: string,
  random: () => number = Math.random,
): BotCall[] {
  const tap = update.callback_query;
  if (tap) {
    // Telegram shows a spinner on the button until the tap is answered.
    const calls: BotCall[] = [
      { method: "answerCallbackQuery", body: { callback_query_id: tap.id } },
    ];
    if (!tap.message || tap.message.chat.type !== "private") return calls;
    const chat = tap.message.chat.id;
    const [action, round, length, style] = (tap.data ?? "").split(":");
    if (action === "hear" && isRound(round))
      return [...calls, ...question(site, chat, round, random)];
    if (action === "new" && isRound(round))
      return [
        ...calls,
        { method: "sendMessage", body: { chat_id: chat, ...screenBody(howLong(round)) } },
      ];
    const minutes = LENGTHS.find((l) => String(l.minutes) === length)?.minutes;
    const manner = MANNER_IDS.find((id) => id === style);
    let next = WHO;
    if (action === "who" && isRound(round)) next = howLong(round);
    if (action === "go" && isRound(round) && minutes && manner)
      next = ready(site, round, minutes, manner);
    return [
      ...calls,
      {
        method: "editMessageText",
        body: { chat_id: chat, message_id: tap.message.message_id, ...screenBody(next) },
      },
    ];
  }

  const message = update.message;
  if (!message || message.chat.type !== "private") return [];
  const chat = message.chat.id;
  const say = (screen: Screen): BotCall[] => [
    { method: "sendMessage", body: { chat_id: chat, ...screenBody(screen) } },
  ];
  const command = /^\/(\w+)/.exec(message.text ?? "")?.[1]?.toLowerCase();
  if (command === "question") return question(site, chat, null, random);
  if (command === "help")
    return say({ text: HELP, buttons: [[{ text: "Pick an interview", callback_data: "start" }]] });
  if (message.voice || message.audio || message.video_note)
    return say({
      text: "I can’t listen to voice notes here. Kavita can, on a call.\n\nWho should interview you?",
      buttons: WHO.buttons,
    });
  return say(WHO);
}

/** How the bot is described in Telegram. Sent once, when it is connected. */
export const PROFILE = {
  commands: [
    { command: "start", description: "Pick an interview" },
    { command: "question", description: "Hear one question" },
    { command: "help", description: "How it works, and what is kept" },
  ],
  description:
    "Practise a job interview out loud. Pick who interviews you and for how long, then take the call. Kavita, an AI interviewer, listens and asks about what you said. Free, no sign-up.",
  short: "Practise a job interview out loud with an AI interviewer. Free, no sign-up.",
};
