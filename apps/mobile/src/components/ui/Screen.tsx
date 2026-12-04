import type { ReactNode } from "react";
import { SafeAreaView } from "react-native-safe-area-context";

import { useColors } from "../../theme";
import { ThemeScene } from "./ThemeScene";

export interface ScreenProps {
  readonly children: ReactNode;
}

/** Full-screen page on the theme's background scene, safe-area aware. */
export function Screen({ children }: ScreenProps) {
  const colors = useColors();
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ThemeScene />
      {children}
    </SafeAreaView>
  );
}
