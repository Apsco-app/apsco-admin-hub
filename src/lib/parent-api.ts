import { supabase } from '@/lib/supabase';
import type { Admissions, School, SchoolClass, FieldConfig, PaymentRequest } from './parent-domain';
const schoolColumns = 'id,name,address,type,status,is_verified,logo_url,latitude,longitude,fees_range,curriculum';
const admissionsColumns = 'school_id,is_open,deadline_date,decision_date,application_fee_amount,application_fee_currency';
export async function loadSchools() {
  const [schools, settings] = await Promise.all([
    supabase.from('schools').select(schoolColumns).eq('status', 'verified').order('name').limit(1000),
    supabase.from('class_admissions_options').select('*').limit(1000),
  ]);
  if (schools.error || settings.error) throw new Error('Schools could not be loaded. Please try again.');
  return { schools: schools.data as School[], settings: [...new Set(settings.data.map(c=>c.school_id))].map(school_id=>({school_id,is_open:settings.data.some(c=>c.school_id===school_id&&c.accepting_applications),deadline_date:null,decision_date:null,application_fee_amount:Math.min(...settings.data.filter(c=>c.school_id===school_id).map(c=>Number(c.application_fee_amount))),application_fee_currency:'UGX'})) as Admissions[] };
}
export async function loadSchool(id: string) {
  const [school, settings, classes, configs] = await Promise.all([
    supabase.from('schools').select(schoolColumns).eq('id', id).eq('status', 'verified').maybeSingle(),
    supabase.from('admissions_settings').select(admissionsColumns).eq('school_id', id).maybeSingle(),
    supabase.from('class_admissions_options').select('*').eq('school_id', id).order('name'),
    supabase.from('class_field_config').select('class_id,school_id,is_admissions_enabled,enabled_fields').eq('school_id', id),
  ]);
  if (school.error || settings.error || classes.error || configs.error) throw new Error('School details could not be loaded. Please try again.');
  if (!school.data) throw new Error('This school is not available yet.');
  return { school: school.data as School, settings: settings.data as Admissions | null, classes: classes.data as SchoolClass[], configs: configs.data as FieldConfig[] };
}
export function schoolLogo(path: string | null) {
  if (!path) return undefined;
  if (/^https:\/\//i.test(path)) return path;
  if (/^[a-z]+:/i.test(path) || path.startsWith('//')) return undefined;
  const key = path.replace(/^\/+/, '').replace(/^storage\/v1\/object\/public\//, '').replace(/^school-assets\//, '');
  return supabase.storage.from('school-assets').getPublicUrl(key.includes('/') ? key : `logos/${key}`).data.publicUrl;
}
export async function paymentAction(action: 'prepare' | 'checkout' | 'verify', payload: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke(`payments/${action === 'checkout' ? 'initiate' : action}`, { body: payload });
  if (error) {
    let message = 'We couldn’t complete this step. Please try again.';
    try { const response = await error.context?.json(); if (typeof response?.error === 'string') message = response.error; } catch { /* No response on network failure. */ }
    throw new Error(message);
  }
  if (data?.error || !data?.request) throw new Error(data?.error || 'Please try again.');
  return data.request as PaymentRequest;
}
export type Application = { id: string; school_id: string; class_id: string; full_name: string; status: string; application_date: string; application_data: Record<string, unknown>; schools: { name: string }; classes: { name: string } };
export async function loadApplications(userId: string) {
  const [applications, payments] = await Promise.all([
    supabase.from('applicants').select('id,school_id,class_id,full_name,status,application_date,application_data,schools(name),classes(name)').eq('applicant_user_id', userId).order('application_date', { ascending: false }),
    supabase.from('application_payment_requests').select('id,school_id,class_id,amount,currency,application_id,checkout_url,pesapal_order_tracking_id,payment_environment,payment_status,paid_at,tx_ref,form_data,customer_email,created_at,schools(name),classes(name)').eq('user_id', userId).is('application_id', null).order('created_at', { ascending: false }),
  ]);
  if (applications.error || payments.error) throw new Error('Your applications could not be loaded. Please try again.');
  return { applications: applications.data as unknown as Application[], payments: payments.data as unknown as PaymentRequest[] };
}

export async function verifyPesapalPayment(orderTrackingId: string) {
  const { data, error } = await supabase.functions.invoke(`payments/pesapal/status/${encodeURIComponent(orderTrackingId)}`, { method: 'GET' });
  if (error) {
    let message = 'Could not confirm your payment. Please check again.';
    try { message = (await error.context.json()).error || message; } catch { /* offline */ }
    throw new Error(message);
  }
  if (!data?.request || !data?.payment_status) throw new Error('Payment status is unavailable.');
  return data as { request: PaymentRequest; merchant_reference: string; payment_status: string };
}
