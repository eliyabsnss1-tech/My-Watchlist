import { useAtomSet, useAtomSubscribe, useAtomValue } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { listAtom, syncAtom, syncConfigAtom } from "./state";

const AFTER_CHANGE = 3000;

/** Syncs with GitHub when the app opens, when it comes back to the front, and after list changes. */
export function useCloudSync() {
  const on = !!useAtomValue(syncConfigAtom).token;
  const sync = useAtomSet(syncAtom);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // oxlint-disable-next-line apps/no-unreasoned-state-sync -- GitHub is an external system.
  useEffect(() => {
    if (!on) return;
    sync();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") sync();
    });
    return () => sub.remove();
  }, [on, sync]);

  useAtomSubscribe(listAtom, () => {
    if (!on) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => sync(), AFTER_CHANGE);
  });
}
