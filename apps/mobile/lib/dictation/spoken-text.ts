/** Adds spoken words after what is already in the field. */
export function addSpoken(before: string, spoken: string): string {
  const words = spoken.trim();
  if (!words) return before;
  const start = before.trimEnd();
  return start ? `${start} ${words}` : words;
}

/** Speech recognition ends a search with a full stop, which spoils the match. */
export function asSearch(spoken: string): string {
  return spoken.replace(/[.?!]+$/, "");
}

/** What to tell the person, or null when they simply stopped or said nothing. */
export function dictationProblem(code: string): string | null {
  switch (code) {
    case "aborted":
    case "interrupted":
    case "no-speech":
    case "speech-timeout":
      return null;
    case "network":
      return "Dictation needs an internet connection.";
    case "language-not-supported":
      return "Dictation isn't available in your phone's language.";
    default:
      return "Dictation isn't working right now. You can type instead.";
  }
}
