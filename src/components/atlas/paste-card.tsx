"use client";

import { Button } from "@/components/ui";
import { AI_GUIDE_URL } from "@/lib/ai/guide";
import { prefilledChatUrl } from "@/lib/ai/launch";
import { hrefForAiOpen } from "@/lib/ai/open-external";
import { PLATFORM_LABEL, type AiPlatformId } from "@/lib/ai/platforms";
import { useClientOs } from "@/lib/ai/use-client-os";

export function PasteMessageCard({
  platform,
  prompt,
  copied,
  onCopy,
}: {
  platform: AiPlatformId;
  prompt: string;
  copied: boolean;
  onCopy: () => void;
}) {
  const label = PLATFORM_LABEL[platform];
  const os = useClientOs();
  const httpsUrl = platform === "other" ? null : prefilledChatUrl(platform, prompt);
  const chatUrl = httpsUrl ? hrefForAiOpen(httpsUrl, { provider: platform, os }) : null;
  return (
    <div className="space-y-3">
      <p className="font-medium">Now paste this into a new {label} chat</p>
      <p className="rounded-2xl bg-paper px-3 py-3 leading-6">{prompt}</p>
      <Button className="w-full" onClick={onCopy}>
        {copied ? "Copied" : "Copy message"}
      </Button>
      {chatUrl ? (
        <a
          href={chatUrl}
          target={os === "desktop" ? "_blank" : undefined}
          rel="noreferrer"
          className="inline-flex h-11 w-full items-center justify-center rounded-full border border-line bg-card px-4 text-sm font-medium"
        >
          Open new {label} chat
        </a>
      ) : null}
      <p className="text-xs leading-5 text-muted">
        Via-MX automatically sends your AI the full guide (ai-guide.md) and your saved Taste Profile behind the scenes.
      </p>
      <a href={AI_GUIDE_URL} target="_blank" rel="noreferrer" className="inline-block text-xs text-sea">
        View the full AI manual
      </a>
    </div>
  );
}
