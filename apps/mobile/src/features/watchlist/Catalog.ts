import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import { HttpBody, HttpClient, HttpClientResponse } from "effect/http";
import { Platform } from "react-native";

import type { Availability, CatalogItem, MediaType, Settings } from "./model";
import { tmdbHebrewTitle, tmdbIsraeli, tvmazeIsraeli } from "./israel";
import { likelyProviders } from "./likelyProviders";
import {
  pagesFromOffers,
  titlePagesFrom,
  type TitleLookup,
  type TitlePages,
} from "./streamingLinks";

const opt = <S extends Schema.Constraint>(schema: S) => Schema.optional(Schema.NullOr(schema));

const TmdbOrigin = {
  original_language: opt(Schema.String),
  original_title: opt(Schema.String),
  original_name: opt(Schema.String),
  origin_country: opt(Schema.Array(Schema.String)),
};

export class TmdbKeyRejectedError extends Schema.TaggedError<TmdbKeyRejectedError>()(
  "TmdbKeyRejectedError",
  {},
) {
  override get message(): string {
    return "TMDB rejected the API key.";
  }
}

export class CatalogRequestError extends Schema.TaggedError<CatalogRequestError>()(
  "CatalogRequestError",
  {
    source: Schema.Literals(["tmdb", "itunes", "tvmaze", "wikidata", "justwatch"]),
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `Could not reach ${this.source}.`;
  }
}

export interface SearchResult {
  readonly items: ReadonlyArray<CatalogItem>;
  /** Set when one of the free sources failed and results are partial. */
  readonly note: string;
}

const TmdbListItem = Schema.Struct({
  id: Schema.Number,
  media_type: opt(Schema.String),
  title: opt(Schema.String),
  name: opt(Schema.String),
  release_date: opt(Schema.String),
  first_air_date: opt(Schema.String),
  poster_path: opt(Schema.String),
  vote_average: opt(Schema.Number),
  overview: opt(Schema.String),
  ...TmdbOrigin,
});
const TmdbList = Schema.Struct({ results: Schema.Array(TmdbListItem) });

const TmdbProvider = Schema.Struct({ provider_name: Schema.String, logo_path: opt(Schema.String) });
const TmdbRegion = Schema.Struct({
  link: opt(Schema.String),
  flatrate: opt(Schema.Array(TmdbProvider)),
  free: opt(Schema.Array(TmdbProvider)),
  ads: opt(Schema.Array(TmdbProvider)),
  rent: opt(Schema.Array(TmdbProvider)),
  buy: opt(Schema.Array(TmdbProvider)),
});
const TmdbDetails = Schema.Struct({
  id: Schema.Number,
  title: opt(Schema.String),
  name: opt(Schema.String),
  release_date: opt(Schema.String),
  first_air_date: opt(Schema.String),
  poster_path: opt(Schema.String),
  vote_average: opt(Schema.Number),
  overview: opt(Schema.String),
  tagline: opt(Schema.String),
  status: opt(Schema.String),
  ...TmdbOrigin,
  production_countries: opt(Schema.Array(Schema.Struct({ iso_3166_1: Schema.String }))),
  production_companies: opt(Schema.Array(Schema.Struct({ name: Schema.String }))),
  runtime: opt(Schema.Number),
  episode_run_time: opt(Schema.Array(Schema.Number)),
  number_of_seasons: opt(Schema.Number),
  number_of_episodes: opt(Schema.Number),
  next_episode_to_air: opt(Schema.Struct({ air_date: opt(Schema.String) })),
  last_episode_to_air: opt(Schema.Struct({ runtime: opt(Schema.Number) })),
  genres: opt(Schema.Array(Schema.Struct({ name: Schema.String }))),
  belongs_to_collection: opt(Schema.Struct({ id: Schema.Number, name: opt(Schema.String) })),
  videos: opt(
    Schema.Struct({
      results: Schema.Array(
        Schema.Struct({
          key: Schema.String,
          site: Schema.String,
          type: Schema.String,
          official: opt(Schema.Boolean),
        }),
      ),
    }),
  ),
  "watch/providers": opt(Schema.Struct({ results: Schema.Record(Schema.String, TmdbRegion) })),
});

