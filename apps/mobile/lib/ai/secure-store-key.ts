/** expo-secure-store allows only /^[\w.-]+$/ — no colons or slashes. */

export function sanitizeSecureStoreKeyPart(part: string): string {
  const trimmed = part.trim();
  const safe = trimmed.replace(/[^\w.-]/g, "_").replace(/_+/g, "_");
  const clipped = safe.slice(0, 120);
  return clipped.length > 0 ? clipped : "x";
}

export function buildSecureStoreKey(...parts: string[]): string {
  const key = parts.map(sanitizeSecureStoreKeyPart).join(".");
  if (!/^[\w.-]+$/.test(key)) {
    throw new Error(`SecureStore key has invalid characters: ${key}`);
  }
  return key;
}

export function logSecureStoreError(operation: string, key: string, error: unknown): void {
  if (typeof __DEV__ !== "undefined" && __DEV__) {
    console.warn(`[SecureStore] ${operation} failed`, { key, error });
  }
}

export function lastUsedAiProviderStorageKey(): string {
  return buildSecureStoreKey("viamx", "ai-hub", "last-provider");
}

export function connectorSetupStorageKey(): string {
  return buildSecureStoreKey("viamx", "ai-hub", "connected-providers");
}

export function conversationStorageKey(mapId: string, provider: string): string {
  return buildSecureStoreKey("viamx", "ai-conversation", mapId, provider);
}