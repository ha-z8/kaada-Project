const KEEP='لم يحذف الموقع شيئًا من بياناتك أو ملفاتك.';
const PAGES={
 'HSA-OFFLINE':{title:'لا يوجد اتصال بالإنترنت',cause:'هذا الجزء من الموقع لم يُحفظ على جهازك بعد، ولا يمكن تنزيله الآن.',steps:['تأكد من اتصال الواي فاي أو بيانات الجوال.','اضغط «إعادة المحاولة» بعد رجوع الاتصال.','افتح «التخزين المحلي» ثم «تجهيز كل شيء» ليعمل الموقع كاملًا دون إنترنت.']},
 'HSA-UPDATE':{title:'صدرت نسخة أحدث من الموقع',cause:'الصفحة المفتوحة عندك تطلب ملفًا من نسخة سابقة لم يعد موجودًا، أو انقطع تنزيله.',steps:['اضغط «إعادة المحاولة» لفتح النسخة الجديدة.','إذا تكرر الخطأ، أغلق كل نوافذ الموقع ثم افتحه من جديد.']},
 'HSA-SPACE':{title:'مساحة التخزين ممتلئة',cause:'لم يجد المتصفح مساحة كافية لحفظ بيانات الموقع على جهازك.',steps:['احذف ملفات أو تطبيقات لا تحتاجها من جهازك.','ارجع إلى هذه الصفحة واضغط «إعادة المحاولة».']},
 'HSA-STORAGE':{title:'المتصفح يمنع حفظ البيانات',cause:'الموقع يحفظ المناهج وتقدّمك داخل المتصفح، ولم يستطع فتح هذا التخزين.',steps:['إذا كنت في نافذة خاصة (تصفح متخفٍ)، افتح الموقع في نافذة عادية.','اسمح للموقع بحفظ البيانات وملفات تعريف الارتباط من إعدادات المتصفح.','أغلق نوافذ الموقع الأخرى، ثم اضغط «إعادة المحاولة».']},
 'HSA-APP':{title:'توقف جزء من الموقع عن العمل',cause:'حدث خطأ برمجي أثناء عرض هذه الصفحة.',steps:['اضغط «إعادة المحاولة»، فغالبًا تكفي.','إذا تكرر الخطأ، حدّث متصفحك إلى آخر إصدار.','إذا بقي، انسخ تفاصيل الخطأ وأرسلها إلى مطور الموقع.']},
};
/** The site has one address; everything inside it opens without changing the address. */
export const isKnownPath=path=>path==='/'||path==='/index.html';
export function notFoundDetails(path,host=''){
 let address=path;try{address=decodeURIComponent(path)}catch{/* Shown exactly as typed. */}
 return {code:'404',title:'هذه الصفحة غير موجودة',cause:'لا توجد صفحة في الموقع بهذا العنوان:',address:(host+address).slice(0,200),
  steps:['تأكد من كتابة الرابط كاملًا دون زيادة أو نقص.','افتح الصفحة الرئيسية وانتقل من القائمة إلى ما تريد.','إذا وصلك الرابط من شخص، اطلب منه إرساله من جديد.'],technical:''};
}
export function errorDetails(error,{online=true,storage=false}={}){
 const name=String(error?.name||'Error'),message=String(error?.message||error||'');
 const code=/quota/i.test(name+message)?'HSA-SPACE'
  :/dynamically imported module|importing a module script|unable to preload css|loading (css )?chunk/i.test(message)?(online?'HSA-UPDATE':'HSA-OFFLINE')
  :storage?'HSA-STORAGE':'HSA-APP';
 const page=PAGES[code];
 return {...page,code,cause:page.cause+' '+KEEP,technical:(name+': '+message).slice(0,300)};
}
/** One line for a problem inside the reader: the real cause, its solution and its code. */
export function documentProblem(error,online=true){
 if(error?.name==='PasswordException')return 'الملف محمي بكلمة مرور. احفظ نسخة منه دون كلمة مرور ثم ارفعها. (PDF-PASSWORD)';
 if(error?.name==='InvalidPDFException')return 'ملف PDF تالف أو غير مكتمل. نزّله من مصدره من جديد ثم ارفعه. (PDF-INVALID)';
 const {code,title,steps}=errorDetails(error,{online});
 if(code!=='HSA-APP')return title+'. '+steps[0].replace('اضغط «إعادة المحاولة»','أعد تحميل الصفحة')+' ('+code+')';
 return 'تعذّر عرض المستند. أعد تحميل الصفحة، وإذا تكرر الخطأ فجرّب متصفحًا محدّثًا. (PDF-VIEW: '+String(error?.name||'Error')+')';
}
