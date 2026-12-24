/**
 * The site's OpenRouter key must never reach the browser. (A person's own key is another
 * matter: it is made in their browser and stays there. See src/lib/ai/own-ai.ts.)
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

  it("holds no key, and no name of the site's key or settings", () => {
    for (const needle of [
      "OPENROUTER_API_KEY",
      "OPENROUTER_BASE_URL",
      "OPENROUTER_DATA_COLLECTION",
      "sk-or-v1-",
    ]) {
      expect(anyContains(clientFiles, needle), needle).toBe(false);
    }
  });

  it("loads the AI prompts only for a person who connected their own account", () => {
    const withPrompts = clientFiles.filter((f) =>
      readFileSync(f, "utf8").includes("Never invent facts"),
    );
    expect(withPrompts).toHaveLength(1);
    expect(path.basename(withPrompts[0]!)).toMatch(/^own-client/);
  });

  it("does have that code on the server side, so the check above is looking at the right thing", () => {
    expect(anyContains(serverFiles, "OPENROUTER_API_KEY")).toBe(true);
    expect(anyContains(serverFiles, "Never invent facts")).toBe(true);
  });
});
