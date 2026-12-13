export function safeNext(value: string | null | undefined): string {
  if (!value) return "/";
  const next = value.trim();
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.includes("://")) return "/";
  if (next.length > 2000) return "/";
  return next;
}
