import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { mailErrorMessage } from "@via-mx/shared/auth/mail-error";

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
  const [step, setStep] = useState<"signin" | "forgot" | "sent">("signin");
  const ready = email.trim().length > 0 && (step === "forgot" || password.length > 0) && !busy;

  async function submit() {
    if (!ready) return;
    setBusy(true);
    onError(null);
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) onError(error.message);
  }

  async function sendReset() {
    if (!ready) return;
    setBusy(true);
    onError(null);
    const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${webAppOrigin()}/reset-password`,
    });
    setBusy(false);
    if (error) return onError(mailErrorMessage(error));
    setPassword("");
    setStep("sent");
  }

  function show(next: "signin" | "forgot") {
    onError(null);
    setStep(next);
  }

  if (!open) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)}>
        <Text style={[styles.toggle, { color: theme.muted }]}>Sign in with email</Text>
      </Pressable>
    );
  }

  const input = [styles.input, { borderColor: theme.hairline, color: theme.text }];

  if (step === "sent") {
    return (
      <View style={styles.stack} accessibilityLiveRegion="polite">
        <Text style={[styles.title, { color: theme.text }]}>Check your email</Text>
        <Text style={[styles.note, { color: theme.text }]}>
          If {email.trim()} has a Via-MX account, a link to choose a new password is on its way.
        </Text>
        <Text style={[styles.note, { color: theme.muted }]}>
          Nothing after a few minutes? Check your junk folder, or use Google or Apple above.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => show("signin")}
          style={[styles.button, { backgroundColor: theme.accent }]}
        >
          <Text style={[styles.buttonLabel, { color: theme.accentInk }]}>I have my new password</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => show("forgot")}>
          <Text style={[styles.toggle, { color: theme.muted }]}>Send it again</Text>
        </Pressable>
      </View>
    );
  }

  const forgot = step === "forgot";
  const act = forgot ? sendReset : submit;

  return (
    <View style={styles.stack}>
      {forgot ? (
        <Text style={[styles.note, { color: theme.text }]}>
          Enter your email and we&apos;ll send you a link to choose a new password.
        </Text>
      ) : null}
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
      {forgot ? null : (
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
      )}
      <Pressable
        accessibilityRole="button"
        disabled={!ready}
        onPress={() => void act()}
        style={[styles.button, { backgroundColor: theme.accent, opacity: ready ? 1 : 0.5 }]}
      >
        {busy ? (
          <ActivityIndicator color={theme.accentInk} size="small" />
        ) : (
          <Text style={[styles.buttonLabel, { color: theme.accentInk }]}>{forgot ? "Send the link" : "Sign in"}</Text>
        )}
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => show(forgot ? "signin" : "forgot")}>
        <Text style={[styles.toggle, { color: theme.muted }]}>{forgot ? "Back to sign in" : "Forgot password?"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  toggle: { textAlign: "center", fontSize: 14, textDecorationLine: "underline", fontFamily: "System" },
  title: { fontSize: 18, fontFamily: "PixelifySans_600SemiBold" },
  note: { fontSize: 16, lineHeight: 24, fontFamily: "System" },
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
