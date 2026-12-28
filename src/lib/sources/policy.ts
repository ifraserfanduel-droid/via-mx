import { DomainError } from "@/lib/domain/errors";
import type { SourceDraft, SourceType } from "@/lib/domain/types";

import { canonicalSourceUrl } from "@/lib/sources/link";

export const MISSING_SOURCE_MESSAGE =
  'Pass sources: [{ type, url, author_handle, snippet }] for each link you used. If the Google listing is all you have, pass type "google" with the googleMapsUrl from search_places. If this is the traveler\'s own knowledge, set provenance to "own_knowledge". If a friend recommended it, set provenance to "friend_tip" and friend_name to their first name. A place or a note is not saved without one of those.';

const TYPES: SourceType[] = ["google", "x", "reddit", "instagram", "tiktok", "youtube", "blog", "friend", "ai_client"];

export type ProvenanceKind = "own_knowledge" | "friend_tip";

function cleanSource(input: SourceDraft): SourceDraft | null {
  if (!TYPES.includes(input.type)) return null;
  const url = input.url?.trim() || null;
  if (url && !canonicalSourceUrl(url)) {
    throw new DomainError("INVALID", `Source URL must start with http:// or https://. ${MISSING_SOURCE_MESSAGE}`);
  }
  const snippet = input.snippet?.trim().slice(0, 280) || null;
  return {
    type: input.type,
    url,
    authorName: input.authorName?.trim().slice(0, 80) || null,
    authorHandle: input.authorHandle?.trim().replace(/^@/, "").slice(0, 80) || null,
    title: input.title?.trim().slice(0, 180) || null,
    snippet,
    externalId: input.externalId?.trim().slice(0, 120) || null,
    addedVia: input.addedVia,
    aiClientName: input.aiClientName?.trim().slice(0, 40) || null,
    metadata: input.metadata,
  };
}

export function resolveProvenance(input: {
  sources?: SourceDraft[] | null;
  provenance?: ProvenanceKind | null;
  friendName?: string | null;
  /** When set, a note is being saved and must cite a source. */
  note?: string | null;
  via?: SourceDraft["addedVia"];
  aiClientName?: string | null;
}): SourceDraft[] {
  const sources = (input.sources ?? []).map(cleanSource).filter((item): item is SourceDraft => item != null);
  if (input.provenance === "own_knowledge") {
    sources.push({
      type: "friend",
      authorName: "You",
      title: "Own knowledge",
      addedVia: input.via ?? "mcp",
      metadata: { kind: "own_knowledge" },
    });
  }
  if (input.provenance === "friend_tip") {
    const name = input.friendName?.trim() ?? "";
    if (!name) {
      throw new DomainError("INVALID", `A friend's tip needs friend_name. ${MISSING_SOURCE_MESSAGE}`);
    }
    sources.push({
      type: "friend",
      authorName: name,
      title: `Tip from ${name.split(/\s+/)[0]}`,
      addedVia: input.via ?? "mcp",
      metadata: { kind: "friend_tip" },
    });
  }
  if (sources.length === 0) throw new DomainError("INVALID", MISSING_SOURCE_MESSAGE);
  const note = input.note?.trim() ?? "";
  if (note) {
    const cited = sources.some((source) => source.url || source.type === "friend" || source.type === "ai_client");
    if (!cited) throw new DomainError("INVALID", MISSING_SOURCE_MESSAGE);
    const allowsBare = input.provenance === "own_knowledge" || input.provenance === "friend_tip";
    const hasUrl = sources.some((source) => source.url);
    const hasPerson = sources.some((source) => source.type === "friend");
    if (!allowsBare && !hasUrl && !hasPerson) throw new DomainError("INVALID", MISSING_SOURCE_MESSAGE);
  }
  return sources.map((source) => ({
    ...source,
    addedVia: source.addedVia ?? input.via,
    aiClientName: source.aiClientName ?? input.aiClientName ?? null,
  }));
}

export function samePlaceName(a: string, b: string): boolean {
  const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const left = clean(a);
  const right = clean(b);
  return left.length > 2 && left === right;
}
