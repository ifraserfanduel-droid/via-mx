import { ownLists } from "@via-mx/shared/domain/trip-places";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { PostPlaces } from "@/components/atlas/PostPlaces";
import { AppModal } from "@/components/ui/AppModal";
import { ModalScreen } from "@/components/ui/ModalScreen";

import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { useTheme } from "@/providers/ThemeProvider";

export function PasteLinkSheet({
  visible,
  snapshot,
  onClose,
  onCommitted,
}: {
  visible: boolean;
  snapshot: AtlasSnapshot;
  onClose: () => void;
  onCommitted: () => void;
}) {
  const theme = useTheme();

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={onClose}>
      <ModalScreen style={{ backgroundColor: theme.bg }}>
        <View style={styles.header}>
          <CloseHitTarget
            onPress={onClose}
            textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }}
            style={{ alignItems: "flex-start" }}
          />
          <Text style={[styles.title, { fontFamily: "Silkscreen_700Bold", color: theme.text }]}>Add from a post</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <PostPlaces
            mapId={snapshot.map.id}
            lists={ownLists(snapshot.lists)}
            onSaved={() => {
              onCommitted();
              onClose();
            }}
          />
        </ScrollView>
      </ModalScreen>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 },
  title: { fontSize: 18 },
  body: { padding: 16, gap: 10, paddingBottom: 40 },
});
