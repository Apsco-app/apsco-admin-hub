begin;
-- Preserve old records for reconciliation; new checkouts use Pesapal Sandbox.
alter table public.application_payment_requests
  add column payment_provider text not null default 'flutterwave',
  add column payment_environment text not null default 'live',
  add column payment_status text not null default 'PENDING' check(payment_status in ('PENDING','COMPLETED','FAILED','REVERSED')),
  add column pesapal_order_tracking_id uuid unique,
  add column merchant_reference text generated always as (tx_ref) stored;
alter table public.application_payment_requests alter column payment_provider set default 'pesapal';
alter table public.application_payment_requests alter column payment_environment set default 'sandbox';
update public.application_payment_requests set payment_status='COMPLETED' where application_id is not null;
-- Only requests that never contacted the previous provider can switch safely.
update public.application_payment_requests set payment_provider='pesapal',payment_environment='sandbox',school_subaccount_id=null,apsco_commission_amount=0
where application_id is null and paid_at is null and provider_transaction_id is null and checkout_started_at is null and checkout_url is null;
create table public.payment_provider_ipns(cache_key text primary key,notification_id uuid not null);
alter table public.payment_provider_ipns enable row level security;
revoke all on public.payment_provider_ipns from public,anon,authenticated;
grant all on public.payment_provider_ipns to service_role;

create function public.bind_pesapal_order(p_request_id uuid,p_tracking_id uuid,p_redirect_url text)
returns public.application_payment_requests language plpgsql security definer set search_path='' as $$
declare r public.application_payment_requests;
begin
 select * into r from public.application_payment_requests where id=p_request_id for update;
 if not found or r.payment_provider<>'pesapal' or r.checkout_started_at is null
   or (r.pesapal_order_tracking_id is not null and r.pesapal_order_tracking_id<>p_tracking_id)
   or p_redirect_url !~ '^https://cybqa[.]pesapal[.]com/' then raise exception 'Order does not match'; end if;
 update public.application_payment_requests set pesapal_order_tracking_id=p_tracking_id,checkout_url=p_redirect_url where id=r.id returning * into r;
 return r;
end; $$;

create function public.reconcile_pesapal_payment(p_request_id uuid,p_tracking_id uuid,p_reference text,p_amount numeric,p_currency text,p_status text,p_environment text)
returns public.application_payment_requests language plpgsql security definer set search_path='' as $$
declare r public.application_payment_requests;
begin
 select * into r from public.application_payment_requests where id=p_request_id for update;
 if not found or r.payment_provider<>'pesapal' or r.payment_environment<>p_environment
   or p_tracking_id is null or p_reference is distinct from r.tx_ref or r.checkout_started_at is null
   or (r.pesapal_order_tracking_id is not null and r.pesapal_order_tracking_id<>p_tracking_id)
   or p_status not in ('PENDING','COMPLETED','FAILED','REVERSED') then raise exception 'Payment does not match'; end if;
 if p_status in ('COMPLETED','REVERSED') and (p_amount is distinct from r.amount::numeric or p_currency is distinct from r.currency) then raise exception 'Payment amount does not match'; end if;
 -- Do not downgrade completed payments because an older notification arrives late.
 -- Reversals are recorded without deleting an already-submitted application.
 if r.payment_status='REVERSED' or (r.payment_status='COMPLETED' and p_status<>'REVERSED') then return r; end if;
 update public.application_payment_requests set pesapal_order_tracking_id=p_tracking_id,payment_status=p_status where id=r.id;
 if p_status='COMPLETED' then
   select * into r from public.complete_application_payment(r.id,'pesapal:'||p_environment||':'||p_tracking_id::text,p_reference,p_amount,p_currency);
 else select * into r from public.application_payment_requests where id=p_request_id; end if;
 return r;
