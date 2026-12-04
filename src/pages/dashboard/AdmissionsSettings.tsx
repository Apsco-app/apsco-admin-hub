import {useEffect,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {supabase} from '@/lib/supabase';
import {useSchoolData} from '@/hooks/useSchoolData';
import AdmissionFormSettings from '@/components/admissions/AdmissionFormSettings';
export default function AdmissionsSettings(){
 const {schoolId}=useSchoolData() as any;const [params]=useSearchParams();const [classes,setClasses]=useState<any[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{if(!schoolId)return;supabase.from('classes').select('id,name').eq('school_id',schoolId).order('name').then(({data,error})=>{setLoading(false);if(error)setError('Classes could not be loaded. Refresh to try again.');else setClasses(data||[]);});},[schoolId]);
 return <main className="space-y-6"><header><h1 className="text-2xl font-bold">Class applications</h1><p className="mt-2 text-muted-foreground">Configure each class’s application fee, dates and requirements.</p></header>{error&&<p role="alert">{error}</p>}{loading?<p>Loading classes…</p>:!classes.length?<p>Add a class in Classes to get started.</p>:classes.map(c=><details key={c.id} open={params.get('class')===c.id||undefined} className="rounded-2xl border bg-white"><summary className="cursor-pointer p-5 font-semibold">{c.name} · Configure</summary><AdmissionFormSettings schoolId={schoolId} classId={c.id} className={c.name}/></details>)}</main>;
}
