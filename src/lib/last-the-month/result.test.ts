import { describe, expect, it } from "vitest";
import { gameAddress, readResult, titleFor } from "./result";

describe("a link to the game", () => {
  it("carries the month and the sender's result into the game", () => {
    const result = readResult({ m: "7", d: 30, h: "6", l: "601" });
    expect(result).toEqual({ m: 7, d: 30, h: 6, l: 601 });
    expect(gameAddress(result)).toBe("/games/last-the-month/index.html#/month/7/30/6/601");
    expect(titleFor(result)).toBe("Lasted all 30 days with 6 hearts. Can you do better?");
  });

  it("keeps hearts below zero, and says one heart", () => {
    expect(readResult({ m: 7, d: 12, h: -3, l: -40 }).h).toBe(-3);
    expect(titleFor({ m: 7, d: 12, h: -3, l: -40 })).toContain("Broke on day 12.");
    expect(titleFor({ m: 7, d: 30, h: 1, l: 0 })).toContain("1 heart.");
  });

  it("does not call going broke on day 30 a win", () => {
    const result = readResult({ m: 7, d: 30, h: 10, l: -319 });
    expect(gameAddress(result)).toBe("/games/last-the-month/index.html#/month/7/30/10/-319");
    expect(titleFor(result)).toContain("Broke on day 30.");
  });

  it("carries what the sender picked, so a friend plays the very same month", () => {
    const result = readResult({ m: 7, d: 30, h: 6, l: 601, p: 113 });
    expect(gameAddress(result)).toBe("/games/last-the-month/index.html#/month/7/30/6/601/113");
    expect(gameAddress(readResult({ m: 7, p: "113" }))).toBe(
      "/games/last-the-month/index.html#/month/7/113",
    );
    for (const p of [300, 150, 105, -1, "x"])
      expect(readResult({ m: 7, d: 30, h: 6, l: 601, p })).toEqual({ m: 7 });
  });

  it("opens today's month when the link says nothing", () => {
    expect(gameAddress(readResult({}))).toBe("/games/last-the-month/index.html");
  });

  it("leaves out what cannot be true, or is not a number", () => {
    expect(readResult({ m: "7", d: "31", h: "6", l: "1" })).toEqual({ m: 7 });
    expect(readResult({ m: "7", d: "30", h: "999", l: "1" })).toEqual({ m: 7 });
    expect(readResult({ m: "7", d: "12", h: "6", l: "1" })).toEqual({ m: 7 });
    expect(readResult({ m: "7/../../x", d: "30", h: "6", l: "1" })).toEqual({});
    expect(readResult({ m: "<b>", d: "30" })).toEqual({});
  });
});
