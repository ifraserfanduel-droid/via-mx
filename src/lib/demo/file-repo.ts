import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { generateDemoToken, hashApiKey } from "@/lib/auth/api-key";
import { DEMO_MAYA_ID } from "@/lib/collab/model";
import { DEMO_USER_ID } from "@/lib/demo/constants";
import { createMemoryRepository } from "@/lib/demo/memory-repo";
import { buildSeed, type DemoDb } from "@/lib/demo/seed";
import type { AtlasRepository } from "@/lib/domain/repository";
import type { UserProfile } from "@/lib/domain/types";
import { parseComposition } from "@/lib/places/composition";
import { countryFromLatLng } from "@/lib/places/locale";
import { normalizeIcon, normalizeTags, toPriceLevel } from "@/lib/places/taxonomy";
import { resolveIconKey } from "@/lib/icons/catalog";
import { emptyProfile, normalizeProfile, normalizeTripBrief } from "@/lib/profile/model";
import { blankDayFields, blankPlaceHours, blankStopFields } from "@/lib/plan/records";
import { normalizePlanSettings } from "@/lib/plan/settings";
import { canonicalSourceUrl } from "@/lib/sources/link";

const dataDir = path.join(process.cwd(), ".data");
const dbPath = path.join(dataDir, "via-mx-demo.json");
const keyPath = path.join(dataDir, "via-mx-demo-key.txt");

interface DemoCache {
  db: DemoDb;
  token: string;
  repo: AtlasRepository;
}

const globalStore = globalThis as typeof globalThis & { __viaMxDemo?: DemoCache };
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function ensureToken(): Promise<string> {
  await mkdir(dataDir, { recursive: true });
  try {
    const existing = (await readFile(keyPath, "utf8")).trim();
    if (existing.startsWith("vmx_demo_")) return existing;
  } catch {
    // Create a machine-local key below.
  }
  const token = generateDemoToken();
  await writeFile(keyPath, token, "utf8");
  return token;
}

function ensureKey(db: DemoDb, token: string): void {
  const hash = hashApiKey(token);
  const active = db.apiKeys.some((key) => key.keyHash === hash && !key.revokedAt);
  if (active) return;
  db.apiKeys.push({
    id: crypto.randomUUID(),
      ownerId: DEMO_USER_ID,
    label: "Local demo",
    keyPrefix: token.slice(0, 15),
    keyHash: hash,
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
    revokedAt: null,
  });
}

async function readCache(): Promise<DemoCache> {
  if (globalStore.__viaMxDemo) return globalStore.__viaMxDemo;
  const token = await ensureToken();
  let db: DemoDb;
  try {
    db = JSON.parse(await readFile(dbPath, "utf8")) as DemoDb;
    if (!Array.isArray(db.maps) || !Array.isArray(db.apiKeys)) throw new Error("invalid");
  } catch {
    db = buildSeed(token);
  }
  ensureKey(db, token);
  normalizeDemo(db);
  const repo = createMemoryRepository(db);
  const cache = { db, token, repo };
  globalStore.__viaMxDemo = cache;
  await writeFile(dbPath, JSON.stringify(db, null, 2), "utf8");
  return cache;
}

export function getDemoRepository(): AtlasRepository {
  return new Proxy({} as AtlasRepository, {
    get(_target, property) {
      if (typeof property !== "string") return undefined;
      const key = property as keyof AtlasRepository;
      return (...args: unknown[]) =>
        enqueue(async () => {
          const cache = await readCache();
          const method = cache.repo[key] as (...inner: unknown[]) => Promise<unknown>;
          const result = await method.apply(cache.repo, args);
          await writeFile(dbPath, JSON.stringify(cache.db, null, 2), "utf8");
          return result;
        });
    },
  });
}

const DEMO_TAG_OVERLAY: Record<string, { icon: string; tags: string[] }> = {
  "demo:devils-advocate": { icon: "wine-bar", tags: ["wine-bar", "great-cocktails", "date-night", "drinks"] },
  "demo:hartwood": { icon: "seafood", tags: ["seafood", "dinner", "great-cocktails"] },
  "demo:hendersons": { icon: "vegan", tags: ["vegan", "great-cocktails", "dinner", "restaurant"] },
  "demo:witchery": { icon: "steak", tags: ["steak", "great-cocktails", "dinner", "date-night"] },
  "demo:el-cartel": { icon: "mexican", tags: ["mexican", "restaurant", "bar", "great-cocktails", "dinner"] },
  "demo:burrito-amor": { icon: "mexican", tags: ["mexican", "restaurant", "lunch"] },
};

function normalizeDemo(db: DemoDb): void {
  db.profile = db.profile ? normalizeProfile(db.profile) : emptyProfile();
  for (const map of db.maps) {
    map.tripBrief = normalizeTripBrief(map.tripBrief);
    if (!map.countryCode) map.countryCode = countryFromLatLng(map.centerLat, map.centerLng);
    map.coverEmoji = resolveIconKey(map.coverEmoji, map.kind === "trip" ? "luggage" : "neighborhood");
  }
  for (const list of db.lists ?? []) {
    list.emoji = resolveIconKey(list.emoji, "pin");
  }
  if (!Array.isArray(db.aiEvents)) db.aiEvents = [];
  if (!db.aiThreads || typeof db.aiThreads !== "object") db.aiThreads = {};
  if (!Array.isArray(db.members)) db.members = [];
  if (!Array.isArray(db.invites)) db.invites = [];
  if (!Array.isArray(db.locations)) db.locations = [];
  const tulum = db.maps.find((map) => map.slug === "tulum-long-weekend");
  if (tulum && !db.members.some((member) => member.mapId === tulum.id && member.userId === DEMO_MAYA_ID)) {
    db.members.push({
      id: "70000001-0000-4000-8000-000000000001",
      mapId: tulum.id,
      userId: DEMO_MAYA_ID,
      role: "editor",
      displayName: "Maya",
      avatarColor: "#0E6B63",
      joinedAt: "2026-03-20T15:00:00.000Z",
    });
  }
  if (tulum && !db.locations.some((location) => location.mapId === tulum.id && location.userId === DEMO_MAYA_ID)) {
    db.locations.push({
      id: "70000001-0000-4000-8000-000000000002",
      mapId: tulum.id,
      userId: DEMO_MAYA_ID,
      lat: 20.211,
      lng: -87.438,
      accuracyM: 18,
      heading: null,
      sharingUntil: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
      statusNote: "Heading to dinner",
      updatedAt: new Date().toISOString(),
    });
  }
  if (!Array.isArray(db.placeSources)) db.placeSources = [];
  for (const source of db.placeSources) {
    if (source.authorHandle) source.authorHandle = source.authorHandle.replace(/^@+/, "");
    if (source.views === undefined) source.views = null;
    if (source.likes === undefined) source.likes = null;
    if (source.comments === undefined) source.comments = null;
    if (source.shares === undefined) source.shares = null;
    if (source.followers === undefined) source.followers = null;
    if (source.creatorFollowers === undefined) source.creatorFollowers = null;
    if (source.metricsProvider === undefined) source.metricsProvider = null;
    if (source.metricsCheckedAt === undefined) source.metricsCheckedAt = null;
  }
  if (!Array.isArray(db.placeNotes)) db.placeNotes = [];
  if (!Array.isArray(db.noteLinks)) db.noteLinks = [];
  if (!Array.isArray(db.sourceVerdicts)) db.sourceVerdicts = [];
  if (!Array.isArray(db.discoveryRuns)) db.discoveryRuns = [];
  if (!Array.isArray(db.discoveryCandidates)) db.discoveryCandidates = [];
  if (!Array.isArray(db.discoveryMentions)) db.discoveryMentions = [];
  if (!Array.isArray(db.routeLegs)) db.routeLegs = [];
  if (!Array.isArray(db.proposals)) db.proposals = [];
  for (const map of db.maps) {
    const settings = (map as { planSettings?: unknown }).planSettings;
    map.planSettings = normalizePlanSettings(settings);
    if (map.slug === "tulum-long-weekend") {
      if (map.startDate === "2026-03-16" && map.endDate === "2026-03-19") {
        map.startDate = "2026-12-16";
        map.endDate = "2026-12-19";
      }
      if (!map.tripBrief.stayName) {
        map.tripBrief = {
          ...map.tripBrief,
          stayName: "Hotel in Tulum Centro",
          stayLat: 20.211,
          stayLng: -87.465,
        };
      }
      if (!map.planSettings.pace) {
        map.planSettings = { ...map.planSettings, pace: "Balanced", budget: "$$", transport: "walk_taxi", dayStart: "08:30", dayEnd: "22:00" };
      }
    }
  }
  const dateShift: Record<string, string> = {
    "2026-03-16": "2026-12-16",
    "2026-03-17": "2026-12-17",
    "2026-03-18": "2026-12-18",
    "2026-03-19": "2026-12-19",
  };
  const tulumMap = db.maps.find((map) => map.slug === "tulum-long-weekend");
  const tulumId = tulumMap?.id;
  const shiftTulum = tulumMap?.startDate === "2026-12-16" && tulumMap.endDate === "2026-12-19";
  for (const day of db.days) {
    Object.assign(day, { ...blankDayFields(), ...day });
    if (shiftTulum && tulumId && day.mapId === tulumId && day.date && dateShift[day.date]) {
      day.date = dateShift[day.date];
    }
    if (tulumId && day.mapId === tulumId && !day.baseName) {
      day.baseName = "Hotel in Tulum Centro";
      day.baseLat = 20.211;
      day.baseLng = -87.465;
      day.dayStart = day.dayStart ?? "08:30";
      day.dayEnd = day.dayEnd ?? "22:00";
    }
  }
  for (const stop of db.stops) Object.assign(stop, { ...blankStopFields(), ...stop });
  for (const place of db.places) {
    const raw = place as typeof place & { priceLevel: unknown; icon?: string | null; addedBy?: string | null };
    const overlay = DEMO_TAG_OVERLAY[place.googlePlaceId ?? ""];
    place.priceLevel = toPriceLevel(raw.priceLevel);
    place.icon = normalizeIcon(overlay?.icon ?? raw.icon);
    place.tags = normalizeTags([...(overlay?.tags ?? []), ...(raw.tags ?? [])]);
    place.addedBy = place.googlePlaceId === "demo:hartwood" ? DEMO_MAYA_ID : raw.addedBy ?? null;
    place.photoRefs = Array.isArray(place.photoRefs) ? place.photoRefs : null;
    const stored = parseComposition(place.composition);
    place.composition = stored && stored.source !== "default" ? stored : null;
    Object.assign(place, { ...blankPlaceHours(), ...place, openingPeriods: place.openingPeriods ?? null, hoursFetchedAt: place.hoursFetchedAt ?? null });
    backfillNote(db, place.id, "research", place.researchNotes);
    backfillNote(db, place.id, "personal", place.personalNotes);
  }
  const burrito = db.places.find((place) => place.googlePlaceId === "demo:burrito-amor");
  const tiktok = "https://www.tiktok.com/@tulumfoodie/video/7123456789012345678";
  if (burrito && !db.placeSources.some((source) => source.placeId === burrito.id && source.sourceType === "tiktok")) {
    db.placeSources.push({
      id: "src-burrito-tiktok",
      mapId: burrito.mapId,
      placeId: burrito.id,
      sourceType: "tiktok",
      url: tiktok,
      canonicalUrl: canonicalSourceUrl(tiktok),
      externalId: null,
      authorName: null,
      authorHandle: "tulumfoodie",
      title: "Best vegan burrito in Tulum",
      snippet: "Burrito Amor never disappoints",
      publishedAt: null,
      capturedAt: "2026-03-20T15:00:00.000Z",
      addedBy: null,
      addedVia: "import",
      aiClientName: null,
      metadata: {},
      createdAt: "2026-03-20T15:00:00.000Z",
      views: 120_000,
      likes: 8_400,
      comments: 210,
      shares: 90,
      followers: null,
      creatorFollowers: 45_000,
      metricsProvider: "seed",
      metricsCheckedAt: "2026-03-20T15:00:00.000Z",
    });
  }
  if (
    burrito &&
    db.placeSources.some((source) => source.id === "src-burrito-tiktok") &&
    !db.sourceVerdicts.some((verdict) => verdict.sourceId === "src-burrito-tiktok")
  ) {
    db.sourceVerdicts.push({
      id: "verdict-burrito-tiktok",
      mapId: burrito.mapId,
      placeId: burrito.id,
      sourceId: "src-burrito-tiktok",
      sentiment: "positive",
      summary: "Calls out the jackfruit burrito as the one to get and says it never disappoints.",
      highlights: ["jackfruit burrito", "worth the wait"],
      warnings: ["busy at lunch"],
      confidence: "high",
      evidence: ["caption"],
      status: "reviewed",
      googleRating: null,
      googleReviewCount: null,
      checkedAt: "2026-12-10T12:00:00.000Z",
      checkedBy: null,
      checkedVia: "mcp",
      aiClientName: "Claude",
      createdAt: "2026-12-10T12:00:00.000Z",
    });
  }
}

