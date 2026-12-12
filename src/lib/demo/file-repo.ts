import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { generateDemoToken, hashApiKey } from "@/lib/auth/api-key";
import { DEMO_USER_ID } from "@/lib/demo/constants";
import { createMemoryRepository } from "@/lib/demo/memory-repo";
import { buildSeed, type DemoDb } from "@/lib/demo/seed";
import type { AtlasRepository } from "@/lib/domain/repository";

const dataDir = path.join(process.cwd(), ".data");
const dbPath = path.join(dataDir, "fieldnote-demo.json");
const keyPath = path.join(dataDir, "fieldnote-demo-key.txt");

interface DemoCache {
  db: DemoDb;
  token: string;
  repo: AtlasRepository;
}

const globalStore = globalThis as typeof globalThis & { __fieldnoteDemo?: DemoCache };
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
    if (existing.startsWith("fn_demo_")) return existing;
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
  if (globalStore.__fieldnoteDemo) return globalStore.__fieldnoteDemo;
  const token = await ensureToken();
  let db: DemoDb;
  try {
    db = JSON.parse(await readFile(dbPath, "utf8")) as DemoDb;
    if (!Array.isArray(db.maps) || !Array.isArray(db.apiKeys)) throw new Error("invalid");
  } catch {
    db = buildSeed(token);
  }
  ensureKey(db, token);
  const repo = createMemoryRepository(db);
  const cache = { db, token, repo };
  globalStore.__fieldnoteDemo = cache;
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
          const result = await method(...args);
          await writeFile(dbPath, JSON.stringify(cache.db, null, 2), "utf8");
          return result;
        });
    },
  });
}

export async function getDemoToken(): Promise<string> {
  const cache = await enqueue(readCache);
  return cache.token;
}
