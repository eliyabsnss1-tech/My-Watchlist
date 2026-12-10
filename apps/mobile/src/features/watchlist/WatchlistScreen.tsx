import { useAtom, useAtomMount, useAtomValue } from "@effect/atom-react";
import { LegendList } from "@legendapp/list/react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  BarChart3,
  Bookmark,
  Check,
  ChevronRight,
  History,
  KeyRound,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Trash2,
  Tv,
  X,
} from "lucide-react-native";
import { useRef, useState, type RefObject } from "react";
import { Pressable, ScrollView, View, type HostInstance } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppBar } from "../../components/ui/AppBar";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { FlyingBadge, type Flight } from "../../components/ui/FlyingBadge";
import { IconButton } from "../../components/ui/IconButton";
import { Screen } from "../../components/ui/Screen";
import { Segmented } from "../../components/ui/Segmented";
import { SortableList } from "../../components/ui/SortableList";
import { TextField } from "../../components/ui/TextField";
import {
  markSwipe,
  SwipeRow,
  swipedRecently,
  type SwipeAction,
} from "../../components/ui/SwipeRow";
import type { WatchlistParamList } from "../../navigation-types";
import { useColors, motion } from "../../theme";
import * as List from "./list";
import type { SavedTitle } from "./model";
import { useWide } from "../../lib/useWide";
import { PosterGrid } from "./PosterGrid";
import { ROW_HEIGHT, SeriesRow } from "./SeriesRow";
import { haptic } from "../../lib/haptics";
import { listAtom, refreshStaleAtom, segmentAtom, settingsAtom } from "./state";
import { posterUri, TitleRow } from "./TitleRow";
import { useWatchlistActions } from "./useWatchlistActions";
import { Text } from "../../components/ui/Text";

type Segment = "todo" | "done";
// The two pages side by side, left to right, in the same order as the tabs.
const PAGES: ReadonlyArray<Segment> = ["todo", "done"];
const pageIndex = (s: Segment) => PAGES.indexOf(s);
const SLIDE = { duration: 380, easing: Easing.bezier(...motion.emphasizedDecelerate) };
// Easy on purpose: a short drag starts it, a little slant is fine, and a gentle flick finishes it.
const PAGE_FLING = 300;
const PAGE_START = 12;
const PAGE_SHARE = 0.15;

type Point = { readonly x: number; readonly y: number };
type Rect = Point & { readonly w: number; readonly h: number };

const measure = (ref: RefObject<HostInstance | null>) =>
  new Promise<Rect | undefined>((resolve) => {
    if (!ref.current) return resolve(undefined);
    ref.current.measureInWindow((x, y, w, h) => resolve({ x, y, w, h }));
  });

let nextFlight = 1;

// Rows sit inside the native swipe gesture. When a touch turns into a list scroll, the row's
// press handler isn't told, so lifting the finger would count as a tap. Ignore taps that happen
// while the list is moving or right after it stopped.
let scrolling = false;
let scrollStoppedAt = 0;
const scrollStarted = () => {
  scrolling = true;
};
const scrollStopped = () => {
  scrolling = false;
  scrollStoppedAt = performance.now();
};
const tapIsReal = () =>
  !scrolling && performance.now() - scrollStoppedAt > 200 && !swipedRecently();

function NoMatch({
  query,
  elsewhere,
  tab,
}: {
  readonly query: string;
  readonly elsewhere: number;
  readonly tab: string;
}) {
  return (
    <EmptyState
      icon={Search}
      title={`Nothing here matches “${query.trim()}”`}
      body={
        elsewhere
          ? `${elsewhere} in ${tab}. Swipe or tap the tab to see it.`
          : "Tap + to search for it and add it."
      }
    />
  );
}