function backfillNote(db: DemoDb, placeId: string, kind: "research" | "personal", body: string | null): void {
  const text = body?.trim().slice(0, 2000) ?? "";
  if (!text) return;
  if (db.placeNotes.some((note) => note.placeId === placeId && note.body === text)) return;
  db.placeNotes.push({
    id: `note-backfill-${placeId}-${kind}`,
    placeId,
    kind,
    body: text,
    addedBy: null,
    createdAt: "2026-03-20T15:00:00.000Z",
    updatedAt: "2026-03-20T15:00:00.000Z",
  });
}

export async function withDemoDb<T>(work: (db: DemoDb) => Promise<T> | T): Promise<T> {
  return enqueue(async () => {
    const cache = await readCache();
    const result = await work(cache.db);
    await writeFile(dbPath, JSON.stringify(cache.db, null, 2), "utf8");
    return result;
  });
}

export async function readDemoProfile(): Promise<UserProfile> {
  return withDemoDb((db) => normalizeProfile(db.profile));
}

export async function writeDemoProfile(profile: UserProfile): Promise<UserProfile> {
  return withDemoDb((db) => {
    db.profile = profile;
    return db.profile;
  });
}

export async function getDemoToken(): Promise<string> {
  const cache = await enqueue(readCache);
  return cache.token;
}
