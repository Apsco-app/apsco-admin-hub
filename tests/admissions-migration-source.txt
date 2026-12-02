-- Additive rollout; existing applications and payment references are preserved.
begin;
create table public.admission_form_settings (
  school_id uuid primary key references public.schools(id) on delete cascade,
  academic_years integer[] not null default array[extract(year from now())::integer],
  entry_terms text[] not null default array['Term 1','Term 2','Term 3'],
  boarding_options text[] not null default '{}',
  subject_combinations text[] not null default '{}',
  allow_pending_ple boolean not null default false,
  class_levels jsonb not null default '{}',
  additional_requirements jsonb not null default '[]',
  check (cardinality(academic_years) between 1 and 5),
  check (cardinality(entry_terms) between 1 and 3 and entry_terms <@ array['Term 1','Term 2','Term 3']),
  check (boarding_options <@ array['Day','Boarding']),
  check (jsonb_typeof(class_levels)='object' and jsonb_typeof(additional_requirements)='array'),
  check (length(class_levels::text)<10000 and length(additional_requirements::text)<10000)
);
insert into public.admission_form_settings(school_id) select id from public.schools;
alter table public.admission_form_settings enable row level security;
revoke all on public.admission_form_settings from public,anon,authenticated;
grant select on public.admission_form_settings to anon, authenticated;
grant insert,update on public.admission_form_settings to authenticated;
grant all on public.admission_form_settings to service_role;
create policy "Read admission choices" on public.admission_form_settings for select using (true);
create policy "Owners configure admission forms" on public.admission_form_settings for insert to authenticated with check (apsco_private.can_manage_admissions(school_id));
create policy "Owners update admission forms" on public.admission_form_settings for update to authenticated using (apsco_private.can_manage_admissions(school_id)) with check (apsco_private.can_manage_admissions(school_id));
create function apsco_private.create_admission_form() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.admission_form_settings(school_id) values(new.id); return new; end; $$;
create trigger create_admission_form after insert on public.schools for each row execute function apsco_private.create_admission_form();

create table public.student_profiles (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check(length(name) between 1 and 200), data jsonb not null check(jsonb_typeof(data)='object' and length(data::text)<50000),
 updated_at timestamptz not null default now()
);
create table public.admission_drafts (
 id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 school_id uuid not null references public.schools(id), class_id uuid not null references public.classes(id),
 profile_id uuid not null, request_key uuid not null, data jsonb not null check(jsonb_typeof(data)='object' and length(data::text)<50000),
 revision integer not null default 1, updated_at timestamptz not null default now()
);
create table public.admission_documents (
 id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 path text not null unique, name text not null check(length(name) between 1 and 255),
 mime_type text not null check(mime_type in ('application/pdf','image/jpeg','image/png')),
 size bigint not null check(size between 1 and 10485760), created_at timestamptz not null default now(),
 check(path=user_id::text || '/' || id::text)
);
alter table public.student_profiles enable row level security;
alter table public.admission_drafts enable row level security;
alter table public.admission_documents enable row level security;
revoke all on public.student_profiles,public.admission_drafts,public.admission_documents from public,anon,authenticated;
grant select,insert,update,delete on public.student_profiles to authenticated;
grant select,delete on public.admission_drafts to authenticated;
grant select,insert on public.admission_documents to authenticated;
grant all on public.student_profiles,public.admission_drafts,public.admission_documents to service_role;
create policy "Own student profiles" on public.student_profiles for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "Own application drafts" on public.admission_drafts for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "Own document records" on public.admission_documents for select to authenticated using(user_id=auth.uid());
create policy "Register own uploads" on public.admission_documents for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from storage.objects o where o.bucket_id='admission-documents' and o.name=path and (o.metadata->>'size')::bigint=size and o.metadata->>'mimetype'=mime_type));
create index student_profiles_user on public.student_profiles(user_id);
create index admission_drafts_user on public.admission_drafts(user_id,school_id);

create function public.save_admission_draft(p_id uuid,p_school_id uuid,p_class_id uuid,p_profile_id uuid,p_request_key uuid,p_data jsonb,p_revision integer) returns public.admission_drafts
language plpgsql security definer set search_path='' as $$
declare result public.admission_drafts;
begin
 if auth.uid() is null or p_data->'values'->>'consent' is distinct from 'true' then raise exception 'Confirm consent before saving'; end if;
 if not exists(select 1 from public.classes where id=p_class_id and school_id=p_school_id) then raise exception 'Choose a class at this school'; end if;
 if p_revision=0 then
  insert into public.admission_drafts(id,user_id,school_id,class_id,profile_id,request_key,data)
  values(p_id,auth.uid(),p_school_id,p_class_id,p_profile_id,p_request_key,p_data) returning * into result;
 else
  update public.admission_drafts set class_id=p_class_id,profile_id=p_profile_id,request_key=p_request_key,data=p_data,revision=revision+1,updated_at=now()
  where id=p_id and user_id=auth.uid() and school_id=p_school_id and revision=p_revision returning * into result;
  if not found then raise exception 'This draft changed on another device. Reload before editing.'; end if;
 end if;
 return result;
