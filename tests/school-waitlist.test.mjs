import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('public school waitlist accepts valid signups without exposing or overwriting entries', async () => {
  const db = new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls; grant usage on schema public to anon, authenticated, service_role;');
    await db.exec(await readFile(new URL('../supabase/migrations/202612010002_school_waitlist.sql', import.meta.url), 'utf8'));
    const join = (name, email, website = '') => db.query('select public.join_school_waitlist($1,$2,$3)', [name, email, website]);
    await db.exec('set role anon');
    await join('  Example School  ', '  SCHOOL@EXAMPLE.COM  ');
    await join('Different name', 'school@example.com');
    for (const [name, email] of [['', 'school@example.com'], ['A', 'school@example.com'], ['x'.repeat(121), 'school@example.com'], ['School', 'bad-email'], ['School', 'a@b'], ['School', null], [null, 'school@example.com'], ['School', 'a b@example.com']]) {
      await assert.rejects(join(name, email), /school name|valid email/);
    }
    await join('Bot School', 'bot@example.com', 'https://spam.example.com');
    await assert.rejects(db.query('select * from public.school_waitlist'), /permission denied/);
    await assert.rejects(db.query("insert into public.school_waitlist(name,email) values ('Bypass','bypass@example.com')"), /permission denied/);
    await assert.rejects(db.query("update public.school_waitlist set name='Changed'"), /permission denied/);
    await assert.rejects(db.query('delete from public.school_waitlist'), /permission denied/);
    await db.exec('reset role; set role authenticated');
    await join('Second School', 'second@example.com');
    await assert.rejects(db.query('select * from public.school_waitlist'), /permission denied/);
    await db.exec('reset role; set role service_role');
    const { rows } = await db.query('select name,email from public.school_waitlist order by email');
    assert.deepEqual(rows, [{ name: 'Example School', email: 'school@example.com' }, { name: 'Second School', email: 'second@example.com' }]);
  } finally { await db.close(); }
});
