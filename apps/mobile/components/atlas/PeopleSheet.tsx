import type { CollabInvite, CollabMember, InviteRole, MemberRole, ShareWindow } from "@via-mx/shared/collab/model";
import type { ClientMap, ShareScope } from "@via-mx/shared/domain/types";
import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";
import Svg, { Circle, Path } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";

import { createInvite, listInvites, revokeInvite } from "@/lib/collab/invites";
import { webAppOrigin } from "@/lib/env-web";
import { blockUser, blockedUserIds, confirmBlock, promptReport, unblockUser } from "@/lib/moderation/moderation";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { useTheme } from "@/providers/ThemeProvider";

const WINDOWS: { id: ShareWindow; label: string }[] = [
  { id: "1h", label: "1 hr" },
  { id: "4h", label: "4 hrs" },
  { id: "open", label: "While open" },
  { id: "off", label: "Off" },
];

export function PeopleButton({ members, onPress, floating }: { members: CollabMember[]; onPress: () => void; floating?: boolean }) {
  const theme = useTheme();
  const shared = members.length > 1;
  const face = shared ? (
    <View style={styles.avatarStack}>
      {members.slice(0, 3).map((member) => (
        <View key={member.userId} style={[styles.tinyAvatar, { backgroundColor: member.avatarColor, borderColor: "#fff" }]}>
          <Text style={styles.tinyInitials}>{member.initials}</Text>
        </View>
      ))}
    </View>
  ) : (
    <PeopleIcon color={theme.text} />
  );

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="People"
      style={[
        floating ? styles.peopleFloating : styles.peopleButton,
        { backgroundColor: floating ? theme.bg : `${theme.bg}f2`, borderColor: theme.hairline },
        shared && floating ? { paddingHorizontal: 6, width: undefined } : null,
      ]}
    >
      {face}
    </Pressable>
  );
}

function PeopleIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx={9} cy={8} r={2.4} stroke={color} strokeWidth={1.8} />
      <Path d="M4.6 17.4c.6-2.3 2.3-3.5 4.4-3.5s3.8 1.2 4.4 3.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx={16.4} cy={9} r={1.8} stroke={color} strokeWidth={1.8} />
      <Path d="M15.4 13.9c1.5.3 2.6 1.2 3.2 2.6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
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
        <Text style={{ color: theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>{label}</Text>
      </Pressable>
      <Pressable
        onPress={onPing}
        disabled={busy}
        accessibilityRole="button"
        style={[styles.pingButton, { backgroundColor: theme.accent, opacity: busy ? 0.5 : 1 }]}
      >
        <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Ping</Text>
      </Pressable>
    </View>
  );
}

