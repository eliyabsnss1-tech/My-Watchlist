import "./global.css";

import { RegistryProvider, useAtomValue } from "@effect/atom-react";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { SnackbarHost } from "./components/ui/Snackbar";
import { useDeviceSync } from "./features/device/useDeviceSync";
import { themeAtom } from "./features/home/state";
import { AppNavigation } from "./navigation";
import { applyTheme, colors } from "./theme";

export function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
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
  const theme = useAtomValue(themeAtom);
  // Before the screens render: they read `colors` while rendering. Idempotent.
  applyTheme(theme);
  // A new theme remounts the screens so everything that read `colors` picks it up.
  return <AppNavigation key={theme} />;
}

function DeviceSync() {
  useDeviceSync();
  return null;
}