end; $$;
revoke all on function public.bind_pesapal_order(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.reconcile_pesapal_payment(uuid,uuid,text,numeric,text,text,text) from public,anon,authenticated;
grant execute on function public.bind_pesapal_order(uuid,uuid,text) to service_role;
grant execute on function public.reconcile_pesapal_payment(uuid,uuid,text,numeric,text,text,text) to service_role;
create or replace function public.prepare_application_payment(
  p_user_id uuid, p_request_key uuid, p_school_id uuid, p_class_id uuid,
  p_form_data jsonb, p_email text, p_expected_amount bigint
) returns public.application_payment_requests
language plpgsql security definer set search_path = '' as $$
declare r public.application_payment_requests; s public.admissions_settings;
begin
  -- Serialize creation across retries/devices, before checking the active draft.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || p_school_id::text || p_class_id::text, 0));
  select * into r from public.application_payment_requests
    where user_id = p_user_id and request_key = p_request_key;
  if found then return r; end if;
  select * into r from public.application_payment_requests
    where user_id = p_user_id and school_id = p_school_id and class_id = p_class_id
      and ((p_form_data->>'_schemaVersion'='2' and form_data->>'_schemaVersion'='2'
        and form_data->>'_studentProfileId'=p_form_data->>'_studentProfileId'
        and form_data->>'academicYear'=p_form_data->>'academicYear'
        and form_data->>'entryTerm'=p_form_data->>'entryTerm')
      or (coalesce(p_form_data->>'_schemaVersion','')<>'2' and coalesce(form_data->>'_schemaVersion','')<>'2' and application_id is null));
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
  if jsonb_typeof(p_form_data) <> 'object' or length(coalesce(p_form_data->>'fullName', '')) = 0 then
    raise exception 'Applicant name is required';
  end if;
  insert into public.application_payment_requests(user_id, request_key, school_id, class_id,
    form_data, customer_email, amount, currency, apsco_commission_amount)
  values (p_user_id, p_request_key, p_school_id, p_class_id, p_form_data, p_email,
    s.application_fee_amount, s.application_fee_currency, 0) returning * into r;
  return r;
end;
$$;



create or replace function public.complete_application_payment(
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
    if r.payment_provider='pesapal' and (r.payment_status<>'COMPLETED' or r.pesapal_order_tracking_id is null
      or p_transaction_id is distinct from ('pesapal:'||r.payment_environment||':'||r.pesapal_order_tracking_id::text)) then
      raise exception 'A verified Pesapal payment is required';
    end if;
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
  update public.application_payment_requests set application_id = application_uuid, payment_status='COMPLETED'
    where id = r.id returning * into r;
  return r;
end;
$$;


create or replace function public.school_admission_payments(p_school_id uuid, p_page integer default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if not apsco_private.can_manage_admissions(p_school_id) then
    raise exception 'School payment access denied' using errcode = '42501';
  end if;
  if p_page < 0 or p_page > 100000 then raise exception 'Invalid page'; end if;
  select jsonb_build_object(
    'total', count(*), 'gross', coalesce(sum(amount),0),
    'commission', coalesce(sum(apsco_commission_amount),0),
    'school_share', coalesce(sum(amount-apsco_commission_amount),0),
    'payout_ready', exists(select 1 from public.school_payment_accounts where school_id=p_school_id and enabled),
    'transactions', coalesce((select jsonb_agg(to_jsonb(t)) from (
      select id, tx_ref, amount, apsco_commission_amount, paid_at,
        form_data->>'fullName' as applicant_name
      from public.application_payment_requests
      where school_id=p_school_id and paid_at is not null and application_id is not null and amount>0 and payment_environment='live' and payment_status<>'REVERSED'
      order by paid_at desc, id desc limit 20 offset p_page*20
    ) t), '[]'::jsonb)
  ) into result from public.application_payment_requests
    where school_id=p_school_id and paid_at is not null and application_id is not null and amount>0 and payment_environment='live' and payment_status<>'REVERSED';
  return result;
end;
$$;
revoke all on function public.school_admission_payments(uuid,integer) from public, anon;
grant execute on function public.school_admission_payments(uuid,integer) to authenticated;

notify pgrst,'reload schema';
commit;
