const MAX_REASON = 60;

/** Asks the assistant to record on each place why it was added, what it costs and where the menu is. */
export function withPickDetails(prompt: string, searchLabel: string): string {
  const reason = searchLabel.replace(/["\s]+/g, " ").trim().slice(0, MAX_REASON).replace(/[.\s]+$/, "");
  const why = reason
    ? `start its research_notes with "You were looking for: ${reason}." (after any "For {name}:" opening), then `
    : "";
  return `${prompt.trimEnd()}\n\nFor every place you add: ${why}note the typical price per person with its currency and set price_level. If you find the place's own menu page, add it to the sources titled "Menu". Leave out any price or menu you cannot confirm.`;
}
