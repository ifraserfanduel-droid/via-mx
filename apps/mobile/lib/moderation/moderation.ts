import { Alert, Platform } from "react-native";

import { getSupabase } from "@/lib/supabase";

export type ReportReason = "abusive" | "spam" | "other";

async function currentUserId(): Promise<string> {
  const { data } = await getSupabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Sign in to continue.");
  return id;
}

type ReportTarget = { mapId?: string; shareId?: string; userId?: string };

async function report(target: ReportTarget, reason: ReportReason): Promise<void> {
  const { error } = await getSupabase()
    .from("content_reports")
    .insert({ reporter_id: await currentUserId(), map_id: target.mapId ?? null, share_id: target.shareId ?? null, target_user_id: target.userId ?? null, reason });
  if (error) throw new Error(error.message);
}

/** Asks for a reason, sends the report and confirms it. */
export function promptReport(target: ReportTarget, subject: string): void {
  const send = (reason: ReportReason) =>
    void report(target, reason).then(
      () => Alert.alert("Report sent", "Thank you. We review reports within 24 hours."),
      (error) => Alert.alert("Could not send the report", error instanceof Error ? error.message : "Try again."),
    );
  Alert.alert(
    `Report ${subject}`,
    "What is wrong?",
    [
      { text: "Offensive or abusive", onPress: () => send("abusive") },
      { text: "Spam or misleading", onPress: () => send("spam") },
      { text: "Something else", onPress: () => send("other") },
      // Android alerts hold three buttons; there the back gesture cancels.
      ...(Platform.OS === "ios" ? [{ text: "Cancel", style: "cancel" as const }] : []),
    ],
    { cancelable: true },
  );
}

export function confirmBlock(message: string, block: () => Promise<void>): void {
  Alert.alert("Block this traveler?", message, [
    { text: "Cancel", style: "cancel" },
    {
      text: "Block",
      style: "destructive",
      onPress: () =>
        void block().catch((error) =>
          Alert.alert("Could not block", error instanceof Error ? error.message : "Try again."),
        ),
    },
  ]);
}

export async function blockMapOwner(mapId: string): Promise<void> {
  const { error } = await getSupabase().rpc("block_map_owner", { target_map: mapId });
  if (error) throw new Error(error.message);
}

export async function blockUser(userId: string): Promise<void> {
  const { error } = await getSupabase()
    .from("user_blocks")
    .upsert({ blocker_id: await currentUserId(), blocked_id: userId }, { ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}

export async function unblockUser(userId: string): Promise<void> {
  const { error } = await getSupabase().from("user_blocks").delete().eq("blocked_id", userId);
  if (error) throw new Error(error.message);
}

export async function unblockEveryone(): Promise<void> {
  const { error } = await getSupabase().from("user_blocks").delete().eq("blocker_id", await currentUserId());
  if (error) throw new Error(error.message);
}

/** Empty when the lookup fails, so a trip still loads. */
export async function blockedUserIds(): Promise<Set<string>> {
  const { data } = await getSupabase().from("user_blocks").select("blocked_id");
  return new Set((data ?? []).map((row) => String(row.blocked_id)));
}
