import { randomUUID } from "node:crypto";

import type { AtlasRepository } from "@/lib/domain/repository";
import type { PlaceRecord, SourceDraft } from "@/lib/domain/types";

import { emptyEngagement } from "@/lib/sources/engagement";
import { canonicalSourceUrl, classifyLink } from "@/lib/sources/link";

export async function attachSources(
  repo: AtlasRepository,
  place: Pick<PlaceRecord, "id" | "mapId" | "name" | "googlePlaceId" | "googleMapsUrl">,
  drafts: SourceDraft[],
  addedBy: string | null,
  note?: { kind: "research" | "personal"; body: string } | null,
): Promise<void> {
  const sources = [...drafts];
  const googleId = place.googlePlaceId;
  if (googleId && !googleId.startsWith("demo:") && !sources.some((source) => source.type === "google")) {
    sources.push({
      type: "google",
      url: place.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(googleId)}`,
      title: place.name,
      addedVia: "import",
      externalId: googleId,
      metadata: { google_place_id: googleId },
    });
  }
  const stamp = new Date().toISOString();
  const existing = await repo.sourcesForMap(place.mapId);
  const ids: string[] = [];
  for (const draft of sources) {
    const url = draft.url?.trim() || null;
    const canonical = canonicalSourceUrl(url);
    const prior = canonical
      ? existing.find((item) => item.placeId === place.id && item.canonicalUrl === canonical)
      : null;
    if (prior) {
      ids.push(prior.id);
      continue;
    }
    const id = randomUUID();
    ids.push(id);
    const saved = {
      id,
      mapId: place.mapId,
      placeId: place.id,
      sourceType: draft.type || (url ? classifyLink(url) : "blog"),
      url,
      canonicalUrl: canonicalSourceUrl(url),
      externalId: draft.externalId ?? null,
      authorName: draft.authorName ?? null,
      authorHandle: draft.authorHandle ?? null,
      title: draft.title ?? null,
      snippet: draft.snippet ?? null,
      publishedAt: null,
      capturedAt: stamp,
      addedBy,
      addedVia: draft.addedVia ?? "app",
      aiClientName: draft.aiClientName ?? null,
      metadata: draft.metadata ?? {},
      createdAt: stamp,
      ...emptyEngagement(),
      views: draft.views ?? null,
      likes: draft.likes ?? null,
      comments: draft.comments ?? null,
      shares: draft.shares ?? null,
      followers: draft.followers ?? null,
      creatorFollowers: draft.creatorFollowers ?? null,
    };
    await repo.insertSource(saved);
    existing.push(saved);
  }
  const body = note?.body.trim().slice(0, 2000) ?? "";
  if (!body) return;
  const notes = await repo.notesForMap(place.mapId);
  const prior = notes.find((item) => item.placeId === place.id && item.body === body);
  const noteId = prior?.id ?? randomUUID();
  if (!prior) {
    await repo.insertNote({
      id: noteId,
      placeId: place.id,
      kind: note?.kind ?? "personal",
      body,
      addedBy,
      createdAt: stamp,
      updatedAt: stamp,
    });
  }
  for (const sourceId of ids) {
    if (sources[ids.indexOf(sourceId)]?.type === "google" && drafts.length > 0) continue;
    await repo.linkNoteSource({ noteId, sourceId });
  }
}