const ItunesResult = Schema.Struct({
  trackId: opt(Schema.Number),
  trackName: opt(Schema.String),
  kind: opt(Schema.String),
  releaseDate: opt(Schema.String),
  artworkUrl100: opt(Schema.String),
  longDescription: opt(Schema.String),
  shortDescription: opt(Schema.String),
  primaryGenreName: opt(Schema.String),
  trackTimeMillis: opt(Schema.Number),
  trackViewUrl: opt(Schema.String),
  previewUrl: opt(Schema.String),
});
const ItunesSearch = Schema.Struct({ results: Schema.Array(ItunesResult) });

const TvmazeShow = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
  premiered: opt(Schema.String),
  image: opt(Schema.Struct({ medium: opt(Schema.String), original: opt(Schema.String) })),
  rating: opt(Schema.Struct({ average: opt(Schema.Number) })),
  summary: opt(Schema.String),
  genres: opt(Schema.Array(Schema.String)),
  status: opt(Schema.String),
  averageRuntime: opt(Schema.Number),
  runtime: opt(Schema.Number),
  url: opt(Schema.String),
  language: opt(Schema.String),
  webChannel: opt(
    Schema.Struct({ name: Schema.String, country: opt(Schema.Struct({ code: Schema.String })) }),
  ),
  network: opt(
    Schema.Struct({ name: Schema.String, country: opt(Schema.Struct({ code: Schema.String })) }),
  ),
  _embedded: opt(
    Schema.Struct({
      episodes: Schema.Array(
        Schema.Struct({ season: opt(Schema.Number), airdate: opt(Schema.String) }),
      ),
    }),
  ),
});
const TvmazeSearch = Schema.Array(Schema.Struct({ show: TvmazeShow }));

const JustWatchSearch = Schema.Struct({
  data: Schema.Struct({
    popularTitles: Schema.Struct({
      edges: Schema.Array(
        Schema.Struct({
          node: Schema.Struct({
            content: opt(
              Schema.Struct({ externalIds: opt(Schema.Struct({ tmdbId: opt(Schema.String) })) }),
            ),
            offers: opt(
              Schema.Array(
                Schema.Struct({
                  standardWebURL: opt(Schema.String),
                  deeplink: opt(Schema.String),
                  package: Schema.Struct({ clearName: Schema.String }),
                }),
              ),
            ),
          }),
        }),
      ),
    }),
  }),
});

// The query JustWatch's own site sends, cut down to what's needed here.
const justWatchSearch = (
  appLinks: boolean,
) => `query GetSearchTitles($searchTitlesFilter: TitleFilter!, $country: Country!, $language: Language!, $first: Int!, $filter: OfferFilter!) {
  popularTitles(country: $country, filter: $searchTitlesFilter, first: $first, sortBy: POPULAR, sortRandomSeed: 0) {
    edges { node { ... on MovieOrShowOrSeasonOrEpisode {
      content(country: $country, language: $language) { ... on MovieOrShowOrSeasonContent { externalIds { tmdbId } } }
      offers(country: $country, platform: WEB, filter: $filter) { standardWebURL ${appLinks ? "deeplink: deeplinkURL(platform: ANDROID_TV)" : ""} package { clearName } }
    } } }
  }
}`;

const SparqlRows = Schema.Struct({
  results: Schema.Struct({
    bindings: Schema.Array(Schema.Record(Schema.String, Schema.Struct({ value: Schema.String }))),
  }),
});

