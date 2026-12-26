const MAX_REASON = 60;

/** Asks the assistant to record on each place why it was added, what it costs and what is on the menu. */
export function withPickDetails(prompt: string, searchLabel: string): string {
  const reason = searchLabel.replace(/["\s]+/g, " ").trim().slice(0, MAX_REASON).replace(/[.\s]+$/, "");
  const why = reason
    ? `start its research_notes with "You were looking for: ${reason}." (after any "For {name}:" opening), then `
    : "";
  return `${prompt.trimEnd()}\n\nFor every place you add: ${why}note the typical price per person with its currency and set price_level. For every food or drink place, also look up its current menu and save it with add_place_note, kind "research": start the body with "Menu:" on its own line, then list the main dishes and drinks, one per line, with prices, under 1,800 characters. In that note's sources include the menu page with type "blog", title "Menu" and its url. Leave out any price, dish or menu you cannot confirm.`;
}
