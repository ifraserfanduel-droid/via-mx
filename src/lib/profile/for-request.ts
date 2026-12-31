import type { RequestKind } from "@/lib/ai/request-brief";
import type { TasteProfile } from "@/lib/domain/types";

const WITHOUT_CHILDREN = /\b(?:(?:without|no|not bringing|leaving) (?:the |my |our )?(?:kids?|children)|(?:child|kid)[- ]?free|adults?[- ]only)\b/gi;
const ADULTS = /\b(?:date[- ]night|romantic|anniversary|night out|(?:work|business) trip|just me|just the two of us|by myself|on my own|solo)\b/i;
const CHILDREN = /\b(?:kids?|child|children|toddlers?|bab(?:y|ies)|family|son|daughter)\b/i;

/** True when the request itself says that no children are coming. */
export function isWithoutChildren(request: string): boolean {
  const rest = request.replace(WITHOUT_CHILDREN, " ");
  return !CHILDREN.test(rest) && (rest !== request || ADULTS.test(rest));
}

/** Personal details this request does not need. The assistant is told they were kept back, so it can ask for one. */
export function detailsToKeepBack(kind: RequestKind, request: string): (keyof TasteProfile)[] {
  if (kind === "find" || kind === "plan") return isWithoutChildren(request) ? ["children", "companions"] : [];
  return ["children", "companions", "accessNeeds", "mustHaves", "notes"];
}

export function withoutDetails<T extends object>(profile: T, keptBack: readonly string[]): Partial<T> {
  const hidden = new Set([...keptBack, "declinedSuggestions"]);
  return Object.fromEntries(Object.entries(profile).filter(([key]) => !hidden.has(key))) as Partial<T>;
}
