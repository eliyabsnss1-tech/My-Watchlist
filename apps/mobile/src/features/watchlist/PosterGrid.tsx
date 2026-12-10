import { Check, RotateCcw } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Poster } from "../../components/ui/Poster";
import { Text } from "../../components/ui/Text";
import { year } from "../../lib/time";
import { useColors } from "../../theme";
import { isCompany } from "./list";
import type { SavedTitle } from "./model";
import { posterUri } from "./TitleRow";

const TILE = 160;

export interface PosterGridProps {
  /** One block per category; a single block with no name when the list isn't grouped. */
  readonly sections: ReadonlyArray<{
    readonly name: string;
    readonly items: ReadonlyArray<SavedTitle>;
  }>;
  readonly header: ReactNode;
  readonly empty: ReactNode;
  readonly bottom: number;
  readonly onOpen: (item: SavedTitle) => void;
  readonly onToggle: (item: SavedTitle) => void;
  /** Long-pressing a category's name starts reordering the categories. */
  readonly onLongPressSection: () => void;
}

/** The PC's list: poster tiles in a grid, under each category's name. */
export function PosterGrid({
  sections,
  header,
  empty,
  bottom,
  onOpen,
  onToggle,
  onLongPressSection,
}: PosterGridProps) {
  const filled = sections.filter((s) => s.items.length);
  return (
    <ScrollView contentContainerStyle={{ paddingTop: 4, paddingBottom: bottom }}>
      {header}
      {filled.length
        ? filled.map((s) => (
            <View key={s.name || "all"} className="mb-6 px-4">
              {s.name ? (
                <Pressable
                  onLongPress={onLongPressSection}
                  className="mb-3 flex-row items-baseline gap-2 self-start"
                >
                  <Text
                    className={
                      isCompany(s.name)
                        ? "text-[22px] font-black tracking-wide text-ink"
                        : "text-[19px] font-bold text-ink"
                    }
                  >
                    {s.name}
                  </Text>
                  <Text className="text-[14px] text-muted">{s.items.length}</Text>
                </Pressable>
              ) : null}
              <View className="flex-row flex-wrap gap-4">
                {s.items.map((item) => (
                  <Tile
                    key={item.key}
                    item={item}
                    onOpen={() => onOpen(item)}
                    onToggle={() => onToggle(item)}
                  />
                ))}
              </View>
            </View>
          ))
        : empty}
    </ScrollView>
  );
}

function Tile({
  item,
  onOpen,
  onToggle,
}: {
  readonly item: SavedTitle;
  readonly onOpen: () => void;
  readonly onToggle: () => void;
}) {
  const colors = useColors();
  const meta = [year(item.date), item.type === "movie" ? "Movie" : "Show"]
    .filter(Boolean)
    .join(" · ");
  return (
    <View style={{ width: TILE }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${meta}`}
        onPress={onOpen}
        className="active:opacity-80"
      >
        <Poster uri={posterUri(item, true)} title={item.title} size="grid" />
        <Text numberOfLines={1} className="mt-2 text-[14px] font-semibold text-ink">
          {item.title}
        </Text>
        <Text numberOfLines={1} className="text-[12.5px] text-muted">
          {meta}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.watched ? `Move ${item.title} back` : `Mark ${item.title} watched`}
        onPress={onToggle}
        className="absolute right-2 top-2 size-9 items-center justify-center rounded-full bg-black/60 active:opacity-70"
      >
        {item.watched ? (
          <RotateCcw size={17} color={colors.ink} strokeWidth={2.4} />
        ) : (
          <Check size={18} color={colors.ink} strokeWidth={2.6} />
        )}
      </Pressable>
    </View>
  );
}
