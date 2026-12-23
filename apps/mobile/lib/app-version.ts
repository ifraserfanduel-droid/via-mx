import Constants from "expo-constants";

/** For example "Via-MX 1.0.0 (12)", so a tester can tell which build is installed. */
export function appVersionLabel(): string {
  const config = Constants.expoConfig;
  return `Via-MX ${config?.version ?? "unknown"} (${config?.ios?.buildNumber ?? "?"})`;
}
