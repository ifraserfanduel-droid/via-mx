import type { ClientMap } from "../domain/types";

const MAX_LABEL = 60;

/**
 * The whole prompt a person sees: which connector, which map, and what they want.
 * How to do it (taste, sources, menus, pins) lives on the server, in start_request and the AI guide.
 */
export function viaMxAsk(map: Pick<ClientMap, "title">, request: string): string {
  const name = map.title.trim() || "this map";
  return `Use the Via-MX connector with my map "${name}": ${request.trim().replace(/\s+/g, " ")}`;
}

export const AS_USUAL = "As usual";
/** Who is coming for one request, when it differs from the profile. */
export const COMING_THIS_TIME = [AS_USUAL, "Just me", "Partner", "Friends", "Kids", "Dog"] as const;

/** Tells the assistant who is coming, so a date night is not planned around the children or the dog. */
export function withCompany(prompt: string, coming: readonly string[]): string {
  const who = coming.filter((item) => item !== AS_USUAL && item !== "Just me").map((item) => `my ${item.toLowerCase()}`);
  if (who.length > 0) return `${prompt.trimEnd()} Coming this time: me and ${who.join(", ")}, nobody else.`;
  return coming.includes("Just me") ? `${prompt.trimEnd()} Coming this time: just me.` : prompt;
}

/** Everyone on a shared map can read its AI history, so who came along is removed before a question is stored. */
export function withoutCompany(prompt: string): string {
  return prompt.replace(/ Coming this time: (?:just me|me and [a-z, ]+, nobody else)\./g, "");
}

/** "As usual" and "Just me" stand alone; the rest combine. Nothing chosen means as usual. */
export function toggleCompany(current: readonly string[], option: string): string[] {
  if (option === AS_USUAL || (current.length === 1 && current[0] === option)) return [AS_USUAL];
  if (option === "Just me") return [option];
  const others = current.filter((item) => item !== AS_USUAL && item !== "Just me");
  return others.includes(option) ? others.filter((item) => item !== option) : [...others, option];
}

/** Names the button behind a search, so each place it adds can say what it was for. Typed questions stay unlabelled. */
export function withSearchLabel(prompt: string, label: string): string {
  const clean = label.replace(/["\s]+/g, " ").trim().slice(0, MAX_LABEL).replace(/[.\s]+$/, "");
  return clean ? `${prompt.trimEnd()} Search: ${clean}.` : prompt;
}
