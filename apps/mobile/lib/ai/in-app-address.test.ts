import assert from "node:assert/strict";
import test from "node:test";

import { opensInApp } from "./in-app-address.ts";

const own = ["https://via-mx.vercel.app", "https://project.supabase.co"];

test("assistants, their sign-in pages and Via-MX open in the app", () => {
  for (const url of [
    "https://claude.ai/new",
    "https://www.chatgpt.com/c/1",
    "https://auth.openai.com/authorize",
    "https://accounts.x.ai/sign-in",
    "https://accounts.google.com/signin",
    "https://accounts.google.co.uk/accounts/SetSID",
    "https://appleid.apple.com/auth/authorize",
    "https://x.com/i/oauth2/authorize?client_id=1",
    "https://api.x.com/oauth/authenticate",
    "https://via-mx.vercel.app/oauth/authorize",
    "https://project.supabase.co/auth/v1/authorize",
    "about:blank",
    "blob:https://chatgpt.com/1",
  ]) {
    assert.equal(opensInApp(url, own), true, url);
  }
});

test("every other website opens in the browser", () => {
  for (const url of [
    "https://www.opentable.co.uk/r/the-kitchin",
    "https://www.google.com/maps/dir/?api=1",
    "https://www.google.com/search?q=x",
    "https://x.com/someone/status/1",
    "https://x.com/i/trending",
    "https://notclaude.ai/",
    "https://claude.ai.example.com/",
    "https://example.com/?next=https://claude.ai",
    "https://claude.ai@example.com/",
    "https://accounts.google.example.com/",
    "http://via-mx.vercel.app/",
    "not an address",
  ]) {
    assert.equal(opensInApp(url, own), false, url);
  }
});
