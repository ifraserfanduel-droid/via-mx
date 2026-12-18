const DEFAULT_ORIGIN = "https://via-mx.vercel.app";

export function webAppOrigin(): string {
  const raw = process.env.EXPO_PUBLIC_WEB_APP_URL?.trim();
  if (!raw) return DEFAULT_ORIGIN;
  return raw.replace(/\/$/, "");
}

export const AI_GUIDE_URL = `${webAppOrigin()}/ai-guide.md`;
export const MCP_URL = `${webAppOrigin()}/api/mcp`;