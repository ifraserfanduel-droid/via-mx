import type { ListRecord } from "@via-mx/shared/domain/types";
import { Redirect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, AppState, ScrollView, StyleSheet, Text, View } from "react-native";

import { PostPlaces } from "@/components/atlas/PostPlaces";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { ModalScreen } from "@/components/ui/ModalScreen";
import { useHardwareBack } from "@/hooks/useHardwareBack";
import { takeIncomingShare, type IncomingShare } from "@/lib/share/incoming";
import { recordUsage } from "@/lib/usage";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";

const NO_LISTS: ListRecord[] = [];

/** Opened by Share in another app: fills in the place, and the person confirms it. */
export default function ShareScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { loading, session, user } = useAuth();
  const [share, setShare] = useState<IncomingShare | null>(null);
  const [waited, setWaited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = user?.id ?? null;

  const close = useCallback(() => {
    router.replace("/home");
    return true;
  }, [router]);
  useHardwareBack(close);

  useEffect(() => {
    if (!userId) return;
    const take = () =>
      void takeIncomingShare()
        .then((next) => next && setShare(next))
        .catch(() => setError("That could not be opened. Share it again."))
        .finally(() => setWaited(true));
    take();
    // A second share can arrive while this screen is still open.
    const watching = AppState.addEventListener("change", (state) => state === "active" && take());
    return () => watching.remove();
  }, [userId]);

  if (!loading && !session) return <Redirect href="/login" />;

  return (
    <ModalScreen style={{ backgroundColor: theme.bg }}>
      <View style={styles.header}>
        <Text style={{ color: theme.text, fontFamily: "Silkscreen_700Bold", fontSize: 20, flex: 1 }}>Save to Via-MX</Text>
        <CloseHitTarget onPress={() => void close()} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {error ? <Text style={{ color: theme.accent, fontFamily: "System" }}>{error}</Text> : null}
        {share || waited ? (
          <PostPlaces
            key={share?.text ?? ""}
            mapId={null}
            lists={NO_LISTS}
            initialText={share?.text}
            fromPicture={share?.fromPicture}
            unreadable={share?.unreadable}
            onSaved={(openMapId) => {
              recordUsage("post_shared");
              router.replace({ pathname: "/home", params: { openMapId } });
            }}
          />
        ) : (
          <ActivityIndicator color={theme.accent} />
        )}
      </ScrollView>
    </ModalScreen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  body: { padding: 16, gap: 16, paddingBottom: 48 },
});
