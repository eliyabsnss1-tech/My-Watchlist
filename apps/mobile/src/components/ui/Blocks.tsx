import { useId } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Pattern, Rect } from "react-native-svg";

// Original 8×8 pixel art for the Blocks theme, drawn from a seeded speckle so every texel is fixed.
const SIZE = 8;

type Shades = readonly [base: string, dark: string, light: string, darkest: string];

const SHADES: Record<"dirt" | "grass" | "stone" | "planks", Shades> = {
  dirt: ["#7a5232", "#6b4629", "#8a5f3b", "#5c3b21"],
  grass: ["#5aa834", "#4b952a", "#6dbd42", "#3f8122"],
  stone: ["#80807c", "#71716d", "#8f8f8a", "#62625e"],
  planks: ["#b0844e", "#a07644", "#bd925b", "#7a5530"],
};

export type BlockKind = keyof typeof SHADES;
export const BLOCK_KINDS: ReadonlyArray<BlockKind> = ["grass", "dirt", "stone", "planks"];

const speckle = (x: number, y: number, seed: number) => {
  const h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(seed, 2246822519);
  const n = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) % 7;
};

// Mostly the base shade, with darker and lighter flecks.
const fleck = ([base, dark, light, darkest]: Shades, pick: number) =>
  pick < 3 ? base : pick < 5 ? dark : pick < 6 ? light : darkest;

function texel(kind: BlockKind, x: number, y: number) {
  const pick = speckle(x, y, kind.length);
  if (kind === "planks") {
    const [base, dark, light, seam] = SHADES.planks;
    if (y === 3 || y === 7 || x === (y < 4 ? 2 : 6)) return seam;
    return pick < 4 ? base : pick < 6 ? dark : light;
  }
  if (kind === "grass") {
    const edge = 2 + (speckle(x, 9, 3) % 3 === 0 ? 1 : 0);
    return fleck(y < edge ? SHADES.grass : SHADES.dirt, pick);
  }
  return fleck(SHADES[kind], pick);
}

const texels = (kind: BlockKind) =>
  Array.from({ length: SIZE * SIZE }, (_, i) => {
    const x = i % SIZE;
    const y = Math.floor(i / SIZE);
    return { x, y, color: texel(kind, x, y) };
  });

const TEXELS = {
  grass: texels("grass"),
  dirt: texels("dirt"),
  stone: texels("stone"),
  planks: texels("planks"),
};

function Texels({ kind, px }: { readonly kind: BlockKind; readonly px: number }) {
  // Each texel overlaps its neighbours a little so no hairline seams show between them.
  return TEXELS[kind].map((t) => (
    <Rect
      key={`${t.x}-${t.y}`}
      x={t.x * px}
      y={t.y * px}
      width={px * 1.1}
      height={px * 1.1}
      fill={t.color}
    />
  ));
}

// React ids contain characters that break `url(#…)`.
const useSvgId = () => `b${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

/** One pixel-art block, `size` points wide. */
export function Block({ kind, size }: { readonly kind: BlockKind; readonly size: number }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <Texels kind={kind} px={1} />
    </Svg>
  );
}

/** Fills its parent with a faint tiled block texture; put it first so content draws over it. */
export function BlockTexture({
  kind = "stone",
  opacity = 0.12,
}: {
  readonly kind?: BlockKind;
  readonly opacity?: number;
}) {
  const id = useSvgId();
  const px = 4;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} patternUnits="userSpaceOnUse" width={SIZE * px} height={SIZE * px}>
            <Texels kind={kind} px={px} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** A row of grass blocks over dirt, along the bottom edge of the screen and under the system bar. */
export function BlockGround() {
  const id = useSvgId();
  const bottom = Math.max(useSafeAreaInsets().bottom, 9);
  const px = 3;
  const tile = SIZE * px;
  return (
    <View pointerEvents="none" style={{ height: tile + bottom }}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={`${id}g`} patternUnits="userSpaceOnUse" width={tile} height={tile}>
            <Texels kind="grass" px={px} />
          </Pattern>
          <Pattern id={`${id}d`} patternUnits="userSpaceOnUse" width={tile} height={tile}>
            <Texels kind="dirt" px={px} />
          </Pattern>
        </Defs>
        <Rect width="100%" height={tile} fill={`url(#${id}g)`} />
        <Rect y={tile} width="100%" height={bottom} fill={`url(#${id}d)`} />
      </Svg>
    </View>
  );
}
