import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowDownToLine, ArrowUpRight, Eye, EyeOff, Receipt, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import SchoolPayoutMethod from '@/components/SchoolPayoutMethod';
import { supabase } from '@/lib/supabase';
import { useSchoolData } from '@/hooks/useSchoolData';
import type { PayoutSummary } from '@/lib/payout-methods';

type Report = {
  total: number;
  gross: number;
  transactions: { id: string; tx_ref: string; amount: number; paid_at: string; applicant_name: string }[];
};
const money = (value: number) => `UGX ${Number(value).toLocaleString('en-UG')}`;

function BalanceAmount({ amount, hidden }: { amount: number | null; hidden: boolean }) {
  return <p className="my-4 break-words text-3xl font-bold tracking-tight">
    {hidden ? <><span aria-hidden="true" className="inline-block select-none blur-sm">UGX ••••••</span><span className="sr-only">Amount hidden</span></>
      : amount === null ? <span aria-label="Not yet available">—</span> : money(amount)}
  </p>;
}

export default function AdmissionPayments() {
  const { schoolId, isLoading: schoolLoading } = useSchoolData();
  const [page, setPage] = useState(0);
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    setPage(0);
    try { setHidden(localStorage.getItem(`apsco:hide-balance:${schoolId}`) !== 'false'); }
    catch { setHidden(true); }
  }, [schoolId]);
  const toggleBalance = () => {
    const next = !hidden;
    setHidden(next);
    try { localStorage.setItem(`apsco:hide-balance:${schoolId}`, String(next)); } catch { /* Privacy settings may block storage. */ }
  };
  const report = useQuery({
    queryKey: ['admission-payments', schoolId, page], enabled: !!schoolId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('school_admission_payments', { p_school_id: schoolId, p_page: page });
      if (error) throw error;
      return data as Report;
    },
  });
  const payouts = useQuery({
    queryKey: ['school-payout-summary', schoolId], enabled: !!schoolId, retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('school_payout_summary', { p_school_id: schoolId });
      if (error) throw error;
      return data as PayoutSummary;
    },
  });
  const data = report.data;
  const refreshing = report.isFetching || payouts.isFetching;

  return <div className="space-y-6 pb-8">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-3xl font-bold tracking-tight">Admission payments</h1><p className="mt-2 text-muted-foreground">Your school’s payments, in one place.</p></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={refreshing || !schoolId} onClick={() => { void report.refetch(); void payouts.refetch(); }}><RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />Refresh</Button>
        <Button asChild><Link to="/dashboard/admissions-settings">Set application fee<ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button>
      </div>
    </header>
    {schoolLoading || (schoolId && report.isLoading) ? <div className="flex items-center gap-3 rounded-2xl border p-12 text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin" />Loading payments…</div>
      : report.isError ? <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h2 className="font-semibold">Payments could not be loaded</h2><p className="mt-2 text-sm text-muted-foreground">Please try refreshing the page.</p></div>
      : !data ? <p className="text-muted-foreground">Create your school to view payments.</p> : <>
        <section className="grid gap-4 md:grid-cols-2" aria-label="Payment totals">
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6">
            <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-medium text-muted-foreground">Total collected</h2>
              <Button variant="ghost" size="icon" onClick={toggleBalance} aria-label={hidden ? 'Show balances' : 'Hide balances'} aria-pressed={hidden}>
                {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </Button>
            </div>
            <BalanceAmount amount={data.gross} hidden={hidden} />
            <p className="text-sm text-muted-foreground">{data.total} paid applications</p>
          </div>
          <div className="rounded-2xl border bg-card p-6">
            <div className="flex min-h-10 items-center justify-between"><h2 className="text-sm font-medium text-muted-foreground">Available to withdraw</h2><ArrowDownToLine className="h-5 w-5 text-primary" /></div>
            <BalanceAmount amount={payouts.isError ? null : payouts.data?.available_balance ?? null} hidden={hidden} />
            <div className="flex flex-wrap items-center gap-3">
              <Button disabled aria-describedby="withdraw-availability"><ArrowDownToLine className="mr-2 h-4 w-4" />Withdraw</Button>
              <p id="withdraw-availability" className="text-sm text-muted-foreground">Withdrawals coming soon.</p>
            </div>
          </div>
        </section>
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex items-center justify-between border-b p-6"><h2 className="text-lg font-semibold">Payment history</h2><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">UGX</span></div>
          {data.transactions.length === 0 ? <div className="px-6 py-16 text-center"><Receipt className="mx-auto mb-4 h-10 w-10 text-primary/50" /><h3 className="font-semibold">{page ? 'No payments on this page' : 'No payments yet'}</h3><p className="mt-2 text-sm text-muted-foreground">Student payments will appear here.</p></div>
            : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground"><tr>{['Applicant', 'Date', 'Amount'].map(label => <th key={label} className="whitespace-nowrap px-6 py-4 font-medium">{label}</th>)}</tr></thead>
              <tbody className="divide-y">{data.transactions.map(tx => <tr key={tx.id} className="transition-colors hover:bg-muted/20">
                <td className="px-6 py-4"><p className="font-medium">{tx.applicant_name || 'Applicant'}</p><p className="mt-1 max-w-xs break-all font-mono text-xs text-muted-foreground">{tx.tx_ref}</p></td>
                <td className="whitespace-nowrap px-6 py-4 text-muted-foreground">{new Date(tx.paid_at).toLocaleDateString('en-UG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kampala' })}</td>
                <td className="whitespace-nowrap px-6 py-4 font-medium">{hidden ? <span aria-label="Amount hidden">••••••</span> : money(tx.amount)}</td>
              </tr>)}</tbody></table></div>}
          <footer className="flex items-center justify-between gap-3 border-t p-4"><p className="text-xs text-muted-foreground">Page {page + 1} · {data.total} payments</p><div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0 || report.isFetching} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={(page + 1) * 20 >= data.total || report.isFetching} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div></footer>
        </section>
      </>}
    {schoolId && !schoolLoading && <SchoolPayoutMethod key={schoolId} schoolId={schoolId} method={payouts.data?.method} loading={payouts.isLoading} failed={payouts.isError} onRetry={() => { void payouts.refetch(); }} />}
  </div>;
}
