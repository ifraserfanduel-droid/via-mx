import { useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";

import { loadUsageSharing, saveUsageSharing } from "@/lib/usage";
import { useTheme } from "@/providers/ThemeProvider";

const LABEL = "Help improve Via-MX";

/** Hidden until the setting is known, so it never shows the wrong answer. */
export function UsageSharingSwitch() {
  const theme = useTheme();
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadUsageSharing().then((value) => !cancelled && setOn(value), () => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function change(next: boolean) {
    setOn(next);
    setError(null);
    try {
      await saveUsageSharing(next);
    } catch (reason) {
      setOn(!next);
      setError(reason instanceof Error ? reason.message : "Could not save.");
    }
  }

  if (on === null) return null;
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: theme.muted }]}>{LABEL}</Text>
        <Switch
          value={on}
          onValueChange={(next) => void change(next)}
          accessibilityLabel={LABEL}
          trackColor={{ true: theme.accent, false: theme.hairline }}
        />
      </View>
      <Text style={[styles.hint, { color: theme.muted }]}>
        Counts the steps you reach, never your questions, places or location.
      </Text>
      {error ? <Text style={[styles.hint, { color: theme.rose }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12, gap: 2, alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  label: { fontFamily: "PixelifySans_600SemiBold", fontSize: 14 },
  hint: { fontSize: 12, lineHeight: 17, textAlign: "center" },
});
