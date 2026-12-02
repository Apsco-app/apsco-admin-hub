import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, MapPin, Search, School as SchoolIcon, BadgeCheck, LocateFixed } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { loadSchools, schoolLogo } from '@/lib/parent-api';
import { admissionsOpen, coordinates, distanceKm, feeLabel } from '@/lib/parent-domain';
const SchoolMap = lazy(() => import('./SchoolMap'));

export default function FindSchools() {
  const isMap = useLocation().pathname.endsWith('/discover');
  const query = useQuery({ queryKey: ['parent-schools'], queryFn: loadSchools, staleTime: 60000 });
  const [search, setSearch] = useState(''); const [type, setType] = useState(''); const [openOnly, setOpenOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [near, setNear] = useState<[number, number] | null>(null); const [locationError, setLocationError] = useState(''); const [locating, setLocating] = useState(false);
  const settings = useMemo(() => new Map(query.data?.settings.map(s => [s.school_id, s])), [query.data]);
  const types = [...new Set(query.data?.schools.map(s => s.type).filter(Boolean))];
  const schools = useMemo(() => (query.data?.schools || []).filter(s => (!type || s.type === type) && (!openOnly || admissionsOpen(settings.get(s.id))) && `${s.name} ${s.address || ''} ${s.type || ''} ${s.curriculum || ''}`.toLowerCase().includes(search.toLowerCase().trim())).sort((a, b) => {
    if (!near) return 0; const ac = coordinates(a), bc = coordinates(b); return (ac ? distanceKm(near, ac) : Infinity) - (bc ? distanceKm(near, bc) : Infinity);
  }), [query.data, type, openOnly, settings, search, near]);
  const selected = schools.find(s => s.id === selectedId);
  const locate = () => {
    setLocationError(''); if (!navigator.geolocation) { setLocationError('Your browser does not support location. Search by area instead.'); return; }
    setLocating(true); navigator.geolocation.getCurrentPosition(position => { setNear([position.coords.latitude, position.coords.longitude]); setLocating(false); }, () => { setLocationError('Location wasn’t available. You can search by area instead.'); setLocating(false); }, { timeout: 10000, maximumAge: 60000 });
  };
  return <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
    <Helmet><title>{isMap ? 'Discover schools on the map' : 'Find and apply to schools'} | APSCO</title></Helmet>
    <section className="mb-8 max-w-3xl"><p className="mb-3 text-sm font-semibold tracking-wider text-primary">FOR PARENTS & STUDENTS</p><h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{isMap ? 'A great school, closer to you.' : 'The right school changes everything.'}</h1><p className="mt-4 text-lg leading-7 text-slate-500">Explore schools, choose a class, and apply online. Your applications stay with you, on the website and in the app.</p></section>
    <div className="mb-6 rounded-2xl border bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3.5 h-5 w-5 text-slate-400" /><Input aria-label="Search schools or area" placeholder="Search a school or area…" className="h-12 pl-11" value={search} onChange={e => setSearch(e.target.value)} /></div><select aria-label="School type" className="h-12 rounded-md border bg-white px-3 text-sm" value={type} onChange={e => setType(e.target.value)}><option value="">All school types</option>{types.map(t => <option key={t}>{t}</option>)}</select><Button variant="outline" className="h-12" onClick={locate} disabled={locating}><LocateFixed className="mr-2 h-4 w-4" />{locating ? 'Finding you…' : near ? 'Nearest first' : 'Near me'}</Button></div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={openOnly} onChange={e => setOpenOnly(e.target.checked)} />Accepting applications</label><div className="flex items-center gap-3 text-sm">{near && <button onClick={() => setNear(null)} className="text-slate-500 underline">Clear location</button>}<Link className="font-semibold text-primary" to={isMap ? '/parents' : '/parents/discover'}>{isMap ? 'Show school list' : 'Explore the map'} <ArrowRight className="inline h-4 w-4" /></Link></div></div>
      {locationError && <p role="status" className="mt-3 text-sm text-slate-500">{locationError}</p>}
    </div>
    {query.isLoading ? <p role="status" className="py-12 text-center text-slate-500">Loading schools…</p> : query.error ? <div role="alert" className="rounded-2xl border bg-white p-8"><p>{query.error.message}</p><Button className="mt-4" onClick={() => query.refetch()}>Try again</Button></div> : <>
      <p className="mb-4 text-sm text-slate-500">{schools.length} {schools.length === 1 ? 'school' : 'schools'}{isMap && ` · ${schools.filter(s => coordinates(s)).length} with a map location`}</p>
      {schools.length === 0 ? <div className="rounded-2xl border bg-white p-10 text-center"><SchoolIcon className="mx-auto mb-4 h-10 w-10 text-slate-300" /><h2 className="text-xl font-bold">No schools found</h2><p className="mt-2 text-slate-500">Try another area or remove a filter.</p><Button variant="outline" className="mt-4" onClick={() => { setSearch(''); setType(''); setOpenOnly(false); }}>Clear filters</Button></div> : <div className={isMap ? 'grid gap-6 lg:grid-cols-[1fr_360px]' : ''}>
        {isMap && <div className="lg:sticky lg:top-32 lg:self-start"><Suspense fallback={<div className="h-[420px] rounded-2xl border bg-white p-8">Loading map…</div>}><SchoolMap schools={schools} selectedId={selectedId} onSelect={setSelectedId} /></Suspense>{selected && <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border bg-white p-4"><div><h2 className="font-semibold">{selected.name}</h2><p className="text-sm text-slate-500">{selected.address}</p></div><Button asChild><Link to={`/parents/schools/${selected.id}`}>View school</Link></Button></div>}</div>}
        <div className={isMap ? 'grid gap-4' : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'}>{schools.map(school => {
          const admission = settings.get(school.id); const open = admissionsOpen(admission); const point = coordinates(school);
          return <article key={school.id} className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md ${selectedId === school.id && isMap ? 'ring-2 ring-primary' : ''}`}>
            <div className="mb-5 flex items-start justify-between gap-3"><div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border bg-slate-50">{school.logo_url ? <img src={schoolLogo(school.logo_url)} alt="" className="h-full w-full object-contain p-1" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : <SchoolIcon className="h-8 w-8 text-primary" />}</div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${open ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{open ? 'Admissions open' : 'Admissions closed'}</span></div>
            <h2 className="text-xl font-bold"><Link to={`/parents/schools/${school.id}`}>{school.name}</Link></h2><p className="mt-2 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-4 w-4 shrink-0" />{school.address || 'Location not provided'}{near && point ? ` · ${distanceKm(near, point).toFixed(1)} km` : ''}</p>
            <div className="my-4 flex flex-wrap gap-2 text-xs"><span className="flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-blue-700"><BadgeCheck className="h-3 w-3" />Verified</span>{school.type && <span className="rounded-md bg-slate-100 px-2 py-1">{school.type}</span>}</div>
            <p className="text-sm text-slate-500">School fees: <span className="font-medium text-slate-800">{school.fees_range || 'Contact school'}</span></p><p className="mt-2 text-sm text-slate-500">Application: <span className="font-medium text-slate-800">{admission ? feeLabel(Number(admission.application_fee_amount)) : 'Not open yet'}</span></p>
            <div className="mt-auto flex gap-2 pt-5"><Button className="flex-1" asChild><Link to={`/parents/schools/${school.id}`}>View school <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>{isMap && point && <Button variant="outline" aria-label={`Locate ${school.name} on map`} onClick={() => setSelectedId(school.id)}><MapPin className="h-4 w-4" /></Button>}</div>
          </article>;
        })}</div>
      </div>}
    </>}
  </div>;
}
