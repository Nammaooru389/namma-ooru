-- Run this SQL in Supabase SQL Editor.
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category text not null check (category in ('shops','services','jobs','buy_sell')),
  area text default 'ಸುಳ್ಯ',
  phone text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.listings enable row level security;

-- Public can view only approved listings.
create policy "Public can view approved listings"
on public.listings for select
using (status = 'approved');

-- Public submissions are pending and cannot self-approve.
create policy "Anyone can submit pending listings"
on public.listings for insert
with check (status = 'pending');

-- IMPORTANT: Admin approval should be done only after setting up a secure admin login.
-- Do not add a public UPDATE policy for status.
