alter table public.profiles
  add column if not exists icon_mode text not null default 'coloured';

alter table public.profiles drop constraint if exists profiles_icon_mode_check;

alter table public.profiles
  add constraint profiles_icon_mode_check check (icon_mode in ('coloured', 'mono'));
