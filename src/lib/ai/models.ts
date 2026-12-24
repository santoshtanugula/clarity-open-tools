/**
 * The paid AI models a person can choose with their own OpenRouter account, and what one
 * answer costs. Names and prices come live from OpenRouter's public list, so they stay
 * right as models change; the picks below are only a starting point.
 */

export interface AiModel {
  /** OpenRouter's name for it, such as "openai/gpt-6.2-sol". */
  id: string;
  name: string;
  maker: string;
  /** US dollars for one token read, and one token written. */
  readPrice: number;
  writePrice: number;
}

const perMillion = (dollars: number) => dollars / 1_000_000;
const pick = (id: string, name: string, maker: string, read: number, write: number): AiModel => ({
  id,
  name,
  maker,
  readPrice: perMillion(read),
  writePrice: perMillion(write),
});

/** Shown first, cheapest first: one from each big maker, and a cheap one. Prices of 23 Dec 2026. */
export const TOP_PICKS: readonly AiModel[] = [
  pick("google/gemini-3.5-flash-lite", "Gemini 3.5 Flash Lite", "Google", 0.3, 2.5),
  pick("openai/gpt-6.2-sol", "GPT-6.2 Sol", "OpenAI", 2, 10),
  pick("anthropic/claude-sonnet-5.6", "Claude Sonnet 5.6", "Anthropic", 2, 10),
  pick("google/gemini-4-neon", "Gemini 4 Neon", "Google", 3, 15),
];

/** An interview review: about 1,200 tokens of question and instructions in, 1,000 out. */
const TYPICAL = { read: 1_200, write: 1_000 };

export const centsPerAnswer = (model: AiModel) =>
  100 * (TYPICAL.read * model.readPrice + TYPICAL.write * model.writePrice);

export function costText(model: AiModel): string {
  const cents = centsPerAnswer(model);
  if (cents < 0.95) return "Under 1 US cent an answer";
  const rounded = Math.round(cents);
  return `About ${rounded} US ${rounded === 1 ? "cent" : "cents"} an answer`;
}

const MODEL_ID = /^[\w.-]{1,60}\/[\w.-]{1,100}$/;
export const isModelId = (value: unknown): value is string =>
  typeof value === "string" && MODEL_ID.test(value);

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];

/** Reads OpenRouter's list, keeping the paid models that write text in the shape the tools need. */
export function readCatalog(body: unknown): AiModel[] {
  const data = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];
  return data.flatMap((raw): AiModel[] => {
    const item = raw as {
      id?: unknown;
      name?: unknown;
      pricing?: { prompt?: unknown; completion?: unknown } | null;
      architecture?: { output_modalities?: unknown } | null;
      supported_parameters?: unknown;
    } | null;
    // The pattern leaves out special versions, such as ":free" and ":batch".
    if (!item || !isModelId(item.id) || typeof item.name !== "string") return [];
    const readPrice = Number(item.pricing?.prompt);
    const writePrice = Number(item.pricing?.completion);
    if (!(readPrice >= 0) || !(writePrice > 0)) return [];
    if (strings(item.architecture?.output_modalities).some((kind) => kind !== "text")) return [];
    if (!strings(item.supported_parameters).includes("response_format")) return [];
    const [maker, ...rest] = item.name.split(": ");
    const name = rest.join(": ");
    return [
      {
        id: item.id,
        name: name || item.name,
        maker: name ? maker! : item.id.split("/")[0]!,
        readPrice,
        writePrice,
      },
    ];
  });
}

/** The picks with today's prices, leaving out any that OpenRouter no longer offers. */
export function currentPicks(catalog: readonly AiModel[]): AiModel[] {
  if (catalog.length === 0) return [...TOP_PICKS];
  return TOP_PICKS.flatMap((one) => {
    const live = catalog.find((model) => model.id === one.id);
    return live ? [{ ...live, name: one.name, maker: one.maker }] : [];
  });
}

export const MAX_FOUND = 6;

/** Models whose name or maker holds every word typed, in OpenRouter's own order (newest first). */
export function searchModels(catalog: readonly AiModel[], typed: string): AiModel[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return catalog
    .filter((model) => {
      const text = `${model.maker} ${model.name} ${model.id}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .slice(0, MAX_FOUND);
}

let loading: Promise<AiModel[]> | undefined;

/** Today's list, asked for once per page load. Empty when OpenRouter cannot be reached. */
export function loadCatalog(
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): Promise<AiModel[]> {
  loading ??= fetchImpl("https://openrouter.ai/api/v1/models")
    .then(async (response) => (response.ok ? readCatalog(await response.json()) : []))
    .catch(() => [])
    .then((catalog) => {
      if (catalog.length === 0) loading = undefined;
      return catalog;
    });
  return loading;
}
