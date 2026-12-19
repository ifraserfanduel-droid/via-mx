import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { loadAtlasSnapshot, resolvePublicMapIdBySlug } from "@/lib/atlas/load-atlas";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";

export default function PublicMapScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { loading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const mapSlug = Array.isArray(slug) ? slug[0] : slug;

  useEffect(() => {
    if (!mapSlug) return;
    let cancelled = false;
    void (async () => {
      setError(null);
      try {
        const mapId = await resolvePublicMapIdBySlug(mapSlug);
        if (!mapId) {
          if (!cancelled) setError("This public map was not found.");
          return;
        }
        const snapshot = await loadAtlasSnapshot(mapId);
        if (cancelled) return;
        setTitle(snapshot.map.title);
        router.replace({ pathname: "/home", params: { openMapId: mapId } });
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not load map.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mapSlug, router]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      {error ? (
        <Text style={{ color: theme.brand, fontFamily: "SourceSans3_400Regular" }}>{error}</Text>
      ) : title ? (
        <>
          <Text style={{ fontFamily: "Lora_600SemiBold", fontSize: 24, color: theme.text }}>{title}</Text>
          <Text style={{ color: theme.muted, marginTop: 8, fontFamily: "SourceSans3_400Regular" }}>
            Public map · open from Discover to browse pins in the app.
          </Text>
          <Pressable onPress={() => router.replace("/home")} style={{ marginTop: 16 }}>
            <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold" }}>Go to Discover</Text>
          </Pressable>
        </>
      ) : (
        <ActivityIndicator color={theme.brand} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, padding: 24, justifyContent: "center" },
});