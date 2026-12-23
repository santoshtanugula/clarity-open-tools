import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

import { progressStore } from "@/lib/progress";
import { sessionStore } from "@/lib/session";

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// jsdom has no canvas. Without this it writes an error for every picture we try to draw.
HTMLCanvasElement.prototype.getContext = () => null;

// What one test brings to the tools must not be there for the next one.
afterEach(() => {
  sessionStore.reset();
  progressStore.forget();
});
