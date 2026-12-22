import assert from "node:assert/strict";
import test from "node:test";

import { isProviderCallback } from "../../../../packages/shared/src/ai/connector-callbacks.ts";
import { isConnectorSettingsPage, parseApprovalRequest } from "./connector-approval.ts";

const ORIGIN = "https://via-mx.vercel.app";
const query = (redirect: string) =>
  `client_id=c1&code_challenge=abc&response_type=code&redirect_uri=${encodeURIComponent(redirect)}`;
const consent = (redirect: string) => `${ORIGIN}/oauth/authorize?${query(redirect)}`;

test("reads the approval from the consent page and from the sign-in page leading to it", () => {
  const url = consent("https://chatgpt.com/connector_platform_oauth_redirect");
  assert.equal(parseApprovalRequest(url, "chatgpt", ORIGIN)?.client_id, "c1");
  const login = `${ORIGIN}/login?next=${encodeURIComponent(url.slice(ORIGIN.length))}`;
  assert.equal(parseApprovalRequest(login, "chatgpt", ORIGIN)?.client_id, "c1");
});

test("ignores requests that would send the approval anywhere but the open provider", () => {
  assert.equal(parseApprovalRequest(consent("https://evil.example/cb"), "chatgpt", ORIGIN), null);
  assert.equal(parseApprovalRequest(consent("https://claude.ai/api/mcp/auth_callback"), "chatgpt", ORIGIN), null);
  const path = "/connector_platform_oauth_redirect";
  assert.equal(isProviderCallback(`https://chatgpt.com${path}`, "chatgpt"), true);
  assert.equal(isProviderCallback("https://chatgpt.com/connector/oauth/abc_123", "chatgpt"), true);
  assert.equal(isProviderCallback("https://chatgpt.com/share/abc", "chatgpt"), false);
  assert.equal(isProviderCallback(`http://chatgpt.com${path}`, "chatgpt"), false);
  assert.equal(isProviderCallback(`https://chatgpt.com.evil.example${path}`, "chatgpt"), false);
});

test("ignores other sites and other pages", () => {
  const redirect = "https://claude.ai/api/mcp/auth_callback";
  assert.equal(parseApprovalRequest(`https://evil.example/oauth/authorize?${query(redirect)}`, "claude", ORIGIN), null);
  assert.equal(parseApprovalRequest(`${ORIGIN}/privacy?${query(redirect)}`, "claude", ORIGIN), null);
  const offsite = `${ORIGIN}/login?next=${encodeURIComponent(`//evil.example/oauth/authorize?${query(redirect)}`)}`;
  assert.equal(parseApprovalRequest(offsite, "claude", ORIGIN), null);
});

test("only the provider's own connector settings lead to the prompt", () => {
  assert.equal(isConnectorSettingsPage("https://chatgpt.com/plugins", "chatgpt"), true);
  assert.equal(isConnectorSettingsPage("https://chatgpt.com/#settings/Connectors", "chatgpt"), true);
  assert.equal(isConnectorSettingsPage("https://claude.ai/settings/connectors", "claude"), true);
  assert.equal(isConnectorSettingsPage("https://chatgpt.com/c/plugins-550e8400", "chatgpt"), false);
  assert.equal(isConnectorSettingsPage("https://chatgpt.com/share/x#settings/Connectors", "chatgpt"), false);
  assert.equal(isConnectorSettingsPage("https://chatgpt.com/c/x#settings/Connectors", "chatgpt"), false);
  assert.equal(isConnectorSettingsPage("https://evil.example/plugins", "chatgpt"), false);
  assert.equal(isConnectorSettingsPage("https://claude.ai/settings/connectors", "chatgpt"), false);
});
