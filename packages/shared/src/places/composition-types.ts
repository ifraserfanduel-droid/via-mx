export type CompositionSource = "default" | "ai" | "user";

export interface CompositionSlice {
  key: string;
  weight: number;
}

export interface PlaceServiceSignals {
  primaryType?: string | null;
  types?: string[];
  servesBeer?: boolean;
  servesWine?: boolean;
  servesBreakfast?: boolean;
  servesLunch?: boolean;
  servesDinner?: boolean;
  servesBrunch?: boolean;
  servesVegetarianFood?: boolean;
  servesCocktails?: boolean;
}

export interface PlaceComposition {
  slices: CompositionSlice[];
  source: CompositionSource;
  note?: string;
  signals?: PlaceServiceSignals;
}