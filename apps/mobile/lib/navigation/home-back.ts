export type HomeBackInput = {
  aiBrowserOpen: boolean;
  pasteLinkOpen: boolean;
  addFromMapOpen: boolean;
  addPlaceOpen: boolean;
  selectedPersonId: string | null;
  askOpen: boolean;
  connectOpen: boolean;
  peopleOpen: boolean;
  tasteOpen: boolean;
  tripOpen: boolean;
  mapSwitcherOpen: boolean;
  filterSheetOpen: boolean;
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
  | "closeAskAi"
  | "closeConnectAi"
  | "closePeople"
  | "closeTaste"
  | "closeTrip"
  | "closeMapSwitcher"
  | "closeFilterSheet"
  | "closePlaceCard"
  | "collapseBottomSheet";

/** Topmost overlay first — mirrors visual stacking on the home screen. */
export function planHomeBackPress(input: HomeBackInput): HomeBackResult {
  if (input.aiBrowserOpen) return { handled: true, action: "closeAiBrowser" };
  if (input.pasteLinkOpen) return { handled: true, action: "closePasteLink" };
  if (input.addFromMapOpen) return { handled: true, action: "closeAddFromMap" };
  if (input.addPlaceOpen) return { handled: true, action: "closeAddPlace" };
  if (input.selectedPersonId) return { handled: true, action: "closePersonCard" };
  if (input.askOpen) return { handled: true, action: "closeAskAi" };
  if (input.connectOpen) return { handled: true, action: "closeConnectAi" };
  if (input.peopleOpen) return { handled: true, action: "closePeople" };
  if (input.tasteOpen) return { handled: true, action: "closeTaste" };
  if (input.tripOpen) return { handled: true, action: "closeTrip" };
  if (input.mapSwitcherOpen) return { handled: true, action: "closeMapSwitcher" };
  if (input.filterSheetOpen) return { handled: true, action: "closeFilterSheet" };
  if (input.selectedPlaceId) return { handled: true, action: "closePlaceCard" };
  if (input.sheetIndex >= 1) return { handled: true, action: "collapseBottomSheet" };
  return { handled: false };
}