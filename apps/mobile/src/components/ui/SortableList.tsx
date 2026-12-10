import { Menu } from "lucide-react-native";
import { useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { haptic } from "../../lib/haptics";
import { useColors } from "../../theme";

export interface SortableListProps {
  /** Keys in their current order. */
  readonly keys: ReadonlyArray<string>;
  /** Every row is this tall, gap included. */
  readonly rowHeight: number;
  /** One row; put `handle` where the finger grabs it. */
  readonly renderRow: (key: string, handle: ReactNode) => ReactNode;
  readonly onDragStart?: () => void;
  readonly onReorder: (keys: ReadonlyArray<string>) => void;
}

/** Rows you reorder by holding their ☰ handle and dragging up or down. */
export function SortableList({
  keys,
  rowHeight,
  renderRow,
  onDragStart,
  onReorder,
}: SortableListProps) {
  // While dragging, the order lives here; the parent hears about it once the finger lifts.
  const [order, setOrder] = useState<ReadonlyArray<string> | null>(null);
  const latest = useRef(keys);
  const shown = order ?? keys;

  const start = () => {
    latest.current = keys;
    setOrder(keys);
    onDragStart?.();
    haptic("medium");
  };
  const move = (key: string, to: number) => {
    const rest = latest.current.filter((k) => k !== key);
    latest.current = [...rest.slice(0, to), key, ...rest.slice(to)];
    setOrder(latest.current);
    haptic("light");
  };
  const drop = () => {
    onReorder(latest.current);
    setOrder(null);
  };

  return (
    <View style={{ height: shown.length * rowHeight }}>
      {shown.map((key, i) => (
        <SortableRow
          key={key}
          id={key}
          index={i}
          total={shown.length}
          rowHeight={rowHeight}
          onStart={start}
          onMove={move}
          onDrop={drop}
          render={(handle) => renderRow(key, handle)}
        />
      ))}
    </View>
  );
}

function SortableRow({
  id,
  index,
  total,
  rowHeight,
  onStart,
  onMove,
  onDrop,
  render,
}: {
  readonly id: string;
  readonly index: number;
  readonly total: number;
  readonly rowHeight: number;
  readonly onStart: () => void;
  readonly onMove: (key: string, to: number) => void;
  readonly onDrop: () => void;
  readonly render: (handle: ReactNode) => ReactNode;
}) {
  const colors = useColors();
  const active = useSharedValue(false);
  const y = useSharedValue(0);
  const at = useSharedValue(0);
  const from = useSharedValue(0);

  const pan = usePanGesture({
    activateAfterLongPress: 180,
    onActivate: () => {
      "worklet";
      active.value = true;
      at.value = index;
      from.value = index * rowHeight;
      y.value = from.value;
      scheduleOnRN(onStart);
    },
    onUpdate: (e) => {
      "worklet";
      y.value = Math.max(0, Math.min((total - 1) * rowHeight, from.value + e.translationY));
      const to = Math.round(y.value / rowHeight);
      if (to !== at.value) {
        at.value = to;
        scheduleOnRN(onMove, id, to);
      }
    },
    onDeactivate: () => {
      "worklet";
      active.value = false;
      scheduleOnRN(onDrop);
    },
  });

  const style = useAnimatedStyle(() => ({
    top: active.value ? y.value : withTiming(index * rowHeight, { duration: 180 }),
    zIndex: active.value ? 10 : 0,
    transform: [{ scale: withTiming(active.value ? 1.03 : 1, { duration: 120 }) }],
  }));

  const handle = (
    <GestureDetector gesture={pan}>
      <View
        accessibilityLabel={`Hold and drag to move ${id}`}
        className="size-10 items-center justify-center rounded-full bg-surface-3"
      >
        <Menu size={20} color={colors.ink} strokeWidth={2.4} />
      </View>
    </GestureDetector>
  );

  return (
    <Animated.View style={[{ position: "absolute", left: 0, right: 0 }, style]}>
      {render(handle)}
    </Animated.View>
  );
}
