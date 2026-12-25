/**
 * Apps such as Telegram and LinkedIn open links in a small browser of their own, where the
 * microphone or the browser's speech-to-text is often missing. This finds that out, and
 * makes the link that opens the page in the phone's real browser.
 */
export interface WayOut {
  /** The browser it opens, for the button. */
  browser: "Chrome" | "Safari";
  href: string;
}

const APPS = /\bFBAN|\bFBAV|Instagram|LinkedInApp|Telegram|\bLine\/|MicroMessenger/;

/** Null in a real browser, and on a computer. `hasTelegram` is Telegram's own mark on the page. */
export function wayOut(userAgent: string, hasTelegram: boolean, address: string): WayOut | null {
  const inside = hasTelegram || APPS.test(userAgent) || /; wv\)/.test(userAgent);
  if (!inside || !address.startsWith("https://")) return null;
  const rest = address.slice("https://".length).replace(/#.*$/, "");
  if (/Android/.test(userAgent)) {
    const back = encodeURIComponent(`https://${rest}`);
    return {
      browser: "Chrome",
      href: `intent://${rest}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${back};end`,
    };
  }
  if (/iPhone|iPad|iPod/.test(userAgent))
    return { browser: "Safari", href: `x-safari-https://${rest}` };
  return null;
}
