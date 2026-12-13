-- Via-MX MCP OAuth clients, authorization codes, and access tokens.
-- Server routes use the service role. Signed-in users can see and disconnect
-- their own tokens from the Connect AI screen.

create table public.oauth_clients (
  client_id text primary key,
  client_name text,
  redirect_uris text[] not null check (cardinality(redirect_uris) >= 1),
  client_secret_hash text,
  token_endpoint_auth_method text not null default 'none' check (token_endpoint_auth_method in ('none', 'client_secret_post')),
  created_at timestamptz not null default now()
);

create table public.oauth_codes (
  code_hash text primary key,
  client_id text not null references public.oauth_clients (client_id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  code_challenge_method text not null default 'S256' check (code_challenge_method = 'S256'),
  scope text,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index oauth_codes_user_idx on public.oauth_codes (user_id);

create table public.oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  refresh_token_hash text unique,
  client_id text references public.oauth_clients (client_id) on delete cascade,
  client_name text,
  user_id uuid not null references auth.users (id) on delete cascade,
  scope text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create index oauth_tokens_user_active_idx on public.oauth_tokens (user_id) where revoked_at is null;

create or replace function public.protect_oauth_token()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.token_hash is distinct from old.token_hash
     or new.refresh_token_hash is distinct from old.refresh_token_hash
     or new.client_id is distinct from old.client_id
     or new.client_name is distinct from old.client_name
     or new.user_id is distinct from old.user_id
     or new.scope is distinct from old.scope
     or new.expires_at is distinct from old.expires_at
     or new.created_at is distinct from old.created_at
  then
    raise exception 'OAuth token credentials cannot be changed';
  end if;
  if old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
    raise exception 'A disconnected AI app stays disconnected';
  end if;
  return new;
end;
$$;

revoke all on function public.protect_oauth_token() from public;
grant execute on function public.protect_oauth_token() to authenticated, service_role;

create trigger oauth_tokens_protect
before update on public.oauth_tokens
for each row execute function public.protect_oauth_token();

alter table public.oauth_clients enable row level security;
alter table public.oauth_codes enable row level security;
alter table public.oauth_tokens enable row level security;

create policy oauth_tokens_select_own on public.oauth_tokens
for select to authenticated
using (user_id = (select auth.uid()));

create policy oauth_tokens_update_own on public.oauth_tokens
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on public.oauth_clients from anon, authenticated;
revoke all on public.oauth_codes from anon, authenticated;
revoke all on public.oauth_tokens from anon, authenticated;

grant select, update on public.oauth_tokens to authenticated;
