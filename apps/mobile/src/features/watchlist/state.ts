import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Atom } from "effect/reactivity";

import { runtime } from "../../lib/runtime";
import * as Catalog from "./Catalog";
import * as Gist from "./Gist";
import * as List from "./list";
import * as Sync from "./sync";
import { DeletedTitle, SavedTitle, Settings, SyncConfig, type CatalogItem } from "./model";

export const listAtom = Atom.kvs({
  runtime,
  key: "watchlist.list",
  schema: Schema.Array(SavedTitle),
  defaultValue: () => [],
}).pipe(Atom.keepAlive);

export const deletedAtom = Atom.kvs({
  runtime,
  key: "watchlist.deleted",
  schema: Schema.Array(DeletedTitle),
  defaultValue: () => [],
}).pipe(Atom.keepAlive);

export const settingsAtom = Atom.kvs({
  runtime,
  key: "watchlist.settings",
  schema: Settings,
  defaultValue: () => Schema.decodeSync(Settings)({}),
}).pipe(Atom.keepAlive);

export const segmentAtom = Atom.make<"todo" | "done">("todo").pipe(Atom.keepAlive);

// Not kept alive: closing the search sheet drops the text and results, so it opens fresh.
export const queryAtom = Atom.make("");

const debouncedQueryAtom = Atom.debounce(queryAtom, "400 millis");

export const searchAtom = runtime.atom((get) =>
  Effect.gen(function* () {
    const catalog = yield* Catalog.Catalog;
    return yield* catalog.search(get(debouncedQueryAtom), get(settingsAtom));
  }),
);

/** Titles seen in suggestions and "more like this", so their details can open. */
export const seenItemsAtom = Atom.make<ReadonlyMap<string, CatalogItem>>(new Map()).pipe(
  Atom.keepAlive,
);

const remember = (get: Atom.AtomContext, items: ReadonlyArray<CatalogItem>) => {
  const seen = new Map(get.once(seenItemsAtom));
  for (const item of items) if (!seen.has(item.key)) seen.set(item.key, item);
  get.set(seenItemsAtom, seen);
};

/** "More like this" for one title, without titles already saved. */
export const relatedAtom = Atom.family((key: string) =>
  runtime.atom((get) =>
    Effect.gen(function* () {
      const base = get.once(knownItemsAtom).get(key);
      if (!base) return [];
      const catalog = yield* Catalog.Catalog;
      const items = yield* catalog
        .recommendations(base, get(settingsAtom))
        .pipe(Effect.orElseSucceed(() => []));
      remember(get, items);
      return items.slice(0, 15);
    }),
  ),
);

/** Suggestions for the search sheet before anything is typed, based on both tabs. */
export const suggestionsAtom = runtime.atom((get) =>
  Effect.gen(function* () {
    const settings = get(settingsAtom);
    const list = get.once(listAtom);
    const seeds = List.suggestionSeeds(list);
    if (!settings.tmdbKey || !seeds.length) return [];
    const catalog = yield* Catalog.Catalog;
    const lists = yield* Effect.forEach(
      seeds,
      (seed) => catalog.recommendations(seed, settings).pipe(Effect.orElseSucceed(() => [])),
      { concurrency: 3 },
    );
    const items = List.rankSuggestions(lists, new Set(list.map((x) => x.key)));
    remember(get, items);
    return items;
  }),
);

/** Search results and saved titles by key, so details can open either. */
export const knownItemsAtom = Atom.make((get): ReadonlyMap<string, CatalogItem> => {
  const known = new Map<string, CatalogItem>(get(seenItemsAtom));
  const search = get(searchAtom);
  if (search._tag === "Success") for (const item of search.value.items) known.set(item.key, item);
  for (const item of get(listAtom)) known.set(item.key, item);
  return known;
});

export const detailsAtom = Atom.family((key: string) =>
  runtime.atom((get) =>
    Effect.gen(function* () {
      const base = get.once(knownItemsAtom).get(key);
      if (!base) return undefined;
      const catalog = yield* Catalog.Catalog;
      const full = yield* catalog
        .details(base, get(settingsAtom))
        .pipe(Effect.orElseSucceed(() => ({})));
      const merged = { ...base, ...full };
      if (get.once(listAtom).some((x) => x.key === key)) {
        get.set(listAtom, List.patch(get.once(listAtom), key, full));
      }
      return merged;
    }),
  ),
);

/** The title's own Netflix, Disney+ and HBO Max pages; empty until (or unless) Wikidata answers. */
export const titlePagesAtom = Atom.family((title: Catalog.TitleRef) =>
  runtime.atom(
    Effect.gen(function* () {
      const catalog = yield* Catalog.Catalog;
      return yield* catalog.titlePages(title);
    }),
  ),
);

