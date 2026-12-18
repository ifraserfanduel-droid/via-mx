import type { SourceType } from "@/lib/domain/types";

const TRACKING = /^(utm_|igsh|si|fbclid|gclid|mc_)/;

export function canonicalSourceUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  url.hash = "";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING.test(key)) url.searchParams.delete(key);
  }
  const path = url.pathname.replace(/\/+$/, "");
  const query = url.searchParams.toString();
  return `${url.protocol}//${url.hostname}${path}${query ? `?${query}` : ""}`;
}

export function classifyLink(raw: string | null | undefined): SourceType {
  const canonical = canonicalSourceUrl(raw);
  if (!canonical) return "blog";
  const host = new URL(canonical).hostname;
  if (host === "instagram.com" || host.endsWith(".instagram.com")) return "instagram";
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) return "tiktok";
  if (host === "youtube.com" || host === "youtu.be" || host.endsWith(".youtube.com")) return "youtube";
  if (host === "x.com" || host === "twitter.com" || host === "mobile.twitter.com") return "x";
  if (host === "reddit.com" || host.endsWith(".reddit.com")) return "reddit";
  if (host === "maps.app.goo.gl" || (host.includes("google.") && canonical.includes("/maps"))) return "google";
  return "blog";
}

export function guessPlaceQuery(text: string | null | undefined): string | null {
  const value = (text ?? "").replace(/\s+/g, " ").trim();
  if (!value) return null;
  const at = value.match(/\bat\s+([A-Z0-9][^|.\n]{2,70})/);
  if (at) return at[1].replace(/\s+#\w+/g, "").trim();
  const head = value.split(/[|–—]/)[0]?.trim() ?? "";
  const withoutTags = head.replace(/#\w+/g, "").trim();
  if (withoutTags.length >= 3 && withoutTags.length <= 80) return withoutTags;
  return null;
}

export function sourceLabel(type: SourceType): string {
  if (type === "ai_client") return "AI";
  if (type === "x") return "X";
  if (type === "youtube") return "YouTube";
  if (type === "tiktok") return "TikTok";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function friendLabel(name: string | null | undefined): string {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return first || "A friend";
}
