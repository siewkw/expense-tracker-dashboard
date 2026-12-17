-- Forward-only catch-up. Due dates before rollout are not auto-inserted.
alter table public.recurring_expenses
  add column catch_up_from date not null default date '2026-12-04';

alter table public.recurring_expenses
  alter column catch_up_from set default ((statement_timestamp() at time zone 'Asia/Kuala_Lumpur')::date);

-- Current terms cannot establish what was owed before a schedule changed or resumed.
create function public.reset_recurring_expense_catchup()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  new.catch_up_from := greatest(old.catch_up_from, (statement_timestamp() at time zone 'Asia/Kuala_Lumpur')::date);
  return new;
end;
$$;

create trigger recurring_expenses_reset_catchup
before update of is_active, amount, day_of_month, start_month, category, category_id, merchant, payment_method, notes, tags
on public.recurring_expenses
for each row
when (
  (old.is_active, old.amount, old.day_of_month, old.start_month, old.category, old.category_id,
   old.merchant, old.payment_method, old.notes, old.tags)
  is distinct from
  (new.is_active, new.amount, new.day_of_month, new.start_month, new.category, new.category_id,
   new.merchant, new.payment_method, new.notes, new.tags)
)
execute function public.reset_recurring_expense_catchup();

create or replace function public.process_recurring_expenses(p_as_of date default current_date)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  schedule public.recurring_expenses%rowtype;
  as_of_date date := least(p_as_of, (now() at time zone 'UTC')::date + 1);
  through_month date := date_trunc('month', as_of_date)::date;
  first_month date;
  due_month date;
  due_on date;
  inserted_count integer := 0;
  owner_id uuid := auth.uid();
begin
  if owner_id is null or p_as_of is null then
    return 0;
  end if;

  -- Serialize overlapping app requests for each user's schedules. The unique
  -- occurrence index remains the independent idempotency guard.
  for schedule in
    select *
    from public.recurring_expenses
    where user_id = owner_id and is_active
      and start_month <= through_month
      and (last_generated_month is null or last_generated_month < through_month)
    order by id
    for update
  loop
    first_month := greatest(
      schedule.start_month,
      date_trunc('month', schedule.catch_up_from)::date,
      coalesce((schedule.last_generated_month + interval '1 month')::date, schedule.start_month)
    );

    for due_month in
      select d::date
      from generate_series(first_month::timestamp, through_month::timestamp, interval '1 month') as months(d)
    loop
      due_on := due_month +
        (least(schedule.day_of_month, extract(day from due_month + interval '1 month - 1 day')::integer) - 1);

      exit when due_on > as_of_date;
      continue when due_on < schedule.catch_up_from;

      -- A same-month manual entry with the same merchant and amount could
      -- already be this bill. Do not duplicate it or relink the user's entry.
      -- Likewise respect a linked posting whose date was edited in that month.
      if not exists (
        select 1 from public.transactions t
        where t.user_id = owner_id
          and t.occurred_on >= due_month and t.occurred_on < (due_month + interval '1 month')::date
          and (t.recurring_expense_id = schedule.id or
            (due_month < through_month and t.recurring_expense_id is null and t.type = 'expense'
              and t.amount = schedule.amount and lower(btrim(t.merchant)) = lower(btrim(schedule.merchant))))
      ) then
        insert into public.transactions (
          user_id, occurred_on, amount, type, category, category_id, merchant,
          payment_method, notes, tags, recurring_expense_id
        )
        values (
          owner_id, due_on, schedule.amount, 'expense', schedule.category, schedule.category_id,
          schedule.merchant, schedule.payment_method, schedule.notes,
          schedule.tags || array['recurring'], schedule.id
        )
        on conflict (recurring_expense_id, occurred_on)
          where recurring_expense_id is not null do nothing;
        if found then
          inserted_count := inserted_count + 1;
        end if;
      end if;

      update public.recurring_expenses
      set last_generated_month = due_month
      where id = schedule.id and user_id = owner_id;
    end loop;
  end loop;
  return inserted_count;
end;
$$;

-- A missing linked posting is a review candidate, not a confirmed expense.
create function public.review_recurring_expense_gaps()
returns table (schedule_id uuid, merchant text, missing_month date)
language sql
stable
security invoker
set search_path = public
as $$
  select r.id, r.merchant, m.month::date
  from public.recurring_expenses r
  cross join lateral generate_series(
    greatest(r.start_month, date '2025-12-01')::timestamp,
    least(coalesce(r.last_generated_month, date '2026-12-01'), date '2026-12-01')::timestamp,
    interval '1 month'
  ) as m(month)
  where r.user_id = auth.uid() and r.is_active
    and m.month::date + (least(r.day_of_month,
      extract(day from m.month + interval '1 month - 1 day')::integer) - 1) < date '2026-12-04'
    and not exists (
      select 1 from public.transactions t
      where t.user_id = r.user_id
        and t.occurred_on >= m.month::date
        and t.occurred_on < (m.month + interval '1 month')::date
        and (t.recurring_expense_id = r.id or
          (t.recurring_expense_id is null and t.type = 'expense'
            and t.amount = r.amount and lower(btrim(t.merchant)) = lower(btrim(r.merchant))))
    )
  order by m.month desc, r.merchant, r.id
  limit 150;
$$;

revoke execute on function public.review_recurring_expense_gaps() from public, anon;
grant execute on function public.review_recurring_expense_gaps() to authenticated;
