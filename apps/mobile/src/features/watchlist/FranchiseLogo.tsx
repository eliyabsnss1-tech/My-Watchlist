import { Text, View } from "react-native";

// Drawn as styled text in each brand's colors, so no logo images ship with the app.
const LOGOS: Readonly<
  Record<
    string,
    {
      readonly bg: string;
      readonly fg: string;
      readonly text: string;
      readonly size: number;
      readonly round?: boolean;
      readonly font?: "serif";
    }
  >
> = {
  Marvel: { bg: "#EC1D24", fg: "#FFFFFF", text: "MARVEL", size: 15 },
  DC: { bg: "#0476F2", fg: "#FFFFFF", text: "DC", size: 24, round: true },
  "Star Wars": { bg: "#000000", fg: "#FFE81F", text: "STAR\nWARS", size: 15 },
  "Harry Potter": { bg: "#1A1033", fg: "#D3A625", text: "Harry\nPotter", size: 15, font: "serif" },
  Pixar: { bg: "#F2F4F7", fg: "#0B1C3F", text: "PIXAR", size: 16 },
};

export const franchiseColor = (name: string): string | undefined => LOGOS[name]?.bg;

/** A company's category shows its logo where other rows show posters. */
export function FranchiseLogo({ name }: { readonly name: string }) {
  const logo = LOGOS[name];
  if (!logo) return null;
  return (
    <View style={{ width: 72, height: 81 }} className="items-center justify-center">
      <View
        style={{
          backgroundColor: logo.bg,
          width: logo.round ? 58 : 72,
          height: logo.round ? 58 : 52,
          borderRadius: logo.round ? 29 : 8,
          borderWidth: logo.bg === "#000000" ? 1 : 0,
          borderColor: "#FFE81F55",
        }}
        className="items-center justify-center"
      >
        <Text
          style={{
            color: logo.fg,
            fontSize: logo.size,
            lineHeight: logo.size + 2,
            fontWeight: "900",
            letterSpacing: logo.font ? 0 : 1,
            textAlign: "center",
            fontStyle: logo.font ? "italic" : "normal",
            ...(logo.font ? { fontFamily: "serif" } : {}),
          }}
        >
          {logo.text}
        </Text>
      </View>
    </View>
  );
}
