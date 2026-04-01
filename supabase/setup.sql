-- Ejecuta este script en el SQL Editor de Supabase.
-- Crea el esquema mínimo para perfil + documentos JSON de la app.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  consent_accepted boolean not null default false,
  consent_accepted_at timestamptz null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.app_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  doc_type text not null check (doc_type in ('categories', 'transactions', 'budgets', 'goals', 'recurring')),
  payload jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default timezone('utc', now()),
  unique (owner_id, doc_type)
);

alter table public.profiles enable row level security;
alter table public.app_documents enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
for select using (auth.uid() = id);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
for insert with check (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists documents_select_own on public.app_documents;
create policy documents_select_own on public.app_documents
for select using (auth.uid() = owner_id);

drop policy if exists documents_insert_own on public.app_documents;
create policy documents_insert_own on public.app_documents
for insert with check (auth.uid() = owner_id);

drop policy if exists documents_update_own on public.app_documents;
create policy documents_update_own on public.app_documents
for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create or replace function public.handle_profile_timestamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists set_profile_timestamp on public.profiles;
create trigger set_profile_timestamp
before update on public.profiles
for each row
execute function public.handle_profile_timestamp();

drop trigger if exists set_document_timestamp on public.app_documents;
create trigger set_document_timestamp
before update on public.app_documents
for each row
execute function public.handle_profile_timestamp();
