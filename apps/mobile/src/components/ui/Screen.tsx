import type { ReactNode } from "react";
import { SafeAreaView } from "react-native-safe-area-context";

import { useColors } from "../../theme";

export interface ScreenProps {
  readonly children: ReactNode;
}

/** Full-screen page in the theme's background color, safe-area aware. */
export function Screen({ children }: ScreenProps) {
  const colors = useColors();
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      {children}
    </SafeAreaView>
  );
}
