import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { AsyncResult } from "effect/reactivity";
import {
  Check,
  ExternalLink,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Star,
  Trash2,
  type LucideIcon,
} from "lucide-react-native";
import { Alert, Linking, Pressable, ScrollView, Share, View } from "react-native";

import { AppText } from "../../components/ui/AppText";
import { EmptyState } from "../../components/ui/EmptyState";
import { Poster } from "../../components/ui/Poster";
import { DragSheet } from "../../components/ui/DragSheet";
import { makeSnack, snackAtom } from "../../components/ui/Snackbar";
import { cn } from "../../lib/cn";
import { haptic } from "../../lib/haptics";
import { openFresh } from "../../lib/openFresh";
import { useColors, useCorners } from "../../theme";
import { fmtDate, fmtRuntime, isFuture, year } from "../../lib/time";
import type { WatchlistParamList } from "../../navigation-types";
import { israeliLinks } from "./israel";
import type { TitleRef } from "./Catalog";
import { REGIONS, type Availability, type CatalogItem } from "./model";
import {
  addTitleAtom,
  detailsAtom,
  knownItemsAtom,
  listAtom,
  relatedAtom,
  settingsAtom,
  titlePagesAtom,
} from "./state";
import { providerLink, type TitleLookup } from "./streamingLinks";
import { posterUri, TMDB_IMG } from "./TitleRow";
import { useWatchlistActions } from "./useWatchlistActions";
import { Text } from "../../components/ui/Text";

function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: React.ReactNode;
}) {
  return (
    <View className="mt-7">
      <Text className="mb-3 text-[18px] font-bold text-ink">{title}</Text>
      {children}
    </View>
  );
}

/** A round icon with a short word under it, like a player's controls. */
function Action({
  icon: Icon,
  label,
  onPress,
  primary,
  danger,
}: {
  readonly icon: LucideIcon;
  readonly label: string;
  readonly onPress: () => void;
  readonly primary?: boolean;
  readonly danger?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="w-[84px] items-center gap-1.5 active:opacity-70"
    >
      <View
        className={cn(
          "size-14 items-center justify-center rounded-full",
          primary ? "bg-primary" : "bg-white/12",
        )}
      >
        <Icon
          size={24}
          strokeWidth={2.2}
          color={primary ? colors.onPrimary : danger ? colors.danger : colors.ink}
        />
      </View>
      <Text numberOfLines={1} className={cn("text-[12px]", danger ? "text-danger" : "text-ink/85")}>
        {label}
      </Text>
    </Pressable>
  );
}

