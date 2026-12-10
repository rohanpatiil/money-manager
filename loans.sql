-- Run this once in Supabase → SQL Editor to add the Loans feature
create table if not exists loans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('borrowed','lent')),
  person text not null,
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  note text,
  in_ledger boolean not null default true,
  returned boolean not null default false,
  returned_date date,
  created_at timestamptz default now()
);
alter table loans enable row level security;
create policy "own loans only" on loans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.loans to authenticated;
