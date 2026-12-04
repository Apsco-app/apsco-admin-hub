import {classAdmissions,classIsOpen} from '@/lib/class-admissions.mjs';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { Check, GraduationCap } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { schoolLogo } from '@/lib/parent-api';
import { admissionsOpen, feeLabel } from '@/lib/parent-domain';
import { STEPS,DISTRICTS,fieldsFor,classCode,age,aggregate,defaults,validate,snapshot,today } from '@/lib/admissions.mjs';
import { admissionsClient } from '@/lib/admissions-client.mjs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AdmissionUpload from './AdmissionUpload';
import PaymentPanel from './PaymentPanel';
import apscoLogo from '@/assets/apsco-icon.png';
const api=admissionsClient(supabase,()=>crypto.randomUUID());
const control='h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-base outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
export default function ApplyToSchool(){const {schoolId='',classId=''}=useParams();const {user}=useAuth();if(!user)return <Navigate to={`/parents/auth?next=${encodeURIComponent(`/parents/schools/${schoolId}/apply/${classId}`)}`} replace/>;return <Admissions key={`${user.id}:${schoolId}`} schoolId={schoolId} initialClass={classId} user={user}/>;}
function Admissions({schoolId,initialClass,user}:any){
 const cache=useQueryClient();const [data,setData]=useState<any>(null),[loadError,setLoadError]=useState('');
 const [values,setValues]=useState<any>({}),[documents,setDocuments]=useState<any>({}),[classId,setClassId]=useState(initialClass),[step,setStep]=useState(0),[review,setReview]=useState(false),[errors,setErrors]=useState<any>({}),[error,setError]=useState(''),[saveStatus,setSaveStatus]=useState(''),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(0),[request,setRequest]=useState<any>(null),[conflict,setConflict]=useState(false);
 const draft=useRef<any>(null),queue=useRef(Promise.resolve()),submitting=useRef(false),frozen=useRef<any>(null),heading=useRef<HTMLHeadingElement>(null),generation=useRef(0);
 const makeDraft=(profileId:string=crypto.randomUUID())=>({id:crypto.randomUUID(),school_id:schoolId,profile_id:profileId,request_key:crypto.randomUUID(),revision:0});
 const load=()=>{setLoadError('');api.load(schoolId,user.id).then(d=>{setData(d);setValues(defaults(d.config,user));setClassId(d.classes.some(c=>c.id===initialClass)?initialClass:d.classes.length===1?d.classes[0].id:'');draft.current=makeDraft();}).catch(e=>setLoadError(e.message));};
 useEffect(()=>{load();},[]);
 const save=(payload:any,targetClass:string)=>{const gen=generation.current;queue.current=queue.current.then(async()=>{if(gen!==generation.current)return;try{setSaveStatus('Saving…');draft.current=await api.saveDraft(draft.current,payload,targetClass);setSaveStatus('All changes saved');}catch(e){setSaveStatus('Draft not saved');setError(e.message);if(e.message.includes('another device'))setConflict(true);throw e;}});return queue.current;};
 useEffect(()=>{
  if(!data||!values.consent||!classId||request||conflict||submitting.current)return;
  const timer=setTimeout(()=>{if(submitting.current)return;queue.current=queue.current.catch(()=>{});void save({values,documents,step},classId).catch(()=>{});},700);return()=>clearTimeout(timer);
 },[data,values,documents,step,classId,request,conflict]);
 const move=(n:number)=>{setStep(n);setReview(false);setErrors({});setError('');setTimeout(()=>{heading.current?.focus();heading.current?.scrollIntoView({behavior:'smooth',block:'start'});},0);};
 if(loadError)return <div className="mx-auto max-w-xl p-8"><p role="alert">Application settings could not be loaded. {loadError}</p><Button className="mt-4" onClick={load}>Try again</Button></div>;
 if(!data)return <p className="p-12 text-center" role="status">Loading admissions…</p>;
 const {school,classes,profiles,drafts}=data;const {settings,config}=classAdmissions(data.config,data.settings,classId);const selected=classes.find(c=>c.id===classId);const code=classCode(selected?.name,config,classId);const fields=fieldsFor(code,config,values);const fee=Number(settings.application_fee_amount);
 const edit=(id:string,value:any)=>{setValues(v=>({...v,[id]:value,declaration:false}));setErrors(e=>({...e,[id]:''}));};
 const chooseProfile=async(id:string)=>{if(!id)return;await queue.current.catch(()=>{});generation.current++;const p=profiles.find(p=>p.id===id);draft.current=makeDraft(id);setValues({...defaults(config,user),...p.data.values,consent:true});setDocuments(p.data.documents||{});setStep(0);setReview(false);setSaveStatus('Student details filled in');setError('');};
 const resume=(d:any)=>{generation.current++;draft.current=d;setValues({...d.data.values,declaration:false});setDocuments(d.data.documents||{});setClassId(d.class_id);setStep(Math.min(d.data.step||0,3));setReview(false);setError('');setConflict(false);setSaveStatus('Draft resumed');};
 const next=()=>{const e=validate(values,documents,code,config,step);if(Object.keys(e).length){setErrors(e);setError('Please check the highlighted fields.');return;}if(step===3){setReview(true);setError('');}else move(step+1);};
 const submit=async()=>{
  if(submitting.current)return;const e=validate(values,documents,code,config);if(Object.keys(e).length){setErrors(e);setError('Please check your details and confirm the declaration.');return;}
  submitting.current=true;setBusy(true);setError('');
  try{
   if(!frozen.current){await queue.current;await save({values,documents,step},classId);await api.saveProfile(draft.current.profile_id,values,documents);frozen.current={school_id:schoolId,class_id:classId,request_key:draft.current.request_key,expected_amount:fee,customer_email:values.email||user.email,form_data:{...snapshot(values,documents,code,config),_studentProfileId:draft.current.profile_id}};}
   const r=await api.payment('prepare',frozen.current);setRequest({...r,schools:{name:school.name},classes:{name:selected.name}});cache.invalidateQueries({queryKey:['parent-applications',user.id]});await api.removeDraft(draft.current.id).catch(()=>{});
  }catch(e){if(e.status>=400&&e.status<500&&e.status!==409)frozen.current=null;setError(e.message);}finally{submitting.current=false;setBusy(false);}
 };
 return <main className="mx-auto max-w-3xl px-4 py-7 sm:px-6 sm:py-10"><Helmet><title>Apply to {school.name} | APSCO</title><meta name="robots" content="noindex"/></Helmet>
 <Link className="text-sm text-slate-500 hover:text-primary" to={`/parents/schools/${schoolId}`}>Back to {school.name}</Link>
 <div className="mb-6 mt-5 flex items-center gap-3"><img src={apscoLogo} alt="APSCO" className="h-10 w-10 object-contain"/><div><h1 className="text-2xl font-bold">APSCO Admissions</h1><p className="mt-1 text-sm text-slate-500">A simpler start to your child’s next chapter.</p></div></div>
 <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
 <header className="mb-6 flex items-center gap-3 border-b pb-5">{school.logo_url?<img src={schoolLogo(school.logo_url)} alt="" className="h-12 w-12 rounded-xl object-contain"/>:<GraduationCap className="h-10 w-10 text-primary"/>}<div><h2 className="font-bold">{school.name}</h2><p className="mt-1 text-sm text-slate-500">Application fee · {feeLabel(fee)}</p></div></header>
 {request?<PaymentPanel request={request}/>:!classIsOpen(settings)||!classes.length?<p role="alert">Applications are closed at this school.</p>:<>
 <ol aria-label="Application progress" className="mb-7 grid grid-cols-4 gap-1">{STEPS.map((s,i)=><li key={s} aria-current={i===step?'step':undefined} className={`flex flex-col items-center gap-2 border-b-2 pb-3 text-sm ${i<=step?'border-primary text-primary':'border-slate-100 text-slate-400'}`}><span className={`flex h-8 w-8 items-center justify-center rounded-full ${i<=step?'bg-blue-50':'bg-slate-50'}`}>{i<step?<Check size={16}/>:i+1}</span><span className={i===step?'font-semibold':''}>{s}</span></li>)}</ol>
 {error&&<p role="alert" className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
 {conflict?<Button onClick={()=>window.location.reload()}>Reload saved draft</Button>:!values.consent?<section className="space-y-5"><h2 className="text-xl font-bold">Before you begin</h2><p className="text-slate-600">Confirm that you are the student’s parent or guardian, or have their permission to apply. APSCO will save your progress privately and share the application with {school.name} when you submit.</p><Button className="h-12" onClick={()=>setValues(v=>({...v,consent:true}))}>I agree — start application</Button>{drafts.length>0&&<div className="space-y-2 border-t pt-5"><h3 className="font-semibold">Continue a saved application</h3>{drafts.map(d=><Button key={d.id} variant="outline" className="mr-2" onClick={()=>resume(d)}>{d.data.values?.firstName||'Saved application'} · {classes.find(c=>c.id===d.class_id)?.name||'Class'}</Button>)}</div>}</section>:<>
 <div className="mb-6 flex items-start justify-between gap-3"><div><p className="mb-1 text-sm text-primary">Step {step+1} of 4</p><h2 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">{review?'Review your application':STEPS[step]}</h2></div><span aria-live="polite" className="pt-1 text-right text-xs text-slate-500">{saveStatus}</span></div>
 {!review?<form noValidate onSubmit={e=>{e.preventDefault();next();}} className="animate-fade-in">
 {step===0&&profiles.length>0&&<label className="mb-6 block space-y-2"><span className="text-sm font-medium">Use a saved student</span><select className={control} value="" onChange={e=>chooseProfile(e.target.value)}><option value="">Choose a student</option>{profiles.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><span className="block text-sm text-slate-500">Check that reused details and documents are still current.</span></label>}
 {step===2&&<label className="mb-5 block space-y-2"><span className="text-sm font-medium">Class applying for *</span><select className={control} value={classId} onChange={e=>{setClassId(e.target.value);edit('declaration',false);}}><option value="">Select class</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
 {!code&&<label className="mb-5 block space-y-2"><span>Choose a class to continue</span><select className={control} value={classId} onChange={e=>setClassId(e.target.value)}><option value="">Select class</option>{classes.filter(c=>classCode(c.name,config,c.id)).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
 {step===3&&!fields.some(f=>f.step===3)&&<div className="mb-6 rounded-xl bg-blue-50 p-5 text-slate-700">No additional academic information is required for {selected?.name}.</div>}
 <div className="grid gap-5 sm:grid-cols-2">{fields.filter(f=>f.step===step).map(f=><div key={f.id} className={['file','image','district'].includes(f.type)?'space-y-2 sm:col-span-2':'space-y-2'}><label htmlFor={`admission-${f.id}`} className="block text-sm font-semibold">{f.label}{f.required?' *':' (optional)'}</label>
 {['file','image'].includes(f.type)?<><AdmissionUpload label={f.label} userId={user.id} value={documents[f.id]} imageOnly={f.type==='image'} onBusy={b=>setUploading(n=>n+(b?1:-1))} onChange={doc=>{setDocuments(d=>({...d,[f.id]:doc}));edit('declaration',false);}}/>{data.documents.length>0&&<select aria-label={`Reuse ${f.label}`} className={control} value="" onChange={e=>{const doc=data.documents.find(d=>d.id===e.target.value);if(doc)setDocuments(d=>({...d,[f.id]:doc}));}}><option value="">Or reuse a saved document</option>{data.documents.filter(d=>f.type!=='image'||d.mime_type.startsWith('image/')).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select>}</>:f.type==='select'?<select id={`admission-${f.id}`} className={control} value={values[f.id]||''} aria-invalid={!!errors[f.id]} aria-describedby={errors[f.id]?`error-${f.id}`:undefined} onChange={e=>edit(f.id,e.target.value)}><option value="">Select {f.label.toLowerCase()}</option>{f.options.map(o=><option key={o}>{o}</option>)}</select>:<Input id={`admission-${f.id}`} className={control} type={['date','tel','email'].includes(f.type)?f.type:'text'} inputMode={f.type==='year'?'numeric':undefined} list={f.type==='district'?'district-options':undefined} max={f.type==='date'?today():undefined} maxLength={f.type==='year'?4:500} autoComplete={f.id==='phone'?'tel':f.id==='email'?'email':'off'} value={values[f.id]||''} aria-invalid={!!errors[f.id]} aria-describedby={errors[f.id]?`error-${f.id}`:undefined} onChange={e=>edit(f.id,e.target.value)}/>}
 {f.id==='dateOfBirth'&&age(values.dateOfBirth)!==null&&<p className="text-sm text-slate-500">Age: {age(values.dateOfBirth)} years</p>}{errors[f.id]&&<p id={`error-${f.id}`} className="text-sm text-red-600">{errors[f.id]}</p>}</div>)}</div><datalist id="district-options">{DISTRICTS.map(d=><option key={d} value={d}/>)}</datalist>
 {step===3&&code==='S.1'&&aggregate(values)!==null&&values.plePending!=='Yes'&&<div className="mt-6 rounded-xl bg-blue-50 p-4"><p className="text-sm text-blue-700">Total PLE aggregates</p><strong className="text-3xl text-primary">{aggregate(values)}</strong></div>}
 <footer className="mt-8 flex justify-between gap-3 border-t pt-5"><Button type="button" variant="outline" className="h-12" disabled={step===0||uploading>0} onClick={()=>move(step-1)}>Back</Button><Button type="submit" className="h-12" disabled={uploading>0||!code}>{step===3?'Review application':'Next'}</Button></footer></form>:<>
 {STEPS.map((s,i)=><section className="mb-6" key={s}><div className="mb-2 flex items-center justify-between"><h3 className="font-bold">{s}</h3><Button variant="ghost" size="sm" disabled={busy||!!frozen.current} onClick={()=>move(i)}>Edit</Button></div><dl className="divide-y rounded-xl border px-4">{i===2&&<div className="grid grid-cols-2 gap-3 py-3 text-sm"><dt>Class</dt><dd>{selected?.name}</dd></div>}{fields.filter(f=>f.step===i).map(f=><div key={f.id} className="grid grid-cols-2 gap-3 py-3 text-sm"><dt className="text-slate-500">{f.label}</dt><dd className="break-words">{documents[f.id]?.name||values[f.id]||'—'}</dd></div>)}</dl></section>)}
 <label className="flex items-start gap-3 rounded-xl bg-blue-50 p-4 text-sm leading-6"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={values.declaration===true} disabled={busy||!!frozen.current} onChange={e=>setValues(v=>({...v,declaration:e.target.checked}))}/><span>I confirm these details are accurate, I am authorized to provide the student’s information, and APSCO may share this application with {school.name}.</span></label>{errors.declaration&&<p className="mt-2 text-sm text-red-600">{errors.declaration}</p>}
 <Button className="mt-6 h-12 w-full" disabled={busy||uploading>0} onClick={submit}>{busy?'Submitting…':frozen.current?'Retry submission':fee>0?'Continue to payment':'Submit application'}</Button>
 </>}
 </>}
 </>}
 </div></main>;
}
