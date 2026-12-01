-- Depends on the deployed application-payments migration (202611280001).
-- Receiving details are private and do not change existing collection split routing.
begin;

create table apsco_private.school_payout_methods (
  school_id uuid primary key references public.schools(id) on delete cascade,
  kind text not null check (kind in ('mtn', 'airtel', 'bank')),
  account_name text not null check (length(account_name) between 2 and 120),
  account_number text not null,
  bank_name text,
  status text not null default 'pending' check (status in ('pending', 'verified')),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  check ((kind = 'bank' and account_number ~ '^[0-9]{6,24}$' and bank_name is not null and length(bank_name) between 2 and 120)
    or (kind in ('mtn', 'airtel') and account_number ~ '^2567[0-9]{8}$' and bank_name is null))
);
alter table apsco_private.school_payout_methods enable row level security;
revoke all on apsco_private.school_payout_methods from public, anon, authenticated;
grant all on apsco_private.school_payout_methods to service_role;

create function public.school_payout_summary(p_school_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare method jsonb;
begin
  if not apsco_private.can_manage_admissions(p_school_id) then
    raise exception 'School payment access denied' using errcode = '42501';
  end if;
  select jsonb_build_object('kind', m.kind, 'account_name', m.account_name,
    'masked_number', '•••• ' || right(m.account_number, 4), 'bank_name', m.bank_name, 'status', m.status)
  into method from apsco_private.school_payout_methods m where m.school_id = p_school_id;
  -- Collection totals and existing split settlements must never fund a second withdrawal.
  -- Return no available balance until a reconciled wallet + transfer integration is deployed.
  return jsonb_build_object('method', method, 'available_balance', null, 'withdrawals_enabled', false);
end;
$$;

create function public.save_school_payout_method(
  p_school_id uuid, p_kind text, p_account_name text, p_account_number text, p_bank_name text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare account_name text := btrim(p_account_name); account_number text; bank_name text;
begin
  -- Only the school owner can change a receiving account, including at creation.
  -- A fee manager alone is not sufficient to redirect money.
  if auth.uid() is null or not exists (
    select 1 from public.schools where id = p_school_id and user_id = auth.uid()
  ) or not apsco_private.can_manage_admissions(p_school_id) then
    raise exception 'Only the school owner can save a payment method' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('mtn', 'airtel', 'bank') then raise exception 'Choose a payment method'; end if;
  if account_name is null or length(account_name) not between 2 and 120 then raise exception 'Enter the account holder name'; end if;
  if p_kind = 'bank' then
    account_number := regexp_replace(p_account_number, '\s', '', 'g');
    bank_name := btrim(p_bank_name);
    if account_number is null or account_number !~ '^[0-9]{6,24}$' then raise exception 'Enter a valid bank account number'; end if;
    if bank_name is null or length(bank_name) not between 2 and 120 then raise exception 'Enter the bank name'; end if;
  else
    account_number := regexp_replace(p_account_number, '[\s()+-]', '', 'g');
    if account_number ~ '^07[0-9]{8}$' then account_number := '256' || substr(account_number, 2);
    elsif account_number ~ '^7[0-9]{8}$' then account_number := '256' || account_number;
    end if;
    if account_number is null or account_number !~ '^2567[0-9]{8}$' then raise exception 'Enter a valid Ugandan mobile number'; end if;
  end if;
  insert into apsco_private.school_payout_methods as m (school_id, kind, account_name, account_number, bank_name, updated_by)
    values (p_school_id, p_kind, account_name, account_number, bank_name, auth.uid())
    on conflict (school_id) do update set kind = excluded.kind, account_name = excluded.account_name,
      account_number = excluded.account_number, bank_name = excluded.bank_name, status = 'pending',
      updated_by = excluded.updated_by, updated_at = now();
  return public.school_payout_summary(p_school_id)->'method';
end;
$$;

revoke all on function public.school_payout_summary(uuid) from public, anon;
revoke all on function public.save_school_payout_method(uuid,text,text,text,text) from public, anon;
grant execute on function public.school_payout_summary(uuid) to authenticated;
grant execute on function public.save_school_payout_method(uuid,text,text,text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
