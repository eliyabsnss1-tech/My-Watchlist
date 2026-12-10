import { useAtom, useAtomSet } from "@effect/atom-react";
import * as Exit from "effect/Exit";
import { KeyRound, RefreshCw } from "lucide-react-native";
import { useState } from "react";
import { Linking, View } from "react-native";

import { Button } from "../../components/ui/Button";
import { SettingsGroup } from "../../components/ui/SettingsGroup";
import { Text } from "../../components/ui/Text";
import { TextField } from "../../components/ui/TextField";
import { ago } from "../../lib/time";
import { connectSyncAtom, syncAtom, syncConfigAtom } from "./state";

const NEW_KEY =
  "https://github.com/settings/tokens/new?scopes=gist&description=My%20Apps%20watchlist%20sync";

/** Turn sync on with a GitHub key, see when it last ran, sync now or turn it off. */
export function SyncSettings() {
  const [config, setConfig] = useAtom(syncConfigAtom);
  const connect = useAtomSet(connectSyncAtom, { mode: "promiseExit" });
  const sync = useAtomSet(syncAtom, { mode: "promiseExit" });
  const [key, setKey] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "bad" | "offline">("idle");

  const run = async (exit: Promise<Exit.Exit<void, unknown>>) => {
    setState("busy");
    const result = await exit;
    if (Exit.isSuccess(result)) return setState("idle");
    setState(String(result.cause).includes("SyncKeyRejected") ? "bad" : "offline");
  };

  return (
    <SettingsGroup title="Sync with your other devices">
      {config.token ? (
        <>
          <Text className="text-[14px] leading-5 text-muted">
            On. Your list stays the same on every phone and PC that uses a key from your GitHub
            account. Last synced {config.last ? ago(config.last) : "never"}.
          </Text>
          <View className="flex-row gap-2.5">
            <Button
              className="flex-1"
              tone="primary"
              icon={RefreshCw}
              label="Sync now"
              loading={state === "busy"}
              onPress={() => void run(sync())}
            />
            <Button
              className="flex-1"
              tone="danger"
              label="Turn off"
              onPress={() => setConfig({ token: "", gistId: "", last: 0 })}
            />
          </View>
        </>
      ) : (
        <>
          <Text className="text-[14px] leading-5 text-muted">
            Keeps your list the same on your phone and PC, in a private file on your GitHub account.
            Do this once on each device: tap Make a key, sign in, set Expiration to "No expiration",
            tap Generate token at the bottom, then copy the key and paste it here.
          </Text>
          <TextField
            icon={KeyRound}
            value={key}
            onChangeText={setKey}
            placeholder="Paste your GitHub key"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View className="flex-row gap-2.5">
            <Button
              className="flex-1"
              tone="primary"
              label="Turn on sync"
              loading={state === "busy"}
              disabled={!key.trim()}
              onPress={() => void run(connect(key.trim()))}
            />
            <Button
              className="flex-1"
              label="Make a key"
              onPress={() => void Linking.openURL(NEW_KEY)}
            />
          </View>
        </>
      )}
      {state === "bad" ? (
        <Text className="text-[13px] text-danger">
          GitHub didn't accept this key. Make sure "gist" is ticked when you make it.
        </Text>
      ) : null}
      {state === "offline" ? (
        <Text className="text-[13px] text-danger">
          Couldn't reach GitHub. Check your connection.
        </Text>
      ) : null}
    </SettingsGroup>
  );
}
