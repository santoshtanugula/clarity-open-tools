import { useEffect, useId, useState } from "react";

import { costText, currentPicks, loadCatalog, searchModels, type AiModel } from "@/lib/ai/models";
import { ownAi, type ChosenModel } from "@/lib/ai/own-ai";

/**
 * Free models, a few well-known paid ones, or any other model found by name. The choice is
 * the person's, and so is the bill, so every paid one says what an answer costs.
 */
export function ModelPicker({ chosen }: { chosen: ChosenModel | null }) {
  const id = useId();
  const [catalog, setCatalog] = useState<AiModel[]>([]);
  const [typed, setTyped] = useState("");
  useEffect(() => {
    let live = true;
    void loadCatalog().then((models) => {
      if (live) setCatalog(models);
    });
    return () => {
      live = false;
    };
  }, []);

  const picks = currentPicks(catalog);
  const found = searchModels(catalog, typed);
  const listed = typed.trim() ? found : picks;
  // The chosen model stays in view, wherever it came from.
  const elsewhere =
    chosen && !listed.some((model) => model.id === chosen.id)
      ? (catalog.find((model) => model.id === chosen.id) ?? null)
      : null;
  const shown = elsewhere ? [elsewhere, ...listed] : listed;

  return (
    <>
      <fieldset className="ai-models">
        <legend className="sr-only">Choose your AI</legend>
        <label className="ai-model-free">
          <input
            type="radio"
            name={id}
            checked={chosen === null}
            onChange={() => ownAi.setModel(null)}
          />
          <strong>Free models</strong>
          <small>Costs nothing. A daily limit, and sometimes busy.</small>
        </label>
        {shown.map((model) => (
          <label key={model.id}>
            <input
              type="radio"
              name={id}
              checked={chosen?.id === model.id}
              onChange={() => ownAi.setModel({ id: model.id, name: model.name })}
            />
            <strong>{model.name}</strong>
            <small>
              {model.maker}. {costText(model)}.
            </small>
          </label>
        ))}
      </fieldset>
      {catalog.length > 0 && (
        <label className="ai-model-search">
          <span className="sr-only">Find another AI by name</span>
          <input
            type="search"
            placeholder="Find another AI by name"
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={(event) => {
              // This can sit inside the interview form, which Enter would send.
              if (event.key === "Enter") event.preventDefault();
            }}
          />
          <small role="status">
            {typed.trim() && found.length === 0 && "No AI with that name. Check the spelling."}
          </small>
        </label>
      )}
    </>
  );
}
