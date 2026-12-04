import * as Schema from "effect/Schema";
import { Atom } from "effect/reactivity";

import { runtime } from "../../lib/runtime";
import { THEME_NAMES } from "../../theme";

/** The color theme of the whole app. */
export const themeAtom = Atom.kvs({
  runtime,
  key: "app.theme",
  schema: Schema.Literals(THEME_NAMES),
  defaultValue: () => "blue" as const,
}).pipe(Atom.keepAlive);