end; $$;
revoke all on function public.save_admission_draft(uuid,uuid,uuid,uuid,uuid,jsonb,integer) from public,anon;
grant execute on function public.save_admission_draft(uuid,uuid,uuid,uuid,uuid,jsonb,integer) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('admission-documents','admission-documents',false,10485760,array['application/pdf','image/jpeg','image/png']);
create function apsco_private.can_read_admission_document(p_path text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (split_part(p_path,'/',1)=auth.uid()::text or exists(
 select 1 from public.admission_documents d join public.applicants a on exists(
 select 1 from jsonb_each(coalesce(a.application_data->'_documents','{}')) x where x.value->>'id'=d.id::text)
 where d.path=p_path and apsco_private.can_manage_admissions(a.school_id)));
$$;
revoke all on function apsco_private.can_read_admission_document(text) from public,anon;
grant execute on function apsco_private.can_read_admission_document(text) to authenticated;
create policy "Read private admission files" on storage.objects for select to authenticated using(bucket_id='admission-documents' and apsco_private.can_read_admission_document(name));
create policy "Upload private admission files" on storage.objects for insert to authenticated with check(bucket_id='admission-documents' and split_part(name,'/',1)=auth.uid()::text);
-- Restrictive policies prevent older broad storage policies from exposing or replacing these files.
create policy "Admission file read boundary" on storage.objects as restrictive for select to authenticated using(bucket_id<>'admission-documents' or apsco_private.can_read_admission_document(name));
create policy "Admission file anonymous boundary" on storage.objects as restrictive for select to anon using(bucket_id<>'admission-documents');
create policy "Admission file anonymous upload boundary" on storage.objects as restrictive for insert to anon with check(bucket_id<>'admission-documents');
create policy "Admission file upload boundary" on storage.objects as restrictive for insert to authenticated with check(bucket_id<>'admission-documents' or (split_part(name,'/',1)=auth.uid()::text and array_length(string_to_array(name,'/'),1)=2));
create policy "Admission files immutable" on storage.objects as restrictive for update to anon,authenticated using(bucket_id<>'admission-documents') with check(bucket_id<>'admission-documents');
create policy "Keep admission snapshots" on storage.objects as restrictive for delete to anon,authenticated using(bucket_id<>'admission-documents');

create table public.admission_updates (
 id uuid primary key default gen_random_uuid(), application_id uuid not null references public.applicants(id) on delete cascade,
 kind text not null check(kind in ('information','interview','reply')), message text not null check(length(btrim(message)) between 1 and 2000),
 interview_at timestamptz, author_id uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(),
 check ((kind='interview' and interview_at is not null) or (kind<>'interview' and interview_at is null))
);
alter table public.admission_updates enable row level security;
revoke all on public.admission_updates from public,anon,authenticated;
grant select,insert on public.admission_updates to authenticated;
grant all on public.admission_updates to service_role;
create policy "Read application conversation" on public.admission_updates for select to authenticated using(exists(select 1 from public.applicants a where a.id=application_id and (a.applicant_user_id=auth.uid() or apsco_private.can_manage_admissions(a.school_id))));
create policy "Write application conversation" on public.admission_updates for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from public.applicants a where a.id=application_id and ((kind='reply' and a.applicant_user_id=auth.uid()) or (kind in ('information','interview') and apsco_private.can_manage_admissions(a.school_id)))));
create index admission_updates_application on public.admission_updates(application_id,created_at);
-- Bound any legacy permissive application policies to the applicant and owning institution.
create policy "Application read boundary" on public.applicants as restrictive for select to authenticated using(applicant_user_id=auth.uid() or apsco_private.can_manage_admissions(school_id));
create policy "Application anonymous boundary" on public.applicants as restrictive for select to anon using(false);
create policy "Application decisions boundary" on public.applicants as restrictive for update to authenticated using(apsco_private.can_manage_admissions(school_id)) with check(apsco_private.can_manage_admissions(school_id));
create function apsco_private.guard_admission_snapshot() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' and new.application_data->>'_schemaVersion'='2' and new.payment_request_id is null then raise exception 'Submit through APSCO Admissions'; end if;
 if tg_op='UPDATE' and old.application_data->>'_schemaVersion'='2' and new.application_data is distinct from old.application_data then raise exception 'Submitted application details cannot be overwritten'; end if;
 return new;
end; $$;
create trigger guard_admission_snapshot before insert or update on public.applicants for each row execute function apsco_private.guard_admission_snapshot();

-- Multiple children can apply to the same class. Keep the original restriction for old clients.
drop index public.one_pending_application_payment;
create unique index one_pending_legacy_payment on public.application_payment_requests(user_id,school_id,class_id) where application_id is null and coalesce(form_data->>'_schemaVersion','')<>'2';
create unique index one_admission_per_student on public.application_payment_requests(user_id,school_id,class_id,(form_data->>'_studentProfileId'),(form_data->>'academicYear'),(form_data->>'entryTerm')) where form_data->>'_schemaVersion'='2';
create or replace function public.prepare_application_payment(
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


notify pgrst,'reload schema';
commit;
