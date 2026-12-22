import assert from "node:assert/strict";
import test from "node:test";

import { isProviderCallback, parseApprovalRequest } from "./connector-approval.ts";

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
  assert.equal(isProviderCallback("http://chatgpt.com/cb", "chatgpt"), false);
  assert.equal(isProviderCallback("https://chatgpt.com.evil.example/cb", "chatgpt"), false);
});

test("ignores other sites and other pages", () => {
  const redirect = "https://claude.ai/api/mcp/auth_callback";
  assert.equal(parseApprovalRequest(`https://evil.example/oauth/authorize?${query(redirect)}`, "claude", ORIGIN), null);
  assert.equal(parseApprovalRequest(`${ORIGIN}/privacy?${query(redirect)}`, "claude", ORIGIN), null);
  const offsite = `${ORIGIN}/login?next=${encodeURIComponent(`//evil.example/oauth/authorize?${query(redirect)}`)}`;
  assert.equal(parseApprovalRequest(offsite, "claude", ORIGIN), null);
});
