import { useAtom } from "@effect/atom-react";
import type { NavigationHelpers, NavigationState, ParamListBase } from "@react-navigation/native";
import * as Schema from "effect/Schema";
import { Atom } from "effect/reactivity";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, withTiming } from "react-native-reanimated";

import { runtime } from "../../lib/runtime";
import { useWide } from "../../lib/useWide";
import { Menu } from "./DrawerContent";

const FOLDED = 76;
const OPEN = 280;
const SLIDE = { duration: 200, easing: Easing.out(Easing.cubic) };

/** Pinned: the rail stays open and the page moves over to make room. */
const railPinnedAtom = Atom.kvs({
  runtime,
  key: "app.railPinned",
  schema: Schema.Boolean,
  defaultValue: () => false,
}).pipe(Atom.keepAlive);

/** On a PC: the apps stay on the left as icons, and the full menu slides out while the mouse is on it. */
export function SideRail({
  state,
  navigation,
  children,
}: {
  readonly state: NavigationState;
  readonly navigation: NavigationHelpers<ParamListBase>;
  readonly children: ReactNode;
}) {
  const wide = useWide();
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useAtom(railPinnedAtom);
  const open = hover || pinned;
  const railStyle = useAnimatedStyle(() => ({
    width: withTiming(open ? OPEN : FOLDED, SLIDE),
  }));
  const pageStyle = useAnimatedStyle(() => ({
    marginLeft: withTiming(pinned ? OPEN : FOLDED, SLIDE),
  }));
  if (!wide) return <>{children}</>;
  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={[{ flex: 1 }, pageStyle]}>{children}</Animated.View>
      <Animated.View
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        className="border-r border-line bg-surface"
        style={[
          {
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            zIndex: 20,
            overflow: "hidden",
            boxShadow: hover && !pinned ? "8px 0 32px rgba(0, 0, 0, 0.45)" : undefined,
          },
          railStyle,
        ]}
      >
        <View style={{ width: OPEN }}>
          <Menu
            compact={!open}
            pinned={pinned}
            onPin={() => setPinned(!pinned)}
            current={state.routes[state.index]?.name}
            go={(route) => navigation.navigate(route)}
          />
        </View>
      </Animated.View>
    </View>
  );
}
