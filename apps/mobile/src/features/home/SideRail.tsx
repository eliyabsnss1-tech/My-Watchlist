import type { NavigationHelpers, NavigationState, ParamListBase } from "@react-navigation/native";
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { useWide } from "../../lib/useWide";
import { Menu } from "./DrawerContent";

const FOLDED = 76;
const OPEN = 280;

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
  const [open, setOpen] = useState(false);
  if (!wide) return <>{children}</>;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, marginLeft: FOLDED }}>{children}</View>
      <View
        onPointerEnter={() => setOpen(true)}
        onPointerLeave={() => setOpen(false)}
        className="border-r border-line bg-surface"
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          width: open ? OPEN : FOLDED,
          zIndex: 20,
          overflow: "hidden",
          boxShadow: open ? "8px 0 32px rgba(0, 0, 0, 0.45)" : undefined,
        }}
      >
        <View style={{ width: OPEN }}>
          <Menu
            compact={!open}
            current={state.routes[state.index]?.name}
            go={(route) => {
              navigation.navigate(route);
              setOpen(false);
            }}
          />
        </View>
      </View>
    </View>
  );
}
