import { View } from "react-native";

import { AppText } from "./AppText";
import { Surface } from "./Surface";

/** A titled card of settings. */
export function SettingsGroup({
  title,
  children,
}: {
  readonly title: string;
  readonly children: React.ReactNode;
}) {
  return (
    <View className="mt-6">
      <AppText variant="overline" className="mb-2.5 px-1">
        {title}
      </AppText>
      <Surface className="gap-3">{children}</Surface>
    </View>
  );
}
