export type HomeBackInput = {
  aiBrowserOpen: boolean;
  pasteLinkOpen: boolean;
  addFromMapOpen: boolean;
  addPlaceOpen: boolean;
  selectedPersonId: string | null;
  connectOpen: boolean;
  peopleOpen: boolean;
  tasteOpen: boolean;
  tripOpen: boolean;
  mapListOpen: boolean;
  filterSheetOpen: boolean;
  mapMenuOpen: boolean;
  mapKeyOpen: boolean;
  selectedPlaceId: string | null;
  sheetIndex: number;
};

export type HomeBackResult =
  | { handled: true; action: HomeBackAction }
  | { handled: false };

export type HomeBackAction =
  | "closeAiBrowser"
  | "closePasteLink"
  | "closeAddFromMap"
  | "closeAddPlace"
  | "closePersonCard"
  | "closeConnectAi"
  | "closePeople"
  | "closeTaste"
  | "closeTrip"
  | "closeMapList"
  | "closeFilterSheet"
  | "closeMapMenu"
  | "closeMapKey"
  | "closePlaceCard"
  | "collapseBottomSheet";

/** Topmost overlay first — mirrors visual stacking on the home screen. */
export function planHomeBackPress(input: HomeBackInput): HomeBackResult {
  if (input.aiBrowserOpen) return { handled: true, action: "closeAiBrowser" };
  if (input.pasteLinkOpen) return { handled: true, action: "closePasteLink" };
  if (input.addFromMapOpen) return { handled: true, action: "closeAddFromMap" };
  if (input.addPlaceOpen) return { handled: true, action: "closeAddPlace" };
  if (input.selectedPersonId) return { handled: true, action: "closePersonCard" };
  if (input.connectOpen) return { handled: true, action: "closeConnectAi" };
  if (input.peopleOpen) return { handled: true, action: "closePeople" };
  if (input.tasteOpen) return { handled: true, action: "closeTaste" };
  if (input.tripOpen) return { handled: true, action: "closeTrip" };
  if (input.mapListOpen) return { handled: true, action: "closeMapList" };
  if (input.filterSheetOpen) return { handled: true, action: "closeFilterSheet" };
  if (input.mapMenuOpen) return { handled: true, action: "closeMapMenu" };
  if (input.mapKeyOpen) return { handled: true, action: "closeMapKey" };
  if (input.selectedPlaceId) return { handled: true, action: "closePlaceCard" };
  if (input.sheetIndex >= 1) return { handled: true, action: "collapseBottomSheet" };
  return { handled: false };
}