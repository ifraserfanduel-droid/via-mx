import type { SourceDraft, SourceType } from "@via-mx/shared/domain/types";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { useTheme } from "@/providers/ThemeProvider";

export interface HeardFromValue {
  kind: "" | "link" | "friend" | "own" | "article";
  url: string;
  friendName: string;
}

export const emptyHeard: HeardFromValue = { kind: "", url: "", friendName: "" };

function classifyLink(raw: string): SourceType {
  const url = raw.toLowerCase();
  if (url.includes("youtube.com") || url.includes("youtu.be")) return "youtube";
  if (url.includes("tiktok.com")) return "tiktok";
  if (url.includes("instagram.com")) return "instagram";
  return "blog";
}

export function heardSource(value: HeardFromValue): SourceDraft | null {
  if (value.kind === "friend" && value.friendName.trim()) {
    return { type: "friend", authorName: value.friendName.trim(), addedVia: "app", metadata: { kind: "friend_tip" } };
  }
  if (value.kind === "own") {
    return { type: "friend", authorName: "You", title: "Found it myself", addedVia: "app", metadata: { kind: "own_knowledge" } };
  }
  const url = value.url.trim();
  if ((value.kind === "link" || value.kind === "article") && url) {
    return { type: value.kind === "article" ? "blog" : classifyLink(url), url, addedVia: "app" };
  }
  return null;
}

export function HeardFrom({
  value,
  onChange,
  nudge,
}: {
  value: HeardFromValue;
  onChange: (value: HeardFromValue) => void;
  nudge?: boolean;
}) {
  const theme = useTheme();
  const options: { kind: HeardFromValue["kind"]; label: string }[] = [
    { kind: "link", label: "A link" },
    { kind: "friend", label: "A friend" },
    { kind: "own", label: "Found it myself" },
    { kind: "article", label: "Article or blog" },
  ];

  return (
    <View style={styles.wrap}>
      <Text style={[styles.legend, { color: theme.muted, fontFamily: "PixelifySans_600SemiBold" }]}>Where did we hear about it?</Text>
      <View style={styles.row}>
        {options.map((option) => {
          const active = value.kind === option.kind;
          return (
            <Pressable
              key={option.kind}
              onPress={() => onChange({ ...value, kind: active ? "" : option.kind })}
              style={[styles.chip, { backgroundColor: active ? theme.accent : theme.map }]}
              accessibilityRole="button"
            >
              <Text style={{ color: active ? theme.accentInk : theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {value.kind === "friend" ? (
        <TextInput
          value={value.friendName}
          onChangeText={(friendName) => onChange({ ...value, friendName })}
          placeholder='First name, like "Sofia"'
          placeholderTextColor={theme.muted}
          style={[styles.input, { borderColor: theme.hairline, color: theme.text, fontFamily: "PixelifySans_400Regular" }]}
        />
      ) : null}
      {value.kind === "link" || value.kind === "article" ? (
        <TextInput
          value={value.url}
          onChangeText={(url) => onChange({ ...value, url })}
          placeholder={value.kind === "article" ? "https://…" : "Instagram, TikTok, or YouTube link"}
          placeholderTextColor={theme.muted}
          autoCapitalize="none"
          style={[styles.input, { borderColor: theme.hairline, color: theme.text, fontFamily: "PixelifySans_400Regular" }]}
        />
      ) : null}
      {nudge && !heardSource(value) ? (
        <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 13 }}>
          A source helps the group remember where this came from. Add it again to save without one.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  legend: { fontSize: 11, textTransform: "uppercase", letterSpacing: 0.8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
  input: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
});