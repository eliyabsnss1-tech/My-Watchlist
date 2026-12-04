import { Text as NativeText, type TextProps } from "react-native";

import { useFont } from "../../theme";

/** React Native's Text in the current theme's font. Use this one everywhere in the app. */
export function Text({ style, ...props }: TextProps) {
  const font = useFont();
  return <NativeText {...props} style={font ? [{ fontFamily: font }, style] : style} />;
}
