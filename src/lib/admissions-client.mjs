import { uploadError, profileData } from './admissions.mjs';
export function admissionsClient(db, uuid) {
  const check = ({data,error})=>{if(error) throw new Error(error.message);return data;};
  return {
    async load(schoolId,userId) {
      const results=await Promise.all([
        db.from('admission_form_settings').select('*').eq('school_id',schoolId).single(),
        db.from('classes').select('id,name,accepting_applications').eq('school_id',schoolId),
        db.from('class_field_config').select('class_id,is_admissions_enabled').eq('school_id',schoolId),
        db.from('student_profiles').select('*').eq('user_id',userId).order('updated_at',{ascending:false}),
        db.from('admission_drafts').select('*').eq('user_id',userId).eq('school_id',schoolId).order('updated_at',{ascending:false}),
        db.from('admissions_settings').select('*').eq('school_id',schoolId).single(),
        db.from('schools').select('id,name,logo_url').eq('id',schoolId).eq('status','verified').single(),
        db.from('admission_documents').select('*').eq('user_id',userId).order('created_at',{ascending:false}).limit(100),
      ]);
      const [config,classes,enabled,profiles,drafts,settings,school,documents]=results.map(check);
      return {config,classes:classes.filter(c=>c.accepting_applications!==false && (config.class_configs?.[c.id]?.is_open ?? enabled.some(f=>f.class_id===c.id&&f.is_admissions_enabled))),profiles,drafts,settings,school,documents};
    },
    async saveDraft(draft,data,classId) {
      return check(await db.rpc('save_admission_draft',{p_id:draft.id,p_school_id:draft.school_id,p_class_id:classId,p_profile_id:draft.profile_id,p_request_key:draft.request_key,p_data:data,p_revision:draft.revision}));
    },
    async saveProfile(id,values,documents) {
      return check(await db.from('student_profiles').upsert({id,name:[values.firstName,values.surname].filter(Boolean).join(' '),data:profileData(values,documents),updated_at:new Date().toISOString()}).select().single());
    },
    async registerUpload(file,send,userId) {
      const error=uploadError(file); if(error) throw new Error(error);
      const id=uuid(),path=`${userId}/${id}`;
      await send(path);
      return check(await db.from('admission_documents').insert({id,path,name:file.name.slice(0,255),mime_type:file.type,size:file.size}).select().single());
    },
    async signedDocument(doc) {return check(await db.storage.from('admission-documents').createSignedUrl(doc.path,120)).signedUrl;},
    async payment(action,payload) {
      const result=await db.functions.invoke(`payments/${action==='checkout'?'initiate':action}`,{body:payload});
      if(result.error) {
        let message='Could not complete this step. Please try again.';
        try {message=(await result.error.context.json()).error||message;} catch { /* offline */ }
        const failure=new Error(message);failure.status=result.error.context?.status;throw failure;
      }
      if(result.data?.error || !result.data?.request) throw new Error(result.data?.error||'Please try again.');
      return result.data.request;
    },
    async removeDraft(id) {check(await db.from('admission_drafts').delete().eq('id',id));},
  };
}
