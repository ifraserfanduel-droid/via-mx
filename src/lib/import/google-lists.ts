/** Reads the lists Google Takeout exports under "Saved", and decides which search results are safe matches. */
import { distanceMeters } from "@/lib/domain/text";
import type { PlaceSearchResult } from "@/lib/domain/types";

export interface SavedRow {
  name: string;
  note: string | null;
  url: string | null;
  /** Google's own number for the place, from its link. */
  cid: string | null;
  position: { lat: number; lng: number } | null;
}

export interface SavedList {
  name: string;
  rows: SavedRow[];
}

export type MatchStatus = "matched" | "check" | "missing" | "saved" | "limit" | "failed";

export interface RowMatch {
  status: MatchStatus;
  options: PlaceSearchResult[];
  reason: string | null;
}

/** Places looked up while importing saved lists. Separate, so an import never uses up normal searches. */
export const MONTHLY_IMPORT_LOOKUPS = 200;

/** Small batches keep each request short, so the page can show progress. */
export const MATCH_BATCH = 10;
export const IMPORT_BATCH = 20;

export interface ImportItem {
  place: PlaceSearchResult;
  note: string | null;
}

export interface ImportResult {
  mapId: string;
  listId: string;
  /** Set when the import made the list, so undoing it can remove the list again. */
  listCreated: boolean;
  placeIds: string[];
  failed: string[];
}

/** Further from the middle of the map than this, a place probably belongs to another city. */
const NEARBY_METERS = 60_000;

/** Splits CSV text into cells. Quoted cells can hold commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else quoted = false;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) rows.push([...row, cell]);
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

/** The number Google gives a place, from either form of its links: `!1s0x…:0x…` or `?cid=…`. */
export function cidFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const hex = /0x[0-9a-f]+(?::|%3A)0x([0-9a-f]+)/i.exec(url);
  if (hex) return BigInt(`0x${hex[1]}`).toString();
  return /[?&]cid=(\d+)/.exec(url)?.[1] ?? null;
}

function position(lat: number, lng: number): { lat: number; lng: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return lat === 0 && lng === 0 ? null : { lat, lng };
}

function positionFromUrl(url: string): { lat: number; lng: number } | null {
  const found = /(?:\/search\/|@|[?&]q=)(-?\d+(?:\.\d+)?)(?:,|%2C)\+?(-?\d+(?:\.\d+)?)/i.exec(url);
  return found ? position(Number(found[1]), Number(found[2])) : null;
}

function savedRow(name: string, note: string, url: string): SavedRow | null {
  const link = /^https?:\/\//i.test(url.trim()) ? url.trim() : null;
  const pin = link ? positionFromUrl(link) : null;
  const title = name.trim();
  if (!title && !pin) return null;
  return { name: title || "Dropped pin", note: note.trim() || null, url: link, cid: cidFromUrl(link), position: pin };
}

function listFromCsv(name: string, text: string): SavedList {
  const rows = parseCsv(text);
  const isLink = (value: string) => /^https?:\/\//i.test(value.trim());
  const firstLink = rows.findIndex((cells) => cells.some(isLink));
  if (firstLink < 0) return { name, rows: [] };
  const header = (rows[firstLink - 1] ?? []).map((value) => value.trim().toLowerCase());
  const column = (label: string, fallback: number) => (header.includes(label) ? header.indexOf(label) : fallback);
  // Headers follow the account's language, so fall back to the order Google always uses.
  const urlAt = column("url", rows[firstLink].findIndex(isLink));
  const titleAt = column("title", 0);
  const noteAt = column("note", 1);
  const commentAt = column("comment", -1);
  return {
    name,
    rows: rows.slice(firstLink).flatMap((cells) => {
      const note = [cells[noteAt], cells[commentAt]].map((value) => value?.trim()).filter(Boolean).join("\n");
      const row = savedRow(cells[titleAt] ?? "", noteAt === urlAt ? "" : note, cells[urlAt] ?? "");
      return row ? [row] : [];
    }),
  };
}

interface StarredFeature {
  geometry?: { coordinates?: unknown[] };
  properties?: { google_maps_url?: unknown; location?: { name?: unknown } };
}

function listFromJson(name: string, text: string): SavedList {
  const features = (JSON.parse(text) as { features?: StarredFeature[] } | null)?.features;
  if (!Array.isArray(features)) return { name, rows: [] };
  return {
    name,
    rows: features.flatMap((feature) => {
      const row = savedRow(String(feature.properties?.location?.name ?? ""), "", String(feature.properties?.google_maps_url ?? ""));
      const [lng, lat] = feature.geometry?.coordinates ?? [];
      const pin = position(Number(lat), Number(lng));
      if (row) return [{ ...row, position: pin ?? row.position }];
      return pin ? [{ name: "Dropped pin", note: null, url: null, cid: null, position: pin }] : [];
    }),
  };
}

/** One exported file is one list, named after the file. Throws when the file is not readable. */
export function readSavedFile(fileName: string, text: string): SavedList {
  const name = fileName.replace(/\.[^.]+$/, "").trim() || "Imported";
  const list = /\.json$/i.test(fileName) ? listFromJson(name, text) : listFromCsv(name, text);
  const seen = new Set<string>();
  return {
    name,
    rows: list.rows.filter((row) => {
      const key = row.cid ?? row.url ?? `${row.name}|${row.position?.lat}|${row.position?.lng}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  };
}

export function plainName(name: string): string {
  return name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, "and").replace(/[^\p{L}\p{N}]/gu, "");
}

/** Only calls a place matched when Google's number agrees, or the name and area both do. Anything else is for the person to check. */
export function judgeMatch(row: SavedRow, results: readonly PlaceSearchResult[], centre: { lat: number; lng: number } | null): RowMatch {
  const near = (place: { lat: number; lng: number }) => !centre || distanceMeters(centre, place) <= NEARBY_METERS;
  const exact = row.cid ? results.find((place) => cidFromUrl(place.googleMapsUrl) === row.cid) : undefined;
  if (exact) {
    return near(exact)
      ? { status: "matched", options: [exact], reason: null }
      : { status: "check", options: [exact], reason: "Far from this map" };
  }
  if (results.length === 0) return { status: "missing", options: [], reason: "Google has no match" };
  const options = results.slice(0, 3);
  const named = results.filter((place) => plainName(place.name) === plainName(row.name) && plainName(row.name) !== "");
  const beside = row.position ? named.filter((place) => distanceMeters(row.position!, place) <= 200) : [];
  if (beside.length === 1 && near(beside[0])) return { status: "matched", options: beside, reason: null };
  // The link names a place Google did not return, so a shared name alone could be another branch.
  if (row.cid || row.position) return { status: "check", options, reason: "Might be a different place" };
  if (named.length === 1 && near(named[0])) return { status: "matched", options: named, reason: null };
  return { status: "check", options, reason: named.length > 1 ? "More than one with this name" : near(options[0]) ? "The name is different" : "Far from this map" };
}
