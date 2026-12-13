import { createHash } from "node:crypto";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";

const expectedTools = [
  "add_itinerary_stop",
  "add_place",
  "create_list",
  "create_map",
  "delete_list",
  "delete_place",
  "get_day_route_url",
  "get_itinerary",
  "get_map",
  "get_place_details",
  "list_lists",
  "list_maps",
  "list_visited_places",
  "mark_visited",
  "remove_itinerary_stop",
  "reorder_itinerary_stops",
  "search_places",
  "set_map_sharing",
  "update_list",
  "update_map",
  "update_place",
  "upsert_trip_day",
];

async function main() {
  const home = await fetch(`${base}/`);
  const html = await home.text();
  assert(home.ok, `home status ${home.status}`);
  assert(html.includes("Via-MX"), "home missing Via-MX");
  assert(html.includes("Tulum"), "home missing Tulum demo");
  const key = html.match(/data-demo-key="([^"]+)"/)?.[1];
  assert(key, "home missing demo API key");

  const tulum = await (await fetch(`${base}/m/tulum-long-weekend`)).text();
  assert(tulum.includes("Hartwood"), "public Tulum map missing Hartwood");
  assert(tulum.includes("Tulum Archaeological Zone"), "public Tulum map missing the ruins");

  const edinburgh = await (await fetch(`${base}/m/edinburgh-city-guide`)).text();
  assert(edinburgh.includes("Edinburgh Castle"), "public Edinburgh map missing the castle");
  assert(!edinburgh.includes("The Milkman"), "visited-only share leaked The Milkman");
  assert(!edinburgh.includes("Golden Hare"), "visited-only share leaked Golden Hare");

  const missing = await (await fetch(`${base}/m/nope-nope`)).text();
  assert(missing.includes("That map is not public"), "unknown slug did not resolve to the not-found map");

  const unauth = await fetch(`${base}/api/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "smoke", version: "0.0.0" },
      },
    }),
  });
  assert(unauth.status === 401, `unauthenticated MCP status ${unauth.status}`);
  const challengeHeader = unauth.headers.get("www-authenticate") ?? "";
  assert(challengeHeader.includes("resource_metadata="), "401 is missing OAuth resource metadata");
  assert(challengeHeader.includes("/.well-known/oauth-protected-resource"), "401 resource metadata URL is wrong");

  const resource = await fetch(`${base}/.well-known/oauth-protected-resource`);
  const resourceBody = await resource.json();
  assert(resource.headers.get("access-control-allow-origin") === "*", "protected resource missing CORS");
  assert(resourceBody.resource?.endsWith("/api/mcp"), "protected resource URL is wrong");
  assert(Array.isArray(resourceBody.authorization_servers) && resourceBody.authorization_servers.length === 1, "authorization servers missing");
  assert(resourceBody.bearer_methods_supported?.includes("header"), "bearer header method missing");
  assert(resourceBody.scopes_supported?.includes("maps:read") && resourceBody.scopes_supported?.includes("maps:write"), "scopes missing");

  const resourcePath = await (await fetch(`${base}/.well-known/oauth-protected-resource/api/mcp`)).json();
  assert(resourcePath.resource === resourceBody.resource, "path resource metadata differs");

  const authServer = await (await fetch(`${base}/.well-known/oauth-authorization-server`)).json();
  assert(authServer.authorization_endpoint?.endsWith("/oauth/authorize"), "authorization endpoint missing");
  assert(authServer.token_endpoint?.endsWith("/api/oauth/token"), "token endpoint missing");
  assert(authServer.registration_endpoint?.endsWith("/api/oauth/register"), "registration endpoint missing");
  assert(authServer.code_challenge_methods_supported?.includes("S256"), "S256 missing");
  assert(authServer.grant_types_supported?.includes("authorization_code"), "authorization_code grant missing");
  assert(authServer.grant_types_supported?.includes("refresh_token"), "refresh_token grant missing");

  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  assert(challenge === "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM", "PKCE S256 test vector failed");

  const init = await rpc(key, 1, "initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "smoke", version: "0.0.0" },
  });
  assert(init.serverInfo?.name === "via-mx", "initialize did not identify via-mx");
  assert(typeof init.instructions === "string" && init.instructions.includes("list_maps"), "initialize missing list_maps instructions");
  assert(init.instructions.includes("search_places"), "initialize missing search_places instructions");
  assert(init.capabilities?.prompts, "initialize did not advertise prompts");

  const prompts = await rpc(key, 2, "prompts/list", {});
  const promptNames = prompts.prompts.map((prompt) => prompt.name);
  for (const name of ["plan_trip", "build_city_guide", "add_places_from_notes", "log_visited"]) {
    assert(promptNames.includes(name), `missing prompt ${name}`);
  }
  const plan = await rpc(key, 3, "prompts/get", { name: "plan_trip", arguments: { destination: "Mexico City", days: "4" } });
  assert(plan.messages?.[0]?.content?.text?.includes("Mexico City"), "plan_trip prompt ignored the destination");

  const listed = await rpc(key, 4, "tools/list", {});
  const names = listed.tools.map((tool) => tool.name);
  for (const name of expectedTools) assert(names.includes(name), `missing tool ${name}`);

  const mapsPayload = JSON.parse((await callTool(key, 5, "list_maps", {})).content[0].text);
  const tulumMap = mapsPayload.find((map) => map.slug === "tulum-long-weekend");
  assert(tulumMap, "list_maps missing Tulum");

  const itinerary = JSON.parse(
    (await callTool(key, 6, "get_itinerary", { map_id: tulumMap.id })).content[0].text,
  );
  const route = JSON.parse(
    (
      await callTool(key, 7, "get_day_route_url", {
        day_id: itinerary[0].id,
        travel_mode: "walking",
      })
    ).content[0].text,
  );
  assert(route.url.includes("google.com/maps"), "day route URL is not a Google Maps link");
  assert(route.stopCount >= 2, "day route is missing stops");

  console.log(`smoke ok: ${names.length} tools, route stops ${route.stopCount}`);
}

async function callTool(key, id, name, args) {
  return rpc(key, id, "tools/call", { name, arguments: args });
}

async function rpc(key, id, method, params) {
  const response = await fetch(`${base}/api/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} failed (${response.status}): ${text.slice(0, 400)}`);
  const json = JSON.parse(text);
  if (json.error) throw new Error(`${method} error: ${JSON.stringify(json.error)}`);
  return json.result;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
