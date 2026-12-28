import type { PublicPage } from "@/lib/sources/public-page";

const MAX_TEXT = 6000;
const PRICE = /(?:[£€$¥]\s?\d)|(?:\b\d{1,3}[.,]\d{2}\b(?!\d))|(?:\s\d{1,3}(?:\.\d)?$)/;
const MIN_PRICES = 4;

export type MenuLink = { url: string; label: string };
export type MenuResult = {
  /** found: text below is a menu. links_only: a menu exists but could not be read here. */
  status: "found" | "links_only" | "none";
  menus: { url: string; text: string }[];
  links: MenuLink[];
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", pound: "£", euro: "€", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", eacute: "é", egrave: "è", ntilde: "ñ" };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
    const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
  });
}

export function pageText(html: string): string {
  return decode(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|head|template|nav|footer)\b[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<(?:br|\/?(?:p|div|li|ul|ol|tr|h[1-6]|section|article|table|dt|dd))\b[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, " "),
  )
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export function priceCount(text: string): number {
  return text.split("\n").filter((line) => PRICE.test(line)).length;
}

/** Keeps the lines around prices, so opening times and cookie notices do not crowd out dishes. */
function menuLines(text: string): string {
  const lines = text.split("\n");
  const near = lines.map((line) => PRICE.test(line));
  return lines.filter((_, index) => [0, 1, 2, 3].some((step) => near[index + step]) || near[index - 1]).join("\n").slice(0, MAX_TEXT);
}

export function menuLinks(html: string, base: string): MenuLink[] {
  const found = new Map<string, MenuLink & { score: number }>();
  for (const match of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const label = pageText(match[2]).replace(/\n/g, " ").slice(0, 80);
    let url: URL;
    try {
      url = new URL(decode(match[1]), base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(url.protocol)) continue;
    const path = decodeURIComponentSafe(url.pathname);
    const score = (/\bmenus?\b/i.test(label) ? 2 : 0) + (/menu|carte/i.test(path) ? 2 : 0) + (/\b(food|drinks?|wine|dinner|lunch|brunch)\b/i.test(`${label} ${path}`) ? 1 : 0);
    url.hash = "";
    if (score < 2 || (found.get(url.href)?.score ?? 0) >= score) continue;
    found.set(url.href, { url: url.href, label: label || "Menu", score });
  }
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, 5).map(({ url, label }) => ({ url, label }));
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Looks for a menu on a place's own website: the page itself, then the pages it calls a menu. */
export async function findMenu(website: string, read: (url: string) => Promise<PublicPage | null>): Promise<MenuResult> {
  const home = await read(website);
  if (!home) return { status: "none", menus: [], links: [] };
  const links = menuLinks(home.body, home.url).filter((link) => link.url !== home.url);
  const isFile = (url: string) => /\.(pdf|jpe?g|png|webp)$/i.test(new URL(url).pathname);
  const pages = await Promise.all(links.filter((link) => !isFile(link.url)).slice(0, 3).map((link) => read(link.url)));
  // A menu page often only lists links to the real menus.
  const deeper = pages.flatMap((page) => (page ? menuLinks(page.body, page.url) : []));
  const seen = new Set([home.url, ...links.map((link) => link.url)]);
  for (const link of deeper) {
    if (seen.has(link.url) || links.length >= 8) continue;
    seen.add(link.url);
    links.push(link);
  }
  const menus = [...pages, home]
    .filter((page): page is PublicPage => page != null)
    .map((page) => ({ url: page.url, text: pageText(page.body) }))
    .filter((page, index, all) => priceCount(page.text) >= MIN_PRICES && all.findIndex((other) => other.url === page.url) === index)
    .slice(0, 2)
    .map((page) => ({ url: page.url, text: menuLines(page.text) }));
  return { status: menus.length > 0 ? "found" : links.length > 0 ? "links_only" : "none", menus, links };
}
