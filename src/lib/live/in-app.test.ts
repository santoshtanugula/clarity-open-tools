import { describe, expect, it } from "vitest";

import { wayOut } from "./in-app";
import { readPreset } from "./preset";

const PAGE = "https://site.example/live-interview?round=hr&minutes=5";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/143.0 Mobile";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 Mobile";

describe("the way out of another app's browser", () => {
  it("opens Chrome on Android and Safari on iPhone, with the choices", () => {
    expect(wayOut(ANDROID, true, PAGE)).toEqual({
      browser: "Chrome",
      href: `intent://site.example/live-interview?round=hr&minutes=5#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(PAGE)};end`,
    });
    expect(wayOut(IPHONE, true, PAGE)).toEqual({
      browser: "Safari",
      href: "x-safari-https://site.example/live-interview?round=hr&minutes=5",
    });
  });
  it("is not offered in a real browser", () => {
    expect(wayOut(ANDROID, false, PAGE)).toBeNull();
    expect(wayOut(`${IPHONE} Version/19.1 Safari/604.1`, false, PAGE)).toBeNull();
  });
});

it("leaves out whatever a link says that does not exist", () => {
  expect(readPreset({ round: "king", minutes: "12", manner: "<b>" })).toEqual({ minutes: 12 });
  expect(readPreset({})).toEqual({});
});