const https = (url: string | null | undefined) => (url ?? "").replace(/^http:/, "https:");
const stripHtml = (html: string | null | undefined) =>
  (html ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();

const fromTmdbListItem = (r: typeof TmdbListItem.Type, type: MediaType): CatalogItem => ({
  src: "tmdb",
  key: `${type}-${r.id}`,
  id: r.id,
  type,
  title: r.title ?? r.name ?? "",
  date: r.release_date ?? r.first_air_date ?? "",
  poster: r.poster_path ?? "",
  rating: r.vote_average ?? 0,
  overview: r.overview ?? "",
  genres: [],
  runtime: 0,
  il: tmdbIsraeli(r),
  orig: tmdbHebrewTitle(r),
});

const TmdbRegionProviders = Schema.Struct({
  results: Schema.Array(Schema.Struct({ provider_name: Schema.String })),
});

const simplify = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * Same name first (search ranks "Hamilton: History Has Its Eyes On You" above "Hamilton"), and
 * among same-name titles the one from the same year (The Lion King 2019, not 1994).
 */
const bestMatch = (
  title: string,
  year: string,
  results: ReadonlyArray<typeof TmdbListItem.Type>,
) => {
  const want = simplify(title);
  const same = results.filter((r) => simplify(r.title ?? r.name ?? "") === want);
  const released = (r: typeof TmdbListItem.Type) =>
    (r.release_date ?? r.first_air_date ?? "").slice(0, 4);
  return (
    same.find((r) => year && released(r) === year) ??
    same[0] ??
    results.find((r) => simplify(r.title ?? r.name ?? "").startsWith(want)) ??
    results[0]
  );
};

const availability = (
  d: typeof TmdbDetails.Type,
  region: string,
  tracked: ReadonlySet<string> | undefined,
): Availability => {
  const v = d["watch/providers"]?.results[region];
  const list = (a: ReadonlyArray<typeof TmdbProvider.Type> | null | undefined) =>
    (a ?? []).map((p) => [p.provider_name, p.logo_path ?? ""] as const);
  return {
    region,
    link: v?.link ?? "",
    stream: list(v?.flatrate),
    free: [...list(v?.free), ...list(v?.ads)],
    rent: list(v?.rent),
    buy: list(v?.buy),
    likely: tracked ? likelyProviders(d["watch/providers"]?.results ?? {}, region, tracked) : [],
  };
};

const fromTmdbDetails = (
  d: typeof TmdbDetails.Type,
  type: MediaType,
  region: string,
  now: number,
  tracked: ReadonlySet<string> | undefined,
): Partial<CatalogItem> => {
  const vids = (d.videos?.results ?? []).filter((x) => x.site === "YouTube");
  const trailer =
    vids.find((x) => x.type === "Trailer" && x.official) ??
    vids.find((x) => x.type === "Trailer") ??
    vids.find((x) => x.type === "Teaser");
  const base = {
    title: d.title ?? d.name ?? "",
    date: d.release_date ?? d.first_air_date ?? "",
    poster: d.poster_path ?? "",
    rating: d.vote_average ?? 0,
    overview: d.overview ?? "",
    genres: (d.genres ?? []).map((g) => g.name),
    tagline: d.tagline ?? "",
    trailer: trailer?.key ?? "",
    status: d.status ?? "",
    prov: availability(d, region, tracked),
    refreshed: now,
    il: tmdbIsraeli(d),
    orig: tmdbHebrewTitle(d),
    studios: (d.production_companies ?? []).map((c) => c.name),
  };
  if (type === "movie") {
    const c = d.belongs_to_collection;
    return { ...base, runtime: d.runtime ?? 0, coll: c ? { id: c.id, name: c.name ?? "" } : null };
  }
  return {
    ...base,
    runtime: d.episode_run_time?.[0] ?? d.last_episode_to_air?.runtime ?? 0,
    seasons: d.number_of_seasons ?? 0,
    episodes: d.number_of_episodes ?? 0,
    next: d.next_episode_to_air?.air_date ?? "",
  };
};

const fromItunes = (r: typeof ItunesResult.Type): CatalogItem => ({
  src: "itunes",
  key: `movie-i${r.trackId ?? 0}`,
  id: r.trackId ?? 0,
  type: "movie",
  title: r.trackName ?? "",
  date: (r.releaseDate ?? "").slice(0, 10),
  poster: https(r.artworkUrl100).replace(/\d+x\d+bb/, "300x450bb"),
  rating: 0,
  overview: r.longDescription ?? r.shortDescription ?? "",
  genres: r.primaryGenreName ? [r.primaryGenreName] : [],
  runtime: r.trackTimeMillis ? Math.round(r.trackTimeMillis / 60000) : 0,
  url: https(r.trackViewUrl),
  trailerUrl: https(r.previewUrl),
});

const fromTvmaze = (d: typeof TvmazeShow.Type, today: string, now: number): CatalogItem => {
  const eps = d._embedded?.episodes ?? [];
  const upcoming = eps
    .map((e) => e.airdate ?? "")
    .filter((a) => a >= today)
    .sort()[0];
  return {
    src: "tvmaze",
    key: `tv-m${d.id}`,
    id: d.id,
    type: "tv",
    title: d.name,
    date: d.premiered ?? "",
    poster: https(d.image?.medium),
    posterBig: https(d.image?.original),
    rating: d.rating?.average ?? 0,
    overview: stripHtml(d.summary),
    genres: d.genres ?? [],
    status: d.status ?? "",
    runtime: d.averageRuntime ?? d.runtime ?? 0,
    channel: d.webChannel?.name ?? d.network?.name ?? "",
    url: https(d.url) || `https://www.tvmaze.com/shows/${d.id}`,
    il: tvmazeIsraeli(d),
    ...(eps.length
      ? {
          seasons: eps.reduce((m, e) => Math.max(m, e.season ?? 0), 0),
          episodes: eps.length,
          next: upcoming ?? "",
          refreshed: now,
        }
      : {}),
  };
};

const interleave = <A>(a: ReadonlyArray<A>, b: ReadonlyArray<A>): Array<A> => {
  const out: Array<A> = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i];
    const y = b[i];
    if (x !== undefined) out.push(x);
    if (y !== undefined) out.push(y);
  }
  return out;
};

