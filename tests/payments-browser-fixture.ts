import { supabase as base } from './admissions-browser-fixture';
let count=0;
export const supabase={...base,functions:{invoke:async(name:string)=>{
  if(!name.startsWith('payments/pesapal/status/'))throw new Error('Unexpected fixture route');
  await new Promise(resolve=>setTimeout(resolve,500));
  const scenario=new URLSearchParams(window.location.search).get('testScenario');
  const status=scenario==='failed'?'FAILED':scenario==='pending'?'PENDING':++count<2?'PENDING':'COMPLETED';
  return {data:{payment_status:status,merchant_reference:'apsco-ui-test',request:{id:'test-payment',payment_status:status,application_id:status==='COMPLETED'?'test-application':null}},error:null};
}}};
