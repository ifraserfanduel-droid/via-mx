import { createHash } from "node:crypto";
import { playbookPrompt } from "../src/lib/ai/launch.ts";
import { buildViaMxPrompt } from "../src/lib/ai/prompt-builder.ts";
import { ICONS, resolveIconKey } from "../src/lib/icons/catalog.ts";
import { parseIconMode } from "../src/lib/icons/mode.ts";
import { presentSlices } from "../src/lib/icons/present.ts";
import { defaultComposition } from "../src/lib/places/composition.ts";
import {
  clearLegendFilters,
  emptyFilters,
  legendFilterActive,
  legendFilterTag,
  toggleLegendFilter,
  visiblePlaces,
} from "../src/lib/domain/filters.ts";
import { emptyProfile, unionDietary } from "../src/lib/profile/model.ts";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";

const expectedTools = [
  "accept_plan_proposal",
  "add_itinerary_stop",
  "add_place",
  "add_place_note",
  "add_place_source",
  "backfill_dietary_signals",
  "bulk_add_places",
  "check_saved_places",
  "clear_test_run",
  "create_list",
  "create_map",
  "delete_list",
  "delete_place",
  "discard_plan_proposal",
  "find_menu",
  "generate_plan",
  "get_ai_guide",
  "get_day_route_url",
  "get_group_preferences",
  "get_itinerary",
  "get_map",
  "get_map_activity",
  "get_place_details",
  "get_playbook",
  "get_user_profile",
  "import_link",
  "list_lists",
  "list_maps",
  "list_place_sources",
  "list_places",
  "list_playbooks",
  "list_test_run_results",
  "list_visited_places",
  "mark_visited",
  "remove_itinerary_stop",
  "reorder_itinerary_stops",
  "save_test_run_place",
  "search_places",
  "set_map_sharing",
  "set_place_composition",
  "start_request",
  "swap_stop_options",
  "update_list",
  "update_map",
  "update_place",
  "update_user_profile",
  "upsert_trip_day",
];

function checkPrompt() {
  const profile = emptyProfile();
  profile.homeCity = "Edinburgh";
  profile.tasteProfile.dietary = ["Vegetarian"];
  profile.tasteProfile.dealbreakers = "No tourist traps";
  const prompt = buildViaMxPrompt({ profile, map: argumentsMap() });
  assert(prompt.includes("get_ai_guide"), "prompt missing get_ai_guide");
  assert(prompt.includes("get_user_profile"), "prompt missing get_user_profile");
  assert(prompt.includes("Tulum"), "prompt missing the destination");
  assert(prompt.includes("Papaya Playa Project"), "prompt missing the stay");
  assert(!prompt.includes("Vegetarian"), "prompt should not embed the taste profile");
  assert(prompt.length < 400, "prompt is still an instruction wall");
  const local = buildViaMxPrompt({
    profile,
    map: { ...argumentsMap(), kind: "hometown", title: "Edinburgh", destination: "Edinburgh", tripBrief: {} },
  });
  assert(local.includes("Edinburgh"), "local prompt missing the city");
  assert(local.includes("local map"), "local prompt missing the map kind");
  const michelin = playbookPrompt({ slug: "michelin-dining", mapName: "Edinburgh" });
  assert(michelin === 'Run the Via-MX "michelin-dining" playbook on my map "Edinburgh". Call get_playbook("michelin-dining") first.', "michelin launch prompt");
  assert(!michelin.includes("\n"), "playbook prompt should be one line");
  const cuisine = playbookPrompt({ slug: "cuisine-hunt", mapName: "Edinburgh", cuisine: "mexican", cuisineLabel: "Mexican" });
  assert(cuisine.includes("(Mexican)") && cuisine.includes('cuisine: "mexican"'), "cuisine launch prompt");
  const fill = playbookPrompt({
    slug: "fill-filtered-spots",
    mapName: "Edinburgh",
    filterLabels: ["Mexican", "Great cocktails"],
    filters: ["mexican", "great-cocktails"],
  });
  assert(fill.includes("Mexican, Great cocktails") && fill.includes('"fill-filtered-spots"'), "fill launch prompt");
}

