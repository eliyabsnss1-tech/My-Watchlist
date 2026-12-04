import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useBlocks, useColors } from "../../theme";
import { BlockGround } from "./Blocks";

export interface ScreenProps {
  readonly children: ReactNode;
}

/** Full-screen page in the theme's background color, safe-area aware. */
export function Screen({ children }: ScreenProps) {
  const colors = useColors();
  const blocks = useBlocks();
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: colors.bg }}>
      {blocks ? (
        <>
          <View style={{ flex: 1 }}>{children}</View>
          <BlockGround />
        </>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}
