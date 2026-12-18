import type { AtlasRepository } from "@/lib/domain/repository";
import type { DemoDb } from "@/lib/demo/seed";
import type { NoteSourceLink, PlanProposalRecord, RouteLegRecord } from "@/lib/domain/types";

import { canonicalSourceUrl } from "@/lib/sources/link";

function ensure(db: DemoDb): void {
  if (!Array.isArray(db.placeSources)) db.placeSources = [];
  if (!Array.isArray(db.placeNotes)) db.placeNotes = [];
  if (!Array.isArray(db.noteLinks)) db.noteLinks = [];
  if (!Array.isArray(db.routeLegs)) db.routeLegs = [];
  if (!Array.isArray(db.proposals)) db.proposals = [];
}

export function planMemory(db: DemoDb): Pick<
  AtlasRepository,
  | "sourcesForMap"
  | "insertSource"
  | "deleteSource"
  | "notesForMap"
  | "insertNote"
  | "patchNote"
  | "noteLinksForMap"
  | "linkNoteSource"
  | "legsForMap"
  | "upsertLeg"
  | "pendingProposal"
  | "getProposal"
  | "insertProposal"
  | "updateProposal"
  | "recentProposalCount"
> {
  ensure(db);
  return {
    async sourcesForMap(mapId) {
      return db.placeSources.filter((source) => source.mapId === mapId);
    },
    async insertSource(source) {
      const canonical = source.canonicalUrl ?? canonicalSourceUrl(source.url);
      const duplicate = canonical
        ? db.placeSources.find((item) => item.placeId === source.placeId && item.canonicalUrl === canonical)
        : null;
      if (duplicate) return;
      db.placeSources.push({ ...source, canonicalUrl: canonical });
    },
    async deleteSource(sourceId) {
      const before = db.placeSources.length;
      db.placeSources = db.placeSources.filter((source) => source.id !== sourceId);
      db.noteLinks = db.noteLinks.filter((link) => link.sourceId !== sourceId);
      return db.placeSources.length !== before;
    },
    async notesForMap(mapId) {
      const placeIds = new Set(db.places.filter((place) => place.mapId === mapId).map((place) => place.id));
      return db.placeNotes.filter((note) => placeIds.has(note.placeId));
    },
    async insertNote(note) {
      db.placeNotes.push(note);
    },
    async patchNote(noteId, patch) {
      const note = db.placeNotes.find((item) => item.id === noteId);
      if (!note) return null;
      if (patch.body != null) note.body = patch.body;
      if (patch.updatedAt) note.updatedAt = patch.updatedAt;
      return note;
    },
    async noteLinksForMap(mapId) {
      const notes = new Set((await this.notesForMap(mapId)).map((note) => note.id));
      return db.noteLinks.filter((link) => notes.has(link.noteId));
    },
    async linkNoteSource(link: NoteSourceLink) {
      if (db.noteLinks.some((item) => item.noteId === link.noteId && item.sourceId === link.sourceId)) return;
      db.noteLinks.push(link);
    },
    async legsForMap(mapId) {
      return db.routeLegs.filter((leg) => leg.mapId === mapId);
    },
    async upsertLeg(leg: RouteLegRecord) {
      const index = db.routeLegs.findIndex(
        (item) =>
          item.mapId === leg.mapId &&
          item.originKey === leg.originKey &&
          item.destKey === leg.destKey &&
          item.travelMode === leg.travelMode,
      );
      if (index >= 0) db.routeLegs[index] = { ...leg, id: db.routeLegs[index].id };
      else db.routeLegs.push(leg);
    },
    async pendingProposal(mapId) {
      return (
        db.proposals
          .filter((proposal) => proposal.mapId === mapId && proposal.status === "pending")
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
      );
    },
    async getProposal(proposalId) {
      return db.proposals.find((proposal) => proposal.id === proposalId) ?? null;
    },
    async insertProposal(proposal: PlanProposalRecord) {
      db.proposals.push(proposal);
    },
    async updateProposal(proposalId, patch) {
      const proposal = db.proposals.find((item) => item.id === proposalId);
      if (!proposal) return;
      if (patch.status) proposal.status = patch.status;
      if (patch.decidedAt) proposal.decidedAt = patch.decidedAt;
      if (patch.result) proposal.result = patch.result;
    },
    async recentProposalCount(userId, sinceIso) {
      return db.proposals.filter((proposal) => proposal.createdBy === userId && proposal.createdAt >= sinceIso).length;
    },
  };
}

export function forgetPlaceProvenance(db: DemoDb, placeId: string): void {
  ensure(db);
  const sourceIds = new Set(db.placeSources.filter((source) => source.placeId === placeId).map((source) => source.id));
  const noteIds = new Set(db.placeNotes.filter((note) => note.placeId === placeId).map((note) => note.id));
  db.placeSources = db.placeSources.filter((source) => source.placeId !== placeId);
  db.placeNotes = db.placeNotes.filter((note) => note.placeId !== placeId);
  db.noteLinks = db.noteLinks.filter((link) => !noteIds.has(link.noteId) && !sourceIds.has(link.sourceId));
}

export function forgetMapProvenance(db: DemoDb, mapId: string): void {
  ensure(db);
  const sourceIds = new Set(db.placeSources.filter((source) => source.mapId === mapId).map((source) => source.id));
  const placeIds = new Set([
    ...db.places.filter((place) => place.mapId === mapId).map((place) => place.id),
    ...db.placeSources.filter((source) => source.mapId === mapId).map((source) => source.placeId),
  ]);
  const noteIds = new Set(db.placeNotes.filter((note) => placeIds.has(note.placeId)).map((note) => note.id));
  db.placeSources = db.placeSources.filter((source) => source.mapId !== mapId);
  db.placeNotes = db.placeNotes.filter((note) => !placeIds.has(note.placeId));
  db.noteLinks = db.noteLinks.filter((link) => !noteIds.has(link.noteId) && !sourceIds.has(link.sourceId));
  db.routeLegs = db.routeLegs.filter((leg) => leg.mapId !== mapId);
  db.proposals = db.proposals.filter((proposal) => proposal.mapId !== mapId);
}
