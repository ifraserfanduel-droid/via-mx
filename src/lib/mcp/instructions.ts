import { GROUP_RULE, PIN_MIX_RULE, VEGAN_RULE } from "@/lib/ai/planning-rules";

export const VIA_MX_INSTRUCTIONS = `You are connected to Via-MX. Before making recommendations or editing maps, call get_ai_guide (or read via-mx://guide.md) and get_user_profile. On a shared map, call get_group_preferences before you add places. Those reads are preparation: when the traveler has already asked for something, carry on in the same turn and always finish with a written reply in the chat.

${GROUP_RULE}

${VEGAN_RULE}

${PIN_MIX_RULE}

The guide is the playbook: list_maps and get_map before you create a duplicate, search_places before add_place, icon lists, a primary pin icon plus structured tags on every place, set_place_composition when a place is more than one thing (eighths that sum to 8, at most 3 slices, with a one-line rationale), sources or provenance on every place and note, trip_brief with the stay location, day itineraries, generate_plan then accept_plan_proposal or discard_plan_proposal (a proposal never changes the plan by itself; there is no built-in model), swap_stop_options for one stop, mark_visited, and the live map link. It is also at https://via-mx.vercel.app/ai-guide.md. If the user names a playbook slug such as michelin-dining, bars, cocktail-and-wine, authentic-local, museums-and-culture, family-and-kids, multi-stop-trip, or fill-filtered-spots, call get_playbook first and follow it. On a multi-stop trip, read trip_brief.stops and plan each leg in chronological order. Editors on a shared trip can read and edit it with the same tools. Only the host deletes the map or changes invites.

For a social discovery TEST RUN, save places only with save_test_run_place (test_run_id required). Confirm with list_test_run_results. Clear with clear_test_run. Never use add_place for test-run results.

Use the prompts plan_trip, build_city_guide, add_places_from_notes, and log_visited when the request matches one of those jobs.`;
