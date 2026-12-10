import { createDrawerNavigator } from "@react-navigation/drawer";
import {
  createStaticNavigation,
  DarkTheme,
  getPathFromState,
  getStateFromPath,
  type Theme,
} from "@react-navigation/native";
import {
  createNativeStackNavigator,
  type NativeStackNavigationOptions,
} from "@react-navigation/native-stack";

import { ElementScopeScreen } from "./features/elementscope/ElementScopeScreen";
import { ElementSheet } from "./features/elementscope/ElementSheet";
import { AppSettingsScreen } from "./features/home/AppSettingsScreen";
import { DrawerContent } from "./features/home/DrawerContent";
import { HomeScreen } from "./features/home/HomeScreen";
import { SideRail } from "./features/home/SideRail";
import { DeletedSheet } from "./features/watchlist/DeletedSheet";
import { DetailsSheet } from "./features/watchlist/DetailsSheet";
import { SearchSheet } from "./features/watchlist/SearchSheet";
import { SettingsScreen } from "./features/watchlist/SettingsScreen";
import { StatsSheet } from "./features/watchlist/StatsSheet";
import { WatchlistScreen } from "./features/watchlist/WatchlistScreen";
import { useColors } from "./theme";

/** Bottom sheet route: the native sheet gives drag-down-to-close and the back gesture. */
const sheet = ({ theme }: { theme: Theme }): NativeStackNavigationOptions => ({
  presentation: "formSheet",
  sheetAllowedDetents: [0.94],
  sheetCornerRadius: 28,
  sheetGrabberVisible: true,
  contentStyle: { backgroundColor: theme.colors.background },
});

/** Drawn by the screen itself (DragSheet): drag down from anywhere to close. */
const dragSheet: NativeStackNavigationOptions = {
  presentation: "transparentModal",
  animation: "none",
  contentStyle: { backgroundColor: "transparent" },
};

const WatchlistStack = createNativeStackNavigator({
  initialRouteName: "WatchlistHome",
  screenOptions: ({ theme }) => ({
    headerShown: false,
    contentStyle: { backgroundColor: theme.colors.background },
    animation: "slide_from_right",
  }),
  screens: {
    WatchlistHome: { screen: WatchlistScreen, linking: "" },
    Settings: SettingsScreen,
    // myapps://watchlist/add and myapps://watchlist/title/<key> are opened by the widget and notifications.
    Search: { screen: SearchSheet, options: dragSheet, linking: "add" },
    Details: { screen: DetailsSheet, options: dragSheet, linking: "title/:key" },
    Stats: { screen: StatsSheet, options: dragSheet },
    Deleted: { screen: DeletedSheet, options: dragSheet },
  },
});

const ElementScopeStack = createNativeStackNavigator({
  screenOptions: ({ theme }) => ({
    headerShown: false,
    contentStyle: { backgroundColor: theme.colors.background },
  }),
  screens: {
    ElementScopeHome: { screen: ElementScopeScreen, options: { title: "ElementScope" } },
    Element: { screen: ElementSheet, options: (p) => ({ ...sheet(p), title: "Element" }) },
  },
});

const Drawer = createDrawerNavigator({
  drawerContent: (props) => <DrawerContent {...props} />,
  layout: ({ state, navigation, children }) => (
    <SideRail state={state} navigation={navigation}>
      {children}
    </SideRail>
  ),
  screenOptions: ({ theme }) => ({
    headerShown: false,
    drawerType: "front",
    drawerPosition: "left",
    overlayColor: "rgba(0, 2, 8, 0.7)",
    swipeEdgeWidth: 36,
    drawerStyle: {
      backgroundColor: theme.colors.card,
      width: 300,
      borderTopRightRadius: 28,
      borderBottomRightRadius: 28,
    },
  }),
  screens: {
    Home: HomeScreen,
    // Not a side-menu item: opened from the gears on Home and at the top of the side menu.
    AppSettings: { screen: AppSettingsScreen, linking: "settings" },
    Watchlist: { screen: WatchlistStack, linking: "watchlist" },
    ElementScope: ElementScopeStack,
  },
});

const Navigation = createStaticNavigation(Drawer);
const BASE = process.env.EXPO_BASE_URL ?? "";

export function AppNavigation() {
  const colors = useColors();
  const theme: Theme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      primary: colors.primary,
      background: colors.bg,
      card: colors.surface,
      text: colors.ink,
      border: colors.line,
      notification: colors.primary,
    },
  };
  // The app is laid out left-to-right; without this the drawer follows the phone's language direction.
  return (
    <Navigation
      theme={theme}
      direction="ltr"
      linking={{
        enabled: "auto",
        prefixes: ["myapps://"],
        // The web build lives under a sub-path on GitHub Pages (app.json experiments.baseUrl).
        getStateFromPath: (path, options) =>
          getStateFromPath(path.startsWith(BASE) ? path.slice(BASE.length) || "/" : path, options),
        getPathFromState: (state, options) => BASE + getPathFromState(state, options),
      }}
    />
  );
}
