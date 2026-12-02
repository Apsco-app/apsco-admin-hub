import assert from 'node:assert/strict';
import test from 'node:test';
import { admissionsOpen, applicationFields, coordinates, distanceKm, formSnapshot, kampalaToday, safeAuthNext, safeParentNext, validCheckoutUrl, validateApplication } from '../src/lib/parent-domain.ts';

test('admissions use Kampala end-of-day and fail closed without settings', () => {
  assert.equal(kampalaToday(new Date('2026-12-01T21:30:00Z')), '2026-12-02');
  assert.equal(admissionsOpen(null), false);
  assert.equal(admissionsOpen({ is_open: true, deadline_date: '2026-12-02' }, '2026-12-02'), true);
  assert.equal(admissionsOpen({ is_open: true, deadline_date: '2026-12-01' }, '2026-12-02'), false);
  assert.equal(admissionsOpen({ is_open: false }, '2026-12-02'), false);
});
test('map skips absent or invalid coordinates without losing schools', () => {
  for (const latitude of [null, undefined, '', ' ', 'invalid', 91, -91]) assert.equal(coordinates({ latitude, longitude: 32 }), null);
  assert.equal(coordinates({ latitude: 0, longitude: 181 }), null);
  assert.deepEqual(coordinates({ latitude: '0', longitude: '32' }), [0, 32]);
  assert.equal(distanceKm([0, 32], [0, 32]), 0);
  assert.ok(distanceKm([0, 32], [1, 32]) > 110);
});
test('only known internal return routes and Flutterwave checkout are accepted', () => {
  for (const next of ['https://evil.test', '//evil.test', '/parents/../dashboard', '/parents/auth', '/parents\\evil', '/parents?next=//evil']) assert.equal(safeParentNext(next), '/parents');
  assert.equal(safeParentNext('/parents/schools/abc/apply/def'), '/parents/schools/abc/apply/def');
  assert.equal(safeAuthNext('/dashboard/create-school'), '/dashboard/create-school');
  assert.equal(safeAuthNext('//evil.test'), '/dashboard');
  assert.equal(validCheckoutUrl('https://checkout.flutterwave.com/v3/hosted/pay'), true);
  for (const url of ['http://checkout.flutterwave.com/', 'https://checkout.flutterwave.com.evil.test/', 'javascript:alert(1)', 'https://user:pass@checkout.flutterwave.com']) assert.equal(validCheckoutUrl(url), false);
});
test('mobile and school question formats keep canonical IDs and labels', () => {
  const fields = applicationFields(['Full Name', 'PLE English Score', 'pleMath', { id: 'question_1', label: 'Transport required?', required: 'false' }, { id: 'nin', required: true }]);
  assert.equal(fields.filter(f => f.id === 'fullName').length, 1);
  assert.equal(fields.find(f => f.id === 'pleEnglish').type, 'number');
  assert.equal(fields.find(f => f.id === 'question_1').required, false);
  assert.equal(fields.find(f => f.id === 'nin').required, true);
  assert.throws(() => applicationFields([{ id: 'custom', label: 'One' }, { id: 'custom', label: 'Two' }]), /duplicate/);
  assert.throws(() => applicationFields(['_fieldLabels']), /update/);
  const snapshot = formSnapshot(fields, { fullName: ' Student ', question_1: 'Yes', unwanted: 'not submitted' });
  assert.equal(snapshot.fullName, 'Student'); assert.equal(snapshot.unwanted, undefined);
  assert.equal(snapshot._fieldLabels.question_1, 'Transport required?');
});
test('required fields, calendar dates and aggregates are checked before submission', () => {
  const fields = applicationFields(['email', 'pleEnglish']);
  const values = Object.fromEntries(fields.map(f => [f.id, f.required ? 'value' : '']));
  values.dateOfBirth = '2010-02-28'; values.email = 'parent@example.com'; values.pleEnglish = '3';
  assert.deepEqual(validateApplication(fields, values, '2026-12-02'), {});
  for (const dob of ['2010-02-30', '2027-01-01', 'not-date']) assert.ok(validateApplication(fields, { ...values, dateOfBirth: dob }, '2026-12-02').dateOfBirth);
  assert.ok(validateApplication(fields, { ...values, fullName: '  ' }).fullName);
  assert.ok(validateApplication(fields, { ...values, email: 'nope' }).email);
  assert.ok(validateApplication(fields, { ...values, pleEnglish: '-1' }).pleEnglish);
});
