import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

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

// What one test brings to the tools must not be there for the next one.
afterEach(() => {
  sessionStore.reset();
});
