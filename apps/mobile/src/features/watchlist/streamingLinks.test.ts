import { assert, describe, it } from "@effect/vitest";

import { hboPageFrom, pagesFromOffers, providerLink, titlePagesFrom } from "./streamingLinks";

const UUID = "b1113b51-d27b-4941-a0d4-bc2826158464";
const none = { netflix: [], disney: [], hbo: [] };

describe("title pages from Wikidata", () => {
  it("builds each service's title page from its id", () => {
    assert.deepStrictEqual(
      titlePagesFrom({ netflix: ["80057281"], disney: [`entity-${UUID}`], hbo: [`show/${UUID}`] }),
      {
        netflix: "https://www.netflix.com/watch/80057281",
        disney: `https://www.disneyplus.com/browse/entity-${UUID}`,
        hbo: `https://play.hbomax.com/show/${UUID}`,
      },
    );
  });

  it("skips ids for pages that no longer exist (the pre-2023 HBO Max site)", () => {
    const hbo = ["series/urn:hbo:series:GYCb8twFvgMNNUAEAAAA1", `movie/${UUID}`];
    assert.deepStrictEqual(titlePagesFrom({ ...none, hbo }), {
      hbo: `https://play.hbomax.com/movie/${UUID}`,
    });
    assert.deepStrictEqual(titlePagesFrom({ ...none, hbo: hbo.slice(0, 1) }), {});
  });
});

describe("provider links", () => {
  const pages = titlePagesFrom({ ...none, netflix: ["80057281"] });

  it("opens the title page when there is one, and searches the service when not", () => {
    assert.deepStrictEqual(providerLink("Netflix basic with Ads", "Stranger Things", pages), {
      url: "https://www.netflix.com/watch/80057281",
      exact: true,
    });
    assert.deepStrictEqual(providerLink("Disney Plus", "Andor & Co", pages), {
      url: "https://www.disneyplus.com/search?q=Andor%20%26%20Co",
      exact: false,
    });
    assert.strictEqual(
      providerLink("HBO Max", "Dune", {}).url,
      "https://play.hbomax.com/search?q=Dune",
    );
  });

  it("sends channels to the store that sells them", () => {
    assert.match(providerLink("HBO Max Amazon Channel", "Dune", {}).url, /primevideo\.com/);
    assert.match(providerLink("Apple TV Store", "Dune", {}).url, /tv\.apple\.com/);
  });

  it("web-searches services it doesn't know", () => {
    assert.strictEqual(
      providerLink("Shahid VIP", "Dune", {}).url,
      "https://www.google.com/search?q=Dune%20Shahid%20VIP",
    );
  });
});

describe("HBO Max pages from JustWatch", () => {
  it("keeps title pages, moving old Max links to HBO Max", () => {
    assert.strictEqual(
      hboPageFrom(`https://play.max.com/show/${UUID}?utm_source=justwatch`),
      `https://play.hbomax.com/show/${UUID}`,
    );
    assert.strictEqual(
      hboPageFrom(`https://play.hbomax.com/movie/${UUID}`),
      `https://play.hbomax.com/movie/${UUID}`,
    );
  });

  it("ignores searches, home pages and other sites", () => {
    assert.strictEqual(hboPageFrom("https://play.hbomax.com/search?q=Dune"), undefined);
    assert.strictEqual(hboPageFrom("https://play.hbomax.com/"), undefined);
    assert.strictEqual(hboPageFrom(`https://www.primevideo.com/show/${UUID}`), undefined);
  });
});

describe("title pages from JustWatch offers", () => {
  it("reads each service's title page from its offer URL", () => {
    assert.deepStrictEqual(
      pagesFromOffers([
        { service: "Netflix", url: "http://www.netflix.com/title/80057281" },
        { service: "Disney Plus", url: `https://www.disneyplus.com/en-gb/browse/entity-${UUID}` },
        { service: "HBO Max", url: `https://play.max.com/movie/${UUID}` },
      ]),
      {
        netflix: "https://www.netflix.com/watch/80057281",
        disney: `https://www.disneyplus.com/browse/entity-${UUID}`,
        hbo: `https://play.hbomax.com/movie/${UUID}`,
      },
    );
  });

  it("prefers a Disney+ app link that plays the title", () => {
    assert.deepStrictEqual(
      pagesFromOffers([
        {
          service: "Disney Plus",
          url: `https://www.disneyplus.com/browse/entity-${UUID}`,
          deeplink: `https://www.disneyplus.com/play/${UUID}`,
        },
      ]),
      { disney: `https://www.disneyplus.com/play/${UUID}` },
    );
  });

  it("skips channels, searches and other services", () => {
    assert.deepStrictEqual(
      pagesFromOffers([
        { service: "HBO Max Amazon Channel", url: `https://play.hbomax.com/movie/${UUID}` },
        { service: "Netflix", url: "https://www.netflix.com/search?q=Dune" },
        { service: "Apple TV", url: "https://tv.apple.com/movie/dune" },
      ]),
      {},
    );
  });
});
