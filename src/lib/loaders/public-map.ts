import "server-only";

import { cache } from "react";
import { connection } from "next/server";

import { getDemoRepository } from "@/lib/demo/file-repo";
import { loadPublicAtlas } from "@/lib/domain/service";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseRepository } from "@/lib/supabase/repository";
import { createClient } from "@/lib/supabase/server";

export const loadPublicMap = cache(async (slug: string) => {
  await connection();
  const repo = isSupabaseConfigured()
    ? createSupabaseRepository(await createClient())
    : getDemoRepository();
  return loadPublicAtlas(repo, slug);
});
