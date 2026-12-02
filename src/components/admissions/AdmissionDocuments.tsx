import {useState} from 'react';
import {supabase} from '@/lib/supabase';
import {Button} from '@/components/ui/button';
export default function AdmissionDocuments({documents}:any){const [error,setError]=useState('');const open=async(doc:any,download=false)=>{setError('');const tab=window.open('about:blank','_blank');if(tab)tab.opener=null;const {data,error}=await supabase.storage.from('admission-documents').createSignedUrl(doc.path,120,download?{download:doc.name}:undefined);if(error){tab?.close();setError('This document could not be opened. Please try again.');}else if(tab)tab.location.href=data.signedUrl;};
 if(!documents||!Object.keys(documents).length)return null;
 return <section className="my-5 space-y-3"><h3 className="font-bold">Documents</h3>{Object.entries(documents).map(([key,doc]:any)=><div key={key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><span className="break-all text-sm">{doc.name}</span><div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>open(doc)}>View</Button><Button size="sm" variant="outline" onClick={()=>open(doc,true)}>Download</Button></div></div>)}{error&&<p role="alert" className="text-sm text-red-600">{error}</p>}</section>;
}
