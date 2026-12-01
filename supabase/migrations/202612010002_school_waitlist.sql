begin;

create table public.school_waitlist (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 120 and name = btrim(name)),
  email text not null unique check (length(email) <= 254 and email = lower(btrim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  created_at timestamptz not null default now()
);
alter table public.school_waitlist enable row level security;
revoke all on public.school_waitlist from public, anon, authenticated;
grant all on public.school_waitlist to service_role;

-- Visitors can submit only through this validated, insert-only endpoint.
-- Identical success responses prevent disclosure of existing email addresses.
create function public.join_school_waitlist(p_name text, p_email text, p_website text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare school_name text := btrim(p_name); contact_email text := lower(btrim(p_email));
begin
  if coalesce(p_website, '') <> '' then return; end if;
  if school_name is null or length(school_name) not between 2 and 120 then
    raise exception 'Enter your school name' using errcode = '22023';
  end if;
  if contact_email is null or length(contact_email) > 254 or contact_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;
  insert into public.school_waitlist(name, email) values (school_name, contact_email)
    on conflict (email) do nothing;
end;
$$;
revoke all on function public.join_school_waitlist(text,text,text) from public;
grant execute on function public.join_school_waitlist(text,text,text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