function argumentsMap() {
  return {
    id: "map",
    title: "Tulum",
    slug: "tulum",
    kind: "trip",
    destination: "Tulum",
    description: null,
    startDate: "2026-03-16",
    endDate: "2026-03-19",
    coverEmoji: "🧳",
    isPublic: false,
    shareScope: "all",
    centerLat: 20.2,
    centerLng: -87.45,
    createdAt: "2026-03-20T15:00:00.000Z",
    updatedAt: "2026-03-20T15:00:00.000Z",
    tripBrief: { stayName: "Papaya Playa Project", stayLat: 20.16, stayLng: -87.45, mustDos: "Ruins at opening" },
  };
}

function slicesOf(input) {
  const composition = defaultComposition(input);
  return Object.fromEntries((composition?.slices ?? []).map((slice) => [slice.key, slice.weight]));
}

function checkDietaryPins() {
  const paz = slicesOf({ name: "Paz Taqueria", tags: ["mexican", "restaurant", "vegan"] });
  assert(paz.mexican === 6 && paz.vegan === 2, `vegan tag on a taqueria should be 6/2, got ${JSON.stringify(paz)}`);
  const question = slicesOf({
    name: "Paz Taqueria",
    tags: ["mexican", "restaurant"],
    notes: "check which tacos are vegan",
  });
  assert(!question.vegan, "a question about vegan tacos is not a vegan slice");
  const options = slicesOf({ name: "Paz Taqueria", tags: ["mexican", "restaurant"], notes: "vegan options on the taco menu" });
  assert(options.mexican === 6 && options.vegan === 2, "vegan options is a 2/8 slice");
  const plant = slicesOf({ name: "Paz Taqueria", tags: ["mexican"], notes: "plant-based fillings" });
  assert(plant.vegan === 2, "plant-based is a vegan slice");
  const google = slicesOf({
    name: "Paz Taqueria",
    tags: ["mexican", "restaurant"],
    signals: { servesVegetarianFood: true, primaryType: "mexican_restaurant" },
  });
  assert(!google.vegan, "servesVegetarianFood alone is not a vegan pin slice");
  const vegTag = slicesOf({ name: "Paz Taqueria", tags: ["mexican", "restaurant", "vegetarian-options"] });
  assert(!vegTag.vegan, "vegetarian-options is not a vegan pin slice");
  const full = slicesOf({ name: "Vegan Mexican", tags: ["mexican", "restaurant"], signals: { primaryType: "vegan_restaurant" } });
  assert(full.vegan === 4 && full.mexican === 4, `fully vegan cuisine should be 4/4, got ${JSON.stringify(full)}`);
  const hendersons = slicesOf({ name: "Hendersons", icon: "vegan", tags: ["great-cocktails"] });
  assert(hendersons.vegan === 6 && hendersons["cocktail-bar"] === 2, "a vegan bar keeps the cocktail slice");
  const cocktailsAlias = slicesOf({ name: "Bittersweet", tags: ["craft cocktails", "bar"] });
  assert(cocktailsAlias["cocktail-bar"] === 8 || cocktailsAlias["cocktail-bar"] >= 6, `craft cocktails alias should pick cocktail-bar, got ${JSON.stringify(cocktailsAlias)}`);
  assert(
    unionDietary([["Vegan"], ["None"], ["Gluten-free"]], ["Vegetarian"]).join(",") === "Vegan,Gluten-free,Vegetarian",
    "dietary union keeps every real need and drops None",
  );
}