export interface TitleRef {
  readonly type: MediaType;
  readonly tmdbId: number;
  readonly title: string;
  readonly region: string;
}

export class Catalog extends Context.Service<
  Catalog,
  {
    readonly search: (
      query: string,
      settings: Settings,
    ) => Effect.Effect<SearchResult, TmdbKeyRejectedError | CatalogRequestError>;
    readonly details: (
      item: CatalogItem,
      settings: Settings,
    ) => Effect.Effect<Partial<CatalogItem>, TmdbKeyRejectedError | CatalogRequestError>;
    readonly checkTmdbKey: (
      key: string,
    ) => Effect.Effect<void, TmdbKeyRejectedError | CatalogRequestError>;
    /** Titles TMDB recommends for one title ("more like this"). Empty without a TMDB key. */
    readonly recommendations: (
      item: CatalogItem,
      settings: Settings,
    ) => Effect.Effect<ReadonlyArray<CatalogItem>, TmdbKeyRejectedError | CatalogRequestError>;
    /** The title's own pages on Netflix, Disney+ and HBO Max, from Wikidata and JustWatch. */
    readonly titlePages: (title: TitleRef) => Effect.Effect<TitleLookup>;
  }
>()("mobile/features/watchlist/Catalog") {}

// Public APIs (TVmaze, iTunes) reject the CORS preflight that trace headers trigger on web.
const noTraceHeaders = <A, E, R>(self: Effect.Effect<A, E, R>) =>
  Effect.provideService(self, HttpClient.TracerPropagationEnabled, false);

