begin;

create table if not exists public.loan_repayments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  note text,
  created_at timestamptz not null default now()
);

alter table public.loan_repayments enable row level security;
drop policy if exists "own repayments only" on public.loan_repayments;
create policy "own repayments only" on public.loan_repayments
  for select to authenticated using (auth.uid() = user_id);

create index if not exists repayments_loan_date on public.loan_repayments(loan_id, date);
revoke all on public.loan_repayments from public, anon, authenticated;
grant select on public.loan_repayments to authenticated;

insert into public.loan_repayments (loan_id, user_id, amount, date)
select l.id, l.user_id, l.amount, coalesce(l.returned_date, l.date)
from public.loans l
where l.returned and not exists (
  select 1 from public.loan_repayments r where r.loan_id = l.id
);

create or replace function public.record_loan_repayment(
  p_loan_id uuid,
  p_repayment_id uuid,
  p_amount numeric,
  p_date date,
  p_note text default null
)
returns public.loan_repayments
language plpgsql
security definer
set search_path = ''
as $$
declare
  loan public.loans%rowtype;
  repayment public.loan_repayments%rowtype;
  paid numeric;
  repayment_note text := nullif(btrim(p_note), '');
begin
  if auth.uid() is null then
    raise exception 'Sign in to record a repayment.';
  end if;

  select * into loan from public.loans
  where id = p_loan_id and user_id = auth.uid()
  for update;
  if not found then
    raise exception 'Loan not found.';
  end if;

  select * into repayment from public.loan_repayments where id = p_repayment_id;
  if found then
    if repayment.loan_id = p_loan_id and repayment.user_id = auth.uid()
      and repayment.amount = p_amount and repayment.date = p_date
      and repayment.note is not distinct from repayment_note then
      return repayment;
    end if;
    raise exception 'This repayment request has already been used. Reopen the repayment form.';
  end if;

  if loan.returned then
    raise exception 'This loan is already fully returned.';
  end if;
  if p_repayment_id is null then
    raise exception 'A repayment request ID is required.';
  end if;
  if p_amount is null or p_amount::text in ('NaN', 'Infinity', '-Infinity')
    or p_amount <= 0 or p_amount <> round(p_amount, 2) then
    raise exception 'Enter an amount above 0 with no more than two decimal places.';
  end if;
  if p_date is null or p_date < loan.date then
    raise exception 'Choose a repayment date on or after the loan date.';
  end if;

  select coalesce(sum(amount), 0) into paid
  from public.loan_repayments where loan_id = loan.id;
  if p_amount > loan.amount - paid then
    raise exception 'The repayment cannot exceed the remaining balance.';
  end if;

  insert into public.loan_repayments (id, loan_id, user_id, amount, date, note)
  values (p_repayment_id, loan.id, auth.uid(), p_amount, p_date, repayment_note)
  returning * into repayment;

  if loan.in_ledger then
    insert into public.transactions (user_id, date, amount, type, note)
    values (
      auth.uid(), p_date, p_amount,
      case when loan.kind = 'borrowed' then 'debit' else 'credit' end,
      (case when loan.kind = 'borrowed' then 'Paid back to ' else 'Received back from ' end)
        || loan.person || (case when repayment_note is null then '' else ' – ' || repayment_note end)
    );
  end if;

  update public.loans
  set returned = paid + p_amount = loan.amount,
      returned_date = case when paid + p_amount = loan.amount then
        (select max(date) from public.loan_repayments where loan_id = loan.id)
        else null end
  where id = loan.id;

  return repayment;
end;
$$;

revoke all on function public.record_loan_repayment(uuid, uuid, numeric, date, text) from public, anon;
grant execute on function public.record_loan_repayment(uuid, uuid, numeric, date, text) to authenticated;

commit;
