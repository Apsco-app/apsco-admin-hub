// Shared by the website, React Native app and submission Edge Function.
export const STEPS = ['Student', 'Guardian', 'Admission', 'Academics'];
export const CLASS_CODES = ['Baby Class','Middle Class','Top Class',...Array.from({length:7},(_,i)=>`P.${i+1}`),...Array.from({length:6},(_,i)=>`S.${i+1}`)];
export const GRADES = ['D1','D2','C3','C4','C5','C6','P7','P8','F9'];
export const EXTRA_FIELDS = {
  studentNin: ['Student NIN','text'], nin: ['Parent NIN','text'], lin: ['Learner Identification Number','text'],
  birthCertificate: ['Proof of birth','file'], passportPhoto: ['Passport photograph','image'], religion: ['Religion','text'],
  occupation: ['Parent occupation','text'], workplace: ['Parent workplace','text'], healthInfo: ['Medical information','text'],
};
// District/city names from the UBOS 2024 census; free-text fallback accommodates renamed/new districts.
export const DISTRICTS = 'Abim,Adjumani,Agago,Alebtong,Amolatar,Amudat,Amuria,Amuru,Apac,Arua,Budaka,Bududa,Bugiri,Bugweri,Buhweju,Buikwe,Bukedea,Bukomansimbi,Bukwo,Bulambuli,Buliisa,Bundibugyo,Bunyangabu,Bushenyi,Busia,Butaleja,Butambala,Butebo,Buvuma,Buyende,Dokolo,Fort Portal,Gomba,Gulu,Hoima,Ibanda,Iganga,Isingiro,Jinja,Kaabong,Kabale,Kabarole,Kaberamaido,Kagadi,Kakumiro,Kalaki,Kalangala,Kaliro,Kalungu,Kampala,Kamuli,Kamwenge,Kanungu,Kapchorwa,Kapelebyong,Karenga,Kasanda,Kasese,Katakwi,Kayunga,Kazo,Kibaale,Kiboga,Kibuku,Kikuube,Kiruhura,Kiryandongo,Kisoro,Kitagwenda,Kitgum,Koboko,Kole,Kotido,Kumi,Kwania,Kween,Kyankwanzi,Kyegegwa,Kyenjojo,Kyotera,Lamwo,Lira,Luuka,Luwero,Lwengo,Lyantonde,Madi-Okollo,Manafwa,Maracha,Masaka,Masindi,Mayuge,Mbale,Mbarara,Mitooma,Mityana,Moroto,Moyo,Mpigi,Mubende,Mukono,Nabilatuk,Nakapiripirit,Nakaseke,Nakasongola,Namaysingo,Namisindwa,Namutumba,Napak,Nebbi,Ngora,Ntoroko,Ntungamo,Nwoya,Obongi,Omoro,Otuke,Oyam,Pader,Pakwach,Pallisa,Rakai,Rubanda,Rubirizi,Rukiga,Rukungiri,Rwampara,Sembabule,Serere,Sheema,Sironko,Soroti,Tororo,Wakiso,Yumbe,Zombo'.split(',');
export const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Kampala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function classCode(name, settings = {}, id = '') {
  const mapped = settings.class_levels?.[id];
  if (CLASS_CODES.includes(mapped)) return mapped;
  const n = String(name || '').trim().toLowerCase().replace(/\b(one|two|three|four|five|six|seven)\b/g,w=>String(['one','two','three','four','five','six','seven'].indexOf(w)+1)).replace(/[.\s_-]/g,'');
  if (/^(baby|middle|top)(class)?$/.test(n)) return `${n.startsWith('baby')?'Baby':n.startsWith('middle')?'Middle':'Top'} Class`;
  const m = n.match(/^(p|primary|s|senior|secondary)([1-7])$/);
  if (m && (m[1][0]==='p' || Number(m[2])<=6)) return `${m[1][0].toUpperCase()}.${m[2]}`;
  return !m && name ? 'General' : null;
}
export function age(dob, now = today()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || '') || !Number.isFinite(Date.parse(dob)) || new Date(dob).toISOString().slice(0,10)!==dob || dob>now) return null;
  const [y,m,d]=dob.split('-').map(Number), [ny,nm,nd]=now.split('-').map(Number);
  return ny-y-(nm<m || (nm===m && nd<d)?1:0);
}
export function aggregate(values) {
  const grades=['pleEnglish','pleMath','pleScience','pleSst'].map(k=>values[k]);
  return grades.every(v=>GRADES.includes(v)) ? grades.reduce((sum,g)=>sum+Number(g.slice(1)),0) : null;
}
export function normalizePhone(value) {
  let p=String(value || '').replace(/[\s()-]/g,'');
  if (/^0\d{9}$/.test(p)) p='+256'+p.slice(1);
  if (/^256\d{9}$/.test(p)) p='+'+p;
  return p;
}
const field = (id,label,step,type='text',required=true,options=[])=>({id,label,step,type,required,options});
export function fieldsFor(code, config, values = {}) {
  const fields=[field('firstName','First name',0),field('middleName','Middle name',0,'text',false),field('surname','Surname',0),field('dateOfBirth','Date of birth',0,'date'),field('gender','Gender',0,'select',true,['Female','Male']),field('attendedSchool','Has the student attended school before?',0,'select',true,['Yes','No']),
    ...(values.attendedSchool==='Yes'?[field('formerSchool','Previous school',0)]:[]),
    field('parentName','Parent / guardian full name',1),field('relationship','Relationship to student',1,'select',true,['Mother','Father','Guardian']),field('phone','Phone number',1,'tel'),field('email','Email address',1,'email',false),field('district','District of residence',1,'district'),
    field('academicYear','Academic year',2,'select',true,(config.academic_years||[]).map(String)),field('entryTerm','Entry term',2,'select',true,config.entry_terms||[]),
    ...((config.boarding_options||[]).length?[field('boarding','Day or boarding',2,'select',true,config.boarding_options)]:[])];
  const report=()=>fields.push(field('report','Most recent school report',3,'file'));
  if (/^P\.[2-7]$/.test(code||'') || /^S\.[2-4]$/.test(code||'')) {
    fields.push(field('previousClass','Previous class',3,'select',true,code.startsWith('P')?CLASS_CODES.filter(c=>c.startsWith('P.')):CLASS_CODES.filter(c=>/^S\.[1-4]$/.test(c)))); report();
  }
  if (code==='S.1') {
    fields.push(field('pleIndex','PLE index number',3),field('pleYear','PLE examination year',3,'year'));
    if (config.allow_pending_ple) fields.push(field('plePending','Are PLE results pending?',3,'select',true,['No','Yes']));
    if (!(config.allow_pending_ple && values.plePending==='Yes')) {
      ['pleEnglish','pleMath','pleScience','pleSst'].forEach((id,i)=>fields.push(field(id,['English grade','Mathematics grade','Integrated Science grade','Social Studies with Religious Education grade'][i],3,'select',true,GRADES)));
      fields.push(field('pleSlip','PLE results slip',3,'file'));
    }
  }
  if (code==='S.5') fields.push(field('uceIndex','UCE index number',3),field('uceYear','UCE examination year',3,'year'),field('uceSlip','UCE results slip',3,'file'),field('subjectCombination','Preferred A-Level combination',3,'select',true,config.subject_combinations||[]),field('alternativeCombination','Alternative combination',3,'select',false,config.subject_combinations||[]));
  if (code==='S.6') {fields.push(field('previousCombination','Previous A-Level combination',3)); report();}
  for (const extra of config.additional_requirements||[]) {
    if (!EXTRA_FIELDS[extra.id] || (extra.classes?.length && !extra.classes.includes(code))) continue;
    const [label,type]=EXTRA_FIELDS[extra.id]; fields.push(field(extra.id,label,3,type,extra.required===true));
  }
  return fields;
}
export function defaults(config, account = {}) {
  const v={parentName:account.user_metadata?.full_name||account.user_metadata?.name||'',email:account.email||'',phone:account.phone||'+256',plePending:'No'};
  for (const [id,list] of [['academicYear',config.academic_years],['entryTerm',config.entry_terms],['boarding',config.boarding_options]]) if (list?.length===1) v[id]=String(list[0]);
  return v;
}
export function validate(values, docs, code, config, step = null, now = today()) {
  const errors={};
  if (!code) errors.classId='Choose a supported class.';
  for (const f of fieldsFor(code,config,values).filter(f=>step===null || f.step===step)) {
    const v=values[f.id]; const file=['file','image'].includes(f.type);
    if (file) {if(f.required && !docs?.[f.id]?.id) errors[f.id]=`Upload ${f.label.toLowerCase()}.`;continue;}
    if (f.required && !String(v||'').trim()) {errors[f.id]=`Enter ${f.label.toLowerCase()}.`;continue;}
    if (!v) continue;
    if (typeof v!=='string' || v.length>500) {errors[f.id]='Keep this answer under 500 characters.';continue;}
    if (f.type==='select' && !f.options.includes(v)) errors[f.id]='Choose an available option.';
    if (f.type==='date' && (age(v,now)===null || age(v,now)>100)) errors[f.id]='Choose a valid date of birth.';
    if (f.type==='tel' && !/^\+[1-9]\d{7,14}$/.test(normalizePhone(v))) errors[f.id]='Enter a valid phone number, including country code.';
    if (f.type==='email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.id]='Enter a valid email address.';
    if (f.type==='year' && (!/^\d{4}$/.test(v) || +v<1980 || +v>+now.slice(0,4))) errors[f.id]='Enter a valid examination year.';
  }
  if ((step===null || step===3) && values.alternativeCombination && values.alternativeCombination===values.subjectCombination) errors.alternativeCombination='Choose a different alternative.';
  if (step===null && values.declaration!==true) errors.declaration='Please confirm the declaration.';
  if (values.consent!==true) errors.consent='Please confirm that you can provide the student’s information.';
  return errors;
}
export function snapshot(values, docs, code, config) {
  const result={_schemaVersion:2,_classCode:code,_documents:{},_fieldLabels:{}};
  for (const f of fieldsFor(code,config,values)) {
    if (['file','image'].includes(f.type)) {if(docs[f.id]) result._documents[f.id]=docs[f.id];}
    else if(values[f.id]) result[f.id]=String(values[f.id]).trim();
    result._fieldLabels[f.id]=f.label;
  }
  result.phone=normalizePhone(result.phone);
  result.fullName=[result.firstName,result.middleName,result.surname].filter(Boolean).join(' ');
  if(code==='S.1' && result.plePending!=='Yes') result.pleAggregates=aggregate(values);
  result._consent={version:1,confirmed:values.consent===true,declaration:values.declaration===true};
  return result;
}
export function profileData(values,docs) {
  const data={};
  for (const key of ['firstName','middleName','surname','dateOfBirth','gender','attendedSchool','formerSchool','parentName','relationship','phone','email','district','previousClass','pleIndex','pleYear','pleEnglish','pleMath','pleScience','pleSst','uceIndex','uceYear','previousCombination']) if (values[key]) data[key]=values[key];
  return {values:data,documents:Object.fromEntries(Object.entries(docs).filter(([key])=>['report','pleSlip','uceSlip'].includes(key)))};
}
export function uploadError(file) {
  if (!['application/pdf','image/jpeg','image/png'].includes(file.type)) return 'Choose a PDF, JPG or PNG file.';
  if (!Number.isFinite(file.size) || file.size<=0 || file.size>10*1024*1024) return 'Choose a file up to 10 MB.';
  return '';
}

