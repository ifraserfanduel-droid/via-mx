-- New profiles start in monotone. Existing rows keep a stored coloured or mono choice.
alter table public.profiles
  alter column icon_mode set default 'mono';
