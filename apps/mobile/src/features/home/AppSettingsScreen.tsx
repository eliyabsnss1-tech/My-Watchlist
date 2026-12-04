import { useAtom, useAtomSet } from "@effect/atom-react";
import * as Updates from "expo-updates";
import { Check, RefreshCw } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar } from "../../components/ui/AppBar";
import { Block, BLOCK_KINDS } from "../../components/ui/Blocks";
import { Button } from "../../components/ui/Button";
import { Screen } from "../../components/ui/Screen";
import { SettingsGroup } from "../../components/ui/SettingsGroup";
import { makeSnack, snackAtom } from "../../components/ui/Snackbar";
import { applyTheme, PALETTES, THEME_NAMES, THEMES, themeAtom } from "../../theme";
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
          {THEME_NAMES.map((name) => {
            const { label, fontName, font, blocks } = THEMES[name];
            const palette = PALETTES[name];
            const selected = name === theme;
            return (
              <Pressable
                key={name}
                accessibilityRole="radio"
                accessibilityLabel={`${label} theme, ${fontName}`}
                accessibilityState={{ selected }}
                onPress={() => {
                  applyTheme(name);
                  setTheme(name);
                }}
                style={{
                  backgroundColor: palette.bg,
                  borderColor: selected ? palette.accent : palette.line,
                }}
                className="h-[84px] flex-row items-center overflow-hidden rounded-2xl border-2 active:opacity-80"
              >
                <View className="flex-1 gap-1 px-4">
                  <Text
                    numberOfLines={1}
                    style={{ color: palette.ink, fontFamily: font }}
                    className="text-[18px] font-bold"
                  >
                    {label}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{ color: palette.muted, fontFamily: font }}
                    className="text-[12.5px]"
                  >
                    {fontName}
                  </Text>
                  <View className="mt-0.5 flex-row gap-1.5">
                    {blocks
                      ? BLOCK_KINDS.map((kind) => <Block key={kind} kind={kind} size={14} />)
                      : [palette.primary, palette.accent, palette.surface3, palette.ink].map(
                          (c) => (
                            <View
                              key={c}
                              style={{ backgroundColor: c }}
                              className="size-3.5 rounded-full"
                            />
                          ),
                        )}
                  </View>
                </View>
                <View
                  style={{
                    borderColor: selected ? palette.primary : palette.line,
                    backgroundColor: selected ? palette.primary : "transparent",
                  }}
                  className="mr-4 size-7 items-center justify-center rounded-full border-2"
                >
                  {selected ? <Check size={15} color="#ffffff" strokeWidth={3} /> : null}
                </View>
              </Pressable>
            );
          })}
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
