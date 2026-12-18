import { prefilledChatUrl, type PreferredAi } from "@/lib/ai/launch";
import { openAiHttps } from "@/lib/ai/open-external";

export function openAsk(input: {
  mapId: string;
  provider: PreferredAi;
  prompt: string;
  summary: string;
  savedThread?: string | null;
}): "new" | "saved" {
  const saved = input.savedThread?.trim() ? input.savedThread : null;
  const url = saved ?? prefilledChatUrl(input.provider, input.prompt);
  openAiHttps(url, { provider: input.provider });
  void navigator.clipboard?.writeText(input.prompt).catch(() => undefined);
  void fetch(`/api/maps/${input.mapId}/ai-events`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ provider: input.provider, prompt_text: input.prompt, summary: input.summary }),
  }).catch(() => undefined);
  return saved ? "saved" : "new";
}
