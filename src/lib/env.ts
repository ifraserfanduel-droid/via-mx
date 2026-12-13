import "server-only";

import type { MissingEnv } from "@/lib/domain/types";

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function placesApiKey(): string {
  return process.env.GOOGLE_PLACES_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
}

export function mapsBrowserKey(): string | null {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || null;
}

export function googleMapId(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";
}

export function appUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_APP_URL || "https://via-mx.vercel.app").trim();
  return raw.replace(/\/+$/, "");
}

export function missingEnv(): MissingEnv[] {
  const missing: MissingEnv[] = [];
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    missing.push({ key: "NEXT_PUBLIC_SUPABASE_URL", purpose: "Supabase project URL for sign-in and saved maps" });
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    missing.push({
      key: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      purpose: "Supabase anon key for the browser session",
    });
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    missing.push({
      key: "SUPABASE_SERVICE_ROLE_KEY",
      purpose: "Server-only key so MCP can resolve personal API tokens",
    });
  }
  if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) {
    missing.push({
      key: "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY",
      purpose: "Google Maps JavaScript API key for the live map",
    });
  }
  if (!process.env.GOOGLE_PLACES_API_KEY && !process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) {
    missing.push({
      key: "GOOGLE_PLACES_API_KEY",
      purpose: "Places API (New) key for live search. Optional if the Maps key has Places enabled.",
    });
  }
  return missing;
}
