import { createHash, timingSafeEqual } from "node:crypto";

const CHALLENGE = /^[A-Za-z0-9_-]{43,128}$/;

export function codeChallengeS256(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function verifyCodeChallenge(verifier: string, challenge: string): boolean {
  if (!CHALLENGE.test(verifier) || !CHALLENGE.test(challenge)) return false;
  const actual = Buffer.from(codeChallengeS256(verifier));
  const expected = Buffer.from(challenge);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
