import "server-only";

import { cache } from "react";
import { connection } from "next/server";

import { getDemoRepository } from "@/lib/demo/file-repo";
import { loadPublicAtlas } from "@/lib/domain/service";
import { isSupabaseConfigured } from "@/lib/env";
import { loadSharedVersion } from "@/lib/shares/service";
import { createSupabaseRepository } from "@/lib/supabase/repository";
import { createClient } from "@/lib/supabase/server";

export const loadPublicMap = cache(async (slug: string) => {
  await connection();
  if (!isSupabaseConfigured()) return loadPublicAtlas(getDemoRepository(), slug);
  const map = await loadPublicAtlas(createSupabaseRepository(await createClient()), slug);
  return map ?? loadSharedVersion(slug);
});
