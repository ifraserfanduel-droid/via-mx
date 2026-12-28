/**
 * Today's hours and the time where the place is. Google's current hours cover the next seven days and
 * include public holidays, unlike the regular week, and each line starts with the English day name.
 */
export function localHours(
  currentWeek: readonly string[] | undefined,
  utcOffsetMinutes: number | undefined,
  now = new Date(),
): { hoursToday: string | null; localTime: string | null } {
  if (utcOffsetMinutes == null) return { hoursToday: null, localTime: null };
  const local = new Date(now.getTime() + utcOffsetMinutes * 60_000);
  const day = local.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  const line = currentWeek?.find((item) => item.toLowerCase().startsWith(`${day.toLowerCase()}:`));
  return {
    hoursToday: line?.slice(day.length + 1).trim() || null,
    localTime: `${day} ${local.toISOString().slice(0, 16).replace("T", " ")}`,
  };
}
