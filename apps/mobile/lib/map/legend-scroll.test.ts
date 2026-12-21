import assert from "node:assert/strict";
import test from "node:test";

import {
  legendCanScroll,
  legendPanelScrollMaxHeight,
  legendScrollViewportHeight,
  legendSlotBottom,
} from "./legend-scroll.ts";

const ROW = 48;

test("peek map keeps the key between the top chrome and the bottom sheet", () => {
  const legendBottom = legendSlotBottom({
    windowHeight: 800,
    bottomInset: 24,
    sheetIndex: 0,
    topInset: 32,
  });
  const maxHeight = legendPanelScrollMaxHeight({
    windowHeight: 800,
    legendBottom,
    topInset: 32,
  });
  assert.equal(legendBottom, 132);
  assert.ok(maxHeight > ROW * 6, `six rows must fit or scroll inside ${maxHeight}px`);
  assert.ok(maxHeight < 800 - 132 - 32, "panel stays below the status bar and above the layers button");
});

test("a list longer than the open space scrolls inside a bounded viewport", () => {
  const maxHeight = legendPanelScrollMaxHeight({
    windowHeight: 640,
    legendBottom: 132,
    topInset: 24,
  });
  const contentHeight = ROW * 12;
  const viewport = legendScrollViewportHeight(contentHeight, maxHeight);
  assert.ok(contentHeight > maxHeight);
  assert.equal(viewport, maxHeight);
  assert.equal(legendCanScroll(contentHeight, maxHeight), true);
  assert.ok(viewport + 132 + 24 < 640, "viewport does not run off the screen");
});

test("a short list sizes the viewport to its rows", () => {
  const maxHeight = 420;
  const contentHeight = ROW * 4;
  assert.equal(legendScrollViewportHeight(contentHeight, maxHeight), contentHeight);
  assert.equal(legendCanScroll(contentHeight, maxHeight), false);
});

test("a full sheet still yields a finite scrollport", () => {
  const legendBottom = legendSlotBottom({
    windowHeight: 800,
    bottomInset: 24,
    sheetIndex: 1,
    topInset: 32,
  });
  const maxHeight = legendPanelScrollMaxHeight({
    windowHeight: 800,
    legendBottom,
    topInset: 32,
  });
  assert.equal(maxHeight, 48);
  assert.equal(legendCanScroll(ROW * 8, maxHeight), true);
});