function checkIcons() {
  assert(resolveIconKey("🌮") === "tacos", "taco emoji maps to tacos");
  assert(resolveIconKey("🇲🇽") === "mexican", "a cuisine flag maps to its dish icon");
  assert(resolveIconKey("not-an-icon") === "pin", "an unknown icon falls back to pin");
  const shown = presentSlices([
    { key: "seafood", weight: 5 },
    { key: "cocktail-bar", weight: 2 },
    { key: "vegan", weight: 1 },
  ]);
  assert(
    shown.length === 2 && shown[0]?.key === "seafood" && shown[0].weight === 6 && shown[1]?.weight === 2,
    `a 1/8 slice folds into the largest, got ${JSON.stringify(shown)}`,
  );
  assert(parseIconMode("mono") === "mono" && parseIconMode("coloured") === "coloured" && parseIconMode("nope") === "mono", "icon mode defaults to mono");
  assert(emptyProfile().iconMode === "mono", "a new profile starts in mono");
  const ids = ICONS.map((icon) => icon.id);
  assert(new Set(ids).size === ids.length, "icon ids are unique");
}

function checkLegendFilters() {
  const map = { countryCode: "GB", centerLat: 55.95, centerLng: -3.19 };
  const lists = [{ id: "list", emoji: "restaurant" }];
  function pin(id, slices, tags) {
    return {
      id,
      listId: "list",
      name: id,
      icon: slices[0].key,
      tags,
      visited: false,
      priceLevel: null,
      lat: 55.95,
      lng: -3.19,
      composition: { source: "user", slices },
    };
  }
  const split = pin("split", [{ key: "cocktail-bar", weight: 5 }, { key: "mexican", weight: 3 }], ["restaurant"]);
  const pub = pin("pub", [{ key: "pub", weight: 8 }], ["pub"]);
  const folded = pin("folded", [{ key: "seafood", weight: 7 }, { key: "vegan", weight: 1 }], ["seafood"]);
  const tagged = pin("tagged", [{ key: "restaurant", weight: 8 }], ["vegan", "outdoor-seating"]);
  const snapshot = { places: [split, pub, folded, tagged], stops: [], lists, map };
  const ids = (filters) => visiblePlaces(snapshot, filters).map((place) => place.id);

  assert(legendFilterTag("cocktail-bar") === "great-cocktails", "cocktail icon uses the cocktails chip");
  assert(legendFilterTag("wine-bar") === "wine-bar", "wine bar keeps its filter tag");
  let filters = toggleLegendFilter(emptyFilters, "cocktail-bar");
  assert(filters.tags.join() === "great-cocktails", "legend toggle writes the shared tag");
  assert(legendFilterActive({ ...emptyFilters, tags: ["great-cocktails"] }, "cocktail-bar"), "the cocktails chip lights the legend");
  let shown = ids(filters);
  assert(shown.includes("split") && !shown.includes("pub"), `a cocktail slice matches without the tag, got ${shown}`);

  filters = toggleLegendFilter(filters, "mexican");
  shown = ids(filters);
  assert(shown.length === 1 && shown[0] === "split", `a split pin matches when each selected tag hits a slice, got ${shown}`);

  filters = toggleLegendFilter(toggleLegendFilter(emptyFilters, "mexican"), "mexican");
  assert(filters.tags.length === 0, "toggling a legend icon again clears it");

  shown = ids(toggleLegendFilter(emptyFilters, "vegan"));
  assert(shown.includes("tagged") && !shown.includes("folded") && !shown.includes("split"), `a folded slice stays hidden and a tag still matches, got ${shown}`);

  filters = toggleLegendFilter(toggleLegendFilter(emptyFilters, "pub"), "cocktail-bar");
  filters = { ...filters, tags: [...filters.tags, "outdoor-seating"] };
  assert(ids(filters).length === 0, "every selected tag still has to match");
  const cleared = clearLegendFilters(filters, ["pub", "cocktail-bar"]);
  assert(cleared.tags.join() === "outdoor-seating", "clear drops legend tags and keeps the other chip");
  assert(legendFilterActive({ ...emptyFilters, tags: ["wine-bar", "vegan"] }, "wine-bar"), "wine bar chip and legend share state");
  assert(legendFilterActive({ ...emptyFilters, tags: ["wine-bar", "vegan"] }, "vegan"), "vegan chip and legend share state");
}

