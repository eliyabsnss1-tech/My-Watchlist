/** Title pages known for one title; each is a full URL on that service. */
export interface TitlePages {
  readonly netflix?: string;
  readonly disney?: string;
  readonly hbo?: string;
}

export interface ProviderLink {
  readonly url: string;
  /** True when the link opens the title's own page, false when it searches the service. */
  readonly exact: boolean;
}

interface Service {
  readonly match: RegExp;
  readonly search: (q: string) => string;
  readonly page?: keyof TitlePages;
}

// Matched against TMDB's provider names in order, so channels sold through another store
// ("HBO Max Amazon Channel") go to that store.
const SERVICES: ReadonlyArray<Service> = [
  {
    match: /amazon channel$|^amazon/,
    search: (q) => `https://www.primevideo.com/search?phrase=${q}`,
  },
  { match: /apple tv channel$|^apple tv/, search: (q) => `https://tv.apple.com/search?term=${q}` },
  { match: /^netflix/, search: (q) => `https://www.netflix.com/search?q=${q}`, page: "netflix" },
  {
    match: /^disney/,
    search: (q) => `https://www.disneyplus.com/search?q=${q}`,
    page: "disney",
  },
  { match: /^(hbo )?max\b/, search: (q) => `https://play.hbomax.com/search?q=${q}`, page: "hbo" },
  { match: /^google play/, search: (q) => `https://play.google.com/store/search?q=${q}&c=movies` },
  { match: /^youtube/, search: (q) => `https://www.youtube.com/results?search_query=${q}` },
  { match: /^mubi/, search: (q) => `https://mubi.com/search/films?query=${q}` },
  { match: /^crunchyroll/, search: (q) => `https://www.crunchyroll.com/search?q=${q}` },
  { match: /^rakuten viki/, search: (q) => `https://www.viki.com/search?q=${q}` },
  { match: /^hulu/, search: (q) => `https://www.hulu.com/search?q=${q}` },
];

/**
 * Where a provider's button goes: the title's own page when Wikidata has it, else the service's
 * search for the title, else a web search for the title on that service.
 */
export const providerLink = (provider: string, title: string, pages: TitlePages): ProviderLink => {
  const q = encodeURIComponent(title);
  const service = SERVICES.find((s) => s.match.test(provider.toLowerCase()));
  const page = service?.page && pages[service.page];
  if (page) return { url: page, exact: true };
  if (service) return { url: service.search(q), exact: false };
  return {
    url: `https://www.google.com/search?q=${encodeURIComponent(`${title} ${provider}`)}`,
    exact: false,
  };
};

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const NETFLIX_ID = /^\d+$/;
const DISNEY_ID = new RegExp(`^entity-${UUID}$`);
// Older values ("series/urn:hbo:series:…") point at the pre-2023 HBO Max site, which is gone.
const HBO_ID = new RegExp(`^(show|movie)/${UUID}$`);

/** What the title-page lookup found, and which sources it couldn't reach. */
export interface TitleLookup {
  readonly pages: TitlePages;
  readonly unreachable: ReadonlyArray<string>;
}

/** A title page on HBO Max from a JustWatch offer URL, or nothing if it isn't one. */
export const hboPageFrom = (url: string): string | undefined => {
  const m = /^https?:\/\/play\.(?:hbo)?max\.com(\/[^?#]+)/.exec(url);
  return m?.[1] && !m[1].startsWith("/search") ? `https://play.hbomax.com${m[1]}` : undefined;
};

/** Title pages from JustWatch offers: each offer's service name, web URL and app link. */
export const pagesFromOffers = (
  offers: ReadonlyArray<{
    readonly service: string;
    readonly url: string;
    readonly deeplink?: string;
  }>,
): TitlePages => {
  const ids = (service: RegExp, url: RegExp) =>
    offers.flatMap((o) => (service.test(o.service) ? (url.exec(o.url)?.[1] ?? []) : []));
  const hbo = offers.flatMap((o) =>
    /^(hbo )?max$/i.test(o.service) ? (hboPageFrom(o.url) ?? []) : [],
  )[0];
  // Disney+ app links play the title; its web pages only show it.
  const disneyPlay = offers.flatMap((o) =>
    /^disney/i.test(o.service) &&
    /^https:\/\/www\.disneyplus\.com\/(play|video)\/[\w-]+$/.test(o.deeplink ?? "")
      ? [o.deeplink ?? ""]
      : [],
  )[0];
  return {
    ...titlePagesFrom({
      netflix: ids(/^netflix/i, /netflix\.com\/(?:[a-z-]+\/)?title\/(\d+)/),
      disney: ids(/^disney/i, /disneyplus\.com\/(?:[a-z-]+\/)?browse\/(entity-[0-9a-f-]+)/),
      hbo: [],
    }),
    ...(hbo ? { hbo } : {}),
    ...(disneyPlay ? { disney: disneyPlay } : {}),
  };
};

/** Title pages from Wikidata's Netflix ID (P1874), Disney+ browse ID (P13902), HBO Max ID (P8298). */
export const titlePagesFrom = (ids: {
  readonly netflix: ReadonlyArray<string>;
  readonly disney: ReadonlyArray<string>;
  readonly hbo: ReadonlyArray<string>;
}): TitlePages => {
  const netflix = ids.netflix.find((v) => NETFLIX_ID.test(v));
  const disney = ids.disney.find((v) => DISNEY_ID.test(v));
  const hbo = ids.hbo.find((v) => HBO_ID.test(v));
  return {
    // `watch` starts playing; Netflix shows the title page instead when it can't.
    ...(netflix ? { netflix: `https://www.netflix.com/watch/${netflix}` } : {}),
    ...(disney ? { disney: `https://www.disneyplus.com/browse/${disney}` } : {}),
    ...(hbo ? { hbo: `https://play.hbomax.com/${hbo}` } : {}),
  };
};
