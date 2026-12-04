import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { useColors, useThemeName, type Colors, type ThemeName } from "../../theme";

// Drawn on a 400×800 canvas that covers the screen (cropped, never stretched).
const W = 400;
const H = 800;

/** Same "random" numbers on every render, so the scene never shifts. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const STARS = (() => {
  const r = seeded(7);
  return Array.from({ length: 90 }, () => ({
    x: r() * W,
    y: r() * H,
    size: 0.5 + r() * 1.3,
    o: 0.15 + r() * 0.6,
  }));
})();

/** A ridge of pine trees standing on `base`, as one filled path. */
const ridge = (seed: number, base: number, height: number, count: number) => {
  const r = seeded(seed);
  let d = `M0 ${H} L0 ${base}`;
  for (let i = 0; i <= count; i++) {
    const x = (i / count) * W + (r() - 0.5) * 12;
    const h = height * (0.55 + r() * 0.45);
    const w = h * 0.42;
    d += ` L${x - w / 2} ${base} L${x} ${base - h} L${x + w / 2} ${base}`;
  }
  return `${d} L${W} ${base} L${W} ${H} Z`;
};
const PINES = [ridge(3, 640, 120, 11), ridge(5, 700, 150, 9), ridge(9, 770, 190, 7)];

/** A wave band whose top edge rolls across the screen at height `y`. */
const wave = (y: number, amp: number, phase: number) => {
  let d = `M0 ${H} L0 ${y}`;
  for (let x = 0; x <= W; x += 20) d += ` L${x} ${y + Math.sin(x / 55 + phase) * amp}`;
  return `${d} L${W} ${H} Z`;
};
const WAVES = [wave(640, 10, 0), wave(690, 12, 1.7), wave(740, 9, 3.1)];

function Glow({ id, color, opacity }: { id: string; color: string; opacity: number }) {
  return (
    <RadialGradient id={id} cx="50%" cy="50%" r="50%">
      <Stop offset="0" stopColor={color} stopOpacity={opacity} />
      <Stop offset="1" stopColor={color} stopOpacity={0} />
    </RadialGradient>
  );
}

function Scene({ name, c, id }: { name: ThemeName; c: Colors; id: string }) {
  switch (name) {
    case "blue":
      return (
        <>
          <Defs>
            <Glow id={`${id}top`} color={c.primary} opacity={0.32} />
          </Defs>
          <Circle cx={W / 2} cy={-40} r={360} fill={`url(#${id}top)`} />
          {WAVES.map((d, i) => (
            <Path key={d} d={d} fill={c.primary} opacity={0.05 + i * 0.03} />
          ))}
        </>
      );
    case "purple":
      return (
        <>
          <Defs>
            <Glow id={`${id}nebula`} color={c.primary} opacity={0.3} />
            <Glow id={`${id}haze`} color={c.accent} opacity={0.12} />
          </Defs>
          <Circle cx={W * 0.85} cy={120} r={260} fill={`url(#${id}nebula)`} />
          <Circle cx={W * 0.1} cy={H * 0.55} r={220} fill={`url(#${id}haze)`} />
          {STARS.map((s) => (
            <Circle key={`${s.x},${s.y}`} cx={s.x} cy={s.y} r={s.size} fill={c.ink} opacity={s.o} />
          ))}
        </>
      );
    case "green":
      return (
        <>
          <Defs>
            <Glow id={`${id}mist`} color={c.accent} opacity={0.14} />
          </Defs>
          <Circle cx={W / 2} cy={560} r={330} fill={`url(#${id}mist)`} />
          {PINES.map((d, i) => (
            <Path key={d} d={d} fill={c.primary} opacity={0.07 + i * 0.05} />
          ))}
        </>
      );
    case "sunset":
      return (
        <>
          <Defs>
            <LinearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.primary} stopOpacity={0.3} />
              <Stop offset="0.5" stopColor={c.primary} stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id={`${id}sun`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.accent} stopOpacity={0.45} />
              <Stop offset="1" stopColor={c.primaryStrong} stopOpacity={0.2} />
            </LinearGradient>
          </Defs>
          <Rect width={W} height={H} fill={`url(#${id}sky)`} />
          <Circle cx={W * 0.72} cy={700} r={110} fill={`url(#${id}sun)`} />
          {[640, 668, 692, 712, 730, 746].map((y, i) => (
            <Rect key={y} x={0} y={y} width={W} height={2 + i} fill={c.bg} />
          ))}
          <Rect x={0} y={760} width={W} height={H - 760} fill={c.bg} />
          <Rect x={0} y={758} width={W} height={2} fill={c.primary} opacity={0.35} />
        </>
      );
    case "black":
      return null;
  }
}

/** One theme's still scene: `cover` fills its box (cropped), `whole` shows all of it. */
export function SceneArt({
  name,
  colors,
  fit = "cover",
}: {
  readonly name: ThemeName;
  readonly colors: Colors;
  readonly fit?: "cover" | "whole";
}) {
  // Several scenes can share a page (the theme previews); gradient ids must not collide.
  const id = `s${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  if (name === "black") return null;
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio={fit === "cover" ? "xMidYMid slice" : "xMidYMid meet"}
    >
      <Scene name={name} c={colors} id={id} />
    </Svg>
  );
}

/** The current theme's still background scene, behind a screen's content. */
export function ThemeScene() {
  const name = useThemeName();
  const colors = useColors();
  if (name === "black") return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SceneArt name={name} colors={colors} />
    </View>
  );
}
