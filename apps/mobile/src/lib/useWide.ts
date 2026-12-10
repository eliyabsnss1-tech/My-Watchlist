import { useWindowDimensions } from "react-native";

/** A PC-sized window: the side rail, poster grid and narrower home tiles take over. */
export const useWide = (): boolean => useWindowDimensions().width >= 900;
