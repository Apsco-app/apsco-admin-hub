import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Wallet, Receipt, RefreshCw, ShieldCheck, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { useSchoolData } from '@/hooks/useSchoolData';

type Report = { total: number; gross: number; commission: number; school_share: number; payout_ready: boolean;
  transactions: { id: string; tx_ref: string; amount: number; apsco_commission_amount: number; paid_at: string; applicant_name: string }[] };
const money = (value: number) => `UGX ${Number(value).toLocaleString('en-UG')}`;

export default function AdmissionPayments() {
  const { schoolId, isLoading: schoolLoading } = useSchoolData();
  const [page, setPage] = useState(0);
  const report = useQuery({ queryKey: ['admission-payments', schoolId, page], enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('school_admission_payments', { p_school_id: schoolId, p_page: page });
      if (error) throw error;
      return data as Report;
    } });
  const data = report.data;
  return <div className="space-y-8 pb-8">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-primary">Admissions / Finance</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Application payments</h1>
        <p className="mt-2 text-muted-foreground">A clear view of the application fees collected for your school.</p></div>
      <div className="flex gap-2"><Button variant="outline" disabled={report.isFetching || !schoolId} onClick={() => report.refetch()}><RefreshCw className={`mr-2 h-4 w-4 ${report.isFetching ? 'animate-spin' : ''}`} />Refresh</Button>
        <Button asChild><Link to="/dashboard/admissions-settings">Configure fee<ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button></div>
    </header>
    {schoolLoading || report.isLoading ? <div className="flex items-center gap-3 rounded-2xl border p-12 text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin" />Loading payments…</div>
      : report.isError ? <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h2 className="font-semibold">Payments could not be loaded</h2><p className="mt-2 text-sm text-muted-foreground">Please refresh. Only an authorized school fee manager can view this report.</p></div>
      : !data ? <p className="text-muted-foreground">Select or create your school to view payments.</p> : <>
      <section className="grid gap-4 md:grid-cols-3" aria-label="All-time payment totals">
        {[{label:'Collected from students',value:data.gross,icon:Receipt,note:`${data.total} verified paid applications`},
          {label:'APSCO commission',value:data.commission,icon:ShieldCheck,note:'2% of each fee, rounded per payment'},
          {label:'School share',value:data.school_share,icon:Wallet,note:'Before Flutterwave processing fees'}].map((card,i)=><div key={card.label} className={`rounded-2xl border p-6 ${i===2 ? 'border-primary/20 bg-primary/5' : 'bg-card'}`}>
          <div className="flex items-center justify-between"><p className="text-sm font-medium text-muted-foreground">{card.label}</p><card.icon className="h-5 w-5 text-primary" /></div>
          <p className="my-4 break-words text-3xl font-bold tracking-tight">{money(card.value)}</p><p className="text-xs text-muted-foreground">{card.note}</p></div>)}
      </section>
      <aside className="rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground"><span className="font-semibold text-foreground">{data.payout_ready ? 'Payout account connected.' : 'Payout setup needed.'}</span> {data.payout_ready ? '' : 'Contact APSCO to connect your verified school payout account. '}These are lifetime verified collections, not an available bank balance. Flutterwave processing fees, refunds and settlement timing are not reflected here; confirm settled funds in Flutterwave.</aside>
      <section className="overflow-hidden rounded-2xl border bg-card">
        <div className="flex items-center justify-between border-b p-6"><div><h2 className="text-lg font-semibold">Payment history</h2><p className="mt-1 text-sm text-muted-foreground">Successful application payments, newest first</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">UGX</span></div>
        {data.transactions.length===0 ? <div className="px-6 py-16 text-center"><Receipt className="mx-auto mb-4 h-10 w-10 text-primary/50" /><h3 className="font-semibold">{page ? 'No payments on this page' : 'Your first payment will appear here'}</h3><p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Once a student pays an application fee and it is verified, you can track it here. Free applications are excluded.</p></div> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground"><tr>{['Applicant / reference','Paid on','Collected','APSCO fee','School share'].map(label=><th key={label} className="whitespace-nowrap px-6 py-4 font-medium">{label}</th>)}</tr></thead><tbody className="divide-y">{data.transactions.map(tx=><tr key={tx.id} className="transition-colors hover:bg-muted/20"><td className="px-6 py-4"><p className="font-medium">{tx.applicant_name || 'Applicant'}</p><p className="mt-1 max-w-xs break-all font-mono text-xs text-muted-foreground">{tx.tx_ref}</p></td><td className="whitespace-nowrap px-6 py-4 text-muted-foreground">{new Date(tx.paid_at).toLocaleDateString('en-UG',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Kampala'})}</td><td className="whitespace-nowrap px-6 py-4 font-medium">{money(tx.amount)}</td><td className="whitespace-nowrap px-6 py-4 text-muted-foreground">{money(tx.apsco_commission_amount)}</td><td className="whitespace-nowrap px-6 py-4 font-semibold">{money(tx.amount-tx.apsco_commission_amount)}</td></tr>)}</tbody></table></div>}
        <footer className="flex items-center justify-between border-t p-4"><p className="text-xs text-muted-foreground">Page {page+1} · {data.total} payments</p><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page===0 || report.isFetching} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button variant="outline" size="sm" disabled={(page+1)*20>=data.total || report.isFetching} onClick={()=>setPage(p=>p+1)}>Next</Button></div></footer>
      </section></>}
  </div>;
}
