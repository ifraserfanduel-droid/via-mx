import { relativeTime, type PersonPin } from "@via-mx/shared/collab/model";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";

import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { useTheme } from "@/providers/ThemeProvider";

export function PersonCard({ pin, onClose }: { pin: PersonPin; onClose: () => void }) {
  const theme = useTheme();
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`;

  return (
    <AppModal visible transparent animationType="fade" onClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.card, { backgroundColor: theme.bg, borderColor: theme.hairline }]} onPress={() => undefined}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }}>{pin.name}</Text>
              <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 12 }}>{relativeTime(pin.updatedAt)}</Text>
            </View>
            <CloseHitTarget onPress={onClose} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 16 }} />
          </View>
          {pin.statusNote ? (
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 14, marginTop: 8 }}>{pin.statusNote}</Text>
          ) : null}
          <Pressable onPress={() => void Linking.openURL(directions)} accessibilityRole="link" style={{ marginTop: 12 }}>
            <Text style={{ color: theme.brand, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Directions</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.28)",
    justifyContent: "flex-start",
    paddingTop: 120,
    paddingHorizontal: 16,
  },
  card: {
    width: 256,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
});
