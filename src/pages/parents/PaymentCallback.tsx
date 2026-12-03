import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { verifyPesapalPayment } from '@/lib/parent-api';
import { Button } from '@/components/ui/button';
const uuid = (s: string | null) => !!s && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
export default function PaymentCallback() {
  const [params] = useSearchParams(); const { user, isLoading } = useAuth();
  const id = params.get('OrderTrackingId'), reference = params.get('OrderMerchantReference');
  const [status,setStatus] = useState('PENDING'), [checking,setChecking] = useState(true), [error,setError] = useState(''), [attempt,setAttempt] = useState(0);
  const generation = useRef(0);
  useEffect(()=>{
    const current=++generation.current; let timer: ReturnType<typeof setTimeout>; let count=0;
    if (!uuid(id) || !reference || !/^[A-Za-z0-9_.:-]{1,50}$/.test(reference)) {setChecking(false);setError('This payment return link is incomplete. Open Applications to check your payment.');return;}
    if (!user || isLoading) {setChecking(false);return;}
    setChecking(true);setError('');
    const check=async()=>{
      try { const result=await verifyPesapalPayment(id!);
        if(current!==generation.current)return;
        if(result.merchant_reference!==reference)throw new Error('The payment reference does not match. Open Applications to check your payment.');
        setStatus(result.payment_status);
        if(result.payment_status==='PENDING'&&++count<12) {timer=setTimeout(check,5000);return;}
        setChecking(false);
      }catch(e){if(current===generation.current){setError(e instanceof Error?e.message:'Could not check payment.');setChecking(false);}}
    }; void check();return()=>{generation.current++;clearTimeout(timer);};
  },[id,reference,user?.id,isLoading,attempt]);
  const appUrl=`apsco://payment-return?OrderTrackingId=${encodeURIComponent(id||'')}&OrderMerchantReference=${encodeURIComponent(reference||'')}`;
  return <main className="grid min-h-screen place-items-center bg-slate-50 p-5"><section className="w-full max-w-lg rounded-3xl border bg-white p-8">
    <p className="font-bold tracking-widest text-primary">APSCO</p><p className="mt-3 text-sm text-amber-700">Sandbox · Test payment</p>
    <h1 className="mt-4 text-2xl font-bold">{checking?'Checking your payment':status==='COMPLETED'?'Payment confirmed':status==='FAILED'?'Payment failed':status==='REVERSED'?'Payment reversed':'Payment pending'}</h1>
    {checking&&<Loader2 aria-label="Checking payment" className="mt-4 animate-spin text-primary"/>}
    <p className="mt-4 text-slate-600">{status==='COMPLETED'?'Your application has been submitted.':status==='FAILED'?'Your payment was not completed. Return to Applications to try again.':status==='REVERSED'?'This payment was reversed. Contact support with your reference.':'We confirm your payment securely before submitting your application.'}</p>
    {error&&<p role="alert" className="mt-4 text-red-700">{error}</p>}
    {!user&&!isLoading&&<p className="mt-4">If you paid from the app, return to APSCO to confirm your payment. Website users can sign in and check Applications.</p>}
    <div className="mt-6 flex flex-wrap gap-3"><Button asChild><Link to="/parents/applications">{user?'View applications':'Sign in to check'}</Link></Button>
      {uuid(id)&&reference&&<Button variant="outline" asChild><a href={appUrl}>Return to app</a></Button>}
      {user&&!checking&&status!=='COMPLETED'&&<Button variant="outline" onClick={()=>setAttempt(a=>a+1)}>Check again</Button>}</div>
    {reference&&<p className="mt-6 break-all text-xs text-slate-500">Reference: {reference}</p>}
  </section></main>;
}
