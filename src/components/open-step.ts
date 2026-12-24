import { fireEvent, screen, within } from "@testing-library/react";

/** For tests: goes to one step of the results, as a person does. Stays put when already there. */
export function openStep(name: "Check" | "Fix" | "Apply" | "Practise") {
  const bar = within(screen.getByRole("navigation", { name: "Your results" }));
  const button = bar.getByRole("button", { name });
  if (!button.hasAttribute("aria-current")) fireEvent.click(button);
}