function ProviderGroup({
  label,
  entries,
  title,
  lookup,
}: {
  readonly label: string;
  readonly entries: Availability["stream"];
  readonly title: string;
  readonly lookup: TitleLookup | undefined;
}) {
  const corners = useCorners();
  if (!entries.length) return null;
  return (
    <View className="mb-4">
      <Text className="mb-2 text-[13px] text-muted">{label}</Text>
      <View className="flex-row flex-wrap gap-4">
        {entries.map(([name, logo]) => {
          const link = providerLink(name, title, lookup?.pages ?? {});
          return (
            <Pressable
              key={name}
              accessibilityRole="link"
              accessibilityLabel={`${link.exact ? "Open" : "Search for"} ${title} on ${name}`}
              onPress={() => openFresh(link.url)}
              onLongPress={() =>
                Alert.alert(
                  link.exact ? `Opens ${title} on ${name}` : `Searches ${name} for ${title}`,
                  [
                    !lookup
                      ? "Still looking for the title page."
                      : lookup.unreachable.length
                        ? `Couldn't reach ${lookup.unreachable.join(" or ")}.`
                        : link.exact
                          ? ""
                          : "No title page found.",
                    link.url,
                  ]
                    .filter(Boolean)
                    .join("\n\n"),
                )
              }
              className="w-[68px] items-center gap-1.5 active:opacity-60"
            >
              {logo ? (
                <Image
                  source={{ uri: `${TMDB_IMG}w154${logo}` }}
                  style={{ width: 52, height: 52, borderRadius: 14 * corners }}
                />
              ) : (
                <View className="size-[52px] items-center justify-center rounded-tile bg-white/12">
                  <Text className="text-[18px] font-bold text-ink">{name.charAt(0)}</Text>
                </View>
              )}
              <Text
                numberOfLines={2}
                className="text-center text-[11.5px] leading-[14px] text-ink/85"
              >
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Searches on Israeli TV services, which TMDB and JustWatch don't list. */
function WatchInIsrael({ item }: { readonly item: CatalogItem }) {
  const colors = useColors();
  const { links, everywhere } = israeliLinks(item);
  return (
    <Section title="Watch in Israel">
      {item.il ? (
        <AppText variant="caption" className="mb-3">
          Israeli title. Israeli TV services aren't in the usual streaming data, so search them
          here.
        </AppText>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {links.map((l) => (
          <Pressable
            key={l.name}
            accessibilityRole="link"
            accessibilityLabel={`Search ${l.name}`}
            onPress={() => void Linking.openURL(l.url)}
            className="h-10 flex-row items-center gap-2 rounded-full bg-white/12 pl-1.5 pr-3.5 active:opacity-70"
          >
            <View
              style={{ backgroundColor: l.color }}
              className="size-7 items-center justify-center overflow-hidden rounded-full"
            >
              <Text className="text-[10.5px] font-extrabold text-white">{l.badge}</Text>
              <Image
                source={{ uri: l.icon }}
                style={{ position: "absolute", top: 0, left: 0, width: 28, height: 28 }}
              />
            </View>
            <Text className="text-[14px] font-semibold text-ink">{l.name}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        accessibilityRole="link"
        onPress={() => void Linking.openURL(everywhere)}
        className="mt-3 flex-row items-center gap-1.5 self-start py-1 active:opacity-60"
      >
        <Text className="text-[14px] font-semibold text-accent">Search everywhere</Text>
        <ExternalLink size={14} color={colors.accent} strokeWidth={2.4} />
      </Pressable>
    </Section>
  );
}

/** Every provider TMDB lists for the title, each a button that opens that service at the title. */
function Providers({
  prov,
  title,
  titleRef,
  regionName,
}: {
  readonly prov: Availability;
  readonly title: string;
  readonly titleRef: TitleRef;
  readonly regionName: string;
}) {
  const result = useAtomValue(titlePagesAtom(titleRef));
  const lookup = AsyncResult.isSuccess(result) ? result.value : undefined;
  const likely = prov.likely ?? [];
  return (
    <>
      <ProviderGroup label="Streaming" entries={prov.stream} title={title} lookup={lookup} />
      <ProviderGroup label="Probably streaming" entries={likely} title={title} lookup={lookup} />
      {likely.length ? (
        <AppText variant="caption" className="mb-2">
          {`"Probably": TMDB doesn't track ${likely.map(([n]) => n).join(", ")} in ${regionName}, but this title streams there in most other countries.`}
        </AppText>
      ) : null}
      <ProviderGroup label="Free" entries={prov.free} title={title} lookup={lookup} />
      <ProviderGroup
        label={
          prov.rent.length && prov.buy.length ? "Rent or buy" : prov.rent.length ? "Rent" : "Buy"
        }
        entries={[...prov.rent, ...prov.buy].filter(
          ([name], i, all) => all.findIndex(([n]) => n === name) === i,
        )}
        title={title}
        lookup={lookup}
      />
    </>
  );
}

/** The title's own poster, blurred and darkened, so each page takes on its colors. */
function Backdrop({ uri }: { readonly uri: string }) {
  const colors = useColors();
  if (!uri) return null;
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <Image
        source={{ uri }}
        blurRadius={14}
        contentFit="cover"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <LinearGradient
        colors={[`${colors.bg}00`, `${colors.bg}61`, `${colors.bg}99`]}
        locations={[0, 0.4, 1]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />
    </View>
  );
}

/** Related titles TMDB recommends for this one; tap one to open its page. */
function MoreLikeThis({ itemKey }: { readonly itemKey: string }) {
  const navigation = useNavigation<NativeStackNavigationProp<WatchlistParamList>>();
  const related = useAtomValue(relatedAtom(itemKey));
  const items = AsyncResult.isSuccess(related) ? related.value : [];
  if (!items.length) return null;
  return (
    <Section title="More like this">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5">
        <View className="flex-row gap-3 px-5">
          {items.map((x) => (
            <Pressable
              key={x.key}
              accessibilityRole="button"
              accessibilityLabel={x.title}
              onPress={() => navigation.push("Details", { key: x.key })}
              className="w-[96px] active:opacity-80"
            >
              <Poster uri={posterUri(x, true)} title={x.title} size="tile" />
              <Text numberOfLines={2} className="mt-1.5 text-[12.5px] leading-4 text-ink">
                {x.title}
              </Text>
              <Text numberOfLines={1} className="text-[11.5px] text-muted">
                {[year(x.date), x.type === "movie" ? "Movie" : "Show"].filter(Boolean).join(" · ")}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Section>
  );
}

export function DetailsSheet() {
  const colors = useColors();
  const navigation = useNavigation();
  const { key } = useRoute<RouteProp<WatchlistParamList, "Details">>().params;
  const details = useAtomValue(detailsAtom(key));
  const base = useAtomValue(knownItemsAtom).get(key);
  const saved = useAtomValue(listAtom).find((x) => x.key === key);
  const settings = useAtomValue(settingsAtom);
  const add = useAtomSet(addTitleAtom);
  const setSnack = useAtomSet(snackAtom);
  const actions = useWatchlistActions();

  const loaded = AsyncResult.isSuccess(details) ? details.value : undefined;
  const it: CatalogItem | undefined = saved ?? loaded ?? base;
  if (!it) {
    return (
      <DragSheet>
        <EmptyState
          icon={Star}
          title="Not found"
          body="This title isn't in your list or the latest search."
        />
      </DragSheet>
    );
  }

  const trailer =
    it.trailerUrl || (it.trailer ? `https://www.youtube.com/watch?v=${it.trailer}` : "");
  const facts: Array<readonly [string, string]> = [
    ["Released", it.date ? `${fmtDate(it.date)}${isFuture(it.date) ? " (upcoming)" : ""}` : "TBA"],
  ];
  if (it.type === "movie") {
    if (it.runtime) facts.push(["Runtime", `${fmtRuntime(it.runtime)} (${it.runtime} min)`]);
  } else {
    if (it.seasons) facts.push(["Seasons", `${it.seasons} · ${it.episodes ?? 0} episodes`]);
    if (it.runtime) facts.push(["Episode length", `${it.runtime} min`]);
    if (it.next) facts.push(["Next episode", fmtDate(it.next)]);
  }
  if (it.status) facts.push(["Status", it.status]);
  if (it.rating)
    facts.push([it.src === "tmdb" ? "TMDB rating" : "Rating", `★ ${it.rating.toFixed(1)} / 10`]);

  const prov = it.prov && it.prov.region === settings.region ? it.prov : undefined;
  const justWatch = `https://www.justwatch.com/${settings.region.toLowerCase()}/search?q=${encodeURIComponent(it.title)}`;
  const shareUrl = it.url || `https://www.themoviedb.org/${it.type}/${it.id}`;

  return (
    <DragSheet backdrop={<Backdrop uri={posterUri(it, true)} />}>
      <View className="items-center pt-1">
        <View className="shadow-2xl">
          <Poster uri={posterUri(it, true)} title={it.title} size="hero" />
        </View>
        <Text className="mt-4 text-center text-[28px] font-bold leading-[34px] tracking-tight text-ink">
          {it.title}
        </Text>
        <Text className="mt-1.5 text-center text-[14px] text-ink/75">
          {[
            year(it.date) || "TBA",
            it.type === "movie" ? "Movie" : "TV show",
            it.type === "movie"
              ? fmtRuntime(it.runtime)
              : it.seasons
                ? `${it.seasons} season${it.seasons > 1 ? "s" : ""}`
                : "",
            it.rating ? `★ ${it.rating.toFixed(1)}` : "",
          ]
            .filter(Boolean)
            .join("  ·  ")}
        </Text>
        {it.genres.length ? (
          <Text className="mt-1 text-center text-[13px] text-muted">
            {it.genres.slice(0, 3).join(" · ")}
          </Text>
        ) : null}
        {it.tagline ? (
          <Text className="mt-3 px-4 text-center text-[15px] italic leading-5 text-ink/80">
            “{it.tagline}”
          </Text>
        ) : null}
      </View>

      <View className="mt-6 flex-row justify-center gap-2">
        {saved ? (
          <Action
            primary
            icon={saved.watched ? RotateCcw : Check}
            label={saved.watched ? "Unwatch" : "Mark watched"}
            onPress={() => actions.toggleWatched(saved, false)}
          />
        ) : (
          <Action
            primary
            icon={Plus}
            label="Add"
            onPress={() => {
              add(it);
              haptic("success");
              setSnack(
                makeSnack({ kind: "info", title: it.title, message: "Added to your watchlist" }),
              );
            }}
          />
        )}
        {trailer ? (
          <Action icon={Play} label="Trailer" onPress={() => void Linking.openURL(trailer)} />
        ) : null}
        <Action
          icon={Share2}
          label="Share"
          onPress={() =>
            void Share.share({
              message: `${it.title}${it.date ? ` (${year(it.date)})` : ""} ${shareUrl}`,
            })
          }
        />
        {saved ? (
          <Action
            danger
            icon={Trash2}
            label="Delete"
            onPress={() => {
              navigation.goBack();
              actions.remove(saved);
            }}
          />
        ) : null}
      </View>

      {it.il ? <WatchInIsrael item={it} /> : null}

      <Section
        title={
          prov
            ? `Where to watch in ${REGIONS[settings.region] ?? settings.region}`
            : "Where to watch"
        }
      >
        {prov ? (
          prov.stream.length ||
          prov.free.length ||
          prov.rent.length ||
          prov.buy.length ||
          prov.likely?.length ? (
            <Providers
              prov={prov}
              title={it.title}
              titleRef={{
                type: it.type,
                tmdbId: it.src === "tmdb" ? it.id : (it.tmdbId ?? 0),
                title: it.title,
                region: settings.region,
              }}
              regionName={REGIONS[settings.region] ?? settings.region}
            />
          ) : (
            <AppText variant="caption">
              {it.il
                ? "TMDB lists no services for it here. Try the Israeli services above."
                : "Not available to stream, rent or buy here right now."}
            </AppText>
          )
        ) : it.channel ? (
          <AppText variant="body" className="mb-2">
            Original network: {it.channel}
          </AppText>
        ) : null}
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(prov?.link || justWatch)}
          className="mt-1 flex-row items-center gap-1.5 self-start py-1 active:opacity-60"
        >
          <Text className="text-[14px] font-semibold text-accent">More options on JustWatch</Text>
          <ExternalLink size={14} color={colors.accent} strokeWidth={2.4} />
        </Pressable>
      </Section>

      {it.overview ? (
        <Section title="Story">
          <Text className="text-[15.5px] leading-6 text-ink/90">{it.overview}</Text>
        </Section>
      ) : null}

      <Section title="Details">
        <View className="gap-3">
          {facts.map(([k, v]) => (
            <View key={k}>
              <Text className="text-[12.5px] text-muted">{k}</Text>
              <Text className="text-[15px] text-ink">{v}</Text>
            </View>
          ))}
        </View>
      </Section>

      <MoreLikeThis itemKey={it.key} />

      <AppText variant="caption" className="mt-6 text-[11px] leading-4">
        Movie data: Apple iTunes Search. TV data: TVmaze (CC BY-SA). With a key: this product uses
        the TMDB API but is not endorsed or certified by TMDB. Streaming availability by JustWatch.
      </AppText>
    </DragSheet>
  );
}
