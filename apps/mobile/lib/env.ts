import { Platform } from "react-native";

export function supabaseUrl(): string | null {
  const value = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  return value || null;
}

export function supabaseAnonKey(): string | null {
  const value = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return value || null;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl() && supabaseAnonKey());
}

export function googleWebClientId(): string | null {
  const value = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  return value || null;
}

export function googleMapsApiKey(): string | null {
  const iosKey = Platform.OS === "ios" ? process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY?.trim() : undefined;
  const value = iosKey || process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  return value || null;
}

export function googleIosClientId(): string | null {
  const value = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  return value || null;
}