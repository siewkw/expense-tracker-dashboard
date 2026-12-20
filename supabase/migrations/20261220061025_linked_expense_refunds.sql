-- No purchase is rewritten. The Data API exposes only owner-scoped reads,
-- new refunds and removal of a mistaken refund. Corrections are delete + re-enter.
create unique index transactions_owner_purchase_idx on public.transactions(user_id, id);

create table public.expense_refunds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  transaction_id uuid not null,
  request_id uuid not null,
  amount numeric not null check (amount > 0 and amount < 1000000000000 and amount = trunc(amount, 2)),
  refunded_on date not null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (user_id, request_id),
  foreign key (user_id, transaction_id) references public.transactions(user_id, id)
);

create index expense_refunds_purchase_idx on public.expense_refunds(user_id, transaction_id, refunded_on desc);
create index expense_refunds_date_idx on public.expense_refunds(user_id, refunded_on desc);
alter table public.expense_refunds enable row level security;
revoke all on public.expense_refunds from public, anon, authenticated;
grant select, delete on public.expense_refunds to authenticated;
grant insert (transaction_id, request_id, amount, refunded_on, note) on public.expense_refunds to authenticated;
create policy refunds_select on public.expense_refunds for select to authenticated
  using (user_id = (select auth.uid()));
create policy refunds_insert on public.expense_refunds for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy refunds_delete on public.expense_refunds for delete to authenticated
  using (user_id = (select auth.uid()));

-- Lock BEFORE insertion, then use a separate statement for a fresh snapshot
-- after waiting. A second session must see the first one's committed credits.
create function public.check_expense_refund() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  purchase public.transactions%rowtype;
  already_refunded numeric;
begin
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Refunds require read committed isolation';
  end if;
  select * into purchase from public.transactions
    where user_id = new.user_id and id = new.transaction_id
    for no key update;
  if not found or purchase.type <> 'expense'
     or lower(trim(purchase.category)) in ('credit card repayment', 'income')
     or purchase.amount = 'NaN'::numeric then
    raise exception 'Choose an eligible expense' using errcode = '23514';
  end if;
  if new.refunded_on < purchase.occurred_on
     or new.refunded_on > (now() at time zone 'Asia/Kuala_Lumpur')::date then
    raise exception 'Check the refund date' using errcode = '23514';
  end if;
  select coalesce(sum(amount), 0) into already_refunded from public.expense_refunds
    where user_id = new.user_id and transaction_id = new.transaction_id;
  if already_refunded + new.amount > purchase.amount then
    raise exception 'Refund exceeds remaining balance' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.check_expense_refund() from public, anon, authenticated;
create trigger check_expense_refund before insert on public.expense_refunds
  for each row execute function public.check_expense_refund();

-- The FK guards deletion. Block financial reclassification, including from
-- older clients, while allowing metadata edits and schedule unlinking.
create function public.protect_refunded_expense() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_setting('transaction_isolation') <> 'read committed'
     or exists (select from public.expense_refunds where user_id = old.user_id and transaction_id = old.id) then
    raise exception 'Cannot change this expense. Check linked refunds first.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.protect_refunded_expense() from public, anon, authenticated;
create trigger protect_refunded_expense before update on public.transactions
  for each row when (
    (old.type, old.amount, old.occurred_on, old.category, old.category_id, old.trip_id,
     old.original_amount, old.original_currency, old.exchange_rate, old.home_currency_amount)
    is distinct from
    (new.type, new.amount, new.occurred_on, new.category, new.category_id, new.trip_id,
     new.original_amount, new.original_currency, new.exchange_rate, new.home_currency_amount)
  ) execute function public.protect_refunded_expense();

-- Use the same signed rows for paginated Activity, export, Trips and all
-- reporting periods. The original date never limits the refund side.
create view public.transaction_ledger with (security_invoker = true) as
select t.id, t.user_id, t.occurred_on, t.amount, t.type, t.category, t.category_id,
       t.merchant, t.payment_method, t.notes, t.tags, t.recurring_income_id,
       t.recurring_expense_id, t.trip_id, t.original_amount, t.original_currency,
       t.exchange_rate, t.home_currency_amount, t.created_at, t.updated_at,
       null::uuid as refund_of, null::date as purchase_date,
       coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'amount', r.amount,
                       'refunded_on', r.refunded_on, 'note', r.note)
                       order by r.refunded_on desc, r.created_at desc, r.id)
                 from public.expense_refunds r where r.user_id = t.user_id and r.transaction_id = t.id),
                '[]'::jsonb) as refunds
from public.transactions t
union all
select r.id, r.user_id, r.refunded_on, -r.amount, t.type, t.category, t.category_id,
       t.merchant, t.payment_method, r.note, t.tags, null, null, t.trip_id, null, null,
       null, case when t.trip_id is not null then -r.amount end, r.created_at, r.created_at,
       t.id, t.occurred_on, null
from public.expense_refunds r
join public.transactions t on t.user_id = r.user_id and t.id = r.transaction_id;
revoke all on public.transaction_ledger from public, anon, authenticated;
grant select on public.transaction_ledger to authenticated;

-- Preserve the existing RPC signatures, exclusions and date boundaries.
-- Actual purchase size and subscription detection still use transactions.
create or replace function public.get_transaction_period_summary(
  p_start_date date,
  p_end_date date,
  p_include_travel boolean default false
)
returns table (
  income numeric,
  spending numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(amount) filter (where type = 'income'), 0) as income,
    coalesce(sum(amount) filter (
      where type = 'expense'
        and lower(trim(category)) <> 'credit card repayment'
        and (p_include_travel or trip_id is null)
    ), 0) as spending
  from public.transaction_ledger transactions
  where user_id = (select auth.uid())
    and occurred_on >= p_start_date
    and occurred_on <= p_end_date;
$$;

