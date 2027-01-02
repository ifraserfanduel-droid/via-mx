import type { ExpoConfig } from "expo/config";

const googleIosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;

const plugins: ExpoConfig["plugins"] = [
  "expo-router",
  ["expo-secure-store", { faceIDPermission: false }],
  "expo-font",
  "expo-apple-authentication",
  [
    "react-native-maps",
    {
      iosGoogleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY ?? process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY,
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
  [
    "expo-speech-recognition",
    {
      microphonePermission: "Via-MX listens only while you dictate, to turn what you say into text.",
      speechRecognitionPermission: "Via-MX turns what you say into text when you dictate a search, a question or a trip.",
    },
  ],
  [
    "expo-sharing",
    {
      ios: {
        enabled: true,
        extensionBundleIdentifier: "com.inactra.viamx.share",
        appGroupId: "group.com.inactra.viamx",
        activationRule: { supportsText: true, supportsWebUrlWithMaxCount: 1, supportsImageWithMaxCount: 3 },
      },
      android: { enabled: true, singleShareMimeTypes: ["text/plain", "image/*"], multipleShareMimeTypes: ["image/*"] },
    },
  ],
  "./plugins/withShareExtensionName",
  "./plugins/withShareExtensionPrivacy",
  "./plugins/withAndroidTextReader",
  "./plugins/withAndroidReleaseKeepRules",
  "./plugins/withAndroidUploadSigning",
  [
    "expo-location",
    {
      locationWhenInUsePermission:
        "Via-MX uses your location to centre the map and open the map for the city you are in and, when you share or ping, to show it to people on your trip.",
      locationAlwaysAndWhenInUsePermission: false,
      locationAlwaysPermission: false,
      motionUsagePermission: false,
      locationFullAccuracyPermission: false,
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
  version: "1.0.3",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  ios: {
    supportsTablet: false,
    buildNumber: "37",
    bundleIdentifier: "com.inactra.viamx",
    usesAppleSignIn: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSPhotoLibraryUsageDescription: "Via-MX only uses your photos if you choose one to attach in an AI chat.",
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyAccessedAPITypes: [
        // 1C8F.1: what the share button hands over is kept in the app group.
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults", NSPrivacyAccessedAPITypeReasons: ["CA92.1", "1C8F.1"] },
      ],
      NSPrivacyCollectedDataTypes: [
        "NSPrivacyCollectedDataTypeName",
        "NSPrivacyCollectedDataTypeEmailAddress",
        "NSPrivacyCollectedDataTypeUserID",
        "NSPrivacyCollectedDataTypePreciseLocation",
        "NSPrivacyCollectedDataTypeOtherUserContent",
        "NSPrivacyCollectedDataTypeSensitiveInfo",
      ].map((type) => ({
        NSPrivacyCollectedDataType: type,
        NSPrivacyCollectedDataTypeLinked: true,
        NSPrivacyCollectedDataTypeTracking: false,
        NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
      })).concat({
        NSPrivacyCollectedDataType: "NSPrivacyCollectedDataTypeProductInteraction",
        NSPrivacyCollectedDataTypeLinked: true,
        NSPrivacyCollectedDataTypeTracking: false,
        NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAnalytics"],
      }),
    },
  },
  android: {
    package: "com.inactra.viamx",
    versionCode: 37,
    blockedPermissions: [
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ],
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