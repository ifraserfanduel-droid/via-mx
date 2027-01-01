/** Reads the place names out of text a person shared: a caption they pasted, or the words in their screenshot. */

export interface PostPlace {
  name: string;
  /** Anything after the name that helps find it, such as the street. */
  hint: string | null;
  /** False for a guess from loose text, which is only offered when Google agrees on the name. */
  clear: boolean;
}

export interface PostText {
  link: string | null;
  area: string | null;
  places: PostPlace[];
}

export const MOST_POST_PLACES = 10;
const MOST_GUESSES = 5;

const PIN = /[\u{1F4CD}\u{1F4CC}]/u;
const LISTED = /^\s*(?:\d{1,2}\s*[.):]|\d\uFE0F?\u20E3|[•▪●‣*–-])\s*(.+)$/u;
/** Words the apps print around a post, which a screenshot picks up. */
const APP_WORDS =
  /^(?:follow(?:ing|ers?)?|for you|friends|home|inbox|shop|profile|explore|live|reels?|search|share|save[ds]?|send|reply|likes?|comments?|view (?:all|more|replies)|add (?:a )?comment|see (?:more|translation)|more|less|original (?:audio|sound)|sponsored|ad|suggested|message|liked by|posts?|stories|today|yesterday|tiktok|instagram|part \d+)\b/i;
const SMALL_WORDS = new Set(["a", "al", "and", "at", "by", "da", "de", "del", "der", "di", "do", "du", "e", "el", "in", "la", "le", "of", "on", "the", "to", "und", "y", "&", "+"]);

function tidy(value: string): string {
  return value
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u20E3]/gu, " ")
    .replace(/\((?:ad|pr|gifted|invited)[^)]*\)/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s"'“‘:;,.–|-]+|[\s"'“”‘:;,.!–|-]+$/g, "")
    .trim();
}

function asPlace(raw: string, clear: boolean): PostPlace | null {
  const value = tidy(raw.split(/\s[–—|]\s|\s-\s|:\s/)[0] ?? "");
  const [first = "", ...rest] = value.split(",").map((part) => part.trim());
  const name = first.replace(/^@/, "").replace(/[_]+/g, " ").trim();
  if (name.length < 2 || name.length > 60 || !/\p{L}/u.test(name) || name.split(" ").length > 8) return null;
  return { name, hint: rest.filter(Boolean).join(", ").slice(0, 80) || null, clear };
}

/** True for words written like a name: "Williams & Johnson", not "such a lovely spot". */
function looksNamed(value: string): boolean {
  const words = value.split(" ").filter(Boolean);
  if (words.length === 0 || words.length > 6 || value.length < 3 || value.length > 45) return false;
  if (APP_WORDS.test(value) || /^[@\d]/.test(value) || /[?!]$/.test(value)) return false;
  const counted = words.filter((word) => !SMALL_WORDS.has(word.toLowerCase()));
  return counted.length > 0 && counted.every((word) => /^["'(]?[\p{Lu}\p{N}]/u.test(word)) && /\p{Lu}/u.test(value);
}

function areaIn(text: string): string | null {
  const found = text.match(/\b(?:in|around|visit(?:ing)?|guide to)\s+(\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+){0,2})/u)?.[1];
  if (!found) return null;
  return found === found.toUpperCase() ? found.charAt(0) + found.slice(1).toLowerCase() : found;
}

function unique(places: (PostPlace | null)[], limit: number): PostPlace[] {
  const seen = new Set<string>();
  return places
    .filter((place): place is PostPlace => {
      const key = place?.name.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}

export function readPostText(raw: string): PostText {
  const link = raw.match(/https?:\/\/[^\s<>"]+/)?.[0]?.replace(/[).,]+$/, "") ?? null;
  const text = raw.replace(/https?:\/\/[^\s<>"]+/g, " ").slice(0, 6000);
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const area = areaIn(text);
  const done = (places: PostPlace[]): PostText => ({ link, area, places });

  const notArea = (place: PostPlace | null) => {
    if (!place || !area) return place;
    const name = place.name.toLowerCase();
    const city = area.toLowerCase();
    return name === city || (!place.clear && [`in ${city}`, `around ${city}`, `to ${city}`].some((end) => name.endsWith(end))) ? null : place;
  };
  const pinned = lines.flatMap((line) => line.split(new RegExp(PIN, "gu")).slice(1)).map((part) => notArea(asPlace(part, true)));
  if (pinned.some(Boolean)) return done(unique(pinned, MOST_POST_PLACES));

  const listed = lines.flatMap((line) => LISTED.exec(line)?.[1] ?? []).map((part) => notArea(asPlace(part, true)));
  if (listed.filter(Boolean).length >= 2) return done(unique(listed, MOST_POST_PLACES));

  const visited = [...text.matchAll(/\b(?:at|to|from)\s+((?:The\s+)?\p{Lu}[\p{L}\p{N}'’&.-]*(?:\s(?:&|and|of|the|de|la|\p{Lu}[\p{L}\p{N}'’&.-]*))*)/gu)].map((match) => match[1].replace(/\s(?:&|and|of|the|de|la)$/, ""));
  const split = lines.flatMap((line) => {
    const parts = line.split(/[,;•|]/).map(tidy);
    return parts.filter(looksNamed).length >= 3 ? parts : [tidy(line)];
  });
  const guesses = [...visited.map(tidy), ...split].filter(looksNamed).map((part) => notArea(asPlace(part, false)));
  // One short line with nothing else in it is a name the person typed.
  if (guesses.every((place) => !place) && lines.length === 1 && lines[0].length <= 60) {
    return done(unique([notArea(asPlace(lines[0], true))], 1));
  }
  return done(unique(guesses, lines.length > 1 || guesses.length <= MOST_GUESSES ? MOST_GUESSES : MOST_POST_PLACES));
}
