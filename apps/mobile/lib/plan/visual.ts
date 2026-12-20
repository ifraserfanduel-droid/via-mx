export const DAY_COLORS = [
  { name: "Cobalt", stroke: "#1F4E8C" },
  { name: "Terracotta", stroke: "#C8452D" },
  { name: "Green", stroke: "#2E8B57" },
  { name: "Ochre", stroke: "#E0A526" },
  { name: "Blue", stroke: "#2E86AB" },
] as const;

const DASH = ["6 5", "2 4", "10 4 2 4", "4 2"];

export function dayStyle(index: number): { name: string; color: string; dashed: boolean; dasharray: string } {
  const color = DAY_COLORS[index % DAY_COLORS.length];
  const repeat = Math.floor(index / DAY_COLORS.length);
  return {
    name: color.name,
    color: color.stroke,
    dashed: index > 0,
    dasharray: index === 0 ? "" : DASH[repeat % DASH.length],
  };
}

export function shortDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}