import { X, type LucideIcon } from "lucide-react-native";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";

import { cn } from "../../lib/cn";
import { useColors, useFont } from "../../theme";

export interface TextFieldProps extends Omit<TextInputProps, "className" | "style"> {
  readonly icon?: LucideIcon;
  /** When given, the icon turns into an X that calls this while the field has text. */
  readonly onClear?: () => void;
  /** Layout only. */
  readonly className?: string;
}

export function TextField({ icon: Icon, onClear, className, ...props }: TextFieldProps) {
  const colors = useColors();
  const font = useFont();
  return (
    <View
      className={cn("h-13 flex-row items-center gap-3 rounded-full bg-surface-2 px-4", className)}
    >
      {onClear && props.value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={12}
          onPress={onClear}
          className="active:opacity-60"
        >
          <X size={20} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
      ) : Icon ? (
        <Icon size={20} color={colors.muted} strokeWidth={2.2} />
      ) : null}
      <TextInput
        placeholderTextColor={colors.muted}
        selectionColor={colors.primary}
        className="h-full flex-1 text-[16px] text-ink"
        {...(font ? { style: { fontFamily: font } } : {})}
        {...props}
      />
    </View>
  );
}
