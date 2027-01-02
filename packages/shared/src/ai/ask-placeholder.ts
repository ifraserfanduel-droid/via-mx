import type { ClientMap } from "../domain/types";

function partOfDay(hour: number): string {
  if (hour >= 5 && hour < 12) return "this morning";
  if (hour >= 12 && hour < 17) return "this afternoon";
  if (hour >= 17 && hour < 20) return "this evening";
  return "tonight";
}

function dayKey(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The question in the Ask AI box. A trip that is not on today has no "tonight" to ask about. */
export function askPlaceholder(
  map: Pick<ClientMap, "destination" | "title" | "kind" | "startDate" | "endDate" | "isEverywhere">,
  now: Date,
): string {
  const place = map.isEverywhere ? "" : ` in ${map.destination?.split(",")[0].trim() || map.title}`;
  const today = dayKey(now);
  const away =
    map.kind === "trip" &&
    (!map.startDate || map.startDate.slice(0, 10) > today || (map.endDate ?? map.startDate).slice(0, 10) < today);
  return `What do you want to do${place}${away ? "" : ` ${partOfDay(now.getHours())}`}?`;
}
