create table if not exists public.notification_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null,
  platform text not null check (platform in ('ios', 'android', 'web')),
  app_version text,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, expo_push_token)
);

create index if not exists notification_devices_user_id_idx
  on public.notification_devices(user_id);

create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  notification_key text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid not null references public.applicants(id) on delete cascade,
  notification_type text not null check (notification_type = 'admission_decision'),
  decision_status text not null check (decision_status in ('accepted', 'rejected')),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notification_outbox_delivery_idx
  on public.notification_outbox(status, available_at);

alter table public.notification_devices enable row level security;
alter table public.notification_outbox enable row level security;

drop policy if exists "Users manage their notification devices" on public.notification_devices;
create policy "Users manage their notification devices"
  on public.notification_devices
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.notification_outbox from anon, authenticated;

drop trigger if exists notification_devices_updated_at on public.notification_devices;
create or replace function public.set_notification_device_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger notification_devices_updated_at
before update on public.notification_devices
for each row execute function public.set_notification_device_updated_at();

drop trigger if exists applicants_admission_decision_notification on public.applicants;
create or replace function public.enqueue_admission_decision_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.applicant_user_id is not null
     and lower(trim(new.status)) in ('accepted', 'rejected')
  then
    if tg_op = 'INSERT' or old.status is distinct from new.status then
      insert into public.notification_outbox (
        notification_key,
        user_id,
        application_id,
        notification_type,
        decision_status,
        payload
      ) values (
        'admission_decision:' || new.id::text || ':' || lower(trim(new.status)),
        new.applicant_user_id,
        new.id,
        'admission_decision',
        lower(trim(new.status)),
        jsonb_build_object(
          'applicationId', new.id,
          'decision', lower(trim(new.status))
        )
      )
      on conflict (notification_key) do nothing;
    end if;
  end if;

  return new;
end;
$$;

create trigger applicants_admission_decision_notification
after insert or update of status, applicant_user_id on public.applicants
for each row execute function public.enqueue_admission_decision_notification();

-- Some school-admin deployments update `admissions` instead of `applicants`.
-- Resolve that record to the mobile application's applicant row so both flows
-- produce the same notification payload and deep link.
create or replace function public.enqueue_admissions_decision_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  mobile_application_id uuid;
begin
  if new.applicant_user_id is not null
     and lower(trim(new.status)) in ('accepted', 'rejected')
     and (tg_op = 'INSERT' or old.status is distinct from new.status)
  then
    select id
      into mobile_application_id
      from public.applicants
     where applicant_user_id = new.applicant_user_id
       and school_id = new.school_id
       and class_id = new.class_id
     order by application_date desc nulls last, id desc
     limit 1;

    if mobile_application_id is not null then
      insert into public.notification_outbox (
        notification_key,
        user_id,
        application_id,
        notification_type,
        decision_status,
        payload
      ) values (
        'admission_decision:admissions:' || new.id::text || ':' || lower(trim(new.status)),
        new.applicant_user_id,
        mobile_application_id,
        'admission_decision',
        lower(trim(new.status)),
        jsonb_build_object(
          'applicationId', mobile_application_id,
          'decision', lower(trim(new.status)),
          'admissionId', new.id
        )
      )
      on conflict (notification_key) do nothing;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists admissions_admission_decision_notification on public.admissions;
create trigger admissions_admission_decision_notification
after insert or update of status, applicant_user_id on public.admissions
for each row execute function public.enqueue_admissions_decision_notification();

create or replace function public.claim_notification_outbox(batch_size integer default 50)
returns setof public.notification_outbox
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with candidates as (
    select id
    from public.notification_outbox
    where status = 'pending'
      and available_at <= now()
    order by created_at
    for update skip locked
    limit greatest(batch_size, 1)
  )
  update public.notification_outbox as outbox
  set status = 'processing',
      attempts = outbox.attempts + 1,
      locked_at = now(),
      updated_at = now()
  from candidates
  where outbox.id = candidates.id
  returning outbox.*;
end;
$$;

revoke all on function public.claim_notification_outbox(integer) from public, anon, authenticated;

notify pgrst, 'reload schema';

