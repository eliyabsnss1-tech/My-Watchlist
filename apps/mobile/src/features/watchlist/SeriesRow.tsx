import { ChevronDown, Layers, Shapes } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { Poster } from "../../components/ui/Poster";
import { Text } from "../../components/ui/Text";
import { cn } from "../../lib/cn";
import { fmtRuntime, year } from "../../lib/time";
import { useColors } from "../../theme";
import { FranchiseLogo, franchiseColor } from "./FranchiseLogo";
import type { SavedTitle } from "./model";
import { PosterTint, posterUri } from "./TitleRow";

export interface SeriesRowProps {
  readonly name: string;
  readonly items: ReadonlyArray<SavedTitle>;
  /** A series of movies (a trilogy), a company's category (Marvel) or a genre (Horror). */
  readonly kind?: "series" | "company" | "genre";
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onLongPress?: () => void;
  /** Shown instead of the open/close arrow, e.g. a drag handle while reordering. */
  readonly trailing?: ReactNode;
  /** The series' own rows, shown under it while open. */
  readonly children: ReactNode;
}

/** Height of the card plus the gap under it, per kind; reordering lays rows out with these. */
export const ROW_HEIGHT = { series: 114, company: 114, genre: 90 } as const;

/** One row for several titles of the same series or category; tap to show or hide them. */
export function SeriesRow({
  name,
  items,
  kind = "series",
  open,
  onToggle,
  onLongPress,
  trailing,
  children,
}: SeriesRowProps) {
  const colors = useColors();
  const small = kind === "genre";
  const card = small ? 76 : 98;
  const fanStep = small ? 7 : 9;
  const poster = small
    ? { size: "sm" as const, w: 44, h: 66 }
    : { size: "md" as const, w: 54, h: 81 };
  const years = [...new Set(items.map((x) => year(x.date)).filter(Boolean))].sort();
  const count = (n: number, one: string) => (n ? `${n} ${one}${n === 1 ? "" : "s"}` : "");
  const movies = items.filter((x) => x.type === "movie");
  const line1 = [
    count(movies.length, "movie"),
    count(items.length - movies.length, "show"),
    years.length > 1 ? `${years[0]}–${years.at(-1)}` : years[0],
    kind === "series" ? fmtRuntime(movies.reduce((s, x) => s + x.runtime, 0)) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const dim = items.every((x) => x.watched) ? "opacity-60" : "";
  // Up to three posters fanned out, first movie in front.
  const fan = items.slice(0, 3).reverse();
  const brand = kind === "company" ? franchiseColor(name) : undefined;

  return (
    <View style={{ marginBottom: ROW_HEIGHT[kind] - card }}>
      {/* Two cards peeking out underneath: reads as a stack, not a single title. */}
      <View
        className="rounded-3xl bg-surface-3"
        style={{ position: "absolute", left: 28, right: 28, top: 10, height: card, opacity: 0.4 }}
      />
      <View
        className="rounded-3xl bg-surface-3"
        style={{ position: "absolute", left: 20, right: 20, top: 5, height: card, opacity: 0.7 }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${name} ${kind === "series" ? "series" : "category"}, ${line1}`}
        onPress={onToggle}
        onLongPress={onLongPress}
        style={{ height: card }}
        className={cn(
          "mx-3 flex-row items-center gap-3 overflow-hidden rounded-3xl border bg-surface-2 pl-2.5 pr-2.5 active:opacity-90",
          kind === "series" ? "border-primary/40" : "border-line",
        )}
      >
        {brand ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: brand,
              opacity: 0.08,
            }}
          />
        ) : (
          <PosterTint uri={posterUri(items[0]!)} />
        )}
        {kind === "company" ? (
          <FranchiseLogo name={name} />
        ) : (
          <View style={{ width: poster.w + 2 * fanStep, height: poster.h }}>
            {fan.map((x, i) => (
              <View
                key={x.key}
                style={{
                  position: "absolute",
                  left: (fan.length - 1 - i) * fanStep,
                  top: 0,
                  transform: [{ rotate: `${(fan.length - 1 - i) * 5}deg` }],
                  opacity: i === fan.length - 1 ? 1 : 0.75,
                }}
              >
                <Poster uri={posterUri(x)} title={x.title} size={poster.size} />
              </View>
            ))}
          </View>
        )}
        <View className="flex-1 justify-center">
          {small ? null : (
            <View className="mb-0.5 flex-row items-center gap-1.5">
              {kind === "series" ? (
                <View className="flex-row items-center gap-1 rounded-full bg-primary px-2 py-0.5">
                  <Layers size={11} color={colors.onPrimary} strokeWidth={2.6} />
                  <Text className="text-[10.5px] font-bold tracking-wide text-on-primary">
                    SERIES · {items.length}
                  </Text>
                </View>
              ) : (
                <View className="flex-row items-center gap-1 rounded-full bg-surface-3 px-2 py-0.5">
                  <Shapes size={11} color={colors.muted} strokeWidth={2.2} />
                  <Text className="text-[10.5px] font-medium tracking-wide text-muted">
                    Category · {items.length}
                  </Text>
                </View>
              )}
            </View>
          )}
          <Text
            numberOfLines={1}
            className={cn(
              small ? "text-[15px] leading-5" : "text-[16px] leading-5",
              "font-semibold text-ink",
              dim,
            )}
          >
            {name}
          </Text>
          <Text
            numberOfLines={1}
            className={cn("mt-0.5 text-[12.5px] leading-[17px] text-muted", dim)}
          >
            {line1}
          </Text>
          <Text numberOfLines={1} className={cn("text-[12.5px] leading-[17px] text-muted", dim)}>
            {items.map((x) => x.title).join(" · ")}
          </Text>
        </View>
        {trailing ?? (
          <View
            className="size-10 items-center justify-center rounded-full bg-surface-3"
            style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}
          >
            <ChevronDown size={20} color={colors.ink} strokeWidth={2.4} />
          </View>
        )}
      </Pressable>
      {open && !trailing ? (
        <Animated.View
          entering={FadeIn.duration(220)}
          className="ml-4 mt-2 border-l-2 border-surface-2"
        >
          {children}
        </Animated.View>
      ) : null}
    </View>
  );
}
