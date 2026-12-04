begin;
alter table public.admission_form_settings add column class_configs jsonb not null default '{}' check(jsonb_typeof(class_configs)='object');
create function public.save_class_admissions(p_school_id uuid,p_class_id uuid,p_config jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare settings public.admission_form_settings; test_date date;
begin
 if not apsco_private.can_manage_admissions(p_school_id) then raise exception 'Class settings access denied' using errcode='42501'; end if;
 if not exists(select 1 from public.classes where id=p_class_id and school_id=p_school_id) then raise exception 'Class not found'; end if;
 if jsonb_typeof(p_config)<>'object' or length(p_config::text)>20000 or jsonb_typeof(p_config->'is_open') is distinct from 'boolean'
 or (p_config->>'application_fee_amount') !~ '^[0-9]{1,9}$' or (p_config->>'application_fee_amount')::bigint>100000000 or p_config->>'application_fee_amount' is null then raise exception 'Enter a valid application fee'; end if;
 test_date:=nullif(p_config->>'opening_date','')::date; test_date:=nullif(p_config->>'deadline_date','')::date; test_date:=nullif(p_config->>'decision_date','')::date;
 if nullif(p_config->>'opening_date','')::date > nullif(p_config->>'deadline_date','')::date then raise exception 'Closing date must follow opening date'; end if;
 -- Reuse the existing typed form constraints without modifying the school defaults.
 select * into settings from public.admission_form_settings where school_id=p_school_id for update;
 if not found then raise exception 'Application settings not found'; end if;
 if jsonb_typeof(p_config->'academic_years') is distinct from 'array' or jsonb_array_length(p_config->'academic_years') not between 1 and 5
 or jsonb_typeof(p_config->'entry_terms') is distinct from 'array' or jsonb_array_length(p_config->'entry_terms') not between 1 and 3
 or jsonb_typeof(p_config->'additional_requirements') is distinct from 'array' then raise exception 'Check the application form choices'; end if;
 p_config:=p_config - 'school_id' - 'class_configs' - 'class_levels';
 update public.admission_form_settings set class_configs=jsonb_set(class_configs,array[p_class_id::text],p_config,true) where school_id=p_school_id;
 update public.classes set accepting_applications=(p_config->>'is_open')::boolean where id=p_class_id and school_id=p_school_id;
 update public.class_field_config set is_admissions_enabled=(p_config->>'is_open')::boolean where class_id=p_class_id and school_id=p_school_id;
end; $$;
revoke all on function public.save_class_admissions(uuid,uuid,jsonb) from public,anon;
grant execute on function public.save_class_admissions(uuid,uuid,jsonb) to authenticated;
create or replace function public.prepare_application_payment(
  p_user_id uuid, p_request_key uuid, p_school_id uuid, p_class_id uuid,
  p_form_data jsonb, p_email text, p_expected_amount bigint
) returns public.application_payment_requests
language plpgsql security definer set search_path = '' as $$
declare r public.application_payment_requests; s public.admissions_settings; cfg jsonb;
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
  select class_configs->p_class_id::text into cfg from public.admission_form_settings where school_id=p_school_id;
  if cfg is not null then
    s.is_open:=(cfg->>'is_open')::boolean;
    s.deadline_date:=nullif(cfg->>'deadline_date','')::date;
    s.application_fee_amount:=(cfg->>'application_fee_amount')::bigint;
    if nullif(cfg->>'opening_date','')::date > (now() at time zone 'Africa/Kampala')::date then raise exception 'Applications have not opened for this class'; end if;
  end if;
  if s.school_id is null or s.is_open is not true or
    (s.deadline_date is not null and s.deadline_date < (now() at time zone 'Africa/Kampala')::date) then
    raise exception 'Admissions are closed for this school';
  end if;
  if not exists (select 1 from public.classes c left join public.class_field_config f on f.class_id = c.id
    where c.id = p_class_id and c.school_id = p_school_id and (cfg is not null or f.school_id = p_school_id)
      and c.accepting_applications is not false and (cfg is not null or f.is_admissions_enabled is true)) then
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

create view public.class_admissions_options with (security_invoker=true) as
select c.id,c.school_id,c.name,
 (coalesce((v.cfg->>'is_open')::boolean,s.is_open and f.is_admissions_enabled,false)
 and c.accepting_applications is not false
 and (nullif(v.cfg->>'opening_date','')::date is null or nullif(v.cfg->>'opening_date','')::date <= (now() at time zone 'Africa/Kampala')::date)
 and (case when v.cfg is not null then nullif(v.cfg->>'deadline_date','')::date else s.deadline_date end is null
 or case when v.cfg is not null then nullif(v.cfg->>'deadline_date','')::date else s.deadline_date end >= (now() at time zone 'Africa/Kampala')::date)) as accepting_applications,
 coalesce((v.cfg->>'application_fee_amount')::bigint,s.application_fee_amount,0) as application_fee_amount,
 coalesce(s.application_fee_currency,'UGX') as application_fee_currency,
 nullif(v.cfg->>'opening_date','')::date as opening_date,
 case when v.cfg is not null then nullif(v.cfg->>'deadline_date','')::date else s.deadline_date end as deadline_date,
 case when v.cfg is not null then nullif(v.cfg->>'decision_date','')::date else s.decision_date end as decision_date
from public.classes c left join public.admissions_settings s on s.school_id=c.school_id
left join public.class_field_config f on f.class_id=c.id and f.school_id=c.school_id
left join public.admission_form_settings af on af.school_id=c.school_id
cross join lateral (select af.class_configs->c.id::text as cfg) v;
grant select on public.class_admissions_options to anon,authenticated,service_role;

notify pgrst,'reload schema';
commit;