export const addTitleAtom = runtime.fn(
  Effect.fnUntraced(function* (item: CatalogItem, get: Atom.FnContext) {
    const now = yield* Clock.currentTimeMillis;
    get.set(listAtom, List.add(get(listAtom), item, now));
    const catalog = yield* Catalog.Catalog;
    const full = yield* catalog
      .details(item, get(settingsAtom))
      .pipe(Effect.orElseSucceed(() => ({})));
    get.set(listAtom, List.patch(get(listAtom), item.key, full));
  }),
);

export const checkTmdbKeyAtom = runtime.fn(
  Effect.fnUntraced(function* (key: string, get: Atom.FnContext) {
    if (key) {
      const catalog = yield* Catalog.Catalog;
      yield* catalog.checkTmdbKey(key);
    }
    get.set(settingsAtom, { ...get(settingsAtom), tmdbKey: key });
  }),
);

const WEEK = 7 * 864e5;

/** Mounted by the watchlist screen: refreshes runtime, seasons and streaming info for stale titles. */
export const refreshStaleAtom = runtime.atom((get) =>
  Effect.gen(function* () {
    const settings = get(settingsAtom);
    const now = yield* Clock.currentTimeMillis;
    const catalog = yield* Catalog.Catalog;
    const stale = get
      .once(listAtom)
      .filter((x) => {
        const old = !x.refreshed || now - x.refreshed > WEEK;
        if (x.src !== "tmdb") {
          // `il === undefined`: saved before Israeli titles were detected.
          if (!settings.tmdbKey) return x.src === "tvmaze" && (old || x.il === undefined);
          // Not matched to TMDB yet, or its where-to-watch is missing, stale or for another country.
          return (
            x.tmdbId === undefined ||
            (x.src === "tvmaze" && (old || x.il === undefined)) ||
            (x.tmdbId > 0 &&
              (old ||
                !x.prov ||
                x.prov.region !== settings.region ||
                x.prov.likely === undefined ||
                x.il === undefined ||
                x.studios === undefined))
          );
        }
        return (
          !!settings.tmdbKey &&
          (!x.prov ||
            x.prov.region !== settings.region ||
            !x.refreshed ||
            now - x.refreshed > WEEK ||
            x.prov.likely === undefined ||
            x.il === undefined ||
            x.studios === undefined ||
            (x.type === "movie" && x.coll === undefined))
        );
      })
      .slice(0, 12);
    for (const item of stale) {
      const full = yield* catalog.details(item, settings).pipe(Effect.orElseSucceed(() => ({})));
      get.set(listAtom, List.patch(get.once(listAtom), item.key, full));
    }
    return stale.length;
  }),
);

/** The GitHub key and gist that keep this device's list in step with your others. */
export const syncConfigAtom = Atom.kvs({
  runtime,
  key: "watchlist.sync",
  schema: SyncConfig,
  defaultValue: () => Schema.decodeSync(SyncConfig)({}),
}).pipe(Atom.keepAlive);

/** Finds (or makes) the private gist for this key, then syncs. */
export const connectSyncAtom = runtime.fn(
  Effect.fnUntraced(function* (token: string, get: Atom.FnContext) {
    const gist = yield* Gist.GistSync;
    const gistId = yield* gist.connect(token);
    get.set(syncConfigAtom, { token, gistId, last: 0 });
    yield* syncNow(get);
  }),
);

/** Pulls the other devices' changes and pushes this one's. Does nothing until a key is set. */
export const syncAtom = runtime.fn(
  Effect.fnUntraced(function* (_: void, get: Atom.FnContext) {
    yield* syncNow(get);
  }),
);

const syncNow = Effect.fnUntraced(function* (get: Atom.FnContext) {
  const config = get(syncConfigAtom);
  if (!config.token || !config.gistId) return;
  const gist = yield* Gist.GistSync;
  const now = yield* Clock.currentTimeMillis;
  const remote = yield* gist.read(config.token, config.gistId);
  // Read again after the request: changes made while it was out must not be lost.
  const local = get(listAtom);
  const merged = Sync.merge(local, get(deletedAtom), remote, now);
  if (JSON.stringify(merged.file) !== JSON.stringify(remote)) {
    yield* gist.write(config.token, config.gistId, merged.file);
  }
  if (JSON.stringify(merged.list) !== JSON.stringify(local)) get.set(listAtom, merged.list);
  get.set(syncConfigAtom, { ...config, last: now });
});
