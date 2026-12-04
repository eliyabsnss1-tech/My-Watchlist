import { useAtom, useAtomSet } from "@effect/atom-react";
import * as Updates from "expo-updates";
import { Check, RefreshCw } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar } from "../../components/ui/AppBar";
import { Button } from "../../components/ui/Button";
import { Screen } from "../../components/ui/Screen";
import { SettingsGroup } from "../../components/ui/SettingsGroup";
import { makeSnack, snackAtom } from "../../components/ui/Snackbar";
import { applyTheme, THEME_NAMES, THEMES, themeAtom } from "../../theme";
import { Text } from "../../components/ui/Text";

/** Settings for the whole app; each app keeps its own settings in its own screen. */
export function AppSettingsScreen() {
  const insets = useSafeAreaInsets();
  const setSnack = useAtomSet(snackAtom);
  const [theme, setTheme] = useAtom(themeAtom);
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
        <SettingsGroup title="Theme">
          <View className="flex-row flex-wrap justify-between">
            {THEME_NAMES.map((name) => {
              const { label, palette, font } = THEMES[name];
              const selected = name === theme;
              return (
                <Pressable
                  key={name}
                  accessibilityRole="radio"
                  accessibilityLabel={`${label} theme`}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    applyTheme(name);
                    setTheme(name);
                  }}
                  className="w-[58px] items-center gap-1.5 active:opacity-70"
                >
                  <View
                    style={{
                      backgroundColor: palette.surface2,
                      borderColor: selected ? palette.accent : palette.line,
                    }}
                    className="size-12 items-center justify-center rounded-full border-2"
                  >
                    <View
                      style={{ backgroundColor: palette.primary }}
                      className="size-7 items-center justify-center rounded-full"
                    >
                      {selected ? <Check size={16} color="#ffffff" strokeWidth={3} /> : null}
                    </View>
                  </View>
                  <Text
                    className={selected ? "text-[12px] text-ink" : "text-[12px] text-muted"}
                    style={{ fontFamily: font }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SettingsGroup>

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
