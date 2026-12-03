import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { paymentAction } from '@/lib/parent-api';
import { feeLabel, validCheckoutUrl, type PaymentRequest } from '@/lib/parent-domain';

export default function PaymentPanel({ request: initial, onComplete }: { request: PaymentRequest; onComplete?: () => void }) {
  const [request, setRequest] = useState(initial); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const inFlight = useRef(false);
  const action = async (kind: 'checkout' | 'verify') => {
    if (inFlight.current) return; inFlight.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const updated = await paymentAction(kind, { request_id: request.id }); setRequest({ ...request, ...updated });
      if (updated.application_id) { onComplete?.(); return; }
      if (kind === 'checkout' && validCheckoutUrl(updated.checkout_url)) {
        // No application is marked complete until the server verifies payment.
        window.location.assign(updated.checkout_url!);
      } else setNotice(updated.payment_status === 'FAILED' ? 'Payment failed. You can return to checkout and try again.' : updated.payment_status === 'REVERSED' ? 'Payment was reversed. Contact support with your reference.' : 'Payment is pending. Check again after completing checkout.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Please try again.'); }
    finally { setBusy(false); inFlight.current = false; }
  };
  if (request.application_id) return <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6"><CheckCircle2 className="mb-3 h-9 w-9 text-emerald-600" /><h2 className="text-2xl font-bold">Application submitted</h2><p className="mt-2 text-slate-600">The school has received your application. Follow its progress in Applications.</p><p className="mt-3 text-sm">{request.schools?.name} · {request.classes?.name}</p><p className="mt-2 text-sm">Status: Awaiting review</p><p className="mt-3 break-all text-xs text-slate-500">Reference: {request.application_id}</p><Button className="mt-5" asChild><Link to="/parents/applications">View my applications</Link></Button></div>;
  return <div className="rounded-2xl border bg-white p-6">
    {Number(request.amount) > 0 && <p className="mb-3 text-sm text-amber-700">Sandbox · Test payment</p>}<h2 className="text-xl font-bold">{request.schools?.name || (Number(request.amount) > 0 ? 'Complete your application payment' : 'Finish submitting your application')}</h2>
    {request.classes?.name && <p className="mt-1 text-sm text-slate-500">{request.classes.name}</p>}
    <p className="mt-2 text-slate-500">Applicant: <span className="font-semibold text-slate-800">{String(request.form_data?.fullName || 'Your saved application')}</span></p>
    <p className="mt-4 text-2xl font-bold">{feeLabel(Number(request.amount), request.currency)}</p>
    <p className="mt-2 text-sm text-slate-500">{Number(request.amount) > 0 ? 'After checkout, return to Applications to check your payment and submission.' : 'Your saved details are ready to send.'}</p>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}{notice && <p role="status" className="mt-4 text-sm text-slate-600">{notice}</p>}
    <div className="mt-5 flex flex-wrap gap-3"><Button disabled={busy} onClick={() => action('checkout')}>{busy ? 'Please wait…' : Number(request.amount) > 0 ? 'Continue to payment' : 'Submit application'}</Button><Button disabled={busy} variant="outline" onClick={() => action('verify')}>Check status</Button></div>
    <details className="mt-4 text-sm text-slate-500"><summary className="cursor-pointer">Saved application details</summary><dl className="mt-3 space-y-2">{Object.entries(request.form_data || {}).filter(([key]) => !key.startsWith('_')).map(([key, value]) => <div key={key}><dt className="font-medium">{String((request.form_data?._fieldLabels as Record<string, string>)?.[key] || key)}</dt><dd className="break-words">{String(value || '—')}</dd></div>)}</dl></details>
    <p className="mt-4 break-all text-xs text-slate-400">Reference: {request.tx_ref}</p>
  </div>;
}
