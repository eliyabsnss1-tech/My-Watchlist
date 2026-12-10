import type { DrawerContentComponentProps } from "@react-navigation/drawer";
import { House, Pin, PinOff, Settings, type LucideIcon } from "lucide-react-native";
import { Image } from "expo-image";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "../../components/ui/AppText";
import { IconButton } from "../../components/ui/IconButton";
import { cn } from "../../lib/cn";
import { SECTIONS } from "../../sections";
import { Text } from "../../components/ui/Text";

function Item({
  label,
  icon: Icon,
  color,
  active,
  compact,
  onPress,
}: {
  readonly label: string;
  readonly compact?: boolean;
  readonly icon: LucideIcon;
  readonly color: string;
  readonly active: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      className={cn(
        compact
          ? "size-[52px] items-center justify-center rounded-full active:opacity-80"
          : "h-14 flex-row items-center gap-3.5 rounded-2xl px-3 active:opacity-80",
        active && "bg-surface-3",
      )}
    >
      <View
        style={{ backgroundColor: color }}
        className="size-9 items-center justify-center rounded-xl"
      >
        <Icon size={20} color="#ffffff" strokeWidth={2.2} />
      </View>
      {compact ? null : (
        <Text numberOfLines={1} className="text-[16px] font-semibold text-ink">
          {label}
        </Text>
      )}
    </Pressable>
  );
}

function Logo() {
  return (
    <View style={{ width: 44, height: 44, marginLeft: 4 }} className="items-center justify-center">
      {/* The adaptive-icon foreground: the mark on a clear background, with wide padding around it. */}
      <Image
        source={require("../../../assets/android-icon-foreground.png")}
        accessibilityLabel="My Apps"
        style={{ width: 84, height: 84 }}
      />
    </View>
  );
}

type Route = "Home" | "AppSettings" | "Watchlist" | "ElementScope";

export function DrawerContent({ state, navigation }: DrawerContentComponentProps) {
  return (
    <Menu
      current={state.routes[state.index]?.name}
      go={(route) => {
        navigation.navigate(route);
        navigation.closeDrawer();
      }}
    />
  );
}

/** The list of apps: the phone's side menu, and the PC's side rail (`compact` while folded). */
export function Menu({
  current,
  go,
  compact = false,
  pinned,
  onPin,
}: {
  readonly current: string | undefined;
  readonly go: (route: Route) => void;
  readonly compact?: boolean;
  /** The PC rail only: keep it open. */
  readonly pinned?: boolean;
  readonly onPin?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={{
        paddingTop: insets.top + 20,
        paddingHorizontal: 12,
        paddingBottom: 24,
      }}
    >
      {compact ? (
        <View className="mb-4 h-12 justify-center">
          <Logo />
        </View>
      ) : (
        <View className="mb-4 h-12 flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center gap-3">
            <Logo />
            <AppText variant="title" numberOfLines={1}>
              My apps
            </AppText>
          </View>
          <View className="flex-row gap-1">
            {onPin ? (
              <IconButton
                icon={pinned ? PinOff : Pin}
                label={pinned ? "Unpin the side bar" : "Pin the side bar open"}
                onPress={onPin}
              />
            ) : null}
            <IconButton icon={Settings} label="Settings" onPress={() => go("AppSettings")} />
          </View>
        </View>
      )}
      <Item
        label="Home"
        icon={House}
        color="#3a4f86"
        active={current === "Home"}
        compact={compact}
        onPress={() => go("Home")}
      />
      {/* Same height either way, so the icons don't move when the PC rail opens. */}
      <View className="mb-1 mt-2 h-10 justify-center">
        {compact ? (
          <View className="mx-2.5 h-px bg-surface-3" />
        ) : (
          <AppText variant="overline" className="px-3">
            Apps
          </AppText>
        )}
      </View>
      <View className="gap-1">
        {SECTIONS.map((s) => (
          <Item
            key={s.route}
            label={s.title}
            icon={s.icon}
            color={s.gradient[1]}
            active={current === s.route}
            compact={compact}
            onPress={() => go(s.route)}
          />
        ))}
      </View>
    </ScrollView>
  );
}
