import {
  GROUP_RULE,
  HOURS_RULE,
  BOOKING_RULE,
  MENU_RULE,
  PIN_MIX_RULE,
  PLACE_NOTE_RULE,
  SEARCH_TITLE_RULE,
  REFRESH_RULE,
  REQUEST_RULE,
  SOURCES_RULE,
  VEGAN_RULE,
  PRIVATE_TASTE_RULE,
  WHO_AND_HOW_RULE,
} from "@/lib/ai/planning-rules";
import { ICON_GROUPS, PIN_ICONS } from "@/lib/places/taxonomy";
import { PLAYBOOKS } from "@/lib/ai/playbooks";

const playbookSlugs = PLAYBOOKS.map((playbook) => "`" + playbook.slug + "`").join(", ");

export const AI_GUIDE_URL = "https://via-mx.vercel.app/ai-guide.md";
export const AI_GUIDE_URI = "via-mx://guide.md";

const iconCatalog = ICON_GROUPS.map(
  (group) => `${group}: ${PIN_ICONS.filter((icon) => icon.group === group).map((icon) => `\`${icon.id}\``).join(", ")}`,
).join(". ");

/** Every pin icon and tag, shared by the guide and start_request. */
export const PIN_CATALOG_MD = `Icons — ${iconCatalog}. When a place has a distinct national cuisine, use that slug as \`icon\` even away from home. A Mexican spot in Edinburgh is \`icon: "mexican"\`. At home the map draws a restaurant, or a matching dish such as tacos, so still store the cuisine slug.

Tags — Dietary: \`vegan\`, \`vegan-options\`, \`vegetarian-options\`, \`vegetarian\`, \`gluten-free\`, \`halal\`, \`pescatarian\`, \`dairy-free\`. A pick for one person also gets \`for-{name}\` via \`for_members\`. Food and drink: \`great-cocktails\`, \`wine-bar\`, \`natural-wine\`, \`craft-beer\`, \`steak\`, \`seafood\`, \`specialty-coffee\`, \`brunch\`, \`tasting-menu\`, \`small-plates\`, \`late-night-food\`, \`bakery\`. Vibe: \`date-night\`, \`lively\`, \`quiet-intimate\`, \`hidden-gem\`, \`group-friendly\`, \`solo-friendly\`, \`local-favourite\`, \`iconic\`. Setting: \`outdoor-seating\`, \`rooftop\`, \`dog-friendly\`, \`walk-in-friendly\`, \`booking-needed\`, \`kid-friendly\`, \`good-for-work\`. Meal time: \`breakfast\`, \`lunch\`, \`dinner\`, \`drinks\`, \`late-night\`. Cuisine: the same slugs as the cuisine icons. Place type: \`restaurant\`, \`bar\`, \`cafe\`, \`pub\`. Custom slugs are allowed. \`price_level\` is 1–4 (£–££££).`;

