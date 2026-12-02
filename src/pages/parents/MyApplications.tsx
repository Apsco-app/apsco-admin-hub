import AdmissionDocuments from '@/components/admissions/AdmissionDocuments';
import AdmissionConversation from '@/components/admissions/AdmissionConversation';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { FileText, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { loadApplications } from '@/lib/parent-api';
import { Button } from '@/components/ui/button';
import PaymentPanel from './PaymentPanel';

export default function MyApplications() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/parents/auth?next=/parents/applications" replace />;
  return <Applications key={user.id} userId={user.id} />;
}
function Applications({ userId }: { userId: string }) {
  const [detailId, setDetailId] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['parent-applications', userId], queryFn: () => loadApplications(userId), refetchInterval: 30000 });
  const refetch = query.refetch;
  useEffect(() => {
    const channel = supabase.channel(`parent-applications-${userId}`).on('postgres_changes', { event: '*', schema: 'public', table: 'applicants', filter: `applicant_user_id=eq.${userId}` }, () => refetch()).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, refetch]);
  return <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
    <Helmet><title>My applications | APSCO</title><meta name="robots" content="noindex" /></Helmet>
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-3xl font-bold">My applications</h1><p className="mt-2 text-slate-500">Applications from the website and app, all in one place.</p></div><Button variant="outline" disabled={query.isFetching} onClick={() => refetch()}><RefreshCw className={`mr-2 h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} />Refresh</Button></div>
    {query.isLoading ? <p role="status">Loading your applications…</p> : query.error ? <p role="alert" className="rounded-xl border bg-white p-6">{query.error.message}</p> : <>
      {!!query.data?.payments.length && <section className="mb-8"><h2 className="mb-4 text-xl font-bold">Finish your applications</h2><div className="space-y-4">{query.data.payments.map(request => <PaymentPanel key={request.id} request={request} onComplete={() => refetch()} />)}</div></section>}
      {!query.data?.applications.length ? <div className="rounded-2xl border bg-white p-10 text-center"><FileText className="mx-auto mb-4 h-10 w-10 text-primary" /><h2 className="text-xl font-bold">No submitted applications yet</h2><p className="mt-2 text-slate-500">Find a school and choose the right class to get started.</p><Button asChild className="mt-5"><Link to="/parents">Find a school</Link></Button></div> : <div className="space-y-4">{query.data.applications.map(app => {
        const status = app.status?.toLowerCase() || 'pending';
        const statusLabel = status === 'accepted' || status === 'approved' ? 'Accepted' : status === 'rejected' ? 'Not accepted' : status === 'pending' ? 'Awaiting review' : status.replace(/_/g, ' ');
        const labels = app.application_data?._fieldLabels as Record<string, string> | undefined;
        return <article key={app.id} className="rounded-2xl border bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-xl font-bold">{app.schools?.name || 'School'}</h2><p className="mt-2 text-slate-600">{app.full_name} · {app.classes?.name || 'Class'}</p><p className="mt-2 text-sm text-slate-400">Submitted {new Date(app.application_date).toLocaleDateString('en-GB')}</p></div><span className={`rounded-full px-3 py-1 text-sm font-semibold ${['accepted', 'approved'].includes(status) ? 'bg-emerald-50 text-emerald-700' : status === 'rejected' ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}`}>{statusLabel}</span></div>
          <button className="mt-5 text-sm font-semibold text-primary" aria-expanded={detailId === app.id} onClick={() => setDetailId(detailId === app.id ? null : app.id)}>{detailId === app.id ? 'Hide details' : 'View submitted details'}</button>
          {detailId === app.id && <div className="mt-4 border-t pt-4"><p className="mb-3 break-all text-xs text-slate-400">Reference: {app.id}</p><dl className="grid gap-4 sm:grid-cols-2">{Object.entries(app.application_data || {}).filter(([key]) => !key.startsWith('_')).map(([key, value]) => <div key={key}><dt className="text-sm text-slate-500">{labels?.[key] || key}</dt><dd className="mt-1 break-words text-sm">{String(value || '—')}</dd></div>)}</dl><AdmissionDocuments documents={app.application_data._documents}/><AdmissionConversation applicationId={app.id}/></div>}
        </article>;
      })}</div>}
    </>}
  </div>;
}
