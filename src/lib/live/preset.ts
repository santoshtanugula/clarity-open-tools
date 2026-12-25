/**
 * What a link to the live interview can already choose, such as the one the Telegram bot
 * makes: /live-interview?round=manager&minutes=12&manner=tough
 */
import { ROUNDS, type RoundId } from "@/lib/interview/questions";

import { LENGTHS, type Manner, type Minutes } from "./interviewer";

export interface Preset {
  round?: RoundId;
  minutes?: Minutes;
  manner?: Manner;
}

export const MANNER_IDS: readonly Manner[] = ["friendly", "quiet", "tough"];

/** Reads a link. Anything unknown in it is left out. */
export function readPreset(search: Record<string, unknown>): Preset {
  const round = ROUNDS.find(({ id }) => id === search["round"])?.id;
  const minutes = LENGTHS.find((length) => String(length.minutes) === String(search["minutes"]));
  const manner = MANNER_IDS.find((id) => id === search["manner"]);
  return {
    ...(round && { round }),
    ...(minutes && { minutes: minutes.minutes }),
    ...(manner && { manner }),
  };
}

export function presetLink(site: string, preset: Preset): string {
  const query = new URLSearchParams(
    Object.entries(preset).map(([key, value]): [string, string] => [key, String(value)]),
  ).toString();
  return `${site}/live-interview${query ? `?${query}` : ""}`;
}
