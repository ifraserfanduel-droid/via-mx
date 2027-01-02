import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { webAppOrigin } from "@/lib/env-web";
import { getSupabase } from "@/lib/supabase";
import { useTheme } from "@/providers/ThemeProvider";

/** Sign-in for accounts created on the web with an email and password. */
export function EmailSignIn({ onError }: { onError: (message: string | null) => void }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = email.trim().length > 0 && password.length > 0 && !busy;

  async function submit() {
    if (!ready) return;
    setBusy(true);
    onError(null);
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) onError(error.message);
  }

  if (!open) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)}>
        <Text style={[styles.toggle, { color: theme.muted }]}>Sign in with email</Text>
      </Pressable>
    );
  }

  const input = [styles.input, { borderColor: theme.hairline, color: theme.text }];

  return (
    <View style={styles.stack}>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        placeholderTextColor={theme.muted}
        accessibilityLabel="Email"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="username"
        keyboardType="email-address"
        style={input}
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        placeholderTextColor={theme.muted}
        accessibilityLabel="Password"
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        secureTextEntry
        onSubmitEditing={() => void submit()}
        style={input}
      />
      <Pressable
        accessibilityRole="button"
        disabled={!ready}
        onPress={() => void submit()}
        style={[styles.button, { backgroundColor: theme.accent, opacity: ready ? 1 : 0.5 }]}
      >
        {busy ? (
          <ActivityIndicator color={theme.accentInk} size="small" />
        ) : (
          <Text style={[styles.buttonLabel, { color: theme.accentInk }]}>Sign in</Text>
        )}
      </Pressable>
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`${webAppOrigin()}/forgot-password`)}>
        <Text style={[styles.toggle, { color: theme.muted }]}>Forgot password?</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  toggle: { textAlign: "center", fontSize: 14, textDecorationLine: "underline", fontFamily: "System" },
  input: {
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    fontFamily: "System",
  },
  button: { borderRadius: 2, paddingVertical: 12, alignItems: "center" },
  buttonLabel: { fontSize: 16, fontFamily: "PixelifySans_600SemiBold" },
});
