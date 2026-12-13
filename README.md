# Via-MX

Via-MX is a mobile-first map for trips and hometown guides. Lists use custom emoji pins. Trip days become ordered stops with a Google Maps route link. Visited places keep a date, a favorite mark, and your notes. Any map can be shared at `/m/[slug]`.

The product is MCP-first. There is no built-in chat model. Connect ChatGPT, Claude, Grok, or another MCP client to `POST /api/mcp` and it can research places, file them onto lists, build days, and mark what you have already done. The same domain service sits under both the MCP tools and the web UI, so a built-in assistant can be added later without a second implementation.

Without Supabase or Google credentials, the app opens a local demo: a Tulum long weekend and an Edinburgh city guide, plus a chart preview in place of Google Maps.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The demo atlas is editable on this machine and stored in `.data/` (gitignored). The Connect AI dialog shows a local demo API key for `/api/mcp`.

## Environment

Copy `.env.example` to `.env.local`. `NEXT_PUBLIC_*` values are read at build time, so rebuild after changing them.

| Variable | Required for | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Accounts and saved maps | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Accounts and saved maps | Supabase anon (publishable) key. Never put the service role key in a `NEXT_PUBLIC_` variable. |
| `SUPABASE_SERVICE_ROLE_KEY` | MCP with real accounts | Server-only key used to resolve a Bearer token to a user. Bypasses RLS, so the domain layer always scopes queries by that user. |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Live map | Maps JavaScript API key, referrer-restricted. |
| `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID` | Advanced emoji markers | Map ID with vector map enabled. Defaults to `DEMO_MAP_ID` for local trials. |
| `GOOGLE_PLACES_API_KEY` | Live place search | Places API (New). Optional when the Maps key already has Places enabled. |
| `NEXT_PUBLIC_APP_URL` | Magic-link redirects | Public origin, such as `http://localhost:3000`. |

## Supabase

1. Create a project and run the SQL in `supabase/migrations/20261212230000_fieldnote_init.sql` (Supabase SQL editor or `supabase db push`).
2. In Authentication, enable email/password. For magic links and social sign-in, set the site URL and add these redirect URLs:
   - `http://localhost:3000/auth/callback` (local)
   - `https://<your-production-host>/auth/callback` (production)
   - Match `NEXT_PUBLIC_APP_URL` when you set it explicitly.
3. Put the project URL, anon key, and service role key in `.env.local`.

### Google and Apple sign-in

Social sign-in uses Supabase Auth. Configure each provider in the Supabase dashboard (**Authentication → Providers**), not in `.env.local`.

**Google**

1. In [Google Cloud Console](https://console.cloud.google.com/), create an OAuth 2.0 **Web application** client (or reuse an existing one).
2. Add **Authorized redirect URI**: `https://<project-ref>.supabase.co/auth/v1/callback` (find `<project-ref>` in your Supabase project URL).
3. In Supabase, enable the Google provider and paste the client ID and client secret.

**Apple**

1. In [Apple Developer](https://developer.apple.com/account/), create a **Services ID**, enable Sign in with Apple, and register the same Supabase callback URL: `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Create a Sign in with Apple **key**, note the key ID and team ID, and download the `.p8` key.
3. In Supabase, enable the Apple provider and enter the Services ID, secret key, key ID, and team ID.

After enabling providers, use **Sign in with Google** or **Sign in with Apple** on `/login`. First-time users get a Via-MX account through the existing `on_auth_user_created` profile trigger.

Row level security is on for every table. Owners can read and write their rows. Anonymous visitors can read a map only when it is public. If the map's share scope is `visited`, anonymous reads include only places marked visited, the lists that contain them, and itinerary stops for those places. API key hashes are owner-only. A trigger refuses changes to the hash, prefix, or owner.

## Google Maps and Places

Enable **Maps JavaScript API** and **Places API (New)** on the same Google Cloud project. The browser key needs the Maps JavaScript API. Place search calls `places.googleapis.com` from the server.

## Connect an AI client

Open **Connect AI**, pick ChatGPT, Claude, Grok, or another AI, and copy `https://via-mx.vercel.app/api/mcp`. Paste that URL as a connector and sign in with your Via-MX account. No API key is required. The next step is a short message to paste into a new chat. The full playbook is at [https://via-mx.vercel.app/ai-guide.md](https://via-mx.vercel.app/ai-guide.md), and the assistant reads it with `get_ai_guide` or the `via-mx://guide.md` resource, then loads the taste profile with `get_user_profile`.

Apply `supabase/migrations/20261213110000_taste_profile_and_trip_brief.sql` before saving a taste profile or opening Discover on a Supabase account. Local is the hometown map. Trips starts with Plan a Trip. Discover lists public maps.

The server answers `initialize` with instructions, and it publishes the prompts `plan_trip`, `build_city_guide`, `add_places_from_notes`, and `log_visited`.

Apply `supabase/migrations/20261213100000_mcp_oauth.sql` before OAuth sign-in. A 401 from `/api/mcp` includes `WWW-Authenticate` so clients can discover `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`.

Manual API keys remain under **Advanced** for a CLI or custom client. Create a labeled key there. The full token is shown once. Via-MX stores a SHA-256 hash. Point the client at `https://your-host/api/mcp` with `Authorization: Bearer <token>`.

Manual client config:

```json
{
  "mcpServers": {
    "via-mx": {
      "type": "http",
      "url": "http://localhost:3000/api/mcp",
      "headers": {
        "Authorization": "Bearer vmx_live_..."
      }
    }
  }
}
```

The endpoint speaks MCP Streamable HTTP and answers tool calls with JSON. Revoking a key in the dialog blocks it immediately.

### Tools

Maps: `list_maps`, `get_map`, `create_map`, `update_map`, `set_map_sharing`.

Lists: `list_lists`, `create_list`, `update_list`, `delete_list`.

Places: `search_places`, `get_place_details`, `add_place`, `update_place`, `delete_place`.

Visited: `mark_visited`, `list_visited_places`.

Itinerary: `get_itinerary`, `upsert_trip_day`, `add_itinerary_stop`, `reorder_itinerary_stops`, `remove_itinerary_stop`, `get_day_route_url`.

## Scripts

```bash
npm run dev
npm run build
npm run typecheck
npm run lint
npm run start
BASE_URL=http://127.0.0.1:3000 npm run smoke
```
