import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import type { CollabMember, ShareWindow } from "@via-mx/shared/collab/model";

import { pixelPress } from "@/lib/ui/pixel-press";
import { useTheme } from "@/providers/ThemeProvider";

const MOST_FACES = 4;

const SHARING: Record<ShareWindow, string> = {
  off: "Off",
  open: "On while the app is open",
  "1h": "On for 1 hour",
  "4h": "On for 4 hours",
};

export function MapMenuButton({ open, live, onPress }: { open: boolean; live: boolean; onPress: () => void }) {
  const theme = useTheme();
  const color = open || live ? theme.accent : theme.text;
  return (
    <Pressable
      testID="map-menu"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={live ? "Map menu. You are sharing your location." : "Map menu"}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => [styles.button, { backgroundColor: theme.surface, borderColor: color }, pixelPress(pressed)]}
    >
      <Svg width={20} height={20} viewBox="0 0 20 20">
        {[3, 10, 17].map((x) => (
          <Path key={x} d={`M${x - 1.75} 8.25h3.5v3.5h-3.5z`} fill={color} />
        ))}
      </Svg>
      {live ? <View style={[styles.liveDot, { backgroundColor: theme.accent, borderColor: theme.surface }]} /> : null}
    </Pressable>
  );
}

/** Everything that used to have its own button on the map. */
export function MapMenu({
  members,
  canInvite,
  shared,
  mode,
  pingBusy,
  onPeople,
  onPing,
  onShowAll,
}: {
  /** Null on a map that can't be shared. */
  members: CollabMember[] | null;
  canInvite: boolean;
  shared: boolean;
  mode: ShareWindow;
  pingBusy: boolean;
  onPeople: () => void;
  onPing: () => void;
  onShowAll: () => void;
}) {
  const theme = useTheme();
  const more = members ? members.length - MOST_FACES : 0;
  return (
    <View style={[styles.menu, { backgroundColor: theme.bg, borderColor: theme.text }]} accessibilityRole="menu">
      {members ? (
        <Row icon="people" label="Who's on this map" first onPress={onPeople} spoken={members.map((member) => (member.isYou ? "you" : member.displayName)).join(", ")}>
          <View style={styles.faces}>
            {members.slice(0, MOST_FACES).map((member) => (
              <View key={member.userId} style={[styles.face, { backgroundColor: member.avatarColor, borderColor: "#fff" }]}>
                <Text maxFontSizeMultiplier={1} style={styles.initials}>{member.initials}</Text>
              </View>
            ))}
            {more > 0 ? <Text style={[styles.detail, { color: theme.muted }]}>+{more}</Text> : null}
            {canInvite ? (
              <View style={[styles.face, styles.invite, { borderColor: theme.muted }]}>
                <Text maxFontSizeMultiplier={1} style={{ color: theme.muted, fontSize: 15, lineHeight: 17 }}>+</Text>
              </View>
            ) : null}
          </View>
        </Row>
      ) : null}
      {shared ? (
        <>
          <Row icon="pin" label="Share my location" detail={SHARING[mode]} active={mode !== "off"} onPress={onPeople} />
          <Row icon="ping" label="Ping" detail="Show them where I am now" disabled={pingBusy} onPress={onPing} />
        </>
      ) : null}
      <Row icon="all" label="Show all places" first={!members} onPress={onShowAll} />
    </View>
  );
}

function Row({
  icon,
  label,
  detail,
  spoken,
  first,
  active,
  disabled,
  onPress,
  children,
}: {
  icon: keyof typeof ICONS;
  label: string;
  detail?: string;
  /** What a screen reader says after the label, when the row shows pictures instead of words. */
  spoken?: string;
  first?: boolean;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const said = spoken ?? detail;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="menuitem"
      accessibilityLabel={said ? `${label}. ${said}` : label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: 1, borderTopColor: theme.hairline },
        { opacity: disabled ? 0.5 : 1, backgroundColor: pressed ? theme.surface : "transparent" },
      ]}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={active ? theme.accent : theme.text} strokeWidth={1.8} strokeLinecap="round">
        {ICONS[icon]}
      </Svg>
      <View style={styles.words}>
        <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
        {detail ? <Text style={[styles.detail, { color: active ? theme.accent : theme.muted }]}>{detail}</Text> : null}
        {children}
      </View>
    </Pressable>
  );
}

const ICONS = {
  people: (
    <>
      <Circle cx={9} cy={8} r={2.6} />
      <Path d="M4 18c.7-2.6 2.6-4 5-4s4.3 1.4 5 4M15.6 14c1.8.3 3 1.4 3.6 3" />
      <Circle cx={16.6} cy={9} r={2} />
    </>
  ),
  pin: (
    <>
      <Path d="M12 21s6.5-5.8 6.5-11.5a6.5 6.5 0 0 0-13 0C5.5 15.2 12 21 12 21z" />
      <Circle cx={12} cy={9.5} r={2.2} />
    </>
  ),
  ping: (
    <>
      <Circle cx={12} cy={12} r={1.8} />
      <Path d="M8 8.2a5.5 5.5 0 0 0 0 7.6M16 8.2a5.5 5.5 0 0 1 0 7.6M5 5.2a9.7 9.7 0 0 0 0 13.6M19 5.2a9.7 9.7 0 0 1 0 13.6" />
    </>
  ),
  all: (
    <>
      <Path d="M3.5 8V3.5H8M16 3.5h4.5V8M20.5 16v4.5H16M8 20.5H3.5V16" />
      <Circle cx={12} cy={12} r={1.8} />
    </>
  ),
};

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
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
  liveDot: { position: "absolute", top: -6, right: -6, width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
  menu: { width: 236, borderRadius: 2, borderWidth: 2 },
  row: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  words: { flex: 1 },
  label: { fontFamily: "System", fontSize: 15 },
  detail: { fontFamily: "System", fontSize: 12, marginTop: 2 },
  faces: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 7 },
  face: { width: 26, height: 26, borderRadius: 2, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  initials: { color: "#fff", fontSize: 10, fontWeight: "700" },
  invite: { borderStyle: "dashed" },
});
