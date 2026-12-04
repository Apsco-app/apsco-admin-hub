-- Application statuses are enums in the deployed schema. Cast before text normalization.
-- Preserve notification delivery, ownership checks and deduplication.
begin;
create or replace function public.enqueue_admission_decision_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.applicant_user_id is not null
     and lower(trim(new.status::text)) in ('accepted', 'rejected')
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
        'admission_decision:' || new.id::text || ':' || lower(trim(new.status::text)),
        new.applicant_user_id,
        new.id,
        'admission_decision',
        lower(trim(new.status::text)),
        jsonb_build_object(
          'applicationId', new.id,
          'decision', lower(trim(new.status::text))
        )
      )
      on conflict (notification_key) do nothing;
    end if;
  end if;

  return new;
end;
$$;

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
     and lower(trim(new.status::text)) in ('accepted', 'rejected')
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
        'admission_decision:admissions:' || new.id::text || ':' || lower(trim(new.status::text)),
        new.applicant_user_id,
        mobile_application_id,
        'admission_decision',
        lower(trim(new.status::text)),
        jsonb_build_object(
          'applicationId', mobile_application_id,
          'decision', lower(trim(new.status::text)),
          'admissionId', new.id
        )
      )
      on conflict (notification_key) do nothing;
    end if;
  end if;

  return new;
end;
$$;
notify pgrst, 'reload schema';
commit;
