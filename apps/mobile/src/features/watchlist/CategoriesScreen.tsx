import { useAtom, useAtomValue } from "@effect/atom-react";
import { Menu } from "lucide-react-native";
import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { AppBar } from "../../components/ui/AppBar";
import { Screen } from "../../components/ui/Screen";
import { Text } from "../../components/ui/Text";
import { haptic } from "../../lib/haptics";
import { useColors } from "../../theme";
import * as List from "./list";
import { listAtom, settingsAtom } from "./state";

const ROW = 72;

/** Opened by long-pressing a category: hold a row's handle and drag it to reorder. */
export function CategoriesScreen() {
  const insets = useSafeAreaInsets();
  const list = useAtomValue(listAtom);
  const [settings, setSettings] = useAtom(settingsAtom);
  const groups = List.groupCategories(list, settings.catOrder);
  const count = new Map(groups.map((g) => [g.name, g.items.length]));
  const [order, setOrder] = useState(() => groups.map((g) => g.name));
  const latest = useRef(order);
  const [scrolls, setScrolls] = useState(true);

  const move = (name: string, to: number) => {
    const rest = latest.current.filter((n) => n !== name);
    latest.current = [...rest.slice(0, to), name, ...rest.slice(to)];
    setOrder(latest.current);
    haptic("light");
  };
  const drop = () => {
    setScrolls(true);
    setSettings({ ...settings, catOrder: latest.current });
  };

  return (
    <Screen>
      <AppBar title="Categories" leading="back" />
      <ScrollView
        scrollEnabled={scrolls}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: insets.bottom + 40 }}
      >
        <Text className="mb-3 px-1 text-[14px] leading-5 text-muted">
          Hold the lines on the right of a category and drag it up or down. Your list shows them in
          this order.
        </Text>
        <View style={{ height: order.length * ROW }}>
          {order.map((name, i) => (
            <SortRow
              key={name}
              name={name}
              count={count.get(name) ?? 0}
              index={i}
              total={order.length}
              onStart={() => {
                setScrolls(false);
                haptic("medium");
              }}
              onMove={move}
              onDrop={drop}
            />
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

function SortRow({
  name,
  count,
  index,
  total,
  onStart,
  onMove,
  onDrop,
}: {
  readonly name: string;
  readonly count: number;
  readonly index: number;
  readonly total: number;
  readonly onStart: () => void;
  readonly onMove: (name: string, to: number) => void;
  readonly onDrop: () => void;
}) {
  const colors = useColors();
  const active = useSharedValue(false);
  const y = useSharedValue(0);
  const at = useSharedValue(0);
  const start = useSharedValue(0);

  const pan = usePanGesture({
    activateAfterLongPress: 180,
    onActivate: () => {
      "worklet";
      active.value = true;
      at.value = index;
      start.value = index * ROW;
      y.value = start.value;
      scheduleOnRN(onStart);
    },
    onUpdate: (e) => {
      "worklet";
      y.value = Math.max(0, Math.min((total - 1) * ROW, start.value + e.translationY));
      const to = Math.round(y.value / ROW);
      if (to !== at.value) {
        at.value = to;
        scheduleOnRN(onMove, name, to);
      }
    },
    onDeactivate: () => {
      "worklet";
      active.value = false;
      scheduleOnRN(onDrop);
    },
  });

  const style = useAnimatedStyle(() => ({
    top: active.value ? y.value : withTiming(index * ROW, { duration: 180 }),
    zIndex: active.value ? 10 : 0,
    transform: [{ scale: withTiming(active.value ? 1.03 : 1, { duration: 120 }) }],
    opacity: withTiming(active.value ? 0.95 : 1, { duration: 120 }),
  }));

  return (
    <Animated.View
      style={[{ position: "absolute", left: 0, right: 0, height: ROW - 8 }, style]}
      className="flex-row items-center rounded-3xl bg-surface-2 pl-5"
    >
      <View className="flex-1">
        <Text numberOfLines={1} className="text-[16px] font-semibold text-ink">
          {name}
        </Text>
        <Text className="text-[12.5px] text-muted">
          {count} title{count === 1 ? "" : "s"}
        </Text>
      </View>
      <GestureDetector gesture={pan}>
        <View
          accessibilityLabel={`Hold and drag to move ${name}`}
          className="h-full w-16 items-center justify-center"
        >
          <Menu size={22} color={colors.muted} strokeWidth={2.4} />
        </View>
      </GestureDetector>
    </Animated.View>
  );
}