const make = Effect.gen(function* () {
  const client = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk);

  const tmdbGet = <S extends Schema.Constraint>(
    path: string,
    params: Record<string, string>,
    key: string,
    schema: S,
  ) => {
    const bearer = key.startsWith("eyJ");
    return client
      .get(`https://api.themoviedb.org/3${path}`, {
        urlParams: bearer ? params : { ...params, api_key: key },
        headers: bearer ? { Authorization: `Bearer ${key}` } : {},
      })
      .pipe(
        Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
        noTraceHeaders,
        Effect.catchTags({
          HttpClientError: (cause) =>
            cause.response?.status === 401
              ? Effect.fail(new TmdbKeyRejectedError())
              : Effect.fail(new CatalogRequestError({ source: "tmdb", cause })),
          SchemaError: (cause) => Effect.fail(new CatalogRequestError({ source: "tmdb", cause })),
        }),
      );
  };

  const freeGet = <S extends Schema.Constraint>(
    source: "itunes" | "tvmaze" | "wikidata",
    url: string,
    schema: S,
    headers: Record<string, string> = {},
  ) =>
    client.get(url, { headers }).pipe(
      Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
      noTraceHeaders,
      Effect.mapError((cause) => new CatalogRequestError({ source, cause })),
    );

  const searchTmdb = Effect.fn("Catalog.searchTmdb")(function* (query: string, settings: Settings) {
    const data = query
      ? yield* tmdbGet(
          "/search/multi",
          { query, include_adult: "false", language: settings.lang },
          settings.tmdbKey,
          TmdbList,
        )
      : yield* tmdbGet(
          "/trending/all/week",
          { language: settings.lang },
          settings.tmdbKey,
          TmdbList,
        );
    const items = data.results.flatMap((r) =>
      r.media_type === "movie" || r.media_type === "tv" ? [fromTmdbListItem(r, r.media_type)] : [],
    );
    return { items: items.filter((x) => x.title), note: "" };
  });

  const searchFree = Effect.fn("Catalog.searchFree")(function* (query: string) {
    if (query.length < 2) return { items: [], note: "" };
    const now = yield* Clock.currentTimeMillis;
    const today = DateTime.formatIsoDateUtc(DateTime.makeUnsafe(now));
    const q = encodeURIComponent(query);
    const [movies, shows] = yield* Effect.all(
      [
        Effect.result(
          freeGet(
            "itunes",
            `https://itunes.apple.com/search?term=${q}&media=movie&entity=movie&limit=15&country=US`,
            ItunesSearch,
          ),
        ),
        Effect.result(
          freeGet("tvmaze", `https://api.tvmaze.com/search/shows?q=${q}`, TvmazeSearch),
        ),
      ],
      { concurrency: 2 },
    );
    if (movies._tag === "Failure" && shows._tag === "Failure") return yield* movies.failure;
    const movieItems =
      movies._tag === "Success"
        ? movies.success.results
            .filter((r) => r.trackId && (!r.kind || r.kind === "feature-movie"))
            .map(fromItunes)
        : [];
    const showItems =
      shows._tag === "Success"
        ? shows.success.slice(0, 10).map((x) => fromTvmaze(x.show, today, now))
        : [];
    const note =
      movies._tag === "Failure"
        ? "Movie results are unavailable right now, showing shows only."
        : shows._tag === "Failure"
          ? "Show results are unavailable right now, showing movies only."
          : "";
    return { items: interleave(movieItems, showItems), note };
  });

  const search = Effect.fn("Catalog.search")(function* (query: string, settings: Settings) {
    const q = query.trim();
    if (!settings.tmdbKey) return yield* searchFree(q);
    return yield* searchTmdb(q, settings).pipe(
      Effect.catchTags({ CatalogRequestError: () => searchFree(q) }),
    );
  });

  // Which services TMDB tracks in a country at all; asked once per country.
  const trackedCache = new Map<string, ReadonlySet<string>>();
  const trackedIn = Effect.fn("Catalog.trackedIn")(function* (region: string, key: string) {
    const cached = trackedCache.get(region);
    if (cached) return cached;
    const [movies, shows] = yield* Effect.all(
      [
        tmdbGet("/watch/providers/movie", { watch_region: region }, key, TmdbRegionProviders),
        tmdbGet("/watch/providers/tv", { watch_region: region }, key, TmdbRegionProviders),
      ],
      { concurrency: 2 },
    );
    const names: ReadonlySet<string> = new Set(
      [...movies.results, ...shows.results].map((p) => p.provider_name),
    );
    trackedCache.set(region, names);
    return names;
  });

  const tmdbDetails = Effect.fn("Catalog.tmdbDetails")(function* (
    type: MediaType,
    id: number,
    settings: Settings,
    now: number,
  ) {
    const d = yield* tmdbGet(
      `/${type}/${id}`,
      {
        language: settings.lang,
        append_to_response: "watch/providers,videos",
        include_video_language: `en,null,${settings.lang.slice(0, 2)}`,
      },
      settings.tmdbKey,
      TmdbDetails,
    );
    const tracked = yield* trackedIn(settings.region, settings.tmdbKey).pipe(
      Effect.orElseSucceed(() => undefined),
    );
    return fromTmdbDetails(d, type, settings.region, now, tracked);
  });

  // A title saved from iTunes or TVmaze: find the same title on TMDB by name and year.
  const findOnTmdb = Effect.fn("Catalog.findOnTmdb")(function* (
    item: CatalogItem,
    settings: Settings,
  ) {
    const path = item.type === "movie" ? "/search/movie" : "/search/tv";
    // `year` matches any release of a movie (Hamilton: streamed 2020, in cinemas 2025).
    const yearParam = item.type === "movie" ? "year" : "first_air_date_year";
    const yr = item.date.slice(0, 4);
    const search = (params: Record<string, string>) =>
      tmdbGet(
        path,
        { query: item.title, language: settings.lang, ...params },
        settings.tmdbKey,
        TmdbList,
      );
    const withYear = yr ? yield* search({ [yearParam]: yr }) : { results: [] };
    const found = withYear.results.length ? withYear : yield* search({});
    return bestMatch(item.title, yr, found.results)?.id ?? 0;
  });

  const details = Effect.fn("Catalog.details")(function* (item: CatalogItem, settings: Settings) {
    const now = yield* Clock.currentTimeMillis;
    if (item.src === "tmdb") {
      if (!settings.tmdbKey) return {};
      return yield* tmdbDetails(item.type, item.id, settings, now);
    }
    const own: Partial<CatalogItem> =
      item.src === "tvmaze"
        ? fromTvmaze(
            yield* freeGet(
              "tvmaze",
              `https://api.tvmaze.com/shows/${item.id}?embed=episodes`,
              TvmazeShow,
            ),
            DateTime.formatIsoDateUtc(DateTime.makeUnsafe(now)),
            now,
          )
        : {};
    if (!settings.tmdbKey) return own;
    // Where to watch comes from TMDB, so borrow it from the matching TMDB title; keep the rest.
    const tmdbId = item.tmdbId ?? (yield* findOnTmdb(item, settings));
    if (!tmdbId) return { ...own, tmdbId: 0, refreshed: now };
    const t = yield* tmdbDetails(item.type, tmdbId, settings, now);
    return {
      ...own,
      tmdbId,
      prov: t.prov,
      coll: t.coll,
      genres: own.genres?.length ? own.genres : (t.genres ?? item.genres),
      il: !!own.il || !!t.il,
      orig: t.orig ?? "",
      studios: t.studios ?? [],
      refreshed: now,
    };
  });

  const recommendations = Effect.fn("Catalog.recommendations")(function* (
    item: CatalogItem,
    settings: Settings,
  ) {
    const id = item.src === "tmdb" ? item.id : item.tmdbId;
    if (!settings.tmdbKey || !id) return [];
    const get = (kind: "recommendations" | "similar") =>
      tmdbGet(
        `/${item.type}/${id}/${kind}`,
        { language: settings.lang },
        settings.tmdbKey,
        TmdbList,
      );
    const recommended = yield* get("recommendations");
    const data = recommended.results.length ? recommended : yield* get("similar");
    return data.results
      .map((r) =>
        fromTmdbListItem(
          r,
          r.media_type === "movie" || r.media_type === "tv" ? r.media_type : item.type,
        ),
      )
      .filter((x) => x.title && x.key !== item.key);
  });

  const wikidataPages = Effect.fn("Catalog.wikidataPages")(function* ({
    type,
    tmdbId: id,
  }: TitleRef) {
    // Wikidata keys titles by TMDB id too: P4947 movies, P4983 shows.
    const query = `SELECT ?netflix ?disney ?hbo WHERE {
      ?item wdt:${type === "movie" ? "P4947" : "P4983"} "${id}" .
      OPTIONAL { ?item wdt:P1874 ?netflix }
      OPTIONAL { ?item wdt:P13902 ?disney }
      OPTIONAL { ?item wdt:P8298 ?hbo }
    }`;
    const rows = yield* freeGet(
      "wikidata",
      `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`,
      SparqlRows,
      // Wikimedia turns away generic user agents; browsers won't let a page set one.
      Platform.OS === "web" ? {} : { "User-Agent": "MyApps/1.0 (personal watchlist app)" },
    );
    const values = (name: string) => rows.results.bindings.flatMap((r) => r[name]?.value ?? []);
    return titlePagesFrom({
      netflix: values("netflix"),
      disney: values("disney"),
      hbo: values("hbo"),
    });
  });

  // JustWatch has no public API; this is the one its own website uses, so it may change.
  const justWatchPages = Effect.fn("Catalog.justWatchPages")(function* (
    t: TitleRef,
    country: string,
  ) {
    const query = (appLinks: boolean) =>
      client
        .post("https://apis.justwatch.com/graphql", {
          body: HttpBody.jsonUnsafe({
            operationName: "GetSearchTitles",
            query: justWatchSearch(appLinks),
            variables: {
              first: 10,
              searchTitlesFilter: {
                searchQuery: t.title,
                objectTypes: [t.type === "movie" ? "MOVIE" : "SHOW"],
              },
              country: country.toUpperCase(),
              language: "en",
              filter: { bestOnly: false },
            },
          }),
        })
        .pipe(
          Effect.flatMap(HttpClientResponse.schemaBodyJson(JustWatchSearch)),
          noTraceHeaders,
          Effect.mapError((cause) => new CatalogRequestError({ source: "justwatch", cause })),
        );
    // App links are an undocumented field; if JustWatch rejects it, ask again without.
    const res = yield* query(true).pipe(Effect.catch(() => query(false)));
    const match = res.data.popularTitles.edges.find(
      (e) => e.node.content?.externalIds?.tmdbId === String(t.tmdbId),
    );
    return pagesFromOffers(
      (match?.node.offers ?? []).map((o) => ({
        service: o.package.clearName,
        url: o.standardWebURL ?? "",
        deeplink: o.deeplink ?? "",
      })),
    );
  });

  const titlePages = Effect.fn("Catalog.titlePages")(function* (t: TitleRef) {
    if (!t.tmdbId) return { pages: {}, unreachable: [] };
    // Title ids are the same in every country, and the US listing has services (HBO Max) that
    // JustWatch doesn't track everywhere.
    const region = t.region.toUpperCase();
    const lookups = [
      { source: "Wikidata", pages: wikidataPages(t) },
      { source: "JustWatch", pages: justWatchPages(t, "US") },
      ...(region === "US" ? [] : [{ source: "JustWatch", pages: justWatchPages(t, region) }]),
    ];
    const results = yield* Effect.forEach(lookups, (l) => Effect.result(l.pages), {
      concurrency: "unbounded",
    });
    return {
      // Later lookups win: the viewer's own country, then the US, then Wikidata.
      pages: Object.fromEntries(
        results.flatMap((r) => (Result.isSuccess(r) ? Object.entries(r.success) : [])),
      ) as TitlePages,
      unreachable: [
        ...new Set(lookups.flatMap((l, i) => (results[i]?._tag === "Failure" ? [l.source] : []))),
      ],
    };
  });

  const checkTmdbKey = Effect.fn("Catalog.checkTmdbKey")(function* (key: string) {
    yield* tmdbGet("/configuration", {}, key, Schema.Unknown);
  });

  return Catalog.of({ search, details, checkTmdbKey, recommendations, titlePages });
});

export const layer = Layer.effect(Catalog, make);
