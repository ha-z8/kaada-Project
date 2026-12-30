import {useState} from 'react';
import {Check,Copy,Home,RefreshCw} from 'lucide-react';
/** Full page for an error: what happened, how to solve it, and the exact code. Needs nothing else to work. */
export default function ErrorPage({details,onRetry}){
 const [copied,setCopied]=useState(false);
 const copy=async()=>{try{await navigator.clipboard.writeText(['HSA 4 Study',details.code,details.technical,new Date().toISOString(),navigator.userAgent].join('\n'));setCopied(true)}catch{/* The text stays on the page to copy by hand. */}};
 return <main className="error-page" dir="rtl">
  <section role="alert" aria-labelledby="error-title">
   <img src="/hsa-logo.svg" alt="HSA 4 Study" width="150"/>
   <p className="error-code" dir="ltr">{details.code}</p>
   <h1 id="error-title">{details.title}</h1>
   <p>{details.cause}</p>
   {details.address&&<code dir="ltr">{details.address}</code>}
   <h2>طريقة الحل</h2>
   <ol>{details.steps.map(step=><li key={step}>{step}</li>)}</ol>
   <div className="error-actions">
    {onRetry&&<button type="button" className="primary-btn" onClick={onRetry}><RefreshCw size={17}/> إعادة المحاولة</button>}
    <a className={onRetry?'outline-btn':'primary-btn'} href="/"><Home size={17}/> الصفحة الرئيسية</a>
   </div>
   {details.technical&&<details><summary>تفاصيل الخطأ</summary><code dir="ltr">{details.technical}</code>
    <button type="button" className="outline-btn" onClick={copy}>{copied?<Check size={16}/>:<Copy size={16}/>} {copied?'تم النسخ':'نسخ التفاصيل'}</button></details>}
  </section>
 </main>;
}
