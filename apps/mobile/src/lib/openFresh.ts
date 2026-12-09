import * as IntentLauncher from "expo-intent-launcher";
import { Linking, Platform } from "react-native";

// Streaming apps that are already open ignore a new link and stay where they were.
// Clearing the app's task makes Android start it fresh at the link.
const NEW_TASK = 0x10000000;
const CLEAR_TASK = 0x00008000;

/** Opens a link in the app that handles it (or the browser), starting that app over at the link. */
export const openFresh = (url: string) => {
  if (Platform.OS !== "android") return void Linking.openURL(url);
  IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
    data: url,
    flags: NEW_TASK | CLEAR_TASK,
  }).catch(() => Linking.openURL(url));
};
