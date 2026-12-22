import type { PreferredAi } from "@via-mx/shared/domain/types";
import * as SecureStore from "expo-secure-store";
import { Alert } from "react-native";

import { buildSecureStoreKey } from "@/lib/ai/secure-store-key";

const PROVIDER_COMPANIES: Record<PreferredAi, { app: string; company: string }> = {
  claude: { app: "Claude", company: "Anthropic" },
  chatgpt: { app: "ChatGPT", company: "OpenAI" },
  grok: { app: "Grok", company: "xAI" },
  gemini: { app: "Gemini", company: "Google" },
};

/** Whether the user has already agreed to share trip details with this provider. Never prompts. */
export async function hasAiConsent(provider: PreferredAi): Promise<boolean> {
  const key = buildSecureStoreKey("viamx", "ai-consent", provider);
  return (await SecureStore.getItemAsync(key).catch(() => null)) === "yes";
}

/** Asks once per provider before a prompt about the user's trip is sent to it. */
export async function confirmAiSharing(provider: PreferredAi): Promise<boolean> {
  const key = buildSecureStoreKey("viamx", "ai-consent", provider);
  const stored = await SecureStore.getItemAsync(key).catch(() => null);
  if (stored === "yes") return true;

  const { app, company } = PROVIDER_COMPANIES[provider];
  const agreed = await new Promise<boolean>((resolve) => {
    Alert.alert(
      `Send to ${app}?`,
      `This opens ${app}, run by ${company}, with a question that includes details of this trip, such as its name, destination and your request. ${company}'s own terms and privacy policy apply.`,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: "Continue", onPress: () => resolve(true) },
      ],
    );
  });
  if (agreed) await SecureStore.setItemAsync(key, "yes").catch(() => undefined);
  return agreed;
}
