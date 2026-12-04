export type School = {
  id: string; name: string; address: string | null; type: string | null;
  status: string | null; is_verified: boolean; logo_url: string | null;
  latitude: number | string | null; longitude: number | string | null;
  fees_range: string | null; curriculum: string | null;
};
export type Admissions = { school_id: string; is_open: boolean; deadline_date: string | null; decision_date: string | null; application_fee_amount: number; application_fee_currency: string };
export type SchoolClass = { application_fee_amount?: number; application_fee_currency?:string; opening_date?:string; deadline_date?:string; id: string; school_id: string; name: string; accepting_applications: boolean | null };
export type FieldConfig = { class_id: string; school_id: string; is_admissions_enabled: boolean; enabled_fields: unknown[] };
export type Field = { id: string; label: string; required: boolean; type: string; placeholder?: string };
export type PaymentRequest = { payment_status?: string; environment?: string; payment_environment?: string; order_tracking_id?: string; merchant_reference?: string; id: string; school_id: string; class_id: string; amount: number; currency: string; application_id: string | null; checkout_url: string | null; paid_at: string | null; tx_ref: string; form_data: Record<string, unknown>; customer_email: string; created_at?: string; schools?: { name: string }; classes?: { name: string } };

export function kampalaToday(date = new Date()) {
  return new Date(date.getTime() + 3 * 3600000).toISOString().slice(0, 10);
}
export function admissionsOpen(settings?: Admissions | null, today = kampalaToday()) {
  return settings?.is_open === true && (!settings.deadline_date || settings.deadline_date >= today);
}
export function coordinates(school: Pick<School, 'latitude' | 'longitude'>): [number, number] | null {
  if (school.latitude == null || school.longitude == null || String(school.latitude).trim() === '' || String(school.longitude).trim() === '') return null;
  const lat = Number(school.latitude), lng = Number(school.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}
export function distanceKm(a: [number, number], b: [number, number]) {
  const rad = Math.PI / 180;
  const v = Math.sin((b[0] - a[0]) * rad / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(v), Math.sqrt(Math.max(0, 1 - v)));
}
export function safeParentNext(raw: string | null) {
  return raw && /^\/parents(?:\/[a-zA-Z0-9/-]*)?$/.test(raw) && !raw.startsWith('/parents/auth') ? raw : '/parents';
}
export function safeAuthNext(raw: string | null) {
  if (raw?.startsWith('/parents')) return safeParentNext(raw);
  return raw === '/dashboard/create-school' ? raw : '/dashboard';
}
export function validCheckoutUrl(raw: unknown) {
  try { const url = new URL(String(raw)); return url.protocol === 'https:' && url.hostname === 'cybqa.pesapal.com' && !url.port && !url.username && !url.password; } catch { return false; }
}
export const feeLabel = (amount: number, currency = 'UGX') => amount === 0 ? 'Free to apply' : `${currency} ${Number(amount).toLocaleString('en-UG')}`;

const definitions: [string, string, boolean, string?][] = [
  ['fullName', 'Full Name', true], ['dateOfBirth', 'Date of Birth', true, 'date'], ['gender', 'Gender', true],
  ['religion', 'Religion', true], ['nationality', 'Nationality', true], ['parentName', 'Parent/Guardian Name', true],
  ['phone', 'Phone Number', true, 'tel'], ['email', 'Email Address', false, 'email'], ['address', 'Home Address', true],
  ['healthInfo', 'Health Information', false], ['hobbies', 'Hobbies & Talents', false], ['sports', 'Favorite Sports', false],
  ['careerInterest', 'Career Interests', false], ['nin', "Parent's National ID Number (NIN)", true],
  ['formerSchool', 'Former School Name', true], ['formerSchoolLocation', 'Former School Location', false],
  ['lin', 'LIN (Learner ID)', false], ['pleIndex', 'PLE Index Number', false],
  ['pleEnglish', 'PLE English Aggregate', false, 'number'], ['pleMath', 'PLE Mathematics Aggregate', false, 'number'],
  ['pleScience', 'PLE Science Aggregate', false, 'number'], ['pleSst', 'PLE SST Aggregate', false, 'number'],
  ['pleAggregates', 'Total PLE Aggregates', false, 'number'], ['pleDivision', 'PLE Division', false],
  ['uceIndex', 'UCE Index Number', false], ['uceAggregates', 'UCE Aggregates (Best 8)', false, 'number'],
  ['oLevelSchoolName', "'O' Level School Name", false], ['oLevelSchoolLocation', "'O' Level School Location", false],
  ['subjectCombination', 'Subject Combination', false],
];
const baseIds = ['fullName', 'dateOfBirth', 'gender', 'religion', 'nationality', 'parentName', 'phone', 'address', 'formerSchool'];
const normalizeLabel = (v: string) => v.toLowerCase().replace(/score/gi, 'aggregate').replace(/[^a-z0-9]/g, '');
const known = Object.fromEntries(definitions.map(([id, label, required, type]) => [id, { id, label, required, type: type || 'text' }]));
export function applicationFields(configured: unknown[] = []): Field[] {
  const fields = new Map<string, Field>(baseIds.map(id => [id, known[id]]));
  for (const item of configured) {
    const config = typeof item === 'object' && item !== null ? item as Record<string, unknown> : {};
    const raw = String(typeof item === 'string' ? item : config.id || config.field_id || config.fieldId || config.key || config.name || config.value || config.field_name || config.fieldName || config.label || '');
    if (!raw) continue;
    const match = known[raw] || Object.values(known).find(f => normalizeLabel(f.label) === normalizeLabel(raw) || (config.label && normalizeLabel(f.label) === normalizeLabel(String(config.label))));
    const id = match?.id || raw;
    if (['_fieldLabels', '__proto__', 'constructor', 'prototype'].includes(id)) throw new Error('This school’s form needs an update. Please contact the school.');
    if (baseIds.includes(id)) continue;
    const label = String(config.label || match?.label || raw);
    if (fields.has(id) && fields.get(id)!.label !== label) throw new Error('This school’s form has duplicate questions. Please contact the school.');
    const rawType = String(config.type || config.keyboardType || match?.type || 'text');
    const type = ({ 'email-address': 'email', 'phone-pad': 'tel', 'numeric': 'number', 'number-pad': 'number' } as Record<string, string>)[rawType] || (['date', 'email', 'tel', 'number'].includes(rawType) ? rawType : 'text');
    fields.set(id, { id, label, type, required: config.required === undefined ? match?.required ?? false : config.required === true || config.required === 'true', placeholder: typeof config.placeholder === 'string' ? config.placeholder : undefined });
  }
  return [...fields.values()];
}
export function validateApplication(fields: Field[], values: Record<string, string>, today = kampalaToday()) {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const value = (values[f.id] || '').trim();
    if (f.required && !value) errors[f.id] = `${f.label} is required.`;
    else if (value.length > 2000) errors[f.id] = 'Please keep this answer under 2,000 characters.';
    else if (value && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors[f.id] = 'Enter a valid email.';
    else if (value && f.type === 'number' && !/^\d{1,3}$/.test(value)) errors[f.id] = 'Enter a whole number between 0 and 999.';
    else if (value && f.type === 'date') {
      const d = new Date(value);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value || value > today) errors[f.id] = 'Enter a valid date in the past.';
    }
  }
  return errors;
}
export function formSnapshot(fields: Field[], values: Record<string, string>) {
  return { ...Object.fromEntries(fields.map(f => [f.id, (values[f.id] || '').trim()])), _fieldLabels: Object.fromEntries(fields.map(f => [f.id, f.label])) };
}
