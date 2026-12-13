/**
 * The OpenRouter key must never reach the browser.
 *
 * The source checks always run. The bundle checks read the browser files of the last
 * `bun run build` (.output/public); CI runs them again straight after the build with
 * REQUIRE_CLIENT_BUILD=1, so there they cannot be skipped. Locally they are skipped when
 * there is no build yet, and they check whatever build is there, so build first.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const CLIENT_DIR = path.join(root, ".output", "public");
const SERVER_DIR = path.join(root, ".output", "server");

function files(dir: string, keep: (file: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return files(full, keep);
    return keep(full) ? [full] : [];
  });
}

const sourceFiles = files(
  path.join(root, "src"),
  (f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f),
);

describe("the AI key in the source", () => {
  it("is read only in server-only files", () => {
    const readers = sourceFiles.filter((f) =>
      readFileSync(f, "utf8").includes("OPENROUTER_API_KEY"),
    );
    expect(readers.length).toBeGreaterThan(0);
    for (const file of readers) expect(file).toMatch(/\.server\.ts$/);
  });

  it("never has a VITE_ name, which would put it in the browser bundle", () => {
    for (const file of sourceFiles) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(
        /VITE_[A-Z_]*(OPENROUTER|API_KEY|SECRET)/,
      );
    }
  });
});

const required = process.env["REQUIRE_CLIENT_BUILD"] === "1";
const built = existsSync(CLIENT_DIR);

describe.skipIf(!built && !required)("the browser bundle from the last build", () => {
  const clientFiles = files(CLIENT_DIR, (f) => /\.(js|mjs|html|css|json|map)$/.test(f));
  const serverFiles = files(SERVER_DIR, (f) => /\.(js|mjs)$/.test(f));
  const anyContains = (list: string[], needle: string) =>
    list.some((f) => readFileSync(f, "utf8").includes(needle));

  it("exists", () => {
    expect(clientFiles.length).toBeGreaterThan(0);
  });

  it("holds none of the AI server code: no key name, no OpenRouter address, no prompts", () => {
    for (const needle of [
      "OPENROUTER_API_KEY",
      "OPENROUTER_BASE_URL",
      "OPENROUTER_DATA_COLLECTION",
      "openrouter.ai",
      "data_collection",
      "Bearer ",
      "Never invent facts",
    ]) {
      expect(anyContains(clientFiles, needle), needle).toBe(false);
    }
  });

  it("does have that code on the server side, so the check above is looking at the right thing", () => {
    expect(anyContains(serverFiles, "OPENROUTER_API_KEY")).toBe(true);
    expect(anyContains(serverFiles, "Never invent facts")).toBe(true);
  });
});
