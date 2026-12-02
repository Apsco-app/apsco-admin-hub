import { useRef, useState } from 'react';
import { UploadCloud, FileCheck2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { admissionsClient } from '@/lib/admissions-client.mjs';
import { Button } from '@/components/ui/button';
const api=admissionsClient(supabase,()=>crypto.randomUUID());
export default function AdmissionUpload({label,value,onChange,userId,imageOnly=false,onBusy}:any) {
 const input=useRef<HTMLInputElement>(null); const lock=useRef(false);
 const [progress,setProgress]=useState<number|null>(null),[error,setError]=useState('');
 const upload=async(file?:File)=>{
  if(!file || lock.current)return; lock.current=true;setError('');setProgress(0);onBusy?.(true);
  try {
   if(imageOnly&&!['image/jpeg','image/png'].includes(file.type))throw new Error('Choose a JPG or PNG photograph.');
   const {data:{session}}=await supabase.auth.getSession();if(!session)throw new Error('Sign in again to upload.');
   const doc=await api.registerUpload(file,(path:string)=>new Promise<void>((resolve,reject)=>{
    const xhr=new XMLHttpRequest();xhr.open('POST',`${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/admission-documents/${path}`);
    xhr.setRequestHeader('Authorization',`Bearer ${session.access_token}`);xhr.setRequestHeader('apikey',import.meta.env.VITE_SUPABASE_ANON_KEY);xhr.setRequestHeader('Content-Type',file.type);
    xhr.upload.onprogress=e=>{if(e.lengthComputable)setProgress(Math.round(e.loaded/e.total*100));};
    xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(new Error('Upload failed. Please try again.'));
    xhr.onerror=()=>reject(new Error('Connection lost. Try uploading again.'));xhr.timeout=120000;xhr.ontimeout=()=>reject(new Error('Upload timed out. Please try again.'));xhr.send(file);
   }),userId);onChange(doc);
  }catch(e){setError(e.message);}finally{lock.current=false;setProgress(null);onBusy?.(false);if(input.current)input.current.value='';}
 };
 const preview=async()=>{const tab=window.open('about:blank','_blank');if(tab)tab.opener=null;try{const url=await api.signedDocument(value);if(tab)tab.location.href=url;}catch(e){tab?.close();setError(e.message);}};
 return <div className="space-y-3 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-5" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();upload(e.dataTransfer.files[0]);}}>
  <input ref={input} type="file" aria-label={label} className="sr-only" accept={imageOnly?'image/jpeg,image/png':'application/pdf,image/jpeg,image/png'} onChange={e=>upload(e.target.files?.[0])}/>
  {value?<><div className="flex items-center gap-3"><FileCheck2 className="shrink-0 text-primary"/><span className="break-all text-sm font-medium">{value.name}</span></div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" onClick={preview}>Preview</Button><Button type="button" variant="outline" size="sm" disabled={progress!==null} onClick={()=>input.current?.click()}>Replace</Button><Button type="button" variant="ghost" size="sm" disabled={progress!==null} onClick={()=>onChange(null)}>Remove</Button></div></>:<button type="button" className="flex w-full flex-col items-center gap-2 py-3 text-center" disabled={progress!==null} onClick={()=>input.current?.click()}><UploadCloud className="h-7 w-7 text-primary"/><span className="font-medium">Upload {label.toLowerCase()}</span><span className="text-sm text-slate-500">Choose a file or drop it here · Up to 10 MB</span><span className="text-sm text-slate-500">{imageOnly?'JPG or PNG':'PDF, JPG or PNG'}</span></button>}
  {progress!==null&&<div role="status"><progress className="h-2 w-full" max={100} value={progress}/><p className="text-sm text-slate-600">{progress===100?'Saving document…':`Uploading ${progress}%`}</p></div>}
  {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
 </div>;
}
