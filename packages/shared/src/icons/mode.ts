export type IconMode = "coloured" | "mono";

export function parseIconMode(value: unknown): IconMode {
  return value === "mono" ? "mono" : "coloured";
}