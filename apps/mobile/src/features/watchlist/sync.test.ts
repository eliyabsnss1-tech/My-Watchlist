import { assert, describe, it } from "@effect/vitest";

import type { SavedTitle } from "./model";
import { merge } from "./sync";

const title = (key: string, extra: Partial<SavedTitle> = {}): SavedTitle => ({
  key,
  src: "tmdb",
  id: 1,
  type: "movie",
  title: key,
  date: "2020-01-01",
  poster: "",
  rating: 0,
  overview: "",
  genres: [],
  runtime: 100,
  added: 10,
  watched: false,
  myRating: 0,
  ...extra,
});

describe("list sync", () => {
  it("adds titles from either side and keeps the newer copy of each", () => {
    const r = merge(
      [title("a"), title("b", { watched: true, watchedAt: 50 })],
      [],
      { list: [title("b"), title("c")], gone: {} },
      100,
    );
    assert.deepStrictEqual(
      r.list.map((x) => [x.key, x.watched]),
      [
        ["a", false],
        ["b", true],
        ["c", false],
      ],
    );
  });

  it("a title deleted on one device stays deleted, unless it was changed again later", () => {
    const deletedHere = { ...title("a"), deletedAt: 40 };
    const r = merge(
      [],
      [deletedHere],
      { list: [title("a"), title("b", { edited: 60 })], gone: { b: 50 } },
      100,
    );
    assert.deepStrictEqual(
      r.list.map((x) => x.key),
      ["b"],
    );
    assert.deepStrictEqual(r.file.gone, { a: 40 });
  });

  it("keeps where-to-watch on the device and out of the gist", () => {
    const prov = { region: "IL", link: "", stream: [], free: [], rent: [], buy: [] };
    const r = merge([title("a", { prov })], [], undefined, 100);
    assert.isDefined(r.list[0]?.prov);
    assert.isFalse("prov" in (r.file.list[0] as object));
  });
});
