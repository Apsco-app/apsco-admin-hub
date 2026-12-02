import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ArrowRight, BadgeCheck, MapPin, School as SchoolIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { loadSchool, schoolLogo } from '@/lib/parent-api';
import { admissionsOpen, coordinates, feeLabel } from '@/lib/parent-domain';

export default function SchoolDetail() {
  const { schoolId = '' } = useParams();
  const query = useQuery({ queryKey: ['parent-school', schoolId], queryFn: () => loadSchool(schoolId) });
  if (query.isLoading) return <p role="status" className="p-12 text-center">Loading school…</p>;
  if (!query.data) return <div role="alert" className="mx-auto max-w-3xl p-8"><p>{query.error?.message}</p><Button onClick={() => query.refetch()} className="my-4">Try again</Button><Link className="block text-primary" to="/parents">Back to schools</Link></div>;
  const { school, settings, classes, configs } = query.data;
  const open = admissionsOpen(settings);
  const point = coordinates(school);
  return <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
    <Helmet><title>{school.name} | APSCO</title></Helmet>
    <Link to="/parents" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500"><ArrowLeft className="h-4 w-4" />All schools</Link>
    <section className="rounded-3xl border bg-white p-6 sm:p-9"><div className="flex flex-col gap-5 sm:flex-row sm:items-center"><div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border bg-slate-50">{school.logo_url ? <img className="h-20 w-20 object-contain" src={schoolLogo(school.logo_url)} alt="" /> : <SchoolIcon className="h-10 w-10 text-primary" />}</div><div><p className="mb-2 flex items-center gap-1 text-sm font-semibold text-primary"><BadgeCheck className="h-4 w-4" />Verified school</p><h1 className="text-3xl font-bold sm:text-4xl">{school.name}</h1><p className="mt-3 flex items-center gap-1 text-slate-500"><MapPin className="h-4 w-4" />{school.address || 'Location not provided'}</p></div></div>
      <dl className="mt-8 grid gap-6 border-t pt-6 sm:grid-cols-3"><div><dt className="text-sm text-slate-500">School type</dt><dd className="mt-1 font-semibold">{school.type || 'Contact school'}</dd></div><div><dt className="text-sm text-slate-500">School fees</dt><dd className="mt-1 font-semibold">{school.fees_range || 'Contact school'}</dd></div><div><dt className="text-sm text-slate-500">Application fee</dt><dd className="mt-1 font-semibold">{settings ? feeLabel(Number(settings.application_fee_amount), settings.application_fee_currency) : 'Not open yet'}</dd></div></dl>
      {school.curriculum && <p className="mt-5 text-sm text-slate-500">Curriculum: {school.curriculum}</p>}
      {point && <a className="mt-5 inline-block text-sm font-semibold text-primary" href={`https://www.google.com/maps/dir/?api=1&destination=${point[0]},${point[1]}`} target="_blank" rel="noopener noreferrer">Get directions ↗</a>}
    </section>
    <section className="mt-8"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">Choose a class or course</h2><span className={`rounded-full px-3 py-1 text-sm ${open ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{open ? 'Admissions open' : 'Admissions closed'}</span></div>
      {settings?.deadline_date && <p className="mb-4 text-sm text-slate-500">Application deadline: {settings.deadline_date}</p>}
      {!open && <p className="mb-4 rounded-xl border bg-white p-4 text-slate-600">This school is not accepting new applications right now. You can still view its classes.</p>}
      {classes.length === 0 ? <p className="rounded-2xl border bg-white p-6 text-slate-500">This school has not listed any classes yet.</p> : <div className="grid gap-4 sm:grid-cols-2">{classes.map(c => {
        const available = open && c.accepting_applications !== false && configs.some(f => f.class_id === c.id && f.is_admissions_enabled === true);
        return <article key={c.id} className="flex items-center justify-between gap-4 rounded-2xl border bg-white p-5"><div><h3 className="text-lg font-bold">{c.name}</h3><p className="mt-1 text-sm text-slate-500">{available ? 'Accepting applications' : 'Not open for applications'}</p></div>{available ? <Button asChild><Link to={`/parents/schools/${school.id}/apply/${c.id}`}>Apply <ArrowRight className="ml-2 h-4 w-4" /></Link></Button> : <Button disabled variant="outline">Closed</Button>}</article>;
      })}</div>}
    </section>
  </div>;
}
