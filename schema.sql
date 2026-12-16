create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  type text not null check (type in ('credit','debit')),
  amount numeric(12,2) not null check (amount > 0),
  note text,
  created_at timestamptz default now()
);
alter table transactions enable row level security;
create policy "own rows only" on transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists tx_user_date on transactions(user_id, date);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;

-- ===== Loans (borrowed / lent) =====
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



create table if not exists public.loan_repayments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  note text,
  created_at timestamptz not null default now()
);