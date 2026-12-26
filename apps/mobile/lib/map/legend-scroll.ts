/** Body of the top map chrome below the status bar: wordmark row plus a gap. */
export const LEGEND_TOP_CHROME_BODY = 56;
/** The key panel sits above the layers button. The button height plus the panel's bottom margin. */
export const LEGEND_TOGGLE_CLEARANCE = 48;
/** Vertical padding inside the key panel. The scrollport is inside that padding. */
export const LEGEND_PANEL_PADDING = 12;
export const LEGEND_MIN_SCROLL_HEIGHT = 48;
const PEEK_SHEET_HEIGHT = 120;

/** Distance from the bottom of the screen to the legend toggle. */
export function legendSlotBottom({
  windowHeight,
  bottomInset,
  sheetIndex,
  topInset,
}: {
  windowHeight: number;
  bottomInset: number;
  sheetIndex: number;
  topInset: number;
}): number {
  const sheetCover = sheetIndex >= 1 ? Math.max(0, windowHeight - topInset) : PEEK_SHEET_HEIGHT;
  return Math.max(12 + bottomInset, sheetCover + 12);
}

/**
 * Height the category list may use without covering the top chrome or the layers button.
 * Rows taller than this scroll inside the panel.
 */
export function legendPanelScrollMaxHeight({
  windowHeight,
  legendBottom,
  topInset,
  topChromeBody = LEGEND_TOP_CHROME_BODY,
  toggleClearance = LEGEND_TOGGLE_CLEARANCE,
  panelPadding = LEGEND_PANEL_PADDING,
  minHeight = LEGEND_MIN_SCROLL_HEIGHT,
}: {
  windowHeight: number;
  legendBottom: number;
  topInset: number;
  topChromeBody?: number;
  toggleClearance?: number;
  panelPadding?: number;
  minHeight?: number;
}): number {
  const available = windowHeight - legendBottom - topInset - topChromeBody - toggleClearance - panelPadding;
  if (!Number.isFinite(available)) return minHeight;
  return Math.max(minHeight, Math.floor(available));
}

/** Definite scrollport height. Content taller than the max stays inside it and scrolls. */
export function legendScrollViewportHeight(contentHeight: number, maxHeight: number): number {
  if (!(maxHeight > 0)) return LEGEND_MIN_SCROLL_HEIGHT;
  if (!(contentHeight > 0)) return maxHeight;
  return Math.min(Math.ceil(contentHeight), maxHeight);
}

export function legendCanScroll(contentHeight: number, maxHeight: number): boolean {
  return contentHeight > legendScrollViewportHeight(contentHeight, maxHeight) + 0.5;
}
