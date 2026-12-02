import { useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { loadSchool, paymentAction } from '@/lib/parent-api';
import { admissionsOpen, applicationFields, feeLabel, formSnapshot, kampalaToday, validateApplication, type Field, type PaymentRequest } from '@/lib/parent-domain';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PaymentPanel from './PaymentPanel';

export default function ApplyToSchool() {
  const { schoolId = '', classId = '' } = useParams(); const { user } = useAuth();
  if (!user) return <Navigate to={`/parents/auth?next=${encodeURIComponent(`/parents/schools/${schoolId}/apply/${classId}`)}`} replace />;
  return <ApplicationForm key={`${user.id}:${schoolId}:${classId}`} schoolId={schoolId} classId={classId} />;
}
function ApplicationForm({ schoolId, classId }: { schoolId: string; classId: string }) {
  const { user } = useAuth(); const cache = useQueryClient();
  const query = useQuery({ queryKey: ['parent-school', schoolId], queryFn: () => loadSchool(schoolId), staleTime: 0 });
  const [values, setValues] = useState<Record<string, string>>({}); const [errors, setErrors] = useState<Record<string, string>>({});
  const [review, setReview] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [locked, setLocked] = useState(false); const [request, setRequest] = useState<PaymentRequest | null>(null);
  const pending = useRef(false); const requestKey = useRef(crypto.randomUUID()); const savedPayload = useRef<Record<string, unknown> | null>(null);
  const errorSummary = useRef<HTMLDivElement>(null);
  const complete = () => { cache.invalidateQueries({ queryKey: ['parent-applications', user?.id] }); };
  if (query.isLoading) return <p role="status" className="p-12 text-center">Loading your application form…</p>;
  if (!query.data) return <div className="mx-auto max-w-2xl p-8" role="alert"><p>{query.error?.message}</p><Button className="mt-4" onClick={() => query.refetch()}>Try again</Button></div>;
  const { school, settings, classes, configs } = query.data; const selectedClass = classes.find(c => c.id === classId);
  const config = configs.find(c => c.class_id === classId);
  let fields: Field[] = []; let formError = '';
  try { fields = applicationFields(config?.enabled_fields || []); } catch (e) { formError = e instanceof Error ? e.message : 'This form is unavailable.'; }
  const fee = Number(settings?.application_fee_amount);
  const available = admissionsOpen(settings) && selectedClass && selectedClass.accepting_applications !== false && config?.is_admissions_enabled === true && Number.isSafeInteger(fee) && fee >= 0 && settings?.application_fee_currency === 'UGX';
  const submit = async () => {
    if (pending.current) return; pending.current = true; setBusy(true); setError('');
    try {
      if (!savedPayload.current) {
        const current = await loadSchool(schoolId);
        if (!admissionsOpen(current.settings) || current.settings?.application_fee_amount !== settings?.application_fee_amount || !current.configs.some(c => c.class_id === classId && c.is_admissions_enabled) || !current.classes.some(c => c.id === classId && c.accepting_applications !== false)) {
          await query.refetch(); throw new Error('Admissions have changed. Please review the school’s current details.');
        }
        const latestFields = applicationFields(current.configs.find(c => c.class_id === classId)?.enabled_fields || []);
        const validation = validateApplication(latestFields, values);
        if (Object.keys(validation).length) { setErrors(validation); setReview(false); await query.refetch(); throw new Error('Please complete the school’s updated questions.'); }
        savedPayload.current = { school_id: schoolId, class_id: classId, request_key: requestKey.current, expected_amount: fee, customer_email: user!.email, form_data: formSnapshot(latestFields, values) };
        setLocked(true);
      }
      const result = await paymentAction('prepare', savedPayload.current); setRequest({ ...result, schools: { name: school.name }, classes: { name: selectedClass!.name } }); complete();
    } catch (e) { setError(e instanceof Error ? e.message : 'Please try again.'); }
    finally { pending.current = false; setBusy(false); }
  };
  return <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
    <Helmet><title>Apply to {school.name} | APSCO</title><meta name="robots" content="noindex" /></Helmet>
    <Link to={`/parents/schools/${schoolId}`} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500"><ArrowLeft className="h-4 w-4" />{school.name}</Link>
    <h1 className="text-3xl font-bold">Apply for {selectedClass?.name || 'this class'}</h1><p className="mt-2 text-slate-500">{school.name}</p>
    <ol className="my-7 flex gap-4 text-sm" aria-label="Application progress">{['Your details', 'Review', 'Submit'].map((label, index) => <li key={label} aria-current={index === (request ? 2 : review ? 1 : 0) ? 'step' : undefined} className={`flex items-center gap-2 ${index === (request ? 2 : review ? 1 : 0) ? 'font-semibold text-primary' : 'text-slate-400'}`}><span className="flex h-7 w-7 items-center justify-center rounded-full border">{index + 1}</span>{label}</li>)}</ol>
    {request ? <PaymentPanel request={request} onComplete={complete} /> : !available || formError ? <div role="alert" className="rounded-2xl border bg-white p-6">{formError || 'This class is not accepting applications right now.'}<Link className="mt-4 block text-primary" to={`/parents/schools/${schoolId}`}>Back to school</Link></div> : <div className="rounded-2xl border bg-white p-5 sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50 p-4"><span className="text-sm text-slate-600">Application fee</span><strong>{feeLabel(fee)}</strong></div>
      {error && <p className="mb-5 text-sm text-destructive" role="alert">{error}</p>}
      {!review ? <form noValidate onSubmit={event => { event.preventDefault(); const nextErrors = validateApplication(fields, values); setErrors(nextErrors); if (Object.keys(nextErrors).length) { setTimeout(() => errorSummary.current?.focus(), 0); return; } setReview(true); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
        <p className="mb-6 text-sm text-slate-500">Enter the student’s details. Fields marked * are required.</p>
        {Object.keys(errors).length > 0 && <div ref={errorSummary} tabIndex={-1} role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Please check the highlighted fields.</div>}
        <div className="grid gap-5 sm:grid-cols-2">{fields.map(field => <div key={field.id} className={['address', 'healthInfo'].includes(field.id) ? 'space-y-2 sm:col-span-2' : 'space-y-2'}>
          <Label htmlFor={`apply-${field.id}`}>{field.label}{field.required ? ' *' : ''}</Label>
          <Input id={`apply-${field.id}`} type={field.type} value={values[field.id] || ''} placeholder={field.placeholder} required={field.required} maxLength={2000} min={field.type === 'number' ? 0 : undefined} max={field.type === 'date' ? kampalaToday() : field.type === 'number' ? 999 : undefined} autoComplete="off" aria-invalid={Boolean(errors[field.id])} aria-describedby={errors[field.id] ? `error-${field.id}` : undefined} onChange={e => { setValues(v => ({ ...v, [field.id]: e.target.value })); setErrors(v => ({ ...v, [field.id]: '' })); }} className={errors[field.id] ? 'border-red-400' : ''} />
          {errors[field.id] && <p id={`error-${field.id}`} className="text-xs text-destructive">{errors[field.id]}</p>}
        </div>)}</div><Button className="mt-8 h-12 w-full sm:w-auto" type="submit">Review application</Button>
      </form> : <>
        <h2 className="text-xl font-bold">Check your details</h2><p className="mt-2 text-sm text-slate-500">Make sure everything is correct before sending it to the school.</p>
        <dl className="my-6 divide-y">{fields.map(field => <div key={field.id} className="grid gap-1 py-3 sm:grid-cols-2"><dt className="text-sm text-slate-500">{field.label}</dt><dd className="break-words text-sm font-medium">{values[field.id]?.trim() || '—'}</dd></div>)}</dl>
        {locked && error && <p className="mb-4 text-sm text-slate-500">Retry to check this submission. Your saved application will not be sent twice.</p>}
        <div className="flex flex-col gap-3 sm:flex-row"><Button className="h-12" disabled={busy} onClick={submit}><Check className="mr-2 h-4 w-4" />{busy ? 'Please wait…' : locked ? 'Retry submission' : fee > 0 ? 'Continue to payment' : 'Submit application'}</Button><Button className="h-12" variant="outline" disabled={busy || locked} onClick={() => setReview(false)}>Edit details</Button></div>
      </>}
    </div>}
  </div>;
}
