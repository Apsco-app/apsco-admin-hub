-- Apply to the existing APSCO database (schools, classes, applicants and admissions_settings).
begin;

alter table public.admissions_settings
  add column application_fee_amount bigint not null default 0
    check (application_fee_amount between 0 and 100000000),
  add column application_fee_currency text not null default 'UGX'
    check (application_fee_currency = 'UGX');

-- Provision these assignments with the SQL editor/service role, never from a client.
-- Existing admissions_settings RLS still governs all other school settings.
create table public.school_fee_managers (
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (school_id, user_id)
);
alter table public.school_fee_managers enable row level security;
revoke all on public.school_fee_managers from anon, authenticated;
grant all on public.school_fee_managers to service_role;

-- The live schema identifies school ownership with schools.user_id.
insert into public.school_fee_managers (school_id, user_id)
select s.id, s.user_id from public.schools s join auth.users u on u.id = s.user_id;

create schema if not exists apsco_private;
revoke all on schema apsco_private from public;
grant usage on schema apsco_private to authenticated, service_role;
create function apsco_private.can_manage_admissions(p_school_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.school_fee_managers where school_id = p_school_id and user_id = (select auth.uid())
  );
$$;
revoke all on function apsco_private.can_manage_admissions(uuid) from public, anon;
grant execute on function apsco_private.can_manage_admissions(uuid) to authenticated, service_role;

create function apsco_private.register_school_fee_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.school_fee_managers (school_id, user_id) values (new.id, new.user_id)
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function apsco_private.register_school_fee_owner() from public, anon, authenticated;
create trigger register_school_fee_owner after insert on public.schools
  for each row execute function apsco_private.register_school_fee_owner();

-- Bound the existing broad write policies without replacing unrelated policies.
alter table public.admissions_settings enable row level security;
alter table public.class_field_config enable row level security;
create policy "Public admissions information" on public.admissions_settings
  for select to anon, authenticated using (true);
create policy "School owners insert admissions settings" on public.admissions_settings
  as restrictive for insert to authenticated with check (apsco_private.can_manage_admissions(school_id));
create policy "School owners update admissions settings" on public.admissions_settings
  as restrictive for update to authenticated using (apsco_private.can_manage_admissions(school_id))
  with check (apsco_private.can_manage_admissions(school_id));
create policy "School owners delete admissions settings" on public.admissions_settings
  as restrictive for delete to authenticated using (apsco_private.can_manage_admissions(school_id));
create policy "School owners insert class configuration" on public.class_field_config
  as restrictive for insert to authenticated with check (apsco_private.can_manage_admissions(school_id));
create policy "School owners update class configuration" on public.class_field_config
  as restrictive for update to authenticated using (apsco_private.can_manage_admissions(school_id))
  with check (apsco_private.can_manage_admissions(school_id));
create policy "School owners delete class configuration" on public.class_field_config
  as restrictive for delete to authenticated using (apsco_private.can_manage_admissions(school_id));
grant select on public.admissions_settings to anon, authenticated;

-- APSCO provisions verified Flutterwave collection subaccounts after school onboarding.
create table public.school_payment_accounts (
  school_id uuid primary key references public.schools(id),
  flutterwave_subaccount_id text not null check (flutterwave_subaccount_id ~ '^RS_[A-Za-z0-9]+$'),
  enabled boolean not null default false
);
alter table public.school_payment_accounts enable row level security;
revoke all on public.school_payment_accounts from anon, authenticated;
grant all on public.school_payment_accounts to service_role;

create function public.guard_school_application_fee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if current_setting('role', true) <> 'service_role' and session_user <> 'postgres'
      and not exists (select 1 from public.school_fee_managers
        where school_id = old.school_id and user_id = auth.uid()) then
      raise exception 'Only an assigned school fee manager can remove admissions settings';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    if new.school_id is distinct from old.school_id then
      raise exception 'The school for admissions settings cannot be changed';
    end if;
    if new.application_fee_amount = old.application_fee_amount
      and new.application_fee_currency = old.application_fee_currency then return new; end if;
  elsif new.application_fee_amount = 0 then return new;
  end if;
  if current_setting('role', true) <> 'service_role' and session_user <> 'postgres'
    and not exists (select 1 from public.school_fee_managers
      where school_id = new.school_id and user_id = auth.uid()) then
    raise exception 'Only an assigned school fee manager can change the application fee';
  end if;
  return new;
end;
$$;
create trigger guard_school_application_fee before insert or update or delete
on public.admissions_settings for each row execute function public.guard_school_application_fee();

create table public.application_payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  school_id uuid not null references public.schools(id),
  class_id uuid not null references public.classes(id),
  request_key uuid not null,
  form_data jsonb not null,
  customer_email text not null,
  amount bigint not null check (amount between 0 and 100000000),
  currency text not null check (currency = 'UGX'),
  school_subaccount_id text,
  apsco_commission_amount bigint not null default 0,
  tx_ref text not null unique default ('apsco-' || gen_random_uuid()::text),
  checkout_url text,
  checkout_started_at timestamptz,
  provider_transaction_id text unique,
  paid_at timestamptz,
  application_id uuid unique references public.applicants(id),
  created_at timestamptz not null default now(),
  unique (user_id, request_key)
);
-- A retry or second device resumes the same unpaid application.
create unique index one_pending_application_payment on public.application_payment_requests(user_id, school_id, class_id)
  where application_id is null;
create index application_payment_requests_school_idx on public.application_payment_requests(school_id);
create index application_payment_requests_class_idx on public.application_payment_requests(class_id);
create index school_fee_managers_user_idx on public.school_fee_managers(user_id);
alter table public.application_payment_requests enable row level security;
revoke all on public.application_payment_requests from anon, authenticated;
grant select on public.application_payment_requests to authenticated;
grant all on public.application_payment_requests to service_role;
create policy "Read own application payments" on public.application_payment_requests
  for select to authenticated using (user_id = (select auth.uid()));

alter table public.applicants add column payment_request_id uuid unique
  references public.application_payment_requests(id);

-- Permissive legacy insert policies must not provide a way around payment.
alter table public.applicants enable row level security;
create policy "Applications require known applicant" on public.applicants
  as restrictive for insert to anon, authenticated
  with check ((select auth.uid()) is not null and applicant_user_id = (select auth.uid()));

create function public.guard_application_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.application_payment_requests;
begin
  if tg_op = 'UPDATE' then
    if new.payment_request_id is distinct from old.payment_request_id
      or new.school_id is distinct from old.school_id
      or new.class_id is distinct from old.class_id
      or new.applicant_user_id is distinct from old.applicant_user_id then
      raise exception 'Application payment and ownership cannot be changed';
    end if;
    return new;
  end if;
  if new.payment_request_id is null then
    -- Keep the released app's free submissions working during rollout. A fee
    -- greater than zero always requires the verified server payment path.
    if not exists (select 1 from public.admissions_settings s
      join public.classes c on c.school_id = s.school_id
      join public.class_field_config f on f.class_id = c.id and f.school_id = s.school_id
      where s.school_id = new.school_id and c.id = new.class_id
        and s.application_fee_amount = 0 and s.is_open is true
        and (s.deadline_date is null or s.deadline_date >= (now() at time zone 'Africa/Kampala')::date)
        and c.accepting_applications is not false and f.is_admissions_enabled is true
        and new.applicant_user_id is not null) then
      raise exception 'A verified application payment is required, or admissions are closed';
    end if;
    return new;
  end if;
  select * into r from public.application_payment_requests where id = new.payment_request_id;
  if not found or r.school_id is distinct from new.school_id
    or r.class_id is distinct from new.class_id or r.user_id is distinct from new.applicant_user_id
    or (r.amount > 0 and r.paid_at is null) then
    raise exception 'A verified application payment is required';
  end if;
  return new;
end;
$$;
create trigger guard_application_payment before insert or update on public.applicants
  for each row execute function public.guard_application_payment();

