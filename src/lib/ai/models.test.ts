import { describe, expect, it, vi } from "vitest";

import {
  costText,
  currentPicks,
  isModelId,
  loadCatalog,
  MAX_FOUND,
  readCatalog,
  searchModels,
  TOP_PICKS,
} from "./models";

const listed = (id: string, name: string, extra: object = {}) => ({
  id,
  name,
  pricing: { prompt: "0.000002", completion: "0.00001" },
  architecture: { output_modalities: ["text"] },
  supported_parameters: ["max_tokens", "response_format"],
  ...extra,
});

describe("reading OpenRouter's list", () => {
  it("keeps paid models that write text, with their maker and price", () => {
    const catalog = readCatalog({
      data: [
        listed("acme/writer-2", "Acme: Writer 2"),
        listed("acme/writer-2:free", "Acme: Writer 2 (free)"),
        listed("acme/writer-2:batch", "Acme: Writer 2 (batch)"),
        listed("~acme/writer-latest", "Acme: Writer Latest"),
        listed("acme/gift", "Acme: Gift", { pricing: { prompt: "0", completion: "0" } }),
        listed("acme/painter", "Acme: Painter", {
          architecture: { output_modalities: ["text", "image"] },
        }),
        listed("acme/loose", "Acme: Loose", { supported_parameters: [] }),
        listed("acme/router", "Router", { pricing: { prompt: "-1", completion: "-1" } }),
        null,
      ],
    });
    expect(catalog).toEqual([
      {
        id: "acme/writer-2",
        name: "Writer 2",
        maker: "Acme",
        readPrice: 0.000002,
        writePrice: 0.00001,
      },
    ]);
  });

  it("copes with a list it does not understand", () => {
    expect(readCatalog(null)).toEqual([]);
    expect(readCatalog({ data: "soon" })).toEqual([]);
  });

  it("asks again next time when OpenRouter could not be reached", async () => {
    const offline = vi.fn(async () => Promise.reject(new TypeError("offline")));
    expect(await loadCatalog(offline)).toEqual([]);
    const online = vi.fn(async () => Response.json({ data: [listed("acme/a", "Acme: A")] }));
    expect(await loadCatalog(online)).toHaveLength(1);
    expect(await loadCatalog(offline)).toHaveLength(1);
  });
});

describe("the picks", () => {
  it("use today's price, and drop a model that is gone", () => {
    const [first, second] = TOP_PICKS;
    const picks = currentPicks([{ ...second!, name: "Other name", writePrice: 0.00005 }]);
    expect(picks).toEqual([{ ...second!, writePrice: 0.00005 }]);
    expect(currentPicks([])[0]).toEqual(first);
    for (const { id } of TOP_PICKS) expect(isModelId(id)).toBe(true);
  });

  it("say what one answer costs", () => {
    expect(TOP_PICKS.map(costText)).toEqual([
      "Under 1 US cent an answer",
      "About 1 US cent an answer",
      "About 1 US cent an answer",
      "About 2 US cents an answer",
    ]);
  });
});

describe("searching every model", () => {
  const catalog = Array.from({ length: 9 }, (_, i) => ({
    ...TOP_PICKS[0]!,
    id: `acme/writer-${i}`,
    name: `Writer ${i}`,
    maker: "Acme",
  }));

  it("matches the maker and the name in any order, and shows only a few", () => {
    expect(searchModels(catalog, "writer 3 ACME").map((m) => m.id)).toEqual(["acme/writer-3"]);
    expect(searchModels(catalog, "acme")).toHaveLength(MAX_FOUND);
    expect(searchModels(catalog, "  ")).toEqual([]);
    expect(searchModels(catalog, "nobody")).toEqual([]);
  });
});
