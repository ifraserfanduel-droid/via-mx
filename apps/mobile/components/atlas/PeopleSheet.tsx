import type { CollabMember, MemberRole, ShareWindow } from "@via-mx/shared/collab/model";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "@/providers/ThemeProvider";

const WINDOWS: { id: ShareWindow; label: string }[] = [
  { id: "1h", label: "1 hr" },
  { id: "4h", label: "4 hrs" },
  { id: "open", label: "While open" },
  { id: "off", label: "Off" },
];

export function PeopleButton({ members, onPress }: { members: CollabMember[]; onPress: () => void }) {
  const theme = useTheme();
  const shared = members.length > 1;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="People"
      style={[styles.peopleButton, { backgroundColor: `${theme.bg}f2`, borderColor: theme.hairline }]}
    >
      {shared ? (
        <View style={styles.avatarStack}>
          {members.slice(0, 3).map((member) => (
            <View key={member.userId} style={[styles.tinyAvatar, { backgroundColor: member.avatarColor }]}>
              <Text style={styles.tinyInitials}>{member.initials}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold", fontSize: 13 }}>People</Text>
      )}
    </Pressable>
  );
}

export function LiveLocationPill({
  mode,
  busy,
  onPing,
  onOpen,
}: {
  mode: ShareWindow;
  busy: boolean;
  onPing: () => void;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const label =
    mode === "off" ? "Share location" : mode === "open" ? "Live · while open" : mode === "1h" ? "Live · 1 hr" : "Live · 4 hrs";
  return (
    <View style={[styles.livePill, { backgroundColor: `${theme.bg}f5`, borderColor: theme.hairline }]}>
      <Pressable onPress={onOpen} accessibilityRole="button" style={styles.liveLabel}>
        <Text style={{ color: theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>{label}</Text>
      </Pressable>
      <Pressable
        onPress={onPing}
        disabled={busy}
        accessibilityRole="button"
        style={[styles.pingButton, { backgroundColor: theme.text, opacity: busy ? 0.5 : 1 }]}
      >
        <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold", fontSize: 14 }}>Ping</Text>
      </Pressable>
    </View>
  );
}

export function PeopleSheet({
  visible,
  role,
  members,
  mode,
  note,
  status,
  busy,
  onClose,
  onNote,
  onMode,
  onPing,
  onRemove,
}: {
  visible: boolean;
  role: MemberRole;
  members: CollabMember[];
  mode: ShareWindow;
  note: string;
  status: string | null;
  busy: boolean;
  onClose: () => void;
  onNote: (note: string) => void;
  onMode: (mode: ShareWindow) => void;
  onPing: () => void;
  onRemove: (userId: string) => void;
}) {
  const theme = useTheme();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.sheetRoot, { backgroundColor: theme.bg }]}>
        <View style={[styles.sheetHeader, { borderBottomColor: theme.hairline }]}>
          <Text style={[styles.sheetTitle, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>People</Text>
          <Pressable onPress={onClose} accessibilityRole="button">
            <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>Close</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.sheetScroll}>
          <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>People on this trip</Text>
          {members.map((member) => (
            <View key={member.userId} style={[styles.memberRow, { borderBottomColor: theme.hairline }]}>
              <View style={[styles.memberAvatar, { backgroundColor: member.avatarColor }]}>
                <Text style={styles.memberInitials}>{member.initials}</Text>
              </View>
              <View style={styles.memberMeta}>
                <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold", fontSize: 15 }} numberOfLines={1}>
                  {member.displayName}
                  {member.isYou ? " · You" : ""}
                </Text>
                <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 12 }}>
                  {member.role === "owner" ? "Host" : member.role === "editor" ? "Can edit" : "View only"}
                </Text>
              </View>
              {role === "owner" && member.role !== "owner" ? (
                <Pressable onPress={() => onRemove(member.userId)} disabled={busy} accessibilityRole="button">
                  <Text style={{ color: theme.rose, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>Remove</Text>
                </Pressable>
              ) : null}
              {member.isYou && member.role !== "owner" ? (
                <Pressable onPress={() => onRemove(member.userId)} disabled={busy} accessibilityRole="button">
                  <Text style={{ color: theme.rose, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>Leave</Text>
                </Pressable>
              ) : null}
            </View>
          ))}

          <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: "SourceSans3_600SemiBold", marginTop: 20 }]}>
            Share my location
          </Text>
          <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 14, marginBottom: 10 }}>
            Updates live while Via-MX is open — tap Ping anytime to refresh.
          </Text>
          <View style={styles.modeRow}>
            {WINDOWS.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => onMode(item.id)}
                accessibilityRole="button"
                style={[
                  styles.modeChip,
                  {
                    backgroundColor: mode === item.id ? theme.text : theme.map,
                  },
                ]}
              >
                <Text
                  style={{
                    color: mode === item.id ? "#fff" : theme.text,
                    fontFamily: "SourceSans3_400Regular",
                    fontSize: 14,
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={note}
            onChangeText={onNote}
            maxLength={80}
            placeholder="Heading to dinner"
            placeholderTextColor={theme.muted}
            accessibilityLabel="Status note"
            style={[
              styles.noteInput,
              { borderColor: theme.hairline, color: theme.text, fontFamily: "SourceSans3_400Regular" },
            ]}
          />
          <Pressable
            onPress={onPing}
            disabled={busy}
            style={[styles.pingOutline, { borderColor: theme.hairline, opacity: busy ? 0.5 : 1 }]}
            accessibilityRole="button"
          >
            <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>Ping my location</Text>
          </Pressable>

          {status ? (
            <Text style={{ color: theme.rose, fontFamily: "SourceSans3_400Regular", marginTop: 12, fontSize: 14 }}>{status}</Text>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  peopleButton: {
    height: 40,
    minWidth: 40,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarStack: { flexDirection: "row", alignItems: "center" },
  tinyAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -6,
    borderWidth: 2,
    borderColor: "#fff",
  },
  tinyInitials: { color: "#fff", fontSize: 9, fontWeight: "600" },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 24,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  liveLabel: { paddingHorizontal: 12, paddingVertical: 8 },
  pingButton: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  sheetRoot: { flex: 1 },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  sheetTitle: { fontSize: 22 },
  sheetScroll: { padding: 16, paddingBottom: 40 },
  sectionTitle: { fontSize: 16, marginBottom: 8 },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  memberInitials: { color: "#fff", fontSize: 12, fontWeight: "600" },
  memberMeta: { flex: 1, minWidth: 0 },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  modeChip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  noteInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 12,
  },
  pingOutline: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});