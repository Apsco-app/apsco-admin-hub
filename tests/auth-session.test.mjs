import assert from 'node:assert/strict';
import test from 'node:test';
import { readInitialAuth } from '../src/lib/auth-session.ts';

test('uses the session established by Supabase without exchanging its code twice', async () => {
  const calls = [];
  const session = { user: { id: 'parent' } };
  const auth = {
    initialize: async () => { calls.push('initialize'); return { error: null }; },
    getSession: async () => { calls.push('getSession'); return { data: { session }, error: null }; },
    exchangeCodeForSession: () => { throw new Error('A used callback code must not be exchanged again'); },
  };
  assert.equal(await readInitialAuth(auth), session);
  assert.deepEqual(calls, ['initialize', 'getSession']);
});

test('surfaces provider errors instead of hiding them behind a loading screen', async () => {
  const failure = new Error('Google sign-in was cancelled');
  await assert.rejects(readInitialAuth({
    initialize: async () => ({ error: failure }),
    getSession: () => { throw new Error('Must not accept an old session after a failed callback'); },
  }), error => error === failure);
});

test('signed-out and expired-session states finish deterministically', async () => {
  assert.equal(await readInitialAuth({ initialize: async () => ({ error: null }), getSession: async () => ({ data: { session: null }, error: null }) }), null);
  await assert.rejects(readInitialAuth({ initialize: async () => ({ error: null }), getSession: async () => ({ data: { session: null }, error: new Error('Session expired') }) }), /Session expired/);
  await assert.rejects(readInitialAuth({ initialize: async () => { throw new Error('Network unavailable'); }, getSession: async () => ({ data: { session: null }, error: null }) }), /Network unavailable/);
});
