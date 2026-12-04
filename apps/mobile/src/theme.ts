import { useAtomValue } from "@effect/atom-react";
import * as Schema from "effect/Schema";
import { Atom } from "effect/reactivity";
import { Platform } from "react-native";
import { Uniwind } from "uniwind";

import { runtime } from "./lib/runtime";

// Raw values for places that can't take a className (navigation, icons, gradients, Reanimated).
// The default matches src/global.css; applyTheme swaps the className side.
const BLUE = {
  bg: "#02050d",
  surface: "#08101f",
  surface2: "#0e1830",
  surface3: "#152241",
  line: "#1a2950",
  ink: "#eef3ff",
  muted: "#8fa2cc",
  primary: "#3b7cff",
  primaryStrong: "#2a62e8",
  accent: "#7cc6ff",
};

// Fonts that ship with Android (and their closest web stand-ins), so a theme needs no downloads.
const FONTS = {
  serif: Platform.select({ android: "serif", default: "Georgia, serif" }),
  condensed: Platform.select({
    android: "sans-serif-condensed",
    default: "'Arial Narrow', sans-serif",
  }),
  typewriter: Platform.select({ android: "monospace", default: "'Courier New', monospace" }),
};

/** Each theme: colors, a still background scene (see ThemeScene), and optionally its own font. */
export const THEMES = {
  blue: {
    label: "Blue",
    scene: "Ocean waves",
    fontName: "Normal",
    font: undefined,
    palette: BLUE,
  },
  purple: {
    label: "Purple",
    scene: "Starry night",
    fontName: "Serif",
    font: FONTS.serif,
    palette: {
      bg: "#07040f",
      surface: "#110a1f",
      surface2: "#1a1030",
      surface3: "#241641",
      line: "#2e1d52",
      ink: "#f3eeff",
      muted: "#a898cc",
      primary: "#8b5cf6",
      primaryStrong: "#7c3aed",
      accent: "#c4b5fd",
    },
  },
  green: {
    label: "Green",
    scene: "Pine forest",
    fontName: "Condensed",
    font: FONTS.condensed,
    palette: {
      bg: "#020a07",
      surface: "#07140f",
      surface2: "#0c1f18",
      surface3: "#122b22",
      line: "#18382c",
      ink: "#ecfff6",
      muted: "#8fbfa8",
      primary: "#10b981",
      primaryStrong: "#059669",
      accent: "#6ee7b7",
    },
  },
  sunset: {
    label: "Sunset",
    scene: "Setting sun",
    fontName: "Typewriter",
    font: FONTS.typewriter,
    palette: {
      bg: "#0d0702",
      surface: "#1a0f06",
      surface2: "#26170a",
      surface3: "#331f0e",
      line: "#402814",
      ink: "#fff6ee",
      muted: "#ccab8f",
      primary: "#f97316",
      primaryStrong: "#ea580c",
      accent: "#fdba74",
    },
  },
  black: {
    label: "Black",
    scene: "Plain black",
    fontName: "Normal",
    font: undefined,
    palette: {
      ...BLUE,
      bg: "#000000",
      surface: "#0a0a0a",
      surface2: "#141414",
      surface3: "#1e1e1e",
      line: "#262626",
      ink: "#f5f5f5",
      muted: "#a3a3a3",
    },
  },
};

export type ThemeName = keyof typeof THEMES;
export const THEME_NAMES = [
  "blue",
  "purple",
  "green",
  "sunset",
  "black",
] as const satisfies ReadonlyArray<ThemeName>;

/** Colors that stay the same in every theme. */
const FIXED = {
  onPrimary: "#ffffff",
  ok: "#34d399",
  danger: "#ff6b81",
  star: "#ffc857",
  scrim: "rgba(0, 2, 8, 0.7)",
};

export type Colors = typeof BLUE & typeof FIXED;

export const PALETTES = Object.fromEntries(
  THEME_NAMES.map((name) => [name, { ...THEMES[name].palette, ...FIXED }]),
) as Record<ThemeName, Colors>;

/** The color theme of the whole app. */
export const themeAtom = Atom.kvs({
  runtime,
  key: "app.theme",
  schema: Schema.Literals(THEME_NAMES),
  defaultValue: () => "blue" as const,
}).pipe(Atom.keepAlive);

/** Raw colors of the current theme, for places that can't take a className. */
export const useColors = (): Colors => PALETTES[useAtomValue(themeAtom)];

export const useThemeName = () => useAtomValue(themeAtom);

/** The current theme's font, or undefined for the system font. */
export const useFont = (): string | undefined => THEMES[useAtomValue(themeAtom)].font;

let applied: ThemeName = "blue";

/** Points the className colors (`bg-surface`, `text-primary`, …) at one theme. */
export const applyTheme = (name: ThemeName) => {
  if (name === applied) return;
  applied = name;
  const vars = Object.fromEntries(
    Object.entries(THEMES[name].palette).map(([k, v]) => [
      `--color-${k.replace(/[A-Z0-9]/g, (c) => `-${c.toLowerCase()}`)}`,
      v,
    ]),
  );
  for (const theme of ["light", "dark"] as const) Uniwind.updateCSSVariables(theme, vars);
};

// Material 3 motion tokens (Android's standard easing curves).
export const motion = {
  standard: [0.2, 0, 0, 1],
  standardDecelerate: [0, 0, 0, 1],
  emphasizedDecelerate: [0.05, 0.7, 0.1, 1],
  emphasizedAccelerate: [0.3, 0, 0.8, 0.15],
} as const;
