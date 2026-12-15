import type { IconName } from "@/lib/icons/catalog";
import type { NoteSourceLink, PlaceNoteRecord, PlaceSourceRecord, PlanSettings, SourceType } from "@/lib/domain/types";
import { isCredibleForRanking, sourceCredibilityInput } from "@/lib/credibility/filter";

import { friendLabel, sourceLabel } from "@/lib/sources/link";

const ICONS: Record<SourceType, IconName> = {
  google: "pin",
  instagram: "camera",
  tiktok: "note",
  youtube: "play",
  x: "bird",
  reddit: "chat",
  blog: "book",
  friend: "family",
  ai_client: "ai",
};

export function sourceIcon(type: SourceType): IconName {
  return ICONS[type];
}

export interface SourceChip {
  id: string;
  type: SourceType;
  icon: IconName;
  label: string;
  href: string | null;
  detail: string | null;
}

export function sourceChip(source: PlaceSourceRecord): SourceChip {
  const bare = source.authorHandle?.replace(/^@+/, "") || null;
  const handle = bare ? `@${bare}` : null;
  if (source.sourceType === "friend") {
    const name = friendLabel(source.authorName);
    return {
      id: source.id,
      type: source.sourceType,
      icon: sourceIcon(source.sourceType),
      label: name === "You" ? "Your visit" : name,
      href: null,
      detail: source.snippet,
    };
  }
  const platform = source.aiClientName || sourceLabel(source.sourceType);
  return {
    id: source.id,
    type: source.sourceType,
    icon: sourceIcon(source.sourceType),
    label: handle ? `${platform} · ${handle}` : platform,
    href: source.url,
    detail: source.snippet,
  };
}

export function independentSourceCount(
  sources: PlaceSourceRecord[],
  settings?: PlanSettings | null,
): number {
  const keys = new Set<string>();
  for (const source of sources) {
    if (settings && !isCredibleForRanking(sourceCredibilityInput(source), settings)) continue;
    if (source.canonicalUrl) keys.add(source.canonicalUrl);
    else if (source.authorHandle) keys.add(`${source.sourceType}:${source.authorHandle.toLowerCase()}`);
    else keys.add(source.id);
  }
  return keys.size;
}

export function strongestSource(
  sources: PlaceSourceRecord[],
  settings?: PlanSettings | null,
): PlaceSourceRecord | null {
  const eligible = settings
    ? sources.filter((source) => isCredibleForRanking(sourceCredibilityInput(source), settings))
    : sources;
  const rank: SourceType[] = ["tiktok", "instagram", "youtube", "reddit", "x", "blog", "friend", "ai_client", "google"];
  const sorted = [...eligible].sort((a, b) => rank.indexOf(a.sourceType) - rank.indexOf(b.sourceType));
  return sorted[0] ?? null;
}

export function badgeForSources(
  sources: PlaceSourceRecord[],
  settings?: PlanSettings | null,
): string | null {
  const best = strongestSource(
    sources.filter((source) => source.sourceType !== "google"),
    settings,
  );
  if (!best) return sources.length > 0 ? "Google" : null;
  if (best.sourceType === "friend") {
    const name = friendLabel(best.authorName);
    return name === "You" ? "Your find" : `Suggested by ${name}`;
  }
  if (best.sourceType === "reddit") return "Reddit";
  return `Seen on ${sourceLabel(best.sourceType)}`;
}

export interface NoteView {
  note: PlaceNoteRecord;
  sources: PlaceSourceRecord[];
  missing: boolean;
}

export function notesForPlace(
  placeId: string,
  notes: PlaceNoteRecord[],
  sources: PlaceSourceRecord[],
  links: NoteSourceLink[],
): NoteView[] {
  const byId = new Map(sources.map((source) => [source.id, source]));
  return notes
    .filter((note) => note.placeId === placeId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((note) => {
      const attached = links
        .filter((link) => link.noteId === note.id)
        .flatMap((link) => {
          const source = byId.get(link.sourceId);
          return source ? [source] : [];
        });
      return { note, sources: attached, missing: attached.length === 0 };
    });
}
