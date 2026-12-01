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