export function WatchlistScreen() {
  const colors = useColors();
  const DELETE: SwipeAction = { label: "Delete", icon: Trash2, color: colors.danger };
  const WATCHED: SwipeAction = { label: "Watched", icon: Check, color: colors.ok };
  const UNWATCH: SwipeAction = { label: "To watch", icon: RotateCcw, color: colors.accent };
  const navigation = useNavigation<NativeStackNavigationProp<WatchlistParamList>>();
  const list = useAtomValue(listAtom);
  const [settings, setSettings] = useAtom(settingsAtom);
  const [segment, setSegment] = useAtom(segmentAtom);
  const actions = useWatchlistActions();
  const insets = useSafeAreaInsets();
  useAtomMount(refreshStaleAtom);

  const todo = list.filter((x) => !x.watched).length;
  const [query, setQuery] = useState("");
  const wide = useWide();
  // Reordering categories: long-press one, drag the ☰ handles, tap Done.
  const [sorting, setSorting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const startSorting = () => {
    setSorting(true);
    haptic("medium");
  };
  const saveOrder = (moved: ReadonlyArray<string>) => {
    setDragging(false);
    setSettings({ ...settings, catOrder: List.reorderCategories(settings.catOrder, moved) });
  };
  const shown = (seg: Segment) =>
    List.visible(list, seg, settings.sort).filter((x) => List.matches(x, query));
  const [openSeries, setOpenSeries] = useState<ReadonlySet<string>>(new Set());
  const toggleSeries = (id: string) =>
    setOpenSeries((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  // The page swipe: the pages follow the finger, then settle on whichever page you let go nearer.
  const [pagerWidth, setPagerWidth] = useState(0);
  const page = useSharedValue(pageIndex(segment));
  const pull = useSharedValue(0);
  const goTo = (s: Segment) => {
    setSegment(s);
    page.set(withTiming(pageIndex(s), SLIDE));
  };
  // To watch flips on a right-to-left drag, Watched on a left-to-right one, anywhere on the page.
  // Rows move their title the other way, so the two never compete.
  const toward = segment === "todo" ? -1 : 1;
  const other: Segment = segment === "todo" ? "done" : "todo";
  // Worked out here: the gesture callbacks run on the UI thread and can't call plain JS helpers
  // (calling pageIndex() there is what crashed the app).
  const otherIndex = pageIndex(other);
  const pagerPan = usePanGesture({
    activeOffsetX: PAGE_START * toward,
    failOffsetY: [-22, 22],
    onActivate: () => {
      "worklet";
      scheduleOnRN(markSwipe);
    },
    onUpdate: (e) => {
      "worklet";
      // Only toward the other page, never past it.
      pull.set(Math.max(0, Math.min(pagerWidth, e.translationX * toward)) * toward);
    },
    onDeactivate: (e) => {
      "worklet";
      scheduleOnRN(markSwipe);
      const far = Math.abs(pull.get()) > pagerWidth * PAGE_SHARE;
      const flung = e.velocityX * toward > PAGE_FLING && Math.abs(pull.get()) > 16;
      if (!e.canceled && (far || flung)) {
        // Hand the finger's offset over to the page position so nothing jumps.
        page.set(page.get() - pull.get() / Math.max(1, pagerWidth));
        pull.set(0);
        page.set(withTiming(otherIndex, SLIDE));
        scheduleOnRN(setSegment, other);
      } else {
        pull.set(withTiming(0, SLIDE));
      }
    },
  });
  // Which page is showing, in between while dragging; the tab highlight follows it.
  const position = useDerivedValue(() => page.get() - pull.get() / Math.max(1, pagerWidth));
  const pagerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -page.get() * pagerWidth + pull.get() }],
  }));

  // Show where a swiped title went: a badge flies to the tab or to Recently deleted.
  const layer = useRef<HostInstance>(null);
  const tabs = useRef<HostInstance>(null);
  const history = useRef<HostInstance>(null);
  const [flights, setFlights] = useState<ReadonlyArray<Flight>>([]);
  const fly = async (
    from: Rect,
    to: "todo" | "done" | "deleted",
    action: SwipeAction,
    item: SavedTitle,
  ) => {
    const [origin, box] = await Promise.all([
      measure(layer),
      measure(to === "deleted" ? history : tabs),
    ]);
    if (!origin || !box) return;
    // The tab bar has 4px padding around two equal halves; the history button is a circle.
    const half = (box.w - 8) / 2;
    const target =
      to === "deleted"
        ? { x: box.x, y: box.y, w: box.w, h: box.h, radius: box.w / 2 }
        : {
            x: box.x + 4 + pageIndex(to) * half,
            y: box.y + 4,
            w: half,
            h: box.h - 8,
            radius: (box.h - 8) / 2,
          };
    const flight: Flight = {
      id: nextFlight++,
      from: { ...from, x: from.x - origin.x, y: from.y - origin.y },
      target: { ...target, x: target.x - origin.x, y: target.y - origin.y },
      icon: action.icon,
      color: action.color,
      poster: posterUri(item),
      title: item.title,
    };
    setFlights((f) => [...f, flight]);
  };

  // To watch: swipe a row right = it's watched. Watched: swipe a row left = back to To watch.
  const seriesOrRow = (g: ReadonlyArray<SavedTitle>) => {
    if (g.length === 1) return row(g[0]!);
    const name = List.seriesName(g);
    return (
      <SeriesRow
        key={`series:${name}`}
        name={name}
        items={g}
        open={openSeries.has(`series:${name}`)}
        onToggle={() => {
          if (tapIsReal()) toggleSeries(`series:${name}`);
        }}
      >
        {g.map(row)}
      </SeriesRow>
    );
  };
  const groups = (
    seg: Segment,
  ): Array<{
    id: string;
    kind: "series" | "category";
    name: string;
    items: ReadonlyArray<SavedTitle>;
  }> =>
    settings.sort === "category"
      ? List.groupCategories(shown(seg), settings.catOrder).map((c) => ({
          id: `category:${c.name}`,
          kind: "category",
          items: c.items,
          name: c.name,
        }))
      : List.groupSeries(shown(seg)).map((g) => ({
          id: g.length > 1 ? `series:${List.seriesName(g)}` : g[0]!.key,
          kind: "series",
          items: g,
          name: "",
        }));
  const sortPage = (seg: Segment) => {
    const cats = List.groupCategories(shown(seg), settings.catOrder);
    const items = new Map(cats.map((c) => [c.name, c.items]));
    const section = (kind: "company" | "genre") => (
      <SortableList
        keys={cats.map((c) => c.name).filter((n) => List.isCompany(n) === (kind === "company"))}
        rowHeight={ROW_HEIGHT[kind]}
        onDragStart={() => setDragging(true)}
        onReorder={saveOrder}
        renderRow={(name, handle) => (
          <SeriesRow
            name={name}
            items={items.get(name) ?? []}
            kind={kind}
            open={false}
            onToggle={() => {}}
            trailing={handle}
          >
            {null}
          </SeriesRow>
        )}
      />
    );
    return (
      <>
        {section("company")}
        {section("genre")}
      </>
    );
  };
  const keyBanner = !settings.tmdbKey ? (
    <Pressable
      onPress={() => navigation.navigate("Settings")}
      className="mx-3 mb-2 flex-row items-center gap-3 rounded-3xl bg-surface-2 px-4 py-3 active:opacity-80"
    >
      <KeyRound size={20} color={colors.accent} />
      <Text className="flex-1 text-[14px] leading-5 text-ink">
        Add a free TMDB key to see where each title streams in your country.
      </Text>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  ) : null;
  const empty = (seg: Segment) =>
    query.trim() && list.length ? (
      <NoMatch
        query={query}
        elsewhere={shown(seg === "todo" ? "done" : "todo").length}
        tab={seg === "todo" ? "Watched" : "To watch"}
      />
    ) : !list.length ? (
      <EmptyState
        icon={Bookmark}
        title="Your watchlist is empty"
        body="Tap the + button to add a movie or show."
      />
    ) : seg === "todo" ? (
      <EmptyState
        icon={Tv}
        title="Everything is watched"
        body="Nice. Add something new with the + button."
      />
    ) : (
      <EmptyState
        icon={Tv}
        title="Nothing watched yet"
        body="Swipe a title right in To watch to mark it watched."
      />
    );
  const row = (item: SavedTitle) => (
    <SwipeRow
      key={item.key}
      right={WATCHED}
      left={UNWATCH}
      only={item.watched ? "left" : "right"}
      onLaunch={(_dir, from) => {
        void fly(from, item.watched ? "todo" : "done", item.watched ? UNWATCH : WATCHED, item);
      }}
      onSwipe={() => actions.toggleWatched(item, true)}
    >
      <TitleRow
        item={item}
        settings={settings}
        onOpen={() => {
          if (tapIsReal()) navigation.navigate("Details", { key: item.key });
        }}
        onDelete={
          item.watched
            ? (from) => {
                void fly(from, "deleted", DELETE, item);
                actions.remove(item);
              }
            : undefined
        }
      />
    </SwipeRow>
  );

  return (
    <Screen>
      <AppBar
        title="Watchlist"
        actions={
          <>
            <IconButton
              icon={BarChart3}
              label="Stats"
              size="sm"
              onPress={() => navigation.navigate("Stats")}
            />
            <View ref={history}>
              <IconButton
                icon={History}
                label="Recently deleted"
                size="sm"
                onPress={() => navigation.navigate("Deleted")}
              />
            </View>
            <IconButton
              icon={Settings2}
              label="Settings"
              size="sm"
              onPress={() => navigation.navigate("Settings")}
            />
          </>
        }
      />
      {list.length ? (
        <View ref={tabs} className="mx-4 mb-2 mt-1">
          <Segmented
            position={position}
            value={segment}
            onChange={goTo}
            options={[
              { value: "todo", label: `To watch · ${todo}` },
              { value: "done", label: `Watched · ${list.length - todo}` },
            ]}
          />
        </View>
      ) : null}
      {sorting ? (
        <View className="mx-4 mb-2 h-12 flex-row items-center gap-3">
          <Text className="flex-1 text-[14px] leading-5 text-muted">
            Hold the lines and drag a category up or down.
          </Text>
          <Button tone="primary" label="Done" onPress={() => setSorting(false)} />
        </View>
      ) : list.length ? (
        <View className="mx-4 mb-2 flex-row items-center gap-2">
          <TextField
            className="flex-1"
            icon={Search}
            value={query}
            onChangeText={setQuery}
            placeholder="Search my list"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {query ? (
            <IconButton icon={X} label="Clear search" size="sm" onPress={() => setQuery("")} />
          ) : null}
        </View>
      ) : null}
      <View
        style={{ flex: 1, overflow: "hidden" }}
        onLayout={(e) => setPagerWidth(e.nativeEvent.layout.width)}
      >
        <GestureDetector gesture={pagerPan}>
          <Animated.View
            style={[
              { flex: 1, flexDirection: "row", width: pagerWidth * PAGES.length },
              pagerStyle,
            ]}
          >
            {pagerWidth
              ? PAGES.map((seg) => (
                  <View key={seg} style={{ width: pagerWidth }}>
                    {sorting ? (
                      <ScrollView
                        scrollEnabled={!dragging}
                        contentContainerStyle={{
                          paddingTop: 4,
                          paddingBottom: insets.bottom + 110,
                        }}
                      >
                        {sortPage(seg)}
                      </ScrollView>
                    ) : wide ? (
                      <PosterGrid
                        header={keyBanner}
                        empty={empty(seg)}
                        sections={
                          settings.sort === "category"
                            ? List.groupCategories(shown(seg), settings.catOrder)
                            : [{ name: "", items: shown(seg) }]
                        }
                        bottom={insets.bottom + 110}
                        onOpen={(item) => navigation.navigate("Details", { key: item.key })}
                        onToggle={(item) => actions.toggleWatched(item, true)}
                        onLongPressSection={startSorting}
                      />
                    ) : (
                      <LegendList
                        onScrollBeginDrag={scrollStarted}
                        onScrollEndDrag={scrollStopped}
                        onMomentumScrollBegin={scrollStarted}
                        onMomentumScrollEnd={scrollStopped}
                        data={groups(seg)}
                        keyExtractor={(g) => g.id}
                        estimatedItemSize={106}
                        contentContainerStyle={{
                          paddingTop: 4,
                          paddingBottom: insets.bottom + 110,
                        }}
                        ListHeaderComponent={keyBanner}
                        ListEmptyComponent={empty(seg)}
                        renderItem={({ item: g }) =>
                          g.kind === "category" ? (
                            <SeriesRow
                              name={g.name}
                              items={g.items}
                              kind={List.isCompany(g.name) ? "company" : "genre"}
                              open={openSeries.has(g.id)}
                              onLongPress={startSorting}
                              onToggle={() => {
                                if (tapIsReal()) toggleSeries(g.id);
                              }}
                            >
                              {List.groupSeries(g.items).map(seriesOrRow)}
                            </SeriesRow>
                          ) : (
                            seriesOrRow(g.items)
                          )
                        }
                      />
                    )}
                  </View>
                ))
              : null}
          </Animated.View>
        </GestureDetector>
      </View>
      <View
        style={{ position: "absolute", left: 20, bottom: insets.bottom + 20 }}
        className="rounded-full shadow-lg"
      >
        <IconButton
          icon={Plus}
          label="Add a movie or show"
          tone="primary"
          size="lg"
          onPress={() => navigation.navigate("Search")}
        />
      </View>
      <View
        ref={layer}
        pointerEvents="none"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      >
        {flights.map((f) => (
          <FlyingBadge
            key={f.id}
            flight={f}
            onDone={() => setFlights((all) => all.filter((x) => x.id !== f.id))}
          />
        ))}
      </View>
    </Screen>
  );
}
