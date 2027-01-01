import { clearSharedPayloads, getSharedPayloads } from "expo-sharing";
import { extractTextFromImage } from "expo-text-extractor";
import { Platform } from "react-native";

const LINK_KEPT_MS = 10 * 60_000;
let lastLink: { url: string; at: number } | null = null;

export interface IncomingShare {
  text: string;
  /** Set when the share was a picture, so the screen can say what was read. */
  fromPicture: boolean;
  /** The phone could not read the picture, so the person has to type the name. */
  unreadable: boolean;
}

/** A screenshot shared just after a link belongs to the same post. */
function keptLink(now: number): string | null {
  return lastLink && now - lastLink.at < LINK_KEPT_MS ? lastLink.url : null;
}

/** The words that were shared. Pictures are read on the phone and never sent anywhere. */
export async function takeIncomingShare(): Promise<IncomingShare | null> {
  // The raw values only: resolving a shared link would visit the post.
  const payloads = getSharedPayloads();
  if (payloads.length === 0) return null;
  const words: string[] = [];
  let fromPicture = false;
  for (const payload of payloads) {
    if (!payload.value) continue;
    if (payload.shareType === "image") {
      fromPicture = true;
      const uri = Platform.OS === "android" ? payload.value.replace(/^file:\/\//, "") : payload.value;
      try {
        words.push(...(await extractTextFromImage(uri)));
      } catch {
        // Nothing was read: the screen asks for the name instead.
      }
    } else if (payload.shareType === "text" || payload.shareType === "url") {
      words.push(payload.value);
    }
  }
  clearSharedPayloads();
  const text = words.join("\n");
  const link = text.match(/https?:\/\/\S+/)?.[0];
  if (link && !fromPicture) lastLink = { url: link, at: Date.now() };
  const kept = fromPicture ? keptLink(Date.now()) : null;
  return { text: kept ? `${kept}\n${text}` : text, fromPicture, unreadable: fromPicture && !text.trim() };
}
