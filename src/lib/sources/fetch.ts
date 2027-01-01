import "server-only";

import type { SourceType } from "@/lib/domain/types";

import { canonicalSourceUrl, classifyLink } from "@/lib/sources/link";
import { followPublicLink } from "@/lib/sources/public-page";

export interface LinkPreview {
  url: string;
  finalUrl: string;
  type: SourceType;
  title: string | null;
  authorName: string | null;
  thumbnailUrl: string | null;
  snippet: string | null;
  siteName: string | null;
  note: string | null;
}

const EMPTY: {
  title: string | null;
  authorName: string | null;
  thumbnailUrl: string | null;
  snippet: string | null;
  siteName: string | null;
  note?: string | null;
} = { title: null, authorName: null, thumbnailUrl: null, snippet: null, siteName: null };

const POST_NOT_READ = "The link is saved, but the post is not read. Paste its caption, or type the place name.";

export async function previewLink(raw: string): Promise<LinkPreview> {
  const canonical = canonicalSourceUrl(raw);
  if (!canonical) {
    throw new Error("Paste a link that starts with http:// or https://.");
  }
  const given = classifyLink(canonical);
  // Their terms do not allow apps to read posts automatically, so only the link is kept.
  if (given === "tiktok" || given === "instagram") {
    return { ...EMPTY, url: canonical, finalUrl: canonical, type: given, note: POST_NOT_READ };
  }
  const landed = await follow(canonical);
  const type = classifyLink(landed.finalUrl);
  const meta =
    type === "youtube"
      ? await oembed(landed.finalUrl)
      : type === "tiktok" || type === "instagram"
        ? { ...EMPTY, note: POST_NOT_READ }
      : type === "x" || type === "reddit" || type === "google"
        ? { ...EMPTY, note: "The link is saved. The post text is not read." }
        : await pageMeta(landed.html, landed.finalUrl);
  return {
    url: canonical,
    finalUrl: landed.finalUrl,
    type,
    title: meta.title,
    authorName: meta.authorName,
    thumbnailUrl: meta.thumbnailUrl,
    snippet: clip(meta.snippet ?? meta.title),
    siteName: meta.siteName,
    note: meta.note ?? null,
  };
}

async function follow(url: string): Promise<{ finalUrl: string; html: string }> {
  const page = await followPublicLink(url);
  if (!page) return { finalUrl: url, html: "" };
  return { finalUrl: canonicalSourceUrl(page.url) ?? url, html: page.body.slice(0, 80_000) };
}

async function oembed(url: string): Promise<typeof EMPTY & { note?: string | null }> {
  const endpoint = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`;
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) {
      return { ...EMPTY, note: "Public metadata was not available. You can still name the place." };
    }
    const payload = (await response.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
      provider_name?: string;
    };
    return {
      title: payload.title?.trim() || null,
      authorName: payload.author_name?.trim() || null,
      thumbnailUrl: payload.thumbnail_url?.trim() || null,
      snippet: payload.title?.trim() || null,
      siteName: payload.provider_name?.trim() || null,
    };
  } catch {
    return { ...EMPTY, note: "Public metadata was not available. You can still name the place." };
  }
}

function pageMeta(html: string, url: string): typeof EMPTY & { note?: string | null } {
  if (!html) return { ...EMPTY, siteName: siteName(url), note: "Only the link was saved." };
  const title = meta(html, "og:title") || tag(html, "title");
  const description = meta(html, "og:description") || meta(html, "description");
  const site = meta(html, "og:site_name") || siteName(url);
  return {
    title,
    authorName: meta(html, "author"),
    thumbnailUrl: meta(html, "og:image"),
    snippet: description || title,
    siteName: site,
  };
}

function meta(html: string, name: string): string | null {
  const pattern = new RegExp(
    `<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${name}["']`,
    "i",
  );
  const match = html.match(pattern);
  const value = match?.[1] || match?.[2] || "";
  return decode(value).trim() || null;
}

function tag(html: string, name: string): string | null {
  const match = html.match(new RegExp(`<${name}[^>]*>([^<]+)</${name}>`, "i"));
  return match ? decode(match[1]).trim() || null : null;
}

function decode(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function siteName(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function clip(value: string | null): string | null {
  if (!value) return null;
  return value.length > 280 ? `${value.slice(0, 277)}...` : value;
}
