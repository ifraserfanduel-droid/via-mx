import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function hashApiKey(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashesMatch(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function generateApiKey(): { token: string; prefix: string; hash: string } {
  const token = `vmx_live_${randomBytes(32).toString("base64url")}`;
  return { token, prefix: token.slice(0, 15), hash: hashApiKey(token) };
}

export function generateDemoToken(): string {
  return `vmx_demo_${randomBytes(24).toString("base64url")}`;
}
