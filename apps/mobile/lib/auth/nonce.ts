import * as Crypto from "expo-crypto";

/** Raw nonce for Supabase Apple sign-in; pass the SHA-256 hash to Apple. */
export async function appleSignInNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
  return { raw, hashed };
}