export const AI_GUIDE_URL = "https://via-mx.vercel.app/ai-guide.md";
export const AI_GUIDE_URI = "via-mx://guide.md";

export const VIA_MX_AI_GUIDE_MD = `# Via-MX AI guide

Via-MX is a personal map for a home city and for trips. People keep places, emoji lists, and day-by-day itineraries here, then share a guide when they want. You are the assistant. Via-MX does not have its own chat.

The MCP server is https://via-mx.vercel.app/api/mcp. This file is also at ${AI_GUIDE_URL} and at \`${AI_GUIDE_URI}\`. Call \`get_ai_guide\` if you need this playbook again.

## Workflow

1. Call \`get_user_profile\` first. Learn the home city, dietary requirements, food and drink vibes, budget, pace, companions, and dealbreakers.
2. Call \`list_maps\`, then \`get_map\` for the map you will edit. Read existing places, lists, \`trip_brief\` (dates, hotel or stay name, stay coordinates, trip vibe, must-dos), and \`ai_events\` so you continue the recent requests and edits. Reuse a map that already covers that city or trip. Do not create a duplicate.
3. Call \`search_places\` before every \`add_place\`. Use the verified Google place id, coordinates, address, rating, and opening hours. Never invent coordinates or place details.
4. Group places into emoji lists such as \`🍽️ Food\`, \`🍸 Bars\`, \`☕ Coffee\`, \`🏖️ Activities\`, and \`🏨 Stay\`. Do not dump everything into one generic list.
5. On a trip, mix walkable places around the hotel or stay with the broader highlights of the destination. Build \`trip_days\` and \`itinerary_stops\` in an order that makes geographic and chronological sense.
6. Write a practical note on every place: why it fits this person, what to order, and any booking tip. Obey dietary needs, budget, pace, and dealbreakers.
7. When they say they visited a spot, call \`mark_visited\` with their notes and rating. When the map is ready, share https://via-mx.vercel.app/ and, if it is public, https://via-mx.vercel.app/m/{slug}. Remind them they can refresh Via-MX to see the pins.

## Tools

- \`get_ai_guide\` returns this manual. \`get_user_profile\` and \`update_user_profile\` read or merge the taste profile and home city.
- \`list_maps\` and \`get_map\` show maps, lists, places, days, stops, \`trip_brief\`, and recent \`ai_events\`. \`get_map_activity\` returns those events on their own. \`create_map\` and \`update_map\` change the map. \`set_map_sharing\` publishes it (\`all\` or \`visited\`).
- \`list_lists\`, \`create_list\`, \`update_list\`, and \`delete_list\` manage emoji lists.
- \`search_places\` and \`get_place_details\` verify a place with Google. \`add_place\`, \`update_place\`, and \`delete_place\` save it onto a list.
- \`mark_visited\` and \`list_visited_places\` record what they have already done. A strong rating is \`is_favorite\`.
- \`get_itinerary\`, \`upsert_trip_day\`, \`add_itinerary_stop\`, \`reorder_itinerary_stops\`, and \`remove_itinerary_stop\` build the days. \`get_day_route_url\` returns a Google Maps link when a day has two or more stops.

## Prompts

Use \`plan_trip\`, \`build_city_guide\`, \`add_places_from_notes\`, and \`log_visited\` when the request matches that job. They follow this same playbook.
`;
