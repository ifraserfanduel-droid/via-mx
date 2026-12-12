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
  assert(html.includes("Fieldnote"), "home missing Fieldnote");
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

  const init = await rpc(key, 1, "initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "smoke", version: "0.0.0" },
  });
  assert(init.serverInfo?.name === "fieldnote", "initialize did not identify fieldnote");

  const listed = await rpc(key, 2, "tools/list", {});
  const names = listed.tools.map((tool) => tool.name);
  for (const name of expectedTools) assert(names.includes(name), `missing tool ${name}`);

  const mapsPayload = JSON.parse((await callTool(key, 3, "list_maps", {})).content[0].text);
  const tulumMap = mapsPayload.find((map) => map.slug === "tulum-long-weekend");
  assert(tulumMap, "list_maps missing Tulum");

  const itinerary = JSON.parse(
    (await callTool(key, 4, "get_itinerary", { map_id: tulumMap.id })).content[0].text,
  );
  const route = JSON.parse(
    (
      await callTool(key, 5, "get_day_route_url", {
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
