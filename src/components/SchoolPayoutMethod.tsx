import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Loader2, Smartphone, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import PayoutMethodFields from '@/components/PayoutMethodFields';
import { emptyPayoutDraft, payoutLabels, payoutRpcArgs, type PayoutDraft, type SavedPayoutMethod } from '@/lib/payout-methods';
import { supabase } from '@/lib/supabase';

type Props = { schoolId: string; method?: SavedPayoutMethod | null; loading: boolean; failed: boolean; onRetry: () => void };

export default function SchoolPayoutMethod({ schoolId, method, loading, failed, onRetry }: Props) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PayoutDraft>(emptyPayoutDraft);
  const save = useMutation({
    mutationFn: async () => {
      const args = payoutRpcArgs(schoolId, draft);
      const { data, error } = await supabase.rpc('save_school_payout_method', args);
      if (error) throw new Error('Could not save your payment method. Please try again.');
      return data as SavedPayoutMethod;
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['school-payout-summary', schoolId] });
      setOpen(false);
      setDraft(emptyPayoutDraft);
    },
  });
  const edit = () => {
    setDraft({ ...emptyPayoutDraft, kind: method?.kind ?? 'mtn', accountName: method?.account_name ?? '', bankName: method?.bank_name ?? '' });
    save.reset();
    setOpen(true);
  };
  const Icon = method?.kind === 'bank' ? Building2 : method ? Smartphone : Wallet;

  return <section className="rounded-2xl border bg-card p-6" aria-label="Receiving account">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div><h2 className="text-lg font-semibold">Receive money</h2><p className="mt-1 text-sm text-muted-foreground">Choose where your school gets paid.</p></div>
      <Button variant="outline" onClick={edit} disabled={loading || failed}>{method ? 'Change method' : 'Add method'}</Button>
    </div>
    {loading ? <p className="mt-5 text-sm text-muted-foreground" role="status">Loading payment method…</p>
      : failed ? <div className="mt-5 flex flex-wrap items-center gap-3" role="alert"><p className="text-sm text-muted-foreground">Payment methods are unavailable right now.</p><Button size="sm" variant="ghost" onClick={onRetry}>Try again</Button></div>
      : <div className="mt-5 flex items-center gap-4 rounded-xl bg-muted/40 p-4">
        <div className="rounded-xl bg-background p-3"><Icon className="h-5 w-5 text-primary" /></div>
        <div className="min-w-0 flex-1"><p className="font-medium">{method ? payoutLabels[method.kind] : 'No payment method yet'}</p>
          {method && <><p className="mt-1 break-words text-sm text-muted-foreground">{method.account_name} · {method.masked_number}</p>{method.bank_name && <p className="text-sm text-muted-foreground">{method.bank_name}</p>}</>}
        </div>
        {method && <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{method.status === 'verified' ? 'Verified' : 'Saved'}</span>}
      </div>}
    <Dialog open={open} onOpenChange={next => { if (!save.isPending) { setOpen(next); if (!next) setDraft(emptyPayoutDraft); } }}>
      <DialogContent><DialogHeader><DialogTitle>{method ? 'Change payment method' : 'Add payment method'}</DialogTitle><DialogDescription>Use an account your school owns.</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={event => { event.preventDefault(); if (!save.isPending) save.mutate(); }}>
          <PayoutMethodFields value={draft} onChange={setDraft} disabled={save.isPending} />
          {save.isError && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
          <Button type="submit" className="w-full" disabled={save.isPending}>{save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save method</Button>
        </form>
      </DialogContent>
    </Dialog>
  </section>;
}
