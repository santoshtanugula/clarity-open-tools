import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { readPreset } from "@/lib/live/preset";

import { PROFILE, replyTo, type BotCall, type Update } from "./chat";

const SITE = "https://site.example";
const chat = { id: 7, type: "private" };
const message = (more: object): Update => ({ message: { chat, ...more } });
const tap = (data: string, type = "private"): Update => ({
  callback_query: { id: "t1", data, message: { message_id: 3, chat: { id: 7, type } } },
});
interface Key {
  text: string;
  url?: string;
  callback_data?: string;
}
const keys = (call: BotCall | undefined) =>
  (call?.body["reply_markup"] as { inline_keyboard: Key[][] }).inline_keyboard.flat();
const press = (call: BotCall | undefined, text: string) => {
  const key = keys(call).find((k) => k.text === text);
  if (!key?.callback_data) throw new Error(`no button ${text}`);
  return replyTo(tap(key.callback_data), SITE, () => 0);
};

describe("the Telegram bot", () => {
  it("goes from hello to a call with the choices made, in one message", () => {
    const [hello] = replyTo(message({ text: "/start" }), SITE);
    expect(hello?.method).toBe("sendMessage");
    const [answered, length] = press(hello, "Panel");
    expect(answered?.method).toBe("answerCallbackQuery");
    expect(length).toMatchObject({ method: "editMessageText", body: { message_id: 3 } });
    const ready = press(length, "12 min")[1];
    const tough = press(ready, "Tough")[1];
    const link = keys(tough).find((k) => k.url)?.url ?? "";
    expect(link).toBe(`${SITE}/live-interview?round=panel&minutes=12&manner=tough`);
    expect(readPreset(Object.fromEntries(new URL(link).searchParams))).toEqual({
      round: "panel",
      minutes: 12,
      manner: "tough",
    });
  });

  it("plays a recorded question, and shows the same words", () => {
    for (const random of [0, 0.3, 0.6, 0.999]) {
      const [call] = replyTo(message({ text: "/question" }), SITE, () => random);
      expect(call?.method).toBe("sendAudio");
      const file = String(call?.body["audio"]).replace(SITE, "public");
      expect(existsSync(file), file).toBe(true);
      expect(String(call?.body["caption"])).not.toMatch(/[{}]/);
    }
  });

  it("keeps a question on screen when the person goes on to a call from it", () => {
    const [question] = replyTo(message({ text: "/question" }), SITE, () => 0);
    expect(press(question, "Answer her in a call")[1]?.method).toBe("sendMessage");
  });

  it("says so when it is sent a voice note, and still offers a call", () => {
    const [call] = replyTo(message({ voice: {} }), SITE);
    expect(call?.body["text"]).toMatch(/can’t listen/);
    expect(keys(call).length).toBeGreaterThan(3);
  });

  it("starts again after a button it does not know, and stays out of groups", () => {
    expect(replyTo(tap("go:nobody:99:x"), SITE)[1]?.body["text"]).toMatch(/Who should/);
    expect(replyTo({ message: { chat: { id: 1, type: "group" }, text: "/start" } }, SITE)).toEqual(
      [],
    );
    expect(replyTo(tap("start", "group"), SITE)).toHaveLength(1);
    expect(replyTo({}, SITE)).toEqual([]);
  });

  it("stays within Telegram's limits", () => {
    expect(PROFILE.description.length).toBeLessThanOrEqual(512);
    expect(PROFILE.short.length).toBeLessThanOrEqual(120);
  });
});
