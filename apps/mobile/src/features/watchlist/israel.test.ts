import { assert, describe, it } from "@effect/vitest";

import { israeliLinks, tmdbHebrewTitle, tmdbIsraeli, tvmazeIsraeli } from "./israel";

describe("Israeli titles", () => {
  it("spots Israeli titles from TMDB and TVmaze", () => {
    assert.isTrue(tmdbIsraeli({ original_language: "he" }));
    assert.isTrue(tmdbIsraeli({ original_language: "en", origin_country: ["IL"] }));
    assert.isTrue(tmdbIsraeli({ production_countries: [{ iso_3166_1: "IL" }] }));
    assert.isFalse(tmdbIsraeli({ original_language: "en", origin_country: ["US"] }));
    assert.isTrue(tvmazeIsraeli({ language: "Hebrew" }));
    assert.isTrue(tvmazeIsraeli({ language: "English", network: { country: { code: "IL" } } }));
    assert.isFalse(tvmazeIsraeli({ language: "English", network: null }));
  });

  it("searches Israeli services by the Hebrew title when there is one", () => {
    assert.strictEqual(
      tmdbHebrewTitle({ original_language: "he", original_name: "פאודה" }),
      "פאודה",
    );
    assert.strictEqual(tmdbHebrewTitle({ original_language: "en", original_name: "Fauda" }), "");
    const { links } = israeliLinks({ title: "Fauda", il: true, orig: "פאודה" });
    const kan = links.find((l) => l.name === "Kan 11");
    assert.include(decodeURIComponent(kan?.url ?? ""), "פאודה site:kan.org.il");
    const netflix = links.find((l) => l.name === "Netflix");
    assert.include(netflix?.url ?? "", "q=Fauda");
  });
});
