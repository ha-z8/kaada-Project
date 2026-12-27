import {useEffect,useRef,useState} from 'react';
import {BookOpen} from 'lucide-react';
import {documentAccess,loadStudyDocument} from '../lib/studyDocuments.js';
import {openPdf} from '../lib/pdfDocument.js';
// The cover is the chapter's own first page, drawn from the copy on this device.
export default function ChapterCover({lesson,width=240}){
 const ref=useRef(null),[shown,setShown]=useState(false);
 useEffect(()=>{
  let alive=true,task;setShown(false);
  (async()=>{try{
   const access=await documentAccess(lesson,null);if(!access.path||!alive)return;
   const {blob}=await loadStudyDocument(access,{preferCached:true});if(!alive)return;
   ({task}=await openPdf(blob));if(!alive){task.destroy();return;}
   const page=await (await task.promise).getPage(1),canvas=ref.current;if(!alive||!canvas)return;
   const viewport=page.getViewport({scale:width*Math.min(2,devicePixelRatio||1)/page.getViewport({scale:1}).width});
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   await page.render({canvas,viewport}).promise;if(alive)setShown(true);
  }catch{/* The placeholder stays when a chapter has no readable PDF. */}})();
  return()=>{alive=false;task?.destroy();};
 },[lesson.id,lesson.source_path,width]);
 return <span className={'chapter-cover'+(shown?' is-shown':'')} aria-hidden="true"><canvas ref={ref}/>{!shown&&<BookOpen size={28}/>}</span>;
}
