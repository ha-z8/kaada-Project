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