export function PeopleSheet({
  visible,
  mapId,
  map,
  userId,
  role,
  members,
  mode,
  note,
  status,
  busy,
  shareBusy,
  onClose,
  onNote,
  onMode,
  onPing,
  onRemove,
  onShareSave,
}: {
  visible: boolean;
  mapId: string | null;
  map?: ClientMap | null;
  userId: string | null;
  role: MemberRole;
  members: CollabMember[];
  mode: ShareWindow;
  note: string;
  status: string | null;
  busy: boolean;
  shareBusy?: boolean;
  onClose: () => void;
  onNote: (note: string) => void;
  onMode: (mode: ShareWindow) => void;
  onPing: () => void;
  onRemove: (userId: string) => void;
  onShareSave?: (isPublic: boolean, scope: ShareScope) => void;
}) {
  const theme = useTheme();
  const [inviteRole, setInviteRole] = useState<InviteRole>("editor");
  const [invites, setInvites] = useState<CollabInvite[]>([]);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [publicCopied, setPublicCopied] = useState(false);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [isPublic, setIsPublic] = useState(map?.isPublic ?? false);
  const [scope, setScope] = useState<ShareScope>(map?.shareScope ?? "all");
  const invite = invites.find((item) => item.role === inviteRole) ?? null;
  const inviteUrl = invite ? `${webAppOrigin()}${invite.path}` : "";
  const publicUrl = map ? `${webAppOrigin()}/m/${map.slug}` : "";

  useEffect(() => {
    if (!visible) return;
    let cancel = false;
    void blockedUserIds().then((ids) => {
      if (!cancel) setBlocked(ids);
    });
    return () => {
      cancel = true;
    };
  }, [visible]);

  async function refreshBlocks() {
    setBlocked(await blockedUserIds());
  }

  function toggleBlock(memberId: string) {
    if (blocked.has(memberId)) {
      void unblockUser(memberId).then(refreshBlocks);
      return;
    }
    const exit = role === "owner" ? "Use Remove to take them off this trip." : "Use Leave to stop sharing this trip with them.";
    confirmBlock(`Their location and public maps will be hidden from you. ${exit}`, async () => {
      await blockUser(memberId);
      await refreshBlocks();
    });
  }

  useEffect(() => {
    if (!visible || !map) return;
    const timer = setTimeout(() => {
      setIsPublic(map.isPublic);
      setScope(map.shareScope);
    }, 0);
    return () => clearTimeout(timer);
  }, [visible, map]);

  useEffect(() => {
    if (!visible || !mapId || role !== "owner") return;
    let cancel = false;
    void listInvites(mapId)
      .then((rows) => {
        if (!cancel) setInvites(rows);
      })
      .catch((error: unknown) => {
        if (!cancel) setInviteStatus(error instanceof Error ? error.message : "Could not load invite links.");
      });
    return () => {
      cancel = true;
    };
  }, [visible, mapId, role]);

  async function refreshInvites() {
    if (!mapId) return;
    setInvites(await listInvites(mapId));
  }

  async function onCreateInvite() {
    if (!mapId || !userId) return;
    setInviteBusy(true);
    setInviteStatus(null);
    try {
      await createInvite(mapId, userId, inviteRole);
      await refreshInvites();
    } catch (error) {
      setInviteStatus(error instanceof Error ? error.message : "Could not create an invite link.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function onResetInvite() {
    if (!mapId || !invite) return;
    setInviteBusy(true);
    setInviteStatus(null);
    try {
      await revokeInvite(mapId, invite.id);
      if (userId) await createInvite(mapId, userId, invite.role);
      await refreshInvites();
      setCopied(false);
    } catch (error) {
      setInviteStatus(error instanceof Error ? error.message : "Could not reset that invite link.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function onCopyInvite() {
    if (!inviteUrl) return;
    await Clipboard.setStringAsync(inviteUrl);
    setCopied(true);
  }

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={onClose}>
      <SafeAreaView style={[styles.sheetRoot, { backgroundColor: theme.bg }]}>
        <View style={[styles.sheetHeader, { borderBottomColor: theme.hairline }]}>
          <Text style={[styles.sheetTitle, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>People</Text>
          <CloseHitTarget onPress={onClose} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 16 }} />
        </View>
        <ScrollView contentContainerStyle={styles.sheetScroll}>
          {role === "owner" ? (
            <View style={{ marginBottom: 20, gap: 10 }}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>Private invite link</Text>
              <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>
                Anyone with the link can join this trip. Viewers can follow the plan. They cannot edit it.
              </Text>
              <View style={styles.modeRow}>
                {(
                  [
                    ["editor", "Can edit"],
                    ["viewer", "View only"],
                  ] as const
                ).map(([id, label]) => (
                  <Pressable
                    key={id}
                    onPress={() => {
                      setInviteRole(id);
                      setCopied(false);
                    }}
                    accessibilityRole="button"
                    style={[styles.modeChip, { backgroundColor: inviteRole === id ? theme.accent : theme.map }]}
                  >
                    <Text style={{ color: inviteRole === id ? theme.accentInk : theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              {invite ? (
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 13 }} selectable>
                  {inviteUrl}
                </Text>
              ) : (
                <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>
                  No {inviteRole === "editor" ? "edit" : "view-only"} link yet.
                </Text>
              )}
              <View style={styles.modeRow}>
                {invite ? (
                  <Pressable
                    onPress={() => void onCopyInvite()}
                    disabled={inviteBusy || busy}
                    style={[styles.pingOutline, { borderColor: theme.hairline, opacity: inviteBusy || busy ? 0.5 : 1 }]}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{copied ? "Copied" : "Copy invite link"}</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => void onCreateInvite()}
                    disabled={inviteBusy || busy}
                    style={[styles.brandBtn, { backgroundColor: theme.accent, opacity: inviteBusy || busy ? 0.5 : 1 }]}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Create invite link</Text>
                  </Pressable>
                )}
                {invite ? (
                  <Pressable
                    onPress={() => void onResetInvite()}
                    disabled={inviteBusy || busy}
                    style={[styles.pingOutline, { borderColor: theme.hairline, opacity: inviteBusy || busy ? 0.5 : 1 }]}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Reset link</Text>
                  </Pressable>
                ) : null}
              </View>
              {inviteStatus ? (
                <Text style={{ color: theme.accent, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>{inviteStatus}</Text>
              ) : null}
            </View>
          ) : null}

          <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>People on this trip</Text>
          {members.map((member) => (
            <View key={member.userId} style={[styles.memberRow, { borderBottomColor: theme.hairline }]}>
              <View style={[styles.memberAvatar, { backgroundColor: member.avatarColor }]}>
                <Text style={styles.memberInitials}>{member.initials}</Text>
              </View>
              <View style={styles.memberMeta}>
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 15 }} numberOfLines={1}>
                  {member.displayName}
                  {member.isYou ? " · You" : ""}
                </Text>
                <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 12 }}>
                  {member.role === "owner" ? "Host" : member.role === "editor" ? "Can edit" : "View only"}
                </Text>
              </View>
              {role === "owner" && member.role !== "owner" ? (
                <Pressable onPress={() => onRemove(member.userId)} disabled={busy} accessibilityRole="button">
                  <Text style={{ color: theme.rose, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>Remove</Text>
                </Pressable>
              ) : null}
              {member.isYou && member.role !== "owner" ? (
                <Pressable onPress={() => onRemove(member.userId)} disabled={busy} accessibilityRole="button">
                  <Text style={{ color: theme.rose, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>Leave</Text>
                </Pressable>
              ) : null}
              {!member.isYou ? (
                <>
                  <Pressable
                    onPress={() => promptReport({ userId: member.userId, mapId: mapId ?? undefined }, member.displayName)}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>Report</Text>
                  </Pressable>
                  <Pressable onPress={() => toggleBlock(member.userId)} accessibilityRole="button">
                    <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>
                      {blocked.has(member.userId) ? "Unblock" : "Block"}
                    </Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          ))}

          <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: "PixelifySans_600SemiBold", marginTop: 20 }]}>
            Share my location
          </Text>
          <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 14, marginBottom: 10 }}>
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
                    backgroundColor: mode === item.id ? theme.accent : theme.map,
                  },
                ]}
              >
                <Text
                  style={{
                    color: mode === item.id ? theme.accentInk : theme.text,
                    fontFamily: "PixelifySans_400Regular",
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
              { borderColor: theme.hairline, color: theme.text, fontFamily: "PixelifySans_400Regular" },
            ]}
          />
          <Pressable
            onPress={onPing}
            disabled={busy}
            style={[styles.pingOutline, { borderColor: theme.hairline, opacity: busy ? 0.5 : 1 }]}
            accessibilityRole="button"
          >
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Ping my location</Text>
          </Pressable>

          {role === "owner" && map && onShareSave ? (
            <View style={[styles.shareSection, { borderTopColor: theme.hairline }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: "PixelifySans_600SemiBold", marginTop: 16 }]}>
                Public read-only link
              </Text>
              <Pressable
                onPress={() => setIsPublic((v) => !v)}
                style={styles.publicToggle}
                accessibilityRole="switch"
                accessibilityState={{ checked: isPublic }}
              >
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_400Regular" }}>Public page</Text>
                <Text style={{ color: theme.muted }}>{isPublic ? "On" : "Off"}</Text>
              </Pressable>
              <Text style={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 13, marginTop: 8 }}>Who can see places</Text>
              {(
                [
                  ["all", "All places on this map"],
                  ["visited", "Only places marked visited"],
                ] as const
              ).map(([id, label]) => (
                <Pressable key={id} onPress={() => setScope(id)} style={styles.scopeRow}>
                  <Text style={{ color: scope === id ? theme.accent : theme.muted }}>{scope === id ? "●" : "○"}</Text>
                  <Text style={{ color: theme.text, fontFamily: "PixelifySans_400Regular", flex: 1 }}>{label}</Text>
                </Pressable>
              ))}
              <Text selectable style={{ color: theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 13, marginTop: 8 }}>
                {publicUrl}
              </Text>
              <View style={styles.modeRow}>
                <Pressable
                  disabled={shareBusy || busy}
                  onPress={() => onShareSave(isPublic, scope)}
                  style={[styles.brandBtn, { backgroundColor: theme.accent, opacity: shareBusy || busy ? 0.5 : 1 }]}
                >
                  <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Save sharing</Text>
                </Pressable>
                <Pressable
                  onPress={() => void Clipboard.setStringAsync(publicUrl).then(() => setPublicCopied(true))}
                  style={[styles.pingOutline, { borderColor: theme.hairline }]}
                >
                  <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{publicCopied ? "Copied" : "Copy link"}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {status ? (
            <Text style={{ color: theme.rose, fontFamily: "PixelifySans_400Regular", marginTop: 12, fontSize: 14 }}>{status}</Text>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  peopleButton: {
    height: 40,
    minWidth: 40,
    paddingHorizontal: 10,
    borderRadius: 2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  peopleFloating: {
    height: 40,
    width: 40,
    borderRadius: 2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
    elevation: 0,
  },
  avatarStack: { flexDirection: "row", alignItems: "center" },
  tinyAvatar: {
    width: 24,
    height: 24,
    borderRadius: 2,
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
    borderRadius: 2,
    borderWidth: 2,
    padding: 4,
    gap: 4,
  },
  liveLabel: { paddingHorizontal: 12, paddingVertical: 8 },
  pingButton: { borderRadius: 2, paddingHorizontal: 14, paddingVertical: 8 },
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
    borderRadius: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  memberInitials: { color: "#fff", fontSize: 12, fontWeight: "600" },
  memberMeta: { flex: 1, minWidth: 0 },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  modeChip: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
  noteInput: {
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 12,
  },
  pingOutline: {
    alignSelf: "flex-start",
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  brandBtn: {
    alignSelf: "flex-start",
    borderRadius: 2,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  shareSection: { borderTopWidth: 1, marginTop: 8, paddingTop: 4 },
  publicToggle: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8 },
  scopeRow: { flexDirection: "row", gap: 8, alignItems: "center", paddingVertical: 6 },
});