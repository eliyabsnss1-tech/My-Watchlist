import { useAtomSet } from "@effect/atom-react";
import * as Updates from "expo-updates";
import { RefreshCw } from "lucide-react-native";
import { ScrollView, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar } from "../../components/ui/AppBar";
import { Button } from "../../components/ui/Button";
import { Screen } from "../../components/ui/Screen";
import { SettingsGroup } from "../../components/ui/SettingsGroup";
import { makeSnack, snackAtom } from "../../components/ui/Snackbar";

/** Settings for the whole app; each app keeps its own settings in its own screen. */
export function AppSettingsScreen() {
  const insets = useSafeAreaInsets();
  const setSnack = useAtomSet(snackAtom);
  const info = (title: string, message?: string) =>
    setSnack(makeSnack({ kind: "info", title, ...(message ? { message } : {}) }));

  const checkUpdates = async () => {
    // Expo Go reports updates as enabled but throws on checkForUpdateAsync.
    if (__DEV__ || !Updates.isEnabled)
      return info(
        "Updates work in the installed app",
        "In Expo Go, changes load from your computer",
      );
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) return info("You have the latest version");
      info("Downloading update…");
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch {
      info("Couldn't check for updates right now");
    }
  };

  return (
    <Screen>
      <AppBar title="Settings" leading="back" />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 100 }}
      >
        <SettingsGroup title="Updates">
          <Text className="text-[14px] leading-5 text-muted">
            {Updates.isEnabled
              ? `Version ${Updates.runtimeVersion || "?"} · channel ${Updates.channel || "default"} · update ${Updates.updateId?.slice(0, 8) || "built-in"}. New versions download on their own.`
              : "Running in development. The installed app updates itself."}
          </Text>
          <Button
            icon={RefreshCw}
            label="Check for updates now"
            onPress={() => void checkUpdates()}
          />
        </SettingsGroup>
      </ScrollView>
    </Screen>
  );
}
