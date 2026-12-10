import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { SavedTitle, type DeletedTitle } from "./model";

/** What the private gist holds: the list, and when titles were deleted (so they stay deleted). */
export const SyncFile = Schema.Struct({
  list: Schema.Array(Schema.Unknown),
  gone: Schema.Record(Schema.String, Schema.Number),
});
export type SyncFile = typeof SyncFile.Type;

const GONE_FOR = 180 * 864e5;
const decodeSaved = Schema.decodeUnknownOption(SavedTitle);

const stamp = (x: SavedTitle) => Math.max(x.edited ?? 0, x.added, x.watchedAt ?? 0);

/**
 * Merges this device's list with the one in the gist. Each title keeps its most recently changed
 * copy; a title deleted after its last change stays deleted.
 */
export const merge = (
  local: ReadonlyArray<SavedTitle>,
  deleted: ReadonlyArray<DeletedTitle>,
  remote: SyncFile | undefined,
  now: number,
): { readonly list: ReadonlyArray<SavedTitle>; readonly file: SyncFile } => {
  const theirs = (remote?.list ?? []).flatMap((r) => Option.toArray(decodeSaved(r)));
  const gone = new Map(Object.entries(remote?.gone ?? {}));
  for (const d of deleted) gone.set(d.key, Math.max(gone.get(d.key) ?? 0, d.deletedAt));
  const byKey = new Map(theirs.map((x) => [x.key, x]));
  const mine = new Set(local.map((x) => x.key));
  const list = [
    ...local.map((x) => {
      const r = byKey.get(x.key);
      // Where-to-watch isn't synced, so a newer copy from the gist keeps this device's.
      return r && stamp(r) > stamp(x) ? { ...x, ...r } : x;
    }),
    ...theirs.filter((x) => !mine.has(x.key)),
  ].filter((x) => (gone.get(x.key) ?? -1) < stamp(x));
  const kept = new Set(list.map((x) => x.key));
  return {
    list,
    file: {
      list: list.map(({ prov: _prov, ...x }) => x),
      gone: Object.fromEntries(
        [...gone].filter(([key, at]) => !kept.has(key) && now - at < GONE_FOR),
      ),
    },
  };
};
