import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { test } from "node:test";

import { appleClientSecret, appleKeyConfig, revokeAppleAccess, revokeAppleRefreshToken } from "./apple-revoke";

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const config = {
  teamId: "TEAM",
  keyId: "KEY",
  clientId: "com.example.app",
  privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
};

const idToken = (sub: string) => `x.${Buffer.from(JSON.stringify({ sub })).toString("base64url")}.y`;

function fakeApple(sub: string, revokeStatus = 200) {
  const calls: { url: string; body: URLSearchParams }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: new URLSearchParams(String(init.body)) });
    if (url.endsWith("/auth/token")) return Response.json({ refresh_token: "refresh", id_token: idToken(sub) });
    return new Response(null, { status: revokeStatus });
  }) as unknown as typeof fetch;
  return { calls, fetcher };
}

test("client secret is an ES256 token Apple can verify", () => {
  const [header, claims, signature] = appleClientSecret(config, 1000).split(".");
  const valid = verify(
    "sha256",
    Buffer.from(`${header}.${claims}`),
    { key: publicKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(signature, "base64url"),
  );
  assert.equal(valid, true);
  assert.equal(JSON.parse(Buffer.from(claims, "base64url").toString()).sub, "com.example.app");
});

test("exchanges the code and revokes the refresh token", async () => {
  const apple = fakeApple("user-1");
  await revokeAppleAccess({ authorizationCode: "code", expectedSubject: "user-1" }, config, apple.fetcher);
  assert.equal(apple.calls.length, 2);
  assert.equal(apple.calls[0].body.get("code"), "code");
  assert.equal(apple.calls[1].body.get("token"), "refresh");
});

test("refuses a code from a different Apple ID", async () => {
  const apple = fakeApple("someone-else");
  await assert.rejects(
    revokeAppleAccess({ authorizationCode: "code", expectedSubject: "user-1" }, config, apple.fetcher),
    /same Apple ID/,
  );
  assert.equal(apple.calls.length, 1);
});

test("fails when Apple rejects the revocation", async () => {
  const apple = fakeApple("user-1", 400);
  await assert.rejects(
    revokeAppleAccess({ authorizationCode: "code", expectedSubject: "user-1" }, config, apple.fetcher),
    /could not remove access/,
  );
});

test("key config is absent until all values are set", () => {
  assert.equal(appleKeyConfig({ APPLE_TEAM_ID: "T", APPLE_KEY_ID: "K" }), null);
});

test("revokes a web sign-in with the ID it was issued to", async () => {
  const apple = fakeApple("user-1");
  await revokeAppleRefreshToken("web-token", { ...config, clientId: "com.example.web" }, apple.fetcher);
  assert.equal(apple.calls.length, 1);
  assert.equal(apple.calls[0].body.get("client_id"), "com.example.web");
  assert.equal(apple.calls[0].body.get("token"), "web-token");
});
