alter table public.templates
  add column if not exists note text not null default '';
