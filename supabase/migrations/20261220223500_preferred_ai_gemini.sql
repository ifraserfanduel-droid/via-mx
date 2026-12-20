-- Allow Gemini as a saved default AI on profiles (native hub + web connect panel).
alter table public.profiles
  drop constraint if exists profiles_preferred_ai_check;

alter table public.profiles
  add constraint profiles_preferred_ai_check
  check (preferred_ai is null or preferred_ai in ('claude', 'chatgpt', 'grok', 'gemini'));