import assert from "node:assert/strict";
import test from "node:test";

import { staysInWebView } from "./stays-in-web-view.ts";

test("web pages load inside the panel", () => {
  for (const url of ["https://claude.ai/new", "http://example.com", "about:blank", "blob:https://chatgpt.com/1"]) {
    assert.equal(staysInWebView(url), true, url);
  }
});

test("addresses that open another app are refused", () => {
  for (const url of ["claude://chat", "intent://claude.ai#Intent;scheme=https;end", "market://details?id=x", "tel:123"]) {
    assert.equal(staysInWebView(url), false, url);
  }
});