async function main() {
  checkIcons();
  checkPrompt();
  checkDietaryPins();
  checkLegendFilters();
  const home = await fetch(`${base}/`);
  const html = await home.text();
  assert(home.ok, `home status ${home.status}`);
  assert(html.includes("Via-MX"), "home missing Via-MX");
  assert(html.includes("Tulum"), "home missing Tulum demo");
  const key = html.match(/data-demo-key="([^"]+)"/)?.[1];
  assert(key, "home missing demo API key");

  const guide = await fetch(`${base}/ai-guide.md`);
  const guideText = await guide.text();
  assert(guide.ok, `ai-guide status ${guide.status}`);
  assert(guide.headers.get("content-type")?.includes("text/markdown"), "ai-guide content type is not markdown");
  assert(guide.headers.get("access-control-allow-origin") === "*", "ai-guide missing CORS");
  assert(guideText.includes("get_user_profile") && guideText.includes("search_places"), "ai-guide is missing the playbook");
  assert(guideText.includes("mark_visited"), "ai-guide is missing mark_visited");

  const connections = await fetch(`${base}/api/oauth/connections`);
  const connectionBody = await connections.json();
  assert(connections.ok, `connections status ${connections.status}`);
  assert(Array.isArray(connectionBody.connections), "connections payload is missing the list");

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
  assert(init.instructions.includes("get_user_profile"), "initialize missing get_user_profile instructions");
  assert(init.instructions.includes("get_ai_guide"), "initialize missing get_ai_guide instructions");
  assert(init.capabilities?.prompts, "initialize did not advertise prompts");
  assert(init.capabilities?.resources, "initialize did not advertise resources");

  const prompts = await rpc(key, 2, "prompts/list", {});
  const promptNames = prompts.prompts.map((prompt) => prompt.name);
  for (const name of ["plan_trip", "build_city_guide", "add_places_from_notes", "log_visited"]) {
    assert(promptNames.includes(name), `missing prompt ${name}`);
  }
  const plan = await rpc(key, 3, "prompts/get", { name: "plan_trip", arguments: { destination: "Mexico City", days: "4" } });
  assert(plan.messages?.[0]?.content?.text?.includes("Mexico City"), "plan_trip prompt ignored the destination");

  const resources = await rpc(key, 9, "resources/list", {});
  const guideResource = resources.resources?.find((resource) => resource.uri === "via-mx://guide.md");
  assert(guideResource, "resources/list missing via-mx://guide.md");
  assert(guideResource.mimeType === "text/markdown", "guide resource mime type is wrong");
  assert(guideResource.title === "Via-MX AI Guide" || guideResource.name === "Via-MX AI Guide", "guide resource title is wrong");
  const read = await rpc(key, 10, "resources/read", { uri: "via-mx://guide.md" });
  assert(read.contents?.[0]?.mimeType === "text/markdown", "resources/read mime type is wrong");
  assert(read.contents[0].text.includes("search_places"), "resources/read is missing the playbook");

  const listed = await rpc(key, 4, "tools/list", {});
  const names = listed.tools.map((tool) => tool.name);
  for (const name of expectedTools) assert(names.includes(name), `missing tool ${name}`);

  const mapsPayload = JSON.parse((await callTool(key, 5, "list_maps", {})).content[0].text);
  const tulumMap = mapsPayload.find((map) => map.slug === "tulum-long-weekend");
  assert(tulumMap, "list_maps missing Tulum");
  assert(tulumMap.trip_brief && typeof tulumMap.trip_brief === "object", "list_maps missing trip_brief");
  assert(tulumMap.memberCount > 1, "Tulum is not marked shared");
  const people = await (await fetch(`${base}/api/maps/${tulumMap.id}/members`)).json();
  assert(people.members?.some((member) => member.displayName === "Maya"), "Tulum missing collaborator Maya");
  const createdInvite = await (
    await fetch(`${base}/api/maps/${tulumMap.id}/invites`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: "editor" }),
    })
  ).json();
  assert(createdInvite.invite?.path?.startsWith("/join/"), "invite link was not created");
  const invitePreview = await (await fetch(`${base}/api/invites/${createdInvite.invite.token}`)).json();
  assert(invitePreview.title === "Tulum long weekend", "invite preview is missing the trip title");
  const joinPage = await (await fetch(`${base}/join/${createdInvite.invite.token}`)).text();
  assert(joinPage.includes("Tulum long weekend") && joinPage.includes("data-join-title"), "join page preview");
  const locations = await (await fetch(`${base}/api/maps/${tulumMap.id}/locations`)).json();
  assert(locations.locations?.some((pin) => pin.name === "Maya" && pin.isLive), "Maya live location pin");

  const guideTool = (await callTool(key, 11, "get_ai_guide", {})).content[0].text;
  assert(guideTool.includes("# Via-MX AI guide"), "get_ai_guide did not return the manual");
  assert(guideTool.includes("get_user_profile"), "get_ai_guide is missing the workflow");
  assert(guideTool.includes('icon: "mexican"'), "get_ai_guide is missing cuisine pin icons");
  assert(guideTool.includes("great-cocktails"), "get_ai_guide is missing structured tags");
  assert(guideTool.includes("get_playbook"), "get_ai_guide is missing playbooks");
  assert(guideTool.includes("michelin-dining"), "get_ai_guide is missing playbook slugs");
  const playbooks = JSON.parse((await callTool(key, 19, "list_playbooks", {})).content[0].text);
  assert(playbooks.some((playbook) => playbook.slug === "michelin-dining" && playbook.scope), "list_playbooks missing Michelin");
  assert(playbooks.some((playbook) => playbook.slug === "authentic-local"), "list_playbooks missing authentic-local");
  assert(playbooks.some((playbook) => playbook.slug === "museums-and-culture"), "list_playbooks missing museums-and-culture");
  assert(playbooks.some((playbook) => playbook.slug === "family-and-kids"), "list_playbooks missing family-and-kids");
  assert(playbooks.some((playbook) => playbook.slug === "bars"), "list_playbooks missing bars");
  assert(playbooks.some((playbook) => playbook.slug === "cocktail-and-wine"), "list_playbooks missing cocktails");
  const michelinMd = (await callTool(key, 20, "get_playbook", { slug: "michelin-dining", map_name: "Edinburgh" })).content[0].text;
  assert(michelinMd.includes("fine-dining") && michelinMd.includes("tasting-menu"), "michelin playbook is thin");
  const cuisineMd = (await callTool(key, 21, "get_playbook", { slug: "cuisine-hunt", cuisine: "mexican", map_name: "Edinburgh" })).content[0].text;
  assert(cuisineMd.includes('icon: "mexican"') && !cuisineMd.includes("🇲🇽"), "cuisine playbook should use the dish icon, not a flag");
  const fillMd = (
    await callTool(key, 22, "get_playbook", {
      slug: "fill-filtered-spots",
      filters: ["mexican", "great-cocktails"],
      map_name: "Edinburgh",
    })
  ).content[0].text;
  assert(fillMd.includes("mexican") && fillMd.includes("great-cocktails"), "fill playbook missing filters");
  const localMd = (await callTool(key, 23, "get_playbook", { slug: "authentic-local", map_name: "Edinburgh" })).content[0].text;
  assert(localMd.includes("local-favourite") && localMd.includes("hidden-gem"), "authentic-local playbook");
  const museumMd = (await callTool(key, 24, "get_playbook", { slug: "museums-and-culture" })).content[0].text;
  assert(museumMd.includes('icon: "museum"') && museumMd.includes("booking-needed"), "museums playbook");
  const familyMd = (await callTool(key, 25, "get_playbook", { slug: "family-and-kids" })).content[0].text;
  assert(familyMd.includes("kid-friendly") && familyMd.includes("playground"), "family playbook");
  const routeMd = (await callTool(key, 26, "get_playbook", { slug: "multi-stop-trip", map_name: "Rome → Florence" })).content[0].text;
  assert(routeMd.includes("trip_brief.stops") && routeMd.includes("chronological order"), "multi-stop playbook");
  const ideas = await (await fetch(`${base}/api/places/suggestions?destination=Rome&tripType=city`)).json();
  const ideaNames = (ideas.suggestions ?? []).map((item) => item.name);
  assert(ideaNames.includes("Colosseum") && ideaNames.includes("Pantheon"), `Rome suggestions: ${ideaNames.join(", ")}`);
  const publicPlaybook = await fetch(`${base}/playbooks/michelin-dining.md`);
  assert(publicPlaybook.ok && (publicPlaybook.headers.get("content-type") || "").includes("text/markdown"), "playbook markdown route");
  assert((await publicPlaybook.text()).includes("booking-needed"), "public playbook markdown is missing the steps");
  const barsMd = (await callTool(key, 27, "get_playbook", { slug: "bars", map_name: "Edinburgh" })).content[0].text;
  assert(barsMd.includes('icon: "pub"') && barsMd.includes("craft-beer") && barsMd.includes("`bar`") && barsMd.includes("wine-bar"), "bars playbook");
  const publicBars = await fetch(`${base}/playbooks/bars.md`);
  assert(publicBars.ok && (await publicBars.text()).includes("craft-beer"), "public bars playbook");

  const profile = JSON.parse((await callTool(key, 8, "get_user_profile", {})).content[0].text);
  assert(profile.taste_profile && Array.isArray(profile.taste_profile.dietary), "get_user_profile missing taste_profile");

  const launched = await fetch(`${base}/api/maps/${tulumMap.id}/ai-events`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      provider: "claude",
      prompt_text: 'Using my Via-MX map "Tulum", suggest dinner spots.',
      summary: "Dinner spots",
    }),
  });
  assert(launched.ok, `prompt launch status ${launched.status}`);
  const history = await (await fetch(`${base}/api/maps/${tulumMap.id}/ai-events`)).json();
  assert(history.events?.some((event) => event.kind === "prompt_launched" && event.summary === "Dinner spots"), "ai-events missing the launch");
  const badThread = await fetch(`${base}/api/maps/${tulumMap.id}/ai-thread`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ai_thread_url: "http://example.com/chat" }),
  });
  assert(badThread.status === 400, `http thread should be rejected, got ${badThread.status}`);
  const savedThread = await fetch(`${base}/api/maps/${tulumMap.id}/ai-thread`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ai_thread_url: "https://claude.ai/chat/demo" }),
  });
  assert(savedThread.ok, `thread save status ${savedThread.status}`);
  const preferred = await fetch(`${base}/api/profile`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ preferred_ai: "grok" }),
  });
  const preferredBody = await preferred.json();
  assert(preferred.ok && preferredBody.preferred_ai === "grok", "preferred_ai was not saved");
  const dinnerPlaces = JSON.parse(
    (await callTool(key, 14, "list_places", { map_id: tulumMap.id, tags: ["dinner", "great-cocktails"] })).content[0].text,
  );
  const hartwood = dinnerPlaces.find((place) => place.name === "Hartwood");
  assert(hartwood, "list_places missed Hartwood for dinner + cocktails");
  assert(hartwood.icon === "seafood" && hartwood.priceLevel === 3, "Hartwood icon or price_level is wrong");
  assert(Array.isArray(hartwood.tags) && hartwood.tags.includes("seafood"), "Hartwood tags missing");
  const edinburghMap = mapsPayload.find((map) => map.slug === "edinburgh-city-guide");
  assert(edinburghMap, "list_maps missing Edinburgh");
  const wine = JSON.parse(
    (await callTool(key, 15, "list_places", { map_id: edinburghMap.id, tags: ["great-cocktails", "wine-bar"] })).content[0].text,
  );
  assert(wine.some((place) => place.name === "The Devil's Advocate"), "wine + cocktails filter missed Devil's Advocate");
  const vegan = JSON.parse(
    (await callTool(key, 16, "list_places", { map_id: edinburghMap.id, tags: ["great-cocktails", "vegan"] })).content[0].text,
  );
  assert(vegan.some((place) => place.name === "Hendersons"), "vegan + cocktails filter missed Hendersons");
  const steak = JSON.parse(
    (await callTool(key, 17, "list_places", { map_id: edinburghMap.id, tags: ["great-cocktails", "steak"] })).content[0].text,
  );
  assert(steak.some((place) => place.name === "The Witchery"), "steak + cocktails filter missed The Witchery");
  const mexican = JSON.parse(
    (
      await callTool(key, 18, "list_places", {
        map_id: edinburghMap.id,
        tags: ["mexican", "restaurant", "bar", "great-cocktails"],
      })
    ).content[0].text,
  );
  assert(mexican.some((place) => place.icon === "mexican" && place.name === "El Cartel"), "mexican flag place missing");
  const question = (await callTool(key, 28, "start_request", { request: "is Hendersons open today?", kind: "answer", map_name: "Edinburgh" })).content[0].text;
  assert(question.includes("hoursToday") && question.includes("Hendersons"), "start_request is missing the hours rule or the map");
  assert(!question.includes("pin_mix"), "a question should not carry the pinning rules");
  const search = (await callTool(key, 29, "start_request", { request: "find dinner", kind: "find", map_id: tulumMap.id })).content[0].text;
  assert(search.includes('"dietary"') && search.includes("more than one member") && search.includes("Menu:"), "start_request find rules are incomplete");
  const unknown = (await callTool(key, 30, "start_request", { request: "find bars", kind: "find", map_name: "Atlantis" })).content[0].text;
  assert(unknown.includes("No single map matches") && unknown.includes("Tulum"), "an unknown map should list the maps");
  const again = vegan.find((place) => place.name === "Hendersons");
  const repeat = {
    list_id: again.listId,
    google_place_id: again.googlePlaceId,
    research_notes: "Smoke test note.",
    sources: [{ type: "blog", url: "https://example.com/hendersons", title: "Example" }],
  };
  const countPlaces = async () => JSON.parse((await callTool(key, 31, "list_places", { map_id: edinburghMap.id })).content[0].text).length;
  const before = await countPlaces();
  const single = JSON.parse((await callTool(key, 32, "add_place", repeat)).content[0].text);
  const bulk = JSON.parse((await callTool(key, 33, "bulk_add_places", { places: [repeat] })).content[0].text);
  assert(single.already_on_map && single.id === again.id && bulk[0].already_on_map, "a saved place was not recognised");
  assert((await countPlaces()) === before, "adding a saved place again made a duplicate pin");

  const mapDetails = JSON.parse((await callTool(key, 12, "get_map", { map_id: tulumMap.id })).content[0].text);
  assert(Array.isArray(mapDetails.ai_events), "get_map missing ai_events");
  assert(mapDetails.ai_thread_url === "https://claude.ai/chat/demo", "get_map missing the saved thread");
  const activity = JSON.parse((await callTool(key, 13, "get_map_activity", { map_id: tulumMap.id })).content[0].text);
  assert(activity.some((event) => event.summary === "Dinner spots"), "get_map_activity missing the launch");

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
