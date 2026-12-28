import {useEffect,useRef} from 'react';
import {CheckCircle2} from 'lucide-react';
// Draw a page only once it scrolls near the visible part of the list.
function Thumbnail({pdf,page}){
 const ref=useRef(null);
 useEffect(()=>{let alive=true,task;const canvas=ref.current;if(!canvas)return;
  const render=async()=>{try{const p=await pdf.getPage(page);if(!alive)return;const base=p.getViewport({scale:1}),viewport=p.getViewport({scale:240/base.width});canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);task=p.render({canvas,viewport});await task.promise;}catch{}};
  const seen=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){seen.disconnect();render()}},{root:canvas.closest('.studio-panel-scroll'),rootMargin:'300px'});seen.observe(canvas);
  return()=>{alive=false;seen.disconnect();task?.cancel()}},[pdf,page]);
 return <canvas ref={ref} aria-hidden="true"/>;
}
export default function DocumentPageNavigator({pdf,pageNo,onPage,completed=[],marks=[]}){
 const current=useRef(null);
 useEffect(()=>{const el=current.current,box=el?.closest('.studio-panel-scroll');if(!box)return;const a=el.getBoundingClientRect(),b=box.getBoundingClientRect();if(a.top<b.top)box.scrollTop-=b.top-a.top+10;else if(a.bottom>b.bottom)box.scrollTop+=a.bottom-b.bottom+10;},[pageNo,pdf]);
 return <div className="studio-thumbnail-grid" role="group" aria-label={'صفحات المنهج، '+pdf.numPages+' صفحة'}>{Array.from({length:pdf.numPages},(_,i)=>i+1).map(page=><button key={page} ref={page===pageNo?current:null} className={'studio-thumbnail'+(page===pageNo?' is-current':'')} aria-label={'صفحة '+page} aria-current={page===pageNo?'page':undefined} onClick={()=>onPage(page)}><Thumbnail pdf={pdf} page={page}/><span>{page}{completed.includes(page)&&<CheckCircle2 size={12}/>} {marks.some(m=>m.page===page)&&<i aria-label="تحديدات محفوظة"/>}</span></button>)}</div>;
}
