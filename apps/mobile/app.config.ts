import type { ExpoConfig } from "expo/config";

const googleIosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;

const plugins: ExpoConfig["plugins"] = [
  "expo-router",
  "expo-secure-store",
  "expo-font",
  "expo-apple-authentication",
  [
    "react-native-maps",
    {
      iosGoogleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY,
      androidGoogleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY,
    },
  ],
  [
    "expo-splash-screen",
    {
      backgroundColor: "#C3CDB7",
      image: "./assets/splash-icon.png",
      imageWidth: 200,
      dark: {
        image: "./assets/splash-icon-dark.png",
        backgroundColor: "#10160E",
      },
    },
  ],
  "expo-dev-client",
  "expo-web-browser",
  "./plugins/withAndroidReleaseKeepRules",
  [
    "expo-location",
    {
      locationWhenInUsePermission:
        "Via-MX shares your location with people on this trip when you turn on live sharing.",
    },
  ],
];

if (googleIosUrlScheme) {
  plugins.push([
    "@react-native-google-signin/google-signin",
    { iosUrlScheme: googleIosUrlScheme },
  ]);
}

const config: ExpoConfig = {
  name: "Via-MX",
  slug: "via-mx",
  scheme: "viamx",
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.inactra.viamx",
    usesAppleSignIn: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: "com.inactra.viamx",
    config: {
      googleMaps: {
        apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY,
      },
    },
    adaptiveIcon: {
      backgroundColor: "#C3CDB7",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
  },
  plugins,
  experiments: {
    typedRoutes: true,
  },
  extra: {
    eas: {
      projectId: process.env.EAS_PROJECT_ID,
    },
  },
};

export default config;