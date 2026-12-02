import {supabase} from './supabase.js';
import {isOfflineNetworkError} from './offlineSync.js';
import {readOfflineSnapshot,saveOfflineSnapshot,removeOfflineSnapshot,listOfflineSnapshots,createOfflineSnapshotOnce} from './offlineStore.js';
export const FEEDBACK_SYNC_EVENT='hsa-feedback-sync-changed';
const FORM='site_feedback_form',RESP='site_feedback_responses',PUBLIC='feedback:public-form',PREFIX='feedback:submission:';
const key=v=>PREFIX+v;
const emit=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(FEEDBACK_SYNC_EVENT));};
const offline=()=>typeof navigator!=='undefined'&&navigator.onLine===false;
export function publicFeedbackSnapshot(form){
 if(!form?.published||!Number.isInteger(form.version)||!Array.isArray(form.questions)||!form.questions.length)return null;
 return {title:form.title,description:form.description,published:true,version:form.version,questions:[...form.questions]};
}
export async function readServerFeedbackForm(){const {data,error}=await supabase.from(FORM).select('*').eq('id',1).maybeSingle();if(error)throw error;return data;}
export async function rememberPublicFeedbackForm(form){const value=publicFeedbackSnapshot(form);await saveOfflineSnapshot(PUBLIC,value).catch(()=>{});return value;}
export async function loadPublicFeedbackForm(){
 if(!offline()){
  try{return await rememberPublicFeedbackForm(await readServerFeedbackForm());}
  catch(e){if(!isOfflineNetworkError(e)){await rememberPublicFeedbackForm(null);throw e;}}
 }
 return (await readOfflineSnapshot(PUBLIC).catch(()=>null))||null;
}
export const getFeedbackDraft=v=>readOfflineSnapshot('feedback:draft:'+v);
export const saveFeedbackDraft=(v,answers)=>saveOfflineSnapshot('feedback:draft:'+v,answers);
export const clearFeedbackDraft=v=>removeOfflineSnapshot('feedback:draft:'+v);
export const getFeedbackSubmission=v=>readOfflineSnapshot(key(v));
export async function listFeedbackSubmissions(){return (await listOfflineSnapshots(PREFIX)).map(r=>r.value);}
export function feedbackPayload(form,answers,id){
 if(!publicFeedbackSnapshot(form)||!Array.isArray(answers)||answers.length!==form.questions.length||answers.some(a=>!Number.isInteger(a?.rating)||a.rating<1||a.rating>5))throw Error('يرجى إكمال جميع الأسئلة.');
 return {id,form_version:form.version,questions:[...form.questions],answers:answers.map(a=>({rating:a.rating,note:String(a.note||'').trim().slice(0,1500)}))};
}
export async function queueFeedback(form,answers){
 const payload=feedbackPayload(form,answers,crypto.randomUUID());
 const entry=await createOfflineSnapshotOnce(key(form.version),{version:form.version,status:'pending',payload,createdAt:new Date().toISOString()});
 emit();return entry;
}
export function feedbackDeliveryState(entry,current,error){
 if(error?.code==='23505')return 'sent';
 if(error&&isOfflineNetworkError(error))return 'pending';
 if(!current?.published||current.version!==entry.version||JSON.stringify(current.questions)!==JSON.stringify(entry.payload.questions))return 'blocked';
 return error?'blocked':'sent';
}
let syncJob;
export function syncFeedbackQueue(){
 if(offline()||!supabase)return Promise.resolve();
 if(syncJob)return syncJob;
 syncJob=(async()=>{
  const entries=(await listFeedbackSubmissions()).filter(e=>e.status==='pending');
  if(!entries.length)return;
  let current;
  try{current=await readServerFeedbackForm();await rememberPublicFeedbackForm(current);}catch{return;}
  for(const entry of entries){
   if(offline())break;
   // Never submit a cached response against a different or hidden survey.
   let status=feedbackDeliveryState(entry,current,null),error=null;
   if(status!=='blocked'){
    try{const {error:e}=await supabase.from(RESP).insert(entry.payload);error=e;}
    catch(e){error=e;}
    status=feedbackDeliveryState(entry,current,error);
   }
   if(status==='pending')break;
   const value=status==='sent'?{version:entry.version,status:'sent',createdAt:entry.createdAt}:{...entry,status:'blocked',reason:'لم يعد النموذج متاحًا للإرسال أو رفض الخادم الإجابة. لم تُحتسب ضمن النتائج.'};
   await saveOfflineSnapshot(key(entry.version),value);
   if(status==='sent'){try{localStorage.setItem('hsa-feedback-sent:'+entry.version,'1')}catch{}await clearFeedbackDraft(entry.version).catch(()=>{});}
   emit();
  }
 })().finally(()=>{syncJob=null});
 return syncJob;
}
export async function discardBlockedFeedback(version){
 const entry=await getFeedbackSubmission(version);
 if(entry?.status!=='blocked')return;
 await removeOfflineSnapshot(key(version));await clearFeedbackDraft(version).catch(()=>{});emit();
}
export const readStaffFeedback=userId=>readOfflineSnapshot('feedback:staff:'+userId);
export const saveStaffFeedback=(userId,form,rows)=>saveOfflineSnapshot('feedback:staff:'+userId,{form,rows,savedAt:new Date().toISOString()});
export const readStaffFeedbackDraft=userId=>readOfflineSnapshot('feedback:staff-draft:'+userId);
export const saveStaffFeedbackDraft=(userId,form,draft)=>saveOfflineSnapshot('feedback:staff-draft:'+userId,{revision:form.revision,draft});
export const clearStaffFeedbackDraft=userId=>removeOfflineSnapshot('feedback:staff-draft:'+userId);