create function public.prepare_application_payment(
  p_user_id uuid, p_request_key uuid, p_school_id uuid, p_class_id uuid,
  p_form_data jsonb, p_email text, p_expected_amount bigint
) returns public.application_payment_requests
language plpgsql security definer set search_path = '' as $$
declare r public.application_payment_requests; s public.admissions_settings; subaccount text;
begin
  -- Serialize creation across retries/devices, before checking the active draft.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || p_school_id::text || p_class_id::text, 0));
  select * into r from public.application_payment_requests
    where user_id = p_user_id and request_key = p_request_key;
  if found then return r; end if;
  select * into r from public.application_payment_requests
    where user_id = p_user_id and school_id = p_school_id and class_id = p_class_id and application_id is null;
  if found then return r; end if;
  select * into s from public.admissions_settings where school_id = p_school_id for share;
  if not found or s.is_open is not true or
    (s.deadline_date is not null and s.deadline_date < (now() at time zone 'Africa/Kampala')::date) then
    raise exception 'Admissions are closed for this school';
  end if;
  if not exists (select 1 from public.classes c join public.class_field_config f on f.class_id = c.id
    where c.id = p_class_id and c.school_id = p_school_id and f.school_id = p_school_id
      and c.accepting_applications is not false and f.is_admissions_enabled is true) then
    raise exception 'This class is not accepting applications';
  end if;
  if p_expected_amount is distinct from s.application_fee_amount then
    raise exception 'The school changed its application fee. Refresh the fee and confirm the new amount';
  end if;
  if s.application_fee_amount > 0 then
    select flutterwave_subaccount_id into subaccount from public.school_payment_accounts
      where school_id = p_school_id and enabled = true;
    if subaccount is null then
      raise exception 'This school has not enabled online payments yet. Please try again later';
    end if;
  end if;
  if jsonb_typeof(p_form_data) <> 'object' or length(coalesce(p_form_data->>'fullName', '')) = 0 then
    raise exception 'Applicant name is required';
  end if;
  insert into public.application_payment_requests(user_id, request_key, school_id, class_id,
    form_data, customer_email, amount, currency, school_subaccount_id, apsco_commission_amount)
  values (p_user_id, p_request_key, p_school_id, p_class_id, p_form_data, p_email,
    s.application_fee_amount, s.application_fee_currency, subaccount,
    round(s.application_fee_amount * 0.02)) returning * into r;
  return r;
end;
$$;

-- Only the server calls this after independently verifying Flutterwave's response.
-- Recording payment and inserting the application happen in the same transaction.
create function public.complete_application_payment(
  p_request_id uuid, p_transaction_id text default null,
  p_tx_ref text default null, p_amount numeric default null, p_currency text default null
) returns public.application_payment_requests
language plpgsql security definer set search_path = '' as $$
declare r public.application_payment_requests; application_uuid uuid;
begin
  select * into r from public.application_payment_requests where id = p_request_id for update;
  if not found then raise exception 'Application payment not found'; end if;
  if r.application_id is not null then return r; end if;
  if r.amount > 0 then
    if p_transaction_id is null or p_tx_ref is distinct from r.tx_ref or p_amount is null
      or p_amount < r.amount or p_currency is distinct from r.currency then
      raise exception 'Payment details do not match this application';
    end if;
    update public.application_payment_requests set provider_transaction_id = p_transaction_id,
      paid_at = now() where id = r.id;
  end if;
  insert into public.applicants(school_id, class_id, applicant_user_id, full_name,
    student_email, phone, date_of_birth, gender, former_school, application_data, payment_request_id)
  values (r.school_id, r.class_id, r.user_id, r.form_data->>'fullName',
    nullif(r.form_data->>'email', ''), nullif(r.form_data->>'phone', ''),
    nullif(r.form_data->>'dateOfBirth', '')::date, nullif(r.form_data->>'gender', ''),
    nullif(r.form_data->>'formerSchool', ''), r.form_data, r.id)
  returning id into application_uuid;
  update public.application_payment_requests set application_id = application_uuid
    where id = r.id returning * into r;
  return r;
end;
$$;

revoke all on function public.prepare_application_payment(uuid,uuid,uuid,uuid,jsonb,text,bigint) from public, anon, authenticated;
revoke all on function public.complete_application_payment(uuid,text,text,numeric,text) from public, anon, authenticated;
grant execute on function public.prepare_application_payment(uuid,uuid,uuid,uuid,jsonb,text,bigint) to service_role;
grant execute on function public.complete_application_payment(uuid,text,text,numeric,text) to service_role;
notify pgrst, 'reload schema';
commit;
