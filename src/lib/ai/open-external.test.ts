import assert from "node:assert/strict";
import test from "node:test";

import {
  CHATGPT_ANDROID_PACKAGE,
  CHATGPT_CONNECTOR_DESCRIPTION,
  CHATGPT_CONNECTOR_NAME,
  CHATGPT_PLUGINS_URL,
  CHROME_ANDROID_PACKAGE,
  androidHttpsIntentUrl,
  chatgptConnectBrowserUrl,
  detectClientOs,
  hrefForAiOpen,
  hrefForChatgptConnect,
} from "@/lib/ai/open-external";
import { PLATFORM_CONNECT_IN_APP, PLATFORM_CONNECT_URL } from "@/lib/ai/platforms";
import { prefilledChatUrl } from "@/lib/ai/launch";

test("detectClientOs classifies Android, iOS, and desktop", () => {
  assert.equal(detectClientOs("Mozilla/5.0 (Linux; Android 14; Pixel 10)"), "android");
  assert.equal(detectClientOs("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "ios");
  assert.equal(detectClientOs("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 0), "desktop");
  assert.equal(detectClientOs("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5), "ios");
});

test("androidHttpsIntentUrl prefers the given package with a web fallback", () => {
  const https = "https://chatgpt.com/?q=hello%20world";
  const intent = androidHttpsIntentUrl(https, CHATGPT_ANDROID_PACKAGE);
  assert.match(intent, /^intent:\/\/chatgpt\.com\/\?q=hello%20world#Intent;/);
  assert.match(intent, /scheme=https;/);
  assert.match(intent, new RegExp(`package=${CHATGPT_ANDROID_PACKAGE};`));
  assert.match(intent, /S\.browser_fallback_url=https%3A%2F%2Fchatgpt\.com%2F%3Fq%3Dhello%2520world;/);
  assert.match(intent, /;end$/);
});

test("hrefForAiOpen uses ChatGPT app Intent URLs only for Ask-style opens on Android", () => {
  const chat = prefilledChatUrl("chatgpt", "pin cafes");
  const claude = prefilledChatUrl("claude", "pin cafes");
  assert.equal(hrefForAiOpen(chat, { provider: "chatgpt", os: "desktop" }), chat);
  assert.equal(hrefForAiOpen(chat, { provider: "chatgpt", os: "ios" }), chat);
  assert.equal(hrefForAiOpen(claude, { provider: "claude", os: "android" }), claude);
  const android = hrefForAiOpen(chat, { provider: "chatgpt", os: "android" });
  assert.match(android, /^intent:\/\//);
  assert.match(android, /package=com\.openai\.chatgpt;/);
});

test("Connect opens Plugins in the browser, not the ChatGPT app", () => {
  const browser = chatgptConnectBrowserUrl();
  assert.equal(browser, `${CHATGPT_PLUGINS_URL}?no_universal_links=1`);
  assert.equal(PLATFORM_CONNECT_URL.chatgpt, CHATGPT_PLUGINS_URL);
  assert.equal(PLATFORM_CONNECT_IN_APP.chatgpt, false);
  assert.equal(PLATFORM_CONNECT_IN_APP.claude, true);

  assert.equal(hrefForChatgptConnect("desktop"), browser);
  assert.equal(hrefForChatgptConnect("ios"), browser);

  const android = hrefForChatgptConnect("android");
  assert.match(android, /^intent:\/\//);
  assert.match(android, new RegExp(`package=${CHROME_ANDROID_PACKAGE};`));
  assert.doesNotMatch(android, /package=com\.openai\.chatgpt;/);
  assert.match(android, /no_universal_links=1/);
});

test("ChatGPT connector form copy values are set", () => {
  assert.equal(CHATGPT_CONNECTOR_NAME, "Via-MX");
  assert.match(CHATGPT_CONNECTOR_DESCRIPTION, /Taste Profile/);
});

test("prefilled ChatGPT chat still uses the observed ?q= universal-link form", () => {
  assert.equal(prefilledChatUrl("chatgpt", "hi there"), "https://chatgpt.com/?q=hi%20there");
});
