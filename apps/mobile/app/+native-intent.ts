/** Something shared from another app opens the share screen. Every other link is left alone. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return new URL(path).hostname === "expo-sharing" ? "/share" : path;
  } catch {
    return path;
  }
}
