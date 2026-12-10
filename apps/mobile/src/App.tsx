import "./global.css";

import { RegistryProvider, useAtomValue } from "@effect/atom-react";
import { PixelifySans_400Regular, useFonts } from "@expo-google-fonts/pixelify-sans";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { SnackbarHost } from "./components/ui/Snackbar";
import { useDeviceSync } from "./features/device/useDeviceSync";
import { useCloudSync } from "./features/watchlist/useCloudSync";
import { AppNavigation } from "./navigation";
import { applyTheme, THEMES, themeAtom } from "./theme";

export function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: THEMES.blue.palette.bg }}>
      <SafeAreaProvider>
        <RegistryProvider>
          <StatusBar style="light" />
          <Themed />
          <SnackbarHost />
          <DeviceSync />
        </RegistryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Themed() {
  // Text falls back to the system font until the Blocks theme's font has loaded.
  useFonts({ PixelifySans_400Regular });
  // The saved theme, before the first screen renders; picking one later applies it there.
  applyTheme(useAtomValue(themeAtom));
  return <AppNavigation />;
}

function DeviceSync() {
  useDeviceSync();
  useCloudSync();
  return null;
}
