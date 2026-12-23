import assert from "node:assert/strict";
import test from "node:test";

import { createLiveHandlers } from "./live-handlers.ts";

test("either copy of the screen can shut down without disconnecting the other", () => {
  for (const closing of ["older", "newer"]) {
    const handlers = createLiveHandlers<string>();
    const release = { older: handlers.register("older"), newer: handlers.register("newer") };
    release[closing as "older" | "newer"]();
    assert.equal(handlers.current(), closing === "older" ? "newer" : "older");
  }
});

test("nothing is left once every screen has gone", () => {
  const handlers = createLiveHandlers<string>();
  handlers.register("only")();
  assert.equal(handlers.current(), null);
});
