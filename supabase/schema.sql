-- Techwitpro Design Publisher Schema
-- Run this SQL in your Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  image_path text not null,
  assets jsonb not null default '[]'::jsonb,
  blocks jsonb not null default '[]'::jsonb,
  analysis jsonb not null,
  dribbble_title text not null,
  dribbble_description text not null,
  dribbble_tags text[] not null default '{}',
  pinterest_title text not null,
  pinterest_description text not null,
  pinterest_board text not null,
  pinterest_alt_text text not null,
  confidence numeric(4, 3) not null check (confidence >= 0 and confidence <= 1),
  needs_human_check jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'approved', 'published', 'failed')),
  dribbble_url text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migration for existing Phase 1 / Phase 2 databases:
alter table public.posts
  add column if not exists assets jsonb not null default '[]'::jsonb;

alter table public.posts
  add column if not exists blocks jsonb not null default '[]'::jsonb;

create index if not exists posts_created_at_idx on public.posts (created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
  before update on public.posts
  for each row
  execute function public.set_updated_at();

-- Storage bucket for uploaded design assets (private; previews use 1-hour signed URLs).
insert into storage.buckets (id, name, public)
values ('designs', 'designs', false)
on conflict (id) do update set public = false;
