import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { normalizeMobileNumber, validatePayoutDraft, payoutRpcArgs } from '../src/lib/payout-methods.ts';

test('payment form validates mobile money and bank details without accepting card data', () => {
  for (const input of ['0772 123 456', '+256 772 123456', '772123456']) assert.equal(normalizeMobileNumber(input), '256772123456');
  const mobile = { kind: 'mtn', accountName: 'Sample School', accountNumber: '0772 123 456', bankName: '' };
  assert.equal(validatePayoutDraft(mobile), null);
  assert.equal(payoutRpcArgs('school', mobile).p_account_number, '256772123456');
  for (const invalid of ['', '123', '254772123456', '2567721234567']) assert.ok(validatePayoutDraft({ ...mobile, accountNumber: invalid }));
  assert.ok(validatePayoutDraft({ ...mobile, kind: 'card' }));
  assert.ok(validatePayoutDraft({ ...mobile, accountName: ' ' }));
  assert.ok(validatePayoutDraft({ ...mobile, kind: 'bank', bankName: '' }));
  assert.equal(validatePayoutDraft({ ...mobile, kind: 'bank', bankName: 'Sample Bank', accountNumber: '0012 3456 78' }), null);
});

test('private payout storage enforces ownership, masking, validation and verification reset', async () => {
  const db = new PGlite();
  const owner = randomUUID(), other = randomUUID(), manager = randomUUID(), school = randomUUID(), otherSchool = randomUUID();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create table public.schools(id uuid primary key, user_id uuid references auth.users(id));
      create table public.school_fee_managers(school_id uuid, user_id uuid);
      create schema apsco_private;
      revoke all on schema apsco_private from public;
      grant usage on schema public, auth, apsco_private to authenticated, service_role;
      create function apsco_private.can_manage_admissions(p_school_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
        select auth.uid() is not null and exists(select 1 from public.school_fee_managers where school_id = p_school_id and user_id = auth.uid());
      $$;
      insert into auth.users values ('${owner}'), ('${other}'), ('${manager}');
      insert into public.schools values ('${school}', '${owner}'), ('${otherSchool}', '${other}');
      insert into public.school_fee_managers values ('${school}', '${owner}'), ('${otherSchool}', '${other}'), ('${school}', '${manager}');
    `);
    await db.exec(await readFile(new URL('../supabase/migrations/202612010001_school_payout_methods.sql', import.meta.url), 'utf8'));
    const signIn = async user => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
      await db.exec('set role authenticated');
    };
    const save = async (kind = 'mtn', number = '0772 123 456', bank = null, schoolId = school) => {
      const result = await db.query('select public.save_school_payout_method($1,$2,$3,$4,$5) as method', [schoolId, kind, 'Sample School', number, bank]);
      return result.rows[0].method;
    };
    const summary = async () => (await db.query('select public.school_payout_summary($1) as result', [school])).rows[0].result;
    await signIn(owner);
    assert.deepEqual(await summary(), { method: null, available_balance: null, withdrawals_enabled: false });
    const saved = await save();
    assert.equal(saved.masked_number, '•••• 3456');
    assert.equal(saved.status, 'pending');
    assert.equal(JSON.stringify(saved).includes('256772123456'), false);
    await assert.rejects(save('card'), /Choose a payment method/);
    await assert.rejects(save('mtn', '123'), /valid Ugandan/);
    await assert.rejects(save('bank', '12345678', null), /bank name/);
    await assert.rejects(save('bank', null, 'Sample Bank'), /bank account/);
    await assert.rejects(save('mtn', '0772123456', null, otherSchool), /school owner/);
    await assert.rejects(db.query('select * from apsco_private.school_payout_methods'), /permission denied/);
    await assert.rejects(db.query("update apsco_private.school_payout_methods set status='verified'"), /permission denied/);
    await signIn(manager);
    assert.equal((await summary()).method.masked_number, '•••• 3456');
    await assert.rejects(save(), /school owner/);
    await signIn(other);
    await assert.rejects(summary(), /access denied/);
    await assert.rejects(save(), /school owner/);
    await db.exec('reset role');
    await db.query("update apsco_private.school_payout_methods set status='verified' where school_id=$1", [school]);
    await signIn(owner);
    assert.equal((await summary()).method.status, 'verified');
    const changed = await save('bank', '0012345678', 'Sample Bank');
    assert.equal(changed.status, 'pending');
    assert.equal(changed.masked_number, '•••• 5678');
    assert.equal((await summary()).withdrawals_enabled, false);
    assert.equal((await summary()).available_balance, null);
    await db.exec('reset role; set role anon');
    await assert.rejects(summary(), /permission denied/);
    await assert.rejects(save(), /permission denied/);
  } finally { await db.close(); }
});
