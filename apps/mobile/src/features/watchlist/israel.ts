import type { CatalogItem } from "./model";

/** What TMDB tells us about where a title comes from. */
interface TmdbOrigin {
  readonly original_language?: string | null | undefined;
  readonly original_title?: string | null | undefined;
  readonly original_name?: string | null | undefined;
  readonly origin_country?: ReadonlyArray<string> | null | undefined;
  readonly production_countries?: ReadonlyArray<{ readonly iso_3166_1: string }> | null | undefined;
}

export const tmdbIsraeli = (d: TmdbOrigin): boolean =>
  d.original_language === "he" ||
  (d.origin_country ?? []).includes("IL") ||
  (d.production_countries ?? []).some((c) => c.iso_3166_1 === "IL");

/** The Hebrew title, which Israeli services list titles under. */
export const tmdbHebrewTitle = (d: TmdbOrigin): string =>
  d.original_language === "he" ? (d.original_name ?? d.original_title ?? "") : "";

interface TvmazeOrigin {
  readonly language?: string | null | undefined;
  readonly network?:
    | { readonly country?: { readonly code: string } | null | undefined }
    | null
    | undefined;
  readonly webChannel?:
    | { readonly country?: { readonly code: string } | null | undefined }
    | null
    | undefined;
}

export const tvmazeIsraeli = (d: TvmazeOrigin): boolean =>
  d.language === "Hebrew" ||
  d.network?.country?.code === "IL" ||
  d.webChannel?.country?.code === "IL";

export interface IsraeliLink {
  readonly name: string;
  /** Shown in the logo square. */
  readonly badge: string;
  readonly color: string;
  /** The service's own site icon; the badge shows until (or unless) it loads. */
  readonly icon: string;
  readonly url: string;
}

// Neither TMDB nor JustWatch lists these services, and most have no public search page,
// so each link is a Google search limited to the service's site.
const SERVICES = [
  { name: "Kan 11", badge: "כאן", color: "#2b2f3a", site: "kan.org.il" },
  { name: "Keshet 12", badge: "12", color: "#e0322b", site: "mako.co.il" },
  { name: "Reshet 13", badge: "13", color: "#7b3fe4", site: "13tv.co.il" },
  { name: "yes", badge: "yes", color: "#1aa0e6", site: "yes.co.il" },
  { name: "HOT", badge: "HOT", color: "#e5007d", site: "hot.net.il" },
] as const;

const siteIcon = (site: string) => `https://www.google.com/s2/favicons?domain=${site}&sz=64`;
const google = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

/** Where to look for a title in Israel, plus a search across everything. */
export const israeliLinks = (
  item: Pick<CatalogItem, "title" | "il" | "orig">,
): { readonly links: ReadonlyArray<IsraeliLink>; readonly everywhere: string } => {
  const q = (item.il && item.orig) || item.title;
  return {
    links: [
      ...SERVICES.map((s) => ({
        name: s.name,
        badge: s.badge,
        color: s.color,
        icon: siteIcon(s.site),
        url: google(`${q} site:${s.site}`),
      })),
      {
        name: "Netflix",
        badge: "N",
        color: "#d81f26",
        icon: siteIcon("netflix.com"),
        url: `https://www.netflix.com/search?q=${encodeURIComponent(item.title)}`,
      },
    ],
    everywhere: google(`${q} לצפייה ישירה`),
  };
};