export const VIA_MX_AI_GUIDE_MD = `# Via-MX AI guide

Via-MX is a personal map for a home city and for trips. People keep places, icon lists, and day-by-day itineraries here, then share a guide when they want. You are the assistant. Via-MX does not have its own chat.

The MCP server is https://via-mx.vercel.app/api/mcp. This file is also at ${AI_GUIDE_URL} and at \`${AI_GUIDE_URI}\`. Call \`get_ai_guide\` if you need this playbook again.

## Workflow

Reading this guide, the profile, and the map is preparation, not an answer. When the traveler has already asked for something, carry on in the same turn without waiting for another message, and always finish with a written reply in the chat.

If the \`start_request\` tool is available, call it first with the traveler's own words. It returns their taste, the map, the group's needs, and the rules that apply, so steps 1 and 2 are already done.

${REQUEST_RULE}

${HOURS_RULE}

${REFRESH_RULE}

1. Call \`get_user_profile\` first. Learn the home city, dietary requirements, food and drink vibes, interests, must-haves, budget, pace, companions, children's ages, how they get around, access needs, and dealbreakers. ${WHO_AND_HOW_RULE} ${PRIVATE_TASTE_RULE}
2. Call \`list_maps\`, then \`get_map\` for the map you will edit. Read existing places, lists, \`trip_brief\` (trip type, arrival, departure, ordered \`stops\` with dates and stay names, hotel coordinates, trip vibe, must-dos, dietaryOverride), member count, and \`ai_events\` so you continue the recent requests and edits. On a multi-stop trip, follow \`stops\` in chronological order. Reuse a map that already covers that city or trip. Do not create a duplicate. ${GROUP_RULE}
3. Call \`search_places\` before every \`add_place\`. Use the verified Google place id, coordinates, address, rating, and opening hours. Never invent coordinates or place details. ${SOURCES_RULE}
4. Group places into lists such as Food, Bars, Coffee, Activities, and Stay. Do not dump everything into one generic list.
5. On a trip, mix walkable places around the hotel or stay with the broader highlights of the destination. Build \`trip_days\` and \`itinerary_stops\` in an order that makes geographic and chronological sense.
6. On every \`add_place\`, \`bulk_add_places\`, and \`update_place\`, set one primary pin \`icon\` and every true \`tags\` slug from the catalog below, plus \`price_level\` from 1 to 4. ${SEARCH_TITLE_RULE} ${PLACE_NOTE_RULE} ${MENU_RULE} ${BOOKING_RULE} ${VEGAN_RULE}
7. Every place and every note needs a source. Pass \`sources\` with the link, handle, and a short snippet. If it is the traveler's own knowledge, set \`provenance\` to \`own_knowledge\`. If a friend recommended it, set \`provenance\` to \`friend_tip\` and \`friend_name\` to their first name. A place or a note is not saved without one of those. \`import_link\` reads public Instagram, TikTok, YouTube, and article metadata, then you choose a Google match. If that place is already on the map, the link is added as a source.
8. When they say they visited a spot, call \`mark_visited\` with their notes and rating. When the map is ready, share https://via-mx.vercel.app/ and, if it is public, https://via-mx.vercel.app/m/{slug}. Remind them they can refresh Via-MX to see the pins.
9. To fill a trip, call \`generate_plan\`. It returns a proposal from saved places, pace, opening hours, food needs, and the day's base. Locked stops stay put. A short day may include places marked Suggested. Call \`accept_plan_proposal\` only after the traveler agrees, or \`discard_plan_proposal\` to leave the plan alone. \`swap_stop_options\` lists alternatives for one stop; accept it with \`choice\` set to the index they pick. Do not rewrite itinerary stops yourself to imitate a generated plan. There is no built-in model.

## Tools

- \`start_request\` returns the taste profile, map, group needs, and rules for one request. \`get_ai_guide\` returns this manual. \`get_user_profile\` and \`update_user_profile\` read or merge the signed-in traveler's taste profile and home city. \`get_group_preferences\` returns each map member's display name and planning tastes, with private fields left out, plus the hard dietary union.
- \`list_maps\` and \`get_map\` show maps, lists, places, days, stops, \`trip_brief\`, and recent \`ai_events\`. \`get_map_activity\` returns those events on their own. \`create_map\` and \`update_map\` change the map. \`set_map_sharing\` publishes it (\`all\` or \`visited\`). \`backfill_dietary_signals\` re-tags vegan and vegetarian options from notes and stored Google signals without a refetch.
- \`list_lists\`, \`create_list\`, \`update_list\`, and \`delete_list\` manage icon lists. Pass an icon id such as \`tacos\` or \`coffee\` as \`emoji\`.
- \`search_places\` and \`get_place_details\` verify a place with Google. \`find_menu\` reads the menu from a saved place's own website. \`check_saved_places\` finds saved places that have closed or changed their hours. \`add_place\`, \`bulk_add_places\`, \`update_place\`, and \`delete_place\` save it onto a list. Each of those writes accepts \`sources\` or \`provenance\`. \`add_place_source\`, \`add_place_note\`, \`list_place_sources\`, and \`import_link\` record where a place came from. \`get_map\` and \`list_places\` return \`sources\` and \`notes\` on every place. \`list_places\` returns \`icon\`, \`tags\`, \`price_level\`, \`composition\`, and the localized \`pin\`. Its optional \`tags\` filter is AND. \`set_place_composition\` sets the pin pie: 1–3 slices of icon slugs whose weights are eighths and sum to 8, with a one-line rationale. That value overrides the suggested mix.
- \`mark_visited\` and \`list_visited_places\` record what they have already done. A strong rating is \`is_favorite\`.
- \`get_itinerary\`, \`upsert_trip_day\`, \`add_itinerary_stop\`, \`reorder_itinerary_stops\`, and \`remove_itinerary_stop\` build the days by hand. \`generate_plan\`, \`swap_stop_options\`, \`accept_plan_proposal\`, and \`discard_plan_proposal\` handle a rules-based proposal. Accept is the only call that changes the plan. \`get_day_route_url\` returns a Google Maps link when a day has two or more stops.

## Pin icon and tags

Always set both. The icon is the pin people see. Tags are how the map filters. A place can carry a cuisine and still match Restaurant, Bar, or Cocktails. The app draws a painted icon for each slug. Do not send flag emoji.

${PIN_CATALOG_MD}

${PIN_MIX_RULE}

Examples:
- Wine bar with great cocktails: \`icon: "wine-bar"\`, \`tags: ["wine-bar", "great-cocktails", "date-night", "drinks"]\`.
- Vegan spot with great cocktails: \`icon: "vegan"\`, \`tags: ["vegan", "great-cocktails", "dinner"]\`.
- Steakhouse with great cocktails: \`icon: "steak"\`, \`tags: ["steak", "great-cocktails", "dinner"]\`.
- Mexican restaurant and bar in Edinburgh with great cocktails: \`icon: "mexican"\`, \`tags: ["mexican", "restaurant", "bar", "great-cocktails", "dinner"]\`.

## Playbooks

Whenever the user's message names a Via-MX playbook slug, call \`get_playbook\` with that slug before you recommend or edit anything, then follow the Markdown step by step. Do this even if you already read this guide.

Slugs: ${playbookSlugs}.

\`bars\` is pubs, wine bars, taprooms, whisky and spirits bars, rooftops, and late-night or live-music bars, tagged \`bar\` and \`drinks\` plus \`pub\`, \`wine-bar\`, \`craft-beer\`, \`great-cocktails\`, \`rooftop\`, or \`late-night\` when true. \`cocktail-and-wine\` stays the cocktail-and-wine list. \`authentic-local\` is neighbourhood food, markets, and independent rooms, tagged \`local-favourite\` and \`hidden-gem\`, without chains. \`museums-and-culture\` is museums, galleries, and historic sites (\`museum\` or \`viewpoint\`, plus \`iconic\`, \`booking-needed\`, \`quiet-intimate\` when true). \`family-and-kids\` is places children and parents both enjoy; every save includes \`kid-friendly\`. \`multi-stop-trip\` plans iconic must-sees, local food, and day-by-day stops across every leg of \`trip_brief.stops\` in chronological order.

\`list_playbooks\` returns slug, title, description, and scope. \`get_playbook\` accepts \`cuisine\`, \`filters\`, \`price_level\`, and \`map_name\`. For \`cuisine-hunt\`, pass \`cuisine\` (for example \`mexican\`). For \`fill-filtered-spots\`, pass every active filter. The same text is public at https://via-mx.vercel.app/playbooks/{slug}.md.

## Prompts

Use \`plan_trip\`, \`build_city_guide\`, \`add_places_from_notes\`, and \`log_visited\` when the request matches that job. They follow this same playbook. A named playbook slug still means \`get_playbook\` first.
`;
