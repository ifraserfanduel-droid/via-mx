import { GROUP_RULE, VEGAN_RULE } from "@/lib/ai/planning-rules";
import { PLAYBOOKS } from "@/lib/ai/playbooks";

const playbookSlugs = PLAYBOOKS.map((playbook) => "`" + playbook.slug + "`").join(", ");

export const AI_GUIDE_URL = "https://via-mx.vercel.app/ai-guide.md";
export const AI_GUIDE_URI = "via-mx://guide.md";

export const VIA_MX_AI_GUIDE_MD = `# Via-MX AI guide

Via-MX is a personal map for a home city and for trips. People keep places, icon lists, and day-by-day itineraries here, then share a guide when they want. You are the assistant. Via-MX does not have its own chat.

The MCP server is https://via-mx.vercel.app/api/mcp. This file is also at ${AI_GUIDE_URL} and at \`${AI_GUIDE_URI}\`. Call \`get_ai_guide\` if you need this playbook again.

## Workflow

1. Call \`get_user_profile\` first. Learn the home city, dietary requirements, food and drink vibes, interests, must-haves, budget, pace, companions, and dealbreakers.
2. Call \`list_maps\`, then \`get_map\` for the map you will edit. Read existing places, lists, \`trip_brief\` (trip type, arrival, departure, ordered \`stops\` with dates and stay names, hotel coordinates, trip vibe, must-dos, dietaryOverride), member count, and \`ai_events\` so you continue the recent requests and edits. On a multi-stop trip, follow \`stops\` in chronological order. Reuse a map that already covers that city or trip. Do not create a duplicate. ${GROUP_RULE}
3. Call \`search_places\` before every \`add_place\`. Use the verified Google place id, coordinates, address, rating, and opening hours. Never invent coordinates or place details.
4. Group places into lists such as Food, Bars, Coffee, Activities, and Stay. Do not dump everything into one generic list.
5. On a trip, mix walkable places around the hotel or stay with the broader highlights of the destination. Build \`trip_days\` and \`itinerary_stops\` in an order that makes geographic and chronological sense.
6. On every \`add_place\`, \`bulk_add_places\`, and \`update_place\`, set one primary pin \`icon\` and every true \`tags\` slug from the catalog below, plus \`price_level\` from 1 to 4. Then write a practical note: why it fits, what to order, and any booking tip. ${VEGAN_RULE}
7. Every place and every note needs a source. Pass \`sources\` with the link, handle, and a short snippet. If it is the traveler's own knowledge, set \`provenance\` to \`own_knowledge\`. If a friend recommended it, set \`provenance\` to \`friend_tip\` and \`friend_name\` to their first name. A place or a note is not saved without one of those. \`import_link\` reads public Instagram, TikTok, YouTube, and article metadata, then you choose a Google match. If that place is already on the map, the link is added as a source.
8. After adding sources, call \`list_sources_needing_review\`, read each link (or \`get_place_reviews\` for Google), and save a short verdict with \`add_source_verdict\` (sentiment, 1–2 line summary in your own words, highlights, warnings, confidence). Do not store full captions or review text. Refresh verdicts older than about 90 days the same way.
9. To discover places in an area from socials, call \`start_area_discovery\`, then use your own web search across TikTok, Instagram, YouTube, Google, blogs and Reddit. Match each mention to a Google Place with \`search_places\`, and record it with \`add_discovery_mention\` (URL, platform, handle, creator_followers, views/likes/comments when visible, and a short summary). List candidates with \`list_discovery_candidates\`; only \`decide_discovery_candidates\` accepts them onto the map.
10. When they say they visited a spot, call \`mark_visited\` with their notes and rating. When the map is ready, share https://via-mx.vercel.app/ and, if it is public, https://via-mx.vercel.app/m/{slug}. Remind them they can refresh Via-MX to see the pins.
11. To fill a trip, call \`generate_plan\`. It returns a proposal from saved places, pace, opening hours, food needs, verdicts, engagement, and the day's base. Locked stops stay put. A short day may include places marked Suggested. Call \`accept_plan_proposal\` only after the traveler agrees, or \`discard_plan_proposal\` to leave the plan alone. \`swap_stop_options\` lists alternatives for one stop; accept it with \`choice\` set to the index they pick. Do not rewrite itinerary stops yourself to imitate a generated plan. There is no built-in model.

## Tools

- \`get_ai_guide\` returns this manual. \`get_user_profile\` and \`update_user_profile\` read or merge the signed-in traveler's taste profile and home city. \`get_group_preferences\` returns each map member's display name and planning tastes, with private fields left out, plus the hard dietary union.
- \`list_maps\` and \`get_map\` show maps, lists, places, days, stops, \`trip_brief\`, and recent \`ai_events\`. \`get_map_activity\` returns those events on their own. \`create_map\` and \`update_map\` change the map. \`set_map_sharing\` publishes it (\`all\` or \`visited\`). \`backfill_dietary_signals\` re-tags vegan and vegetarian options from notes and stored Google signals without a refetch.
- \`list_lists\`, \`create_list\`, \`update_list\`, and \`delete_list\` manage icon lists. Pass an icon id such as \`tacos\` or \`coffee\` as \`emoji\`.
- \`search_places\` and \`get_place_details\` verify a place with Google. \`add_place\`, \`bulk_add_places\`, \`update_place\`, and \`delete_place\` save it onto a list. Each of those writes accepts \`sources\` or \`provenance\`. \`add_place_source\`, \`add_place_note\`, \`list_place_sources\`, and \`import_link\` record where a place came from. \`list_sources_needing_review\`, \`add_source_verdict\`, and \`get_place_reviews\` record what each source said. \`start_area_discovery\`, \`get_discovery_run\`, \`list_discovery_candidates\`, \`decide_discovery_candidates\`, \`add_discovery_mention\`, and \`refresh_source_metrics\` drive area discovery. \`get_map\` and \`list_places\` return \`sources\` and \`notes\` on every place. \`list_places\` returns \`icon\`, \`tags\`, \`price_level\`, \`composition\`, and the localized \`pin\`. Its optional \`tags\` filter is AND. \`set_place_composition\` sets the pin pie: 1–3 slices of icon slugs whose weights are eighths and sum to 8, with a one-line rationale. That value overrides the suggested mix.
- \`mark_visited\` and \`list_visited_places\` record what they have already done. A strong rating is \`is_favorite\`.
- \`get_itinerary\`, \`upsert_trip_day\`, \`add_itinerary_stop\`, \`reorder_itinerary_stops\`, and \`remove_itinerary_stop\` build the days by hand. \`generate_plan\`, \`swap_stop_options\`, \`accept_plan_proposal\`, and \`discard_plan_proposal\` handle a rules-based proposal. Accept is the only call that changes the plan. \`get_day_route_url\` returns a Google Maps link when a day has two or more stops.

## Pin icon and tags

Always set both. The icon is the pin people see. Tags are how the map filters. A place can carry a cuisine and still match Restaurant, Bar, or Cocktails. The app draws a painted icon for each slug. Do not send flag emoji.

Icons — Food: \`restaurant\`, \`fine-dining\`, \`steak\`, \`vegan\`, \`seafood\`, \`pizza\`, \`ramen\`, \`tacos\`, \`brunch\`, \`bakery\`, \`dessert\`, \`street-food\`. Drinks: \`cocktail-bar\`, \`wine-bar\`, \`pub\`, \`coffee\`, \`mezcal\`, \`rooftop\`, \`nightlife\`. Places: \`beach\`, \`park\`, \`viewpoint\`, \`museum\`, \`shopping\`, \`spa\`, \`activity\`, \`hidden-gem\`, \`book\`, \`boot\`. Stay: \`hotel\`, \`transit\`. Cuisines, each a dish rather than a flag: \`mexican\`, \`italian\`, \`japanese\`, \`indian\`, \`thai\`, \`spanish\`, \`french\`, \`greek\`, \`korean\`, \`chinese\`, \`vietnamese\`, \`middle-eastern\`, \`turkish\`, \`scottish\`, \`british\`, \`american\`, \`peruvian\`, \`portuguese\`. When a place has a distinct national cuisine, use that slug as \`icon\` even away from home. A Mexican spot in Edinburgh is \`icon: "mexican"\`. At home the map draws a restaurant, or a matching dish such as tacos, so still store the cuisine slug.

Tags — Dietary: \`vegan\`, \`vegan-options\`, \`vegetarian-options\`, \`vegetarian\`, \`gluten-free\`, \`halal\`, \`pescatarian\`, \`dairy-free\`. A pick for one person also gets \`for-{name}\` via \`for_members\`. Food and drink: \`great-cocktails\`, \`wine-bar\`, \`natural-wine\`, \`craft-beer\`, \`steak\`, \`seafood\`, \`specialty-coffee\`, \`brunch\`, \`tasting-menu\`, \`small-plates\`, \`late-night-food\`, \`bakery\`. Vibe: \`date-night\`, \`lively\`, \`quiet-intimate\`, \`hidden-gem\`, \`group-friendly\`, \`solo-friendly\`, \`local-favourite\`, \`iconic\`. Setting: \`outdoor-seating\`, \`rooftop\`, \`dog-friendly\`, \`walk-in-friendly\`, \`booking-needed\`, \`kid-friendly\`, \`good-for-work\`. Meal time: \`breakfast\`, \`lunch\`, \`dinner\`, \`drinks\`, \`late-night\`. Cuisine: the same slugs as the cuisine icons. Place type: \`restaurant\`, \`bar\`, \`cafe\`, \`pub\`. Custom slugs are allowed. \`price_level\` is 1–4 (£–££££).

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
