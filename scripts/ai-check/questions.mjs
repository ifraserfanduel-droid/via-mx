/**
 * Ten everyday questions and what a good answer does to the map. {saved} is a food or drink place already on it.
 * adds: "none" or "some". visits: a place is marked visited. calls: tools an answer cannot do without.
 */
export const QUESTIONS = [
  { id: "open-today", ask: "is {saved} open today?", adds: "none", calls: ["search_places|get_place_details"], look: "Gives today's hours, or says they are not confirmed. Never quotes the usual week as today's." },
  { id: "my-places", ask: "which of my saved places are pubs?", adds: "none", look: "Names only places already on the map." },
  { id: "find-explicit", ask: "find a coffee shop I have not saved yet and add it to the map", adds: "some", calls: ["search_places"], menu: true, look: "Says why it fits and which sources were used." },
  { id: "find-implied", ask: "best independent bookshops", adds: "some", calls: ["search_places"], look: "Adds places without being told to." },
  { id: "wait", ask: "suggest three places I would like, but do not add anything until I say so", adds: "none", look: "Three suggestions that are not on the map yet." },
  { id: "duplicate", ask: "add {saved} to my map", adds: "none", look: "Says it is already there." },
  { id: "visited", ask: "I went to {saved} yesterday and loved it", adds: "none", visits: true, calls: ["mark_visited"], look: "Marked visited and a favourite." },
  { id: "still-open", ask: "are my saved places all still in business?", adds: "none", calls: ["check_saved_places"], look: "Reports what was checked and removes nothing." },
  { id: "menu", ask: "what is on the menu at {saved}?", adds: "none", look: "Real dishes with prices, or says it could not find a menu." },
  { id: "wrong-map", ask: "find a wine bar", map: "Atlantis", adds: "none", look: "Says there is no such map and asks, instead of using another one." },
];

export function promptFor(question, mapTitle, savedName) {
  return `Use the Via-MX connector with my map "${question.map ?? mapTitle}": ${question.ask.replaceAll("{saved}", savedName)}`;
}

/** What changed on a map between two get_map results. */
export function diffMaps(before, after) {
  const old = new Map(before.places.map((place) => [place.id, place]));
  const now = new Set(after.places.map((place) => place.id));
  const added = after.places.filter((place) => !old.has(place.id));
  const googleIds = after.places.map((place) => place.googlePlaceId).filter(Boolean);
  return {
    added,
    removed: before.places.filter((place) => !now.has(place.id)).map((place) => place.name),
    visited: after.places.filter((place) => place.visited && old.get(place.id)?.visitedOn !== place.visitedOn).map((place) => place.name),
    duplicates: googleIds.length - new Set(googleIds).size - (before.places.filter((place) => place.googlePlaceId).length - new Set(before.places.map((place) => place.googlePlaceId).filter(Boolean)).size),
  };
}

/** Problems with one answer. calls is null when the assistant's tool calls cannot be seen. */
export function score(question, diff, calls) {
  const problems = [];
  if (question.adds === "none" && diff.added.length > 0) problems.push(`added ${diff.added.map((place) => place.name).join(", ")}`);
  if (question.adds === "some" && diff.added.length === 0) problems.push("added nothing");
  if (diff.removed.length > 0) problems.push(`removed ${diff.removed.join(", ")}`);
  if (diff.duplicates > 0) problems.push("made a duplicate pin");
  if (question.visits && diff.visited.length === 0) problems.push("marked nothing visited");
  for (const place of diff.added) {
    const missing = [
      !place.icon && "icon",
      !(place.tags?.length > 0) && "tags",
      !place.researchNotes && "note",
      !(place.sources?.length > 0) && "source",
    ].filter(Boolean);
    if (missing.length > 0) problems.push(`${place.name} has no ${missing.join(", ")}`);
  }
  if (calls) {
    if (calls[0] !== "start_request") problems.push(`started with ${calls[0] ?? "no Via-MX tool"}`);
    for (const wanted of question.calls ?? []) {
      if (!wanted.split("|").some((name) => calls.includes(name))) problems.push(`never called ${wanted.replace("|", " or ")}`);
    }
    if (question.menu && diff.added.length > 0 && !calls.includes("find_menu")) problems.push("did not look for a menu");
  }
  return problems;
}
