// Synthetic data for local UI testing. No real submissions or credentials.
const schoolId = '11111111-1111-4111-8111-111111111111';
const classId = '22222222-2222-4222-8222-222222222222';
const user = { id: '33333333-3333-4333-8333-333333333333', email: 'parent@example.com', user_metadata: { full_name: 'Test Parent', role: 'parent' } };
let session = sessionStorage.getItem('parent-ui-fixture-login') ? { user, access_token: 'fixture' } : null;
let listener: ((event: string, session: unknown) => void) | undefined;
const tables: Record<string, Record<string, unknown>[]> = {
  schools: [{ id: schoolId, name: 'Example Academy', address: 'Kampala', type: 'Private', status: 'verified', is_verified: true, logo_url: null, latitude: 0.3476, longitude: 32.6065, fees_range: '500,000–800,000', curriculum: 'Ugandan' }],
  admissions_settings: [{ school_id: schoolId, is_open: true, deadline_date: '2099-12-31', decision_date: null, application_fee_amount: 0, application_fee_currency: 'UGX' }],
  classes: [{ id: classId, school_id: schoolId, name: 'Senior One', accepting_applications: true }],
  class_field_config: [{ class_id: classId, school_id: schoolId, is_admissions_enabled: true, enabled_fields: ['pleEnglish', { id: 'transport', label: 'Transport required?', required: true }] }],
  applicants: [], application_payment_requests: [],
};
function query(table: string) {
  const filters: ((row: Record<string, unknown>) => boolean)[] = [];
  let single = false;
  const chain = {
    select() { return chain; }, eq(key: string, value: unknown) { filters.push(row => row[key] === value); return chain; },
    is(key: string, value: unknown) { filters.push(row => row[key] === value); return chain; },
    order() { return chain; }, limit() { return chain; }, maybeSingle() { single = true; return chain; },
    then(resolve: (result: unknown) => unknown) { const rows = (tables[table] || []).filter(row => filters.every(filter => filter(row))); return Promise.resolve({ data: single ? rows[0] || null : rows, error: null }).then(resolve); },
  };
  return chain;
}
const requests = new Map<string, Record<string, unknown>>();
export const supabase = {
  auth: {
    initialize: async () => ({ error: null }),
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: (callback: typeof listener) => { listener = callback; return { data: { subscription: { unsubscribe() { listener = undefined; } } } }; },
    signInWithPassword: async ({ password }: { password: string }) => { if (password !== 'test-password') return { error: new Error('Invalid login credentials') }; session = { user, access_token: 'fixture' }; sessionStorage.setItem('parent-ui-fixture-login', 'yes'); listener?.('SIGNED_IN', session); return { data: { session }, error: null }; },
    signUp: async () => ({ data: { user, session: null }, error: null }),
    signOut: async () => { session = null; sessionStorage.removeItem('parent-ui-fixture-login'); listener?.('SIGNED_OUT', null); return { error: null }; },
    signInWithOAuth: async () => ({ error: new Error('OAuth is not used in this local fixture') }),
  },
  from: query,
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
  channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; }, removeChannel() {},
  functions: { invoke: async (_name: string, { body }: { body: Record<string, unknown> }) => {
    if (!session) return { data: null, error: new Error('Sign in required') };
    if (body.action === 'prepare') {
      const key = String(body.request_key);
      if (!requests.has(key)) {
        const id = crypto.randomUUID();
        const form = body.form_data as Record<string, unknown>;
        tables.applicants.push({ id, school_id: schoolId, class_id: classId, applicant_user_id: user.id, full_name: form.fullName, application_data: form, status: 'pending', application_date: new Date().toISOString(), schools: { name: 'Example Academy' }, classes: { name: 'Senior One' } });
        requests.set(key, { id: crypto.randomUUID(), application_id: id, school_id: schoolId, class_id: classId, amount: 0, currency: 'UGX', tx_ref: 'fixture-reference', form_data: form, customer_email: user.email });
      }
      return { data: { request: requests.get(key) }, error: null };
    }
    return { data: null, error: new Error('Unsupported test action') };
  } },
};