create or replace function public.get_transaction_daily_summary(
  p_start_date date,
  p_end_date date,
  p_include_travel boolean default false
)
returns table (
  day date,
  income numeric,
  spending numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    occurred_on as day,
    coalesce(sum(amount) filter (where type = 'income'), 0) as income,
    coalesce(sum(amount) filter (
      where type = 'expense'
        and lower(trim(category)) <> 'credit card repayment'
        and (p_include_travel or trip_id is null)
    ), 0) as spending
  from public.transaction_ledger transactions
  where user_id = (select auth.uid())
    and occurred_on >= p_start_date
    and occurred_on <= p_end_date
  group by occurred_on
  order by occurred_on;
$$;

create or replace function public.get_transaction_category_summary(
  p_start_date date,
  p_end_date date,
  p_include_travel boolean default false
)
returns table (
  category text,
  spending numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    category,
    coalesce(sum(amount), 0) as spending
  from public.transaction_ledger transactions
  where user_id = (select auth.uid())
    and type = 'expense'
    and lower(trim(category)) <> 'credit card repayment'
    and occurred_on >= p_start_date
    and occurred_on <= p_end_date
    and (p_include_travel or trip_id is null)
  group by category
  order by spending desc;
$$;

create or replace function public.get_dashboard_period_summary(
  p_start_date date,
  p_end_date date,
  p_include_travel boolean default false
)
returns table (
  income numeric,
  spending numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(transactions.amount) filter (where transactions.type = 'income'), 0) as income,
    coalesce(sum(transactions.amount) filter (
      where transactions.type = 'expense'
        and lower(trim(transactions.category)) <> 'credit card repayment'
        and (p_include_travel or transactions.trip_id is null)
        and not exists (
          select 1
          from public.categories
          where categories.user_id = (select auth.uid())
            and categories.exclude_from_dashboard = true
            and (
              categories.id = transactions.category_id
              or (
                transactions.category_id is null
                and lower(categories.name) = lower(transactions.category)
              )
            )
        )
    ), 0) as spending
  from public.transaction_ledger transactions
  where transactions.user_id = (select auth.uid())
    and transactions.occurred_on >= p_start_date
    and transactions.occurred_on <= p_end_date;
$$;

create or replace function public.get_dashboard_daily_summary(
  p_start_date date,
  p_end_date date,
  p_include_travel boolean default false
)
returns table (
  day date,
  income numeric,
  spending numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    transactions.occurred_on as day,
    coalesce(sum(transactions.amount) filter (where transactions.type = 'income'), 0) as income,
    coalesce(sum(transactions.amount) filter (
      where transactions.type = 'expense'
        and lower(trim(transactions.category)) <> 'credit card repayment'
        and (p_include_travel or transactions.trip_id is null)
        and not exists (
          select 1
          from public.categories
          where categories.user_id = (select auth.uid())
            and categories.exclude_from_dashboard = true
            and (
              categories.id = transactions.category_id
              or (
                transactions.category_id is null
                and lower(categories.name) = lower(transactions.category)
              )
            )
        )
    ), 0) as spending
  from public.transaction_ledger transactions
  where transactions.user_id = (select auth.uid())
    and transactions.occurred_on >= p_start_date
    and transactions.occurred_on <= p_end_date
  group by transactions.occurred_on
  order by transactions.occurred_on;
$$;

create or replace function public.get_dashboard_category_summary(
  p_start_date date,
  p_end_date date,
  p_include_travel boolean default false
)
returns table (
  category text,
  spending numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    transactions.category,
    coalesce(sum(transactions.amount), 0) as spending
  from public.transaction_ledger transactions
  where transactions.user_id = (select auth.uid())
    and transactions.type = 'expense'
    and lower(trim(transactions.category)) <> 'credit card repayment'
    and transactions.occurred_on >= p_start_date
    and transactions.occurred_on <= p_end_date
    and (p_include_travel or transactions.trip_id is null)
    and not exists (
      select 1
      from public.categories
      where categories.user_id = (select auth.uid())
        and categories.exclude_from_dashboard = true
        and (
          categories.id = transactions.category_id
          or (
            transactions.category_id is null
            and lower(categories.name) = lower(transactions.category)
          )
        )
    )
  group by transactions.category
  order by spending desc;
$$;
create or replace function public.get_spending_anomalies(
  p_start_date date,
  p_end_date date,
  p_baseline_months integer default 3
)
returns table (
  category text,
  current_spending numeric,
  baseline_monthly_average numeric,
  difference numeric,
  variance_percent numeric,
  severity text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select
      p_start_date as current_start,
      p_end_date as current_end,
      (p_start_date - make_interval(months => greatest(p_baseline_months, 1)))::date as baseline_start,
      (p_start_date - interval '1 day')::date as baseline_end
  ),
  current_period as (
    select
      t.category,
      sum(t.amount) as current_spending
    from public.transaction_ledger t, bounds b
    where t.user_id = (select auth.uid())
      and t.type = 'expense'
      and t.trip_id is null
      and lower(trim(t.category)) <> 'credit card repayment'
      and t.occurred_on between b.current_start and b.current_end
    group by t.category
  ),
  baseline_months as (
    select
      t.category,
      date_trunc('month', t.occurred_on)::date as month,
      sum(t.amount) as month_spending
    from public.transaction_ledger t, bounds b
    where t.user_id = (select auth.uid())
      and t.type = 'expense'
      and t.trip_id is null
      and lower(trim(t.category)) <> 'credit card repayment'
      and t.occurred_on between b.baseline_start and b.baseline_end
    group by t.category, date_trunc('month', t.occurred_on)::date
  ),
  baseline as (
    select
      category,
      greatest(avg(month_spending), 0) as baseline_monthly_average
    from baseline_months
    group by category
  )
  select
    c.category,
    round(c.current_spending, 2) as current_spending,
    round(coalesce(b.baseline_monthly_average, 0), 2) as baseline_monthly_average,
    round(c.current_spending - coalesce(b.baseline_monthly_average, 0), 2) as difference,
    case
      when coalesce(b.baseline_monthly_average, 0) = 0 then 1
      else round((c.current_spending - b.baseline_monthly_average) / nullif(b.baseline_monthly_average, 0), 4)
    end as variance_percent,
    case
      when coalesce(b.baseline_monthly_average, 0) = 0 and c.current_spending >= 100 then 'new'
      when c.current_spending >= b.baseline_monthly_average * 2 then 'critical'
      when c.current_spending >= b.baseline_monthly_average * 1.5 then 'warning'
      else 'normal'
    end as severity
  from current_period c
  left join baseline b on b.category = c.category
  where c.current_spending >= 50
    and (
      coalesce(b.baseline_monthly_average, 0) = 0
      or c.current_spending >= b.baseline_monthly_average * 1.5
    )
  order by difference desc;
$$;
