export function feedbackReport(rows,questions){
 const results=questions.map((question,index)=>{
 const counts=[0,0,0,0,0],notes=[];
 for(const row of rows){const a=row.answers?.[index];if(!Number.isInteger(a?.rating)||a.rating<1||a.rating>5)continue;counts[a.rating-1]++;if(a.note?.trim())notes.push({id:row.id,note:a.note,rating:a.rating,created_at:row.created_at});}
 const count=counts.reduce((a,b)=>a+b,0),sum=counts.reduce((a,b,i)=>a+b*(i+1),0);
 return {question,index,counts,notes,count,sum,average:count?sum/count:null,percent:count?sum/(count*5)*100:null,satisfaction:count?(counts[3]+counts[4])/count*100:null};
 });
 const count=results.reduce((a,b)=>a+b.count,0),sum=results.reduce((a,b)=>a+b.sum,0),satisfied=results.reduce((a,b)=>a+b.counts[3]+b.counts[4],0);
 return {total:rows.length,results,average:count?sum/count:null,percent:count?sum/(count*5)*100:null,satisfaction:count?satisfied/count*100:null};
}
export const fmt=(n,d=1,s='')=>n===null||!Number.isFinite(n)?'—':n.toFixed(d)+s;

export function normalizeFeedbackDraft(draft){return {title:String(draft.title||'').trim(),description:String(draft.description||'').trim(),questions:(draft.questions||[]).map(q=>String(q||'').trim())};}
export function feedbackDraftError(draft){const d=normalizeFeedbackDraft(draft);if(!d.title)return 'اكتب عنوان النموذج أولًا.';if(d.title.length>120)return 'عنوان النموذج يتجاوز 120 حرفًا.';if(d.description.length>1000)return 'مقدمة النموذج تتجاوز 1000 حرف.';if(!d.questions.length)return 'أضف سؤالًا واحدًا على الأقل.';if(d.questions.length>30)return 'الحد الأقصى 30 سؤالًا.';const invalid=d.questions.findIndex(q=>!q||q.length>300);return invalid>=0?'يرجى إكمال السؤال رقم '+(invalid+1)+' (من حرف إلى 300 حرف).':'';}
export function feedbackPatchMatches(row,patch){return !!row&&Object.keys(patch).every(key=>JSON.stringify(row[key])===JSON.stringify(patch[key]));}

export function individualFeedbackSummary(row){
 const answers=Array.isArray(row.answers)?row.answers:[];
 const valid=answers.filter(a=>Number.isInteger(a?.rating)&&a.rating>=1&&a.rating<=5);
 const count=valid.length,average=count?valid.reduce((sum,a)=>sum+a.rating,0)/count:null;
 return {count,average,percent:average===null?null:average*20,notes:answers.filter(a=>typeof a?.note==='string'&&a.note.trim()).length};
}
export function filterIndividualFeedback(rows,{search='',filter='all',order='newest'}={}){
 const query=String(search).trim().toLocaleLowerCase();
 const normalize=s=>String(s).replace(/[٠-٩]/g,n=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(n))).replace(/[۰-۹]/g,n=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n))).toLocaleLowerCase();
 const q=normalize(query);
 const sorted=[...rows].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))||String(b.id).localeCompare(String(a.id)));
 const items=sorted.map((row,i)=>({row,number:sorted.length-i,...individualFeedbackSummary(row)})).filter(item=>{
  if(filter==='notes'&&!item.notes)return false;
  if(filter==='positive'&&(item.average===null||item.average<4))return false;
  if(filter==='low'&&(item.average===null||item.average>=3))return false;
  if(!q)return true;
  return normalize(String(item.number)).includes(q)||String(item.number).padStart(3,'0').includes(q)||(item.row.questions||[]).some(v=>normalize(v).includes(q))||(item.row.answers||[]).some(a=>normalize(a?.note||'').includes(q));
 });
 if(order==='oldest')items.reverse();
 if(order==='highest'||order==='lowest')items.sort((a,b)=>a.average===null?(b.average===null?0:1):b.average===null?-1:order==='highest'?b.average-a.average:a.average-b.average);
 return items;
}

export function feedbackReportHighlights(report){const valid=report.results.filter(r=>r.count>0&&Number.isFinite(r.percent));if(!valid.length)return null;return {highest:valid.reduce((a,b)=>b.percent>a.percent?b:a),lowest:valid.reduce((a,b)=>b.percent<a.percent?b:a)};}

export function publicFeedbackSnapshot(form){
 if(!form?.published||!Number.isInteger(form.version)||!Array.isArray(form.questions)||!form.questions.length)return null;
 return {title:form.title,description:form.description,published:true,version:form.version,questions:[...form.questions]};
}
export function feedbackPayload(form,answers,id){
 if(!publicFeedbackSnapshot(form)||!Array.isArray(answers)||answers.length!==form.questions.length||answers.some(a=>!Number.isInteger(a?.rating)||a.rating<1||a.rating>5))throw Error('يرجى إكمال جميع الأسئلة.');
 return {id,form_version:form.version,questions:[...form.questions],answers:answers.map(a=>({rating:a.rating,note:String(a.note||'').trim().slice(0,1500)}))};
}
export function feedbackDeliveryState(entry,current,error,networkError=false){
 if(error?.code==='23505')return 'sent';
 if(error&&networkError)return 'pending';
 if(!current?.published||current.version!==entry.version||JSON.stringify(current.questions)!==JSON.stringify(entry.payload.questions))return 'blocked';
 return error?'blocked':'sent';
}
