import { PixelifySans_400Regular, PixelifySans_600SemiBold, PixelifySans_700Bold } from "@expo-google-fonts/pixelify-sans";
import { Silkscreen_700Bold } from "@expo-google-fonts/silkscreen";
import { DEFAULT_ICON_MODE } from "@via-mx/shared/icons/mode";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { IconModeProvider } from "@/components/icons/paint";
import { AiBrowserProvider } from "@/providers/AiBrowserProvider";
import { AuthProvider } from "@/providers/AuthProvider";
import { ThemeProvider, useTheme } from "@/providers/ThemeProvider";

SplashScreen.preventAutoHideAsync();

function Navigation() {
  const theme = useTheme();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ title: "Sign in", headerShown: false }} />
      <Stack.Screen name="home" options={{ title: "Via-MX", headerShown: false }} />
      <Stack.Screen name="join/[token]" options={{ title: "Join trip" }} />
      <Stack.Screen name="route-editor" options={{ title: "Edit route" }} />
      <Stack.Screen name="m/[slug]" options={{ title: "Public map" }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Silkscreen_700Bold,
    PixelifySans_400Regular,
    PixelifySans_600SemiBold,
    PixelifySans_700Bold,
  });

  useEffect(() => {
    if (loaded || error) {
      void SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <AuthProvider>
          <AiBrowserProvider>
            <IconModeProvider mode={DEFAULT_ICON_MODE}>
              <Navigation />
            </IconModeProvider>
          </AiBrowserProvider>
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}