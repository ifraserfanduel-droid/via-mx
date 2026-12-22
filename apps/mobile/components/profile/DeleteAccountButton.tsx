import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { deleteAccount } from "@/lib/account/delete-account";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";

export function DeleteAccountButton() {
  const theme = useTheme();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  async function run() {
    if (!user) return;
    setBusy(true);
    setError(null);
    const result = await deleteAccount(user);
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
    }
  }

  function confirm() {
    Alert.alert(
      "Delete account?",
      "This permanently deletes your account, your profile and every trip and city guide you host, including for people you shared them with. It can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete account", style: "destructive", onPress: () => void run() },
      ],
    );
  }

  return (
    <View style={styles.wrap}>
      <Pressable accessibilityRole="button" disabled={busy} onPress={confirm}>
        {busy ? (
          <ActivityIndicator color={theme.rose} />
        ) : (
          <Text style={[styles.label, { color: theme.rose }]}>Delete account</Text>
        )}
      </Pressable>
      {error ? (
        <Text style={[styles.label, { color: theme.rose }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 12, gap: 8 },
  label: { textAlign: "center", fontFamily: "PixelifySans_600SemiBold" },
});
