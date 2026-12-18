import { Redirect } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { UnderlineButton } from "@/components/UnderlineButton";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";

export default function HomeScreen() {
  const theme = useTheme();
  const { loading, session, user, signOut } = useAuth();

  if (!loading && !session) {
    return <Redirect href="/login" />;
  }

  const displayName =
    (user?.user_metadata?.display_name as string | undefined) ??
    (user?.user_metadata?.full_name as string | undefined) ??
    user?.email ??
    "Signed in";

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={["bottom"]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>You are signed in</Text>
        <Text style={[styles.body, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>{displayName}</Text>
        <Text style={[styles.hint, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>
          Map, filters, and places ship in the next slice. This build validates native auth and secure Supabase sessions.
        </Text>
        <UnderlineButton label="Sign out" onPress={() => void signOut()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 28,
  },
  body: {
    fontSize: 17,
  },
  hint: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 16,
  },
});