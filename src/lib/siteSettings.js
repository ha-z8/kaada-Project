import {avatarFrameProperties,getAvatarFrame} from './avatarFrame.js';
import {DEFAULT_SIDEBAR_MENU,normalizeSidebarMenu,PUBLIC_PAGE_IDS,START_PAGE_IDS} from './sidebarMenu.js';
import {readOfflineSnapshot,saveOfflineSnapshot,queueOfflineEdit,listOfflineEdits} from './offlineStore.js';
export const SOCIAL_PLATFORMS=Object.freeze([
 {id:'website',label:'موقع إلكتروني'},
 {id:'github',label:'GitHub'},
 {id:'x',label:'X'},
 {id:'instagram',label:'Instagram'},
 {id:'tiktok',label:'TikTok'},
 {id:'youtube',label:'YouTube'},
 {id:'linkedin',label:'LinkedIn'},
 {id:'snapchat',label:'Snapchat'},
 {id:'discord',label:'Discord'},
 {id:'telegram',label:'Telegram'},
 {id:'whatsapp',label:'WhatsApp'},
 {id:'facebook',label:'Facebook'},
 {id:'threads',label:'Threads'},
 {id:'email',label:'البريد الإلكتروني'},
]);
const PLATFORM_IDS=new Set(SOCIAL_PLATFORMS.map(p=>p.id));
// The developer may delegate these separately to admins, never to teaching roles.
export const SITE_TEAM_FIELDS=Object.freeze([
 'team','teamKicker','teamTitle','teamIntro','teamEmpty'
]);
export const SITE_IDENTITY_FIELDS=Object.freeze([
 'siteName','shortName','tagline','heroLead','heroAccent','footerText','footerNote'
]);
export const SITE_OWNER_FIELDS=Object.freeze([...SITE_TEAM_FIELDS,...SITE_IDENTITY_FIELDS,'aboutNarrationEnabled']);
const OWNER_FIELDS=new Set(SITE_OWNER_FIELDS);

export const ABOUT_SECTION_IDS=Object.freeze(['team','mission','features','steps','sample','notes']);
export const FEATURE_ICON_OPTIONS=Object.freeze([
 {id:'book',label:'كتاب'}, {id:'library',label:'المكتبة'},
 {id:'file',label:'ملفات'}, {id:'language',label:'لغات'},
 {id:'headphones',label:'استماع'}, {id:'speaker',label:'صوت'},
 {id:'heart',label:'فائدة'}, {id:'settings',label:'إعدادات'},
 {id:'sun',label:'مظهر'}, {id:'check',label:'إنجاز'},
 {id:'sparkles',label:'فهم'}, {id:'search',label:'بحث'},
 {id:'user',label:'حساب'}, {id:'shield',label:'خصوصية'},
]);
const FEATURE_IDS=new Set(FEATURE_ICON_OPTIONS.map(x=>x.id));
const LEGACY_SITE_SETTINGS=Object.freeze({
 siteName:'HSA 4 Study',
 shortName:'HSA',
 tagline:'كل مادة، فهم أعمق.',
 heroLead:'كل مادة،',
 heroAccent:'فهم أعمق.',
 footerText:'HSA 4 Study — منصة تفاعلية للدراسة الثنائية',
 footerNote:'صُممت للتركيز على الفهم لا الحفظ فقط',
 aboutEyebrow:'دليلك لاستخدام المنصة',
 aboutTitle:'ابدأ مذاكرتك بخطوات واضحة',
 aboutNarrationEnabled:true,
 aboutIntro:'تجمع لك HSA 4 Study موادك ودروسك في مكان واحد، وتساعدك على قراءة النص الإنجليزي وترجمته العربية والاستماع إلى الشرح بالطريقة التي تناسبك. هنا تجد طريقة الاستخدام من أول دخولك وحتى متابعة الدرس.',
 heroVisualLabel:'قراءة مترابطة',
 heroVisualLanguages:'EN → AR',
 missionKicker:'فكرة المنصة',
 missionTitle:'ليش تستخدم HSA 4 Study؟',
 mission:'بدل التنقل بين الملفات والترجمات والمقاطع الصوتية، تقدر تقرأ كل مقطع من الدرس مع ترجمته وتشغيله صوتيًا، ثم تكمل للمقطع التالي. الهدف هو تسهيل فهم المادة ومراجعتها على راحتك.',
 highlights:[
  {id:'source',text:'النص الإنجليزي والترجمة أمامك'},
  {id:'explain',text:'شرح مبسط بلغتين'},
  {id:'resume',text:'تكمل من آخر موضع'},
 ],
 featuresKicker:'أدوات المذاكرة',
 featuresTitle:'وش تقدر تسوي داخل الموقع؟',
 featuresIntro:'كل خدمة هنا تقدر تستفيد منها خلال مذاكرتك من صفحات الموقع.',
 features:[
  {id:'library',icon:'library',title:'استعراض المواد والدروس',text:'من لوحة المذاكرة اختر المادة التي تحتاجها، ثم افتح الفصل أو الدرس الموجود داخلها.'},
  {id:'bilingual',icon:'language',title:'القراءة بلغتين',text:'تقدر تعرض النص الإنجليزي وترجمته العربية معًا، أو تختار عرض لغة واحدة للتركيز.'},
  {id:'explain',icon:'book',title:'فهم الشرح المبسّط',text:'تحت كل مقطع ستجد شرحه المتوفر بالعربية أو الإنجليزية، وتقدر تقارن الشرح بالنص الأصلي.'},
  {id:'listen',icon:'headphones',title:'الاستماع للمقاطع',text:'اختر الإنجليزية فقط أو العربية فقط أو «إنجليزي ثم عربي» لسماع كل مقطع وترجمته بالتتابع.'},
  {id:'voice',icon:'speaker',title:'تخصيص صوت القراءة',text:'اختر صوتًا متوفرًا على جهازك وعدّل سرعة الاستماع والصوت، وأوقف المقطع أو تابع من مكانه.'},
  {id:'progress',icon:'check',title:'متابعة تقدمك',text:'انتقل بين المقاطع باستخدام السابق والتالي؛ يحفظ جهازك آخر مقطع درستَه دون حساب.'},
  {id:'theme',icon:'sun',title:'واجهة تناسبك',text:'استخدم الوضع النهاري أو الليلي، وافتح الموقع من الكمبيوتر أو الجوال.'},
  {id:'account',icon:'user',title:'الدراسة بدون حساب',text:'ابدأ المذاكرة مباشرة من أي جهاز دون تسجيل. صفحة «حسابي» مخصّصة للمشرفين وأعضاء هيئة التدريس.'},
 ],
 stepsKicker:'ابدأ هنا',
 stepsTitle:'كيف تستخدم الموقع من البداية للنهاية؟',
 stepsIntro:'اتبع هالخطوات بالترتيب أول مرة، وبعدها تقدر تبدأ بأي درس بشكل مباشر.',
 steps:[
  {id:'signup',title:'افتح الموقع وابدأ مباشرة',text:'تفتح المنصة مباشرة على صفحة الدراسة دون إنشاء حساب. اختر المادة والدرس، ويمكن للمشرفين وأعضاء هيئة التدريس فقط تسجيل الدخول من الزاوية المخصصة لذلك.'},
  {id:'library',title:'اختر المادة المناسبة',text:'بعد الدخول تفتح «لوحة المذاكرة». بتلقى المواد الموجودة في المكتبة؛ اضغط على المادة التي تدرسها.'},
  {id:'lesson',title:'افتح الدرس أو الفصل',text:'داخل المادة تظهر قائمة الدروس. اضغط «ابدأ الدراسة» بجانب الدرس، وبتنتقل لقارئ الدروس.'},
  {id:'read',title:'اقرأ الفقرة وترجمتها',text:'بيظهر لك النص الأصلي وترجمته العربية للمقطع الحالي. من «طريقة عرض النص» اختر «مزدوج» أو «English» أو «العربية» حسب احتياجك.'},
  {id:'explanation',title:'راجع الشرح المبسّط',text:'انزل إلى «الشرح المبسّط» لتشوف تفسير الفقرة المتوفر بالعربية أو الإنجليزية أو باللغتين، وراجع المعنى قبل الانتقال.'},
  {id:'audio',title:'شغّل الصوت بالطريقة اللي تبيها',text:'من «استمع وافهم» اختر «القراءة» أو «الشرح»، وبعدها «لغة القراءة». لو اخترت «إنجليزي ثم عربي» بيقرأ المقطع بالإنجليزي وبعده ترجمته العربية مباشرة.'},
  {id:'adjust',title:'اضبط الصوت والسرعة',text:'من إعدادات المشغّل حدد الصوت الإنجليزي والعربي المتوفرين على جهازك، واضبط السرعة ومستوى الصوت. فعّل الانتقال التلقائي عشان يكمل الدرس مقطعًا بعد مقطع.'},
  {id:'continue',title:'تنقّل وارجع لاحقًا',text:'استخدم «السابقة» و«التالية» أو قائمة «مقاطع الدرس». عند العودة من الجهاز والمتصفح نفسيهما تقدر تكمل من موضعك المحفوظ محليًا.'},
 ],
 sampleTitle:'مثال على القراءة المدمجة',
 sampleSubtitle:'كل مقطع بالإنجليزية ثم ترجمته العربية',
 sampleEnglishLabel:'1 · ENGLISH',
 sampleArabicLabel:'2 · العربية',
 sampleEnglish:'In 1941, a team of scientists known as the "Blackett Circus," named after their leader,',
 sampleArabic:'في عام 1941، أجرى فريق من العلماء عُرف باسم «سيرك بلاكيت»، تيمّنًا بقائدهم بلاكيت،',
 sampleFoot:'بعد اكتمال اللغتين ينتقل للمقطع التالي تلقائيًا إذا فعّلت المتابعة.',
 notesKicker:'قبل ما تبدأ',
 notesTitle:'ملاحظات تساعدك أثناء الدراسة',
 notes:[
  {id:'translation',text:'إذا ما ظهرت ترجمة أو شرح لبعض المقاطع، فهذا يعني أن المحتوى لم يجهز لها بعد. تقدر تتابع قراءة النص المتوفر.'},
  {id:'voices',text:'الأصوات تختلف حسب المتصفح والجهاز. إذا ما ظهر صوت مناسب، جرّب متصفحًا أو جهازًا آخر.'},
  {id:'content',text:'راجع النصوص العلمية والأرقام والمصطلحات المهمة مع المنهج الأصلي، خصوصًا عند استخدام الترجمة الآلية.'},
 ],
 teamKicker:'خلف المشروع',
 teamTitle:'فريق العمل',
 teamIntro:'الأشخاص المشاركون في إنشاء وتطوير المنصة. اضغط على أيقونة الحساب تحت اسم الشخص لزيارة صفحته.',
 teamEmpty:'لا توجد أسماء مضافة إلى فريق العمل حاليًا.',
 team:[
  {id:'project-owner',name:'هزاع الهزاع',role:'صاحب فكرة المشروع',bio:'الإشراف على فكرة المنصة وتطوير تجربتها التعليمية.',avatarPath:'',avatarWidth:68,avatarHeight:68,avatarZoom:1,avatarX:50,avatarY:50,socials:[{id:'github',platform:'github',url:'https://github.com/ha-z8'}]},
 ],
 sectionOrder:['team','mission','features','steps','sample','notes'],
 hiddenSections:[],
 sidebarMenu:DEFAULT_SIDEBAR_MENU,
 homePage:'home',
 publicPages:[...PUBLIC_PAGE_IDS],
});
const CURRENT_ABOUT_GUIDE={
  "aboutEyebrow": "دليلك للمذاكرة",
  "aboutTitle": "منهجك الأصلي، تجربة مذاكرة متكاملة",
  "aboutIntro": "تتيح لك HSA 4 Study قراءة الكتاب بتصميمه الأصلي، والاستماع إليه بالعربية والإنجليزية، وتحديد الكلمات والفقرات وحفظ ملاحظاتك.",
  "heroVisualLabel": "المنهج الأصلي",
  "heroVisualLanguages": "EN · AR",
  "missionTitle": "من الكتاب إلى الفهم",
  "mission": "تجمع المنصة صفحات المنهج الأصلية مع أدوات القراءة والترجمة والتظليل والشرح. لا يتغير شكل الكتاب، وتبقى الترجمة والملاحظات في لوحة مستقلة تساعدك على التركيز.",
  "highlights": [
    {
      "id": "source",
      "text": "عرض الكتاب بتنسيقه الأصلي"
    },
    {
      "id": "resume",
      "text": "متابعة آخر موضع محفوظ"
    }
  ],
  "featuresTitle": "أدوات تساعدك على الفهم",
  "featuresIntro": "جميع الأدوات قريبة من الكتاب، ويمكنك اختيار ما تحتاج إليه دون ازدحام.",
  "features": [
    {
      "id": "library",
      "icon": "library",
      "title": "المنهج الأصلي",
      "text": "افتح المادة وشاهد صفحات الكتاب كما وردت في ملف PDF، وتنقل باستخدام صور الصفحات أو رقم الصفحة."
    },
    {
      "id": "bilingual",
      "icon": "language",
      "title": "الترجمة والقراءة",
      "text": "حدد كلمة أو نصًا لعرض ترجمته عند توفرها، أو استمع بالعربية أو الإنجليزية أو باللغتين."
    },
    {
      "id": "marks",
      "icon": "check",
      "title": "التظليل والملاحظات",
      "text": "حدد كلمات أو فقرات متعددة، واختر اللون والتصنيف، واحفظ ملاحظاتك في مركز التحديدات."
    },
    {
      "id": "listen",
      "icon": "headphones",
      "title": "قوائم الاستماع",
      "text": "اقرأ صفحة أو منهجًا أو تحديدات مختارة، وتابع الاستماع من آخر موضع محفوظ."
    },
    {
      "id": "voice",
      "icon": "speaker",
      "title": "الأصوات والإعدادات",
      "text": "جرّب الأصوات المتاحة على جهازك واضبط السرعة ومستوى الصوت من لوحة الإعدادات."
    },
    {
      "id": "offline",
      "icon": "file",
      "title": "المذاكرة دون اتصال",
      "text": "بعد حفظ المنهج تستطيع الرجوع إلى صفحاته وتحديداته دون الإنترنت، وتجهيز الصوتين العربي والإنجليزي والمترجم المحلي من إعدادات الاستماع."
    },
    {
      "id": "review",
      "icon": "shield",
      "title": "التدقيق الأكاديمي",
      "text": "يراجع أعضاء هيئة التدريس النصوص والترجمات والشروح، وينشر المشرف المناهج للزوار."
    }
  ],
  "stepsTitle": "ابدأ في دقائق",
  "stepsIntro": "أربع خطوات للانتقال من المكتبة إلى المذاكرة.",
  "steps": [
    {
      "id": "library",
      "title": "اختر المادة",
      "text": "ابدأ من المكتبة، وافتح المنهج المنشور الذي تحتاجه."
    },
    {
      "id": "read",
      "title": "تصفح الكتاب",
      "text": "من لوحة المذاكرة اختر صفحة من الصور المصغرة، أو استخدم أزرار التنقل أسفل القارئ."
    },
    {
      "id": "select",
      "title": "حدد واستمع",
      "text": "اضغط كلمة أو اسحب على النص، أو اختر التحديد المتعدد. تظهر أدوات الترجمة والقراءة والتظليل."
    },
    {
      "id": "resume",
      "title": "راجع وتابع",
      "text": "افتح الشرح أو مركز التحديدات، ثم تابع من موضعك الأخير المحفوظ محليًا على جهازك."
    }
  ],
  "sampleTitle": "مثال على ترجمة التحديد",
  "sampleSubtitle": "حدد الكلمات المطلوبة داخل الصفحة دون تغيير الكتاب",
  "sampleEnglishLabel": "النص المحدد",
  "sampleArabicLabel": "ترجمته",
  "sampleEnglish": "Objective function",
  "sampleArabic": "دالة الهدف",
  "sampleFoot": "يمكنك الاستماع إلى المحدد وحده أو حفظه للمراجعة.",
  "notesTitle": "معلومات قبل المذاكرة",
  "notes": [
    {
      "id": "translation",
      "text": "قد تكون بعض الترجمات أو الشروح غير مكتملة أو أولية؛ ارجع إلى المصدر عند الحاجة."
    },
    {
      "id": "voices",
      "text": "تختلف الأصوات المتصلة حسب الجهاز والمتصفح. يمكن تجهيز صوت عربي وصوت إنجليزي محليين مرة واحدة للاستماع دون اتصال على الأجهزة المتوافقة."
    },
    {
      "id": "content",
      "text": "تُحفظ التحديدات والتقدم على الجهاز نفسه. الملفات الممسوحة ضوئيًا تحتاج نصًا قابلًا للتحديد للقراءة والترجمة."
    }
  ]
};
export const DEFAULT_SITE_SETTINGS=Object.freeze({...LEGACY_SITE_SETTINGS,...CURRENT_ABOUT_GUIDE,
 // Short by default; the owner can show the other sections from the site settings.
 sectionOrder:['features','team','mission','steps','sample','notes'],hiddenSections:['mission','steps','sample','notes']});
// Retired About entries that copies saved in visitors' browsers may still hold.
const RETIRED_ITEMS=new Set(['explain','explanation','account']);
function upgradeAboutDefaults(raw){
 const next={...raw};
 for(const key of Object.keys(CURRENT_ABOUT_GUIDE)){
  if(JSON.stringify(next[key])===JSON.stringify(LEGACY_SITE_SETTINGS[key]))next[key]=CURRENT_ABOUT_GUIDE[key];
 }
 return next;
}
const MAX_STRING={siteName:80,shortName:30,tagline:160,heroLead:80,heroAccent:80,footerText:200,footerNote:200,
 aboutEyebrow:100,aboutTitle:160,aboutIntro:2000,heroVisualLabel:100,heroVisualLanguages:50,
 missionKicker:100,missionTitle:160,mission:2000,
 featuresKicker:100,featuresTitle:160,featuresIntro:600,
 stepsKicker:100,stepsTitle:160,stepsIntro:600,
 sampleTitle:160,sampleSubtitle:600,sampleEnglishLabel:100,sampleArabicLabel:100,
 sampleEnglish:1000,sampleArabic:1000,sampleFoot:600,
 notesKicker:100,notesTitle:160,
 teamKicker:100,teamTitle:160,teamIntro:600,teamEmpty:300};
const trim=(value,max)=>String(value??'').trim().slice(0,max);
const safeId=(id,fallback)=>/^[a-zA-Z0-9_-]{1,80}$/.test(String(id||''))?String(id):fallback;
// Only locally uploaded WebP thumbnails in the dedicated public team bucket are accepted.
export const validTeamAvatarPath=path=>typeof path==='string'&&/^team\/[a-f0-9-]{36}[.]webp$/i.test(path);

function normalizeItems(input,fallback,maximum,map){
 return (Array.isArray(input)?input:fallback).filter(x=>!RETIRED_ITEMS.has(x?.id)).slice(0,maximum).map(map);
}
export function socialHref(platform,value){
 const raw=trim(value,500);
 if(!raw)return '';
 if(platform==='email'){
  const mail=raw.toLowerCase().startsWith('mailto:')?raw.slice(7):raw;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)?'mailto:'+mail:'';
 }
 try{const url=new URL(raw);return url.protocol==='https:'&&url.hostname&&!url.username&&!url.password?url.href:''}
 catch{return ''}
}
export function normalizeSocials(socials){
 if(!Array.isArray(socials))return [];
 return socials.slice(0,24).map((s,i)=>{
  const platform=PLATFORM_IDS.has(s?.platform)?s.platform:'website';
  return {id:safeId(s?.id,'link-'+i),platform,url:trim(s?.url,500)};
 }).filter(s=>s.url&&socialHref(s.platform,s.url));
}
export function normalizeSiteSettings(raw){
 // Saved editorial content is authoritative; only missing values use defaults.
 const input=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 const output={...DEFAULT_SITE_SETTINGS};
 // Missing legacy value is enabled; only a true Boolean false disables the narrator.
 output.aboutNarrationEnabled=input.aboutNarrationEnabled!==false;
 for(const [key,length] of Object.entries(MAX_STRING))output[key]=trim(input[key]??output[key],length);
 output.highlights=normalizeItems(input.highlights,DEFAULT_SITE_SETTINGS.highlights,12,(a,i)=>({
  id:safeId(a?.id,'highlight-'+i),text:trim(a?.text,180),
 })).filter(x=>x.text);
 output.features=normalizeItems(input.features,DEFAULT_SITE_SETTINGS.features,20,(a,i)=>({
  id:safeId(a?.id,'feature-'+i),icon:FEATURE_IDS.has(a?.icon)?a.icon:'book',
  title:trim(a?.title,130),text:trim(a?.text,700),
 })).filter(x=>x.title);
 output.steps=normalizeItems(input.steps,DEFAULT_SITE_SETTINGS.steps,24,(a,i)=>({
  id:safeId(a?.id,'step-'+i),title:trim(a?.title,140),text:trim(a?.text,900),
 })).filter(x=>x.title);
 output.notes=normalizeItems(input.notes,DEFAULT_SITE_SETTINGS.notes,20,(a,i)=>({
  id:safeId(a?.id,'note-'+i),text:trim(a?.text,700),
 })).filter(x=>x.text);
 output.team=normalizeItems(input.team,DEFAULT_SITE_SETTINGS.team,25,(p,i)=>({
  id:safeId(p?.id,'member-'+i),name:trim(p?.name,100),role:trim(p?.role,120),
  bio:trim(p?.bio,500),avatarPath:validTeamAvatarPath(p?.avatarPath)?p.avatarPath:'',
  ...avatarFrameProperties(getAvatarFrame(p)),socials:normalizeSocials(p?.socials),
 })).filter(p=>p.name);
 output.sidebarMenu=normalizeSidebarMenu(input.sidebarMenu);
 output.publicPages=Array.isArray(input.publicPages)
  ? [...new Set(input.publicPages)].filter(id=>PUBLIC_PAGE_IDS.includes(id))
  : [...PUBLIC_PAGE_IDS];
 // A public landing destination must always be visible.
 if(!output.publicPages.some(id=>START_PAGE_IDS.includes(id)))output.publicPages.unshift('home');
 const chosen=START_PAGE_IDS.includes(input.homePage)?input.homePage:'home';
 output.homePage=output.publicPages.includes(chosen)?chosen
  : START_PAGE_IDS.find(id=>output.publicPages.includes(id))||'home';
 const order=Array.isArray(input.sectionOrder)?input.sectionOrder:[];
 output.sectionOrder=[...new Set([...order,...ABOUT_SECTION_IDS])].filter(id=>ABOUT_SECTION_IDS.includes(id));
 output.hiddenSections=[...new Set(Array.isArray(input.hiddenSections)?input.hiddenSections:DEFAULT_SITE_SETTINGS.hiddenSections)].filter(id=>ABOUT_SECTION_IDS.includes(id));
 // Deliberately never expose or persist a platform-wide social account collection.
 // Contacts belong only to members of the credited team.
 return output;
}
export async function loadSiteSettings(){
 const cached=async()=>{
  const snapshot=await readOfflineSnapshot('site-settings');
  if(!snapshot)throw Error('إعدادات المنصة غير محفوظة. افتحها متصلًا بالإنترنت مرة واحدة.');
  return normalizeSiteSettings(snapshot);
 };
 if(typeof navigator!=='undefined'&&false)return cached();
 const {localDb}=await import('./localDb.js');
 if(!localDb)return cached();
 try{
  const {data,error}=await localDb.from('site_settings').select('content').eq('id',1).maybeSingle();
  if(error)throw error;
  const content=data?.content||DEFAULT_SITE_SETTINGS;
  await saveOfflineSnapshot('site-settings',content).catch(()=>{});
  return normalizeSiteSettings(content);
 }catch(error){
  if(error instanceof TypeError||/failed to fetch|networkerror|network request|timeout|fetch failed/i.test(String(error?.message||'')))return cached();
  throw error;
 }
}
export async function isCurrentSiteOwner(){
 const {localDb}=await import('./localDb.js');
 if(!localDb)return false;
 const {data:{session}}=await localDb.auth.getSession();
 const uid=session?.user?.id;
 if(!uid)return false;
 const key='site-owner:'+uid;
 const cached=async()=>await readOfflineSnapshot(key)===true;
 if(false)return cached();
 try{
  const {data,error}=await localDb.rpc('is_site_owner');
  if(error)throw error;
  await saveOfflineSnapshot(key,data===true).catch(()=>{});
  return data===true;
 }catch(error){
  if(error instanceof TypeError||/failed to fetch|networkerror|timeout|fetch failed/i.test(String(error?.message||'')))return cached();
  throw error;
 }
}
export async function saveSiteSettings(raw){
 const {localDb}=await import('./localDb.js');
 if(!localDb)throw Error('الحفظ متاح بعد تهيئة قاعدة البيانات.');
 const {data:{session}}=await localDb.auth.getSession();
 const user=session?.user;
 if(!user)throw Error('يجب تسجيل الدخول بحساب موظف أولًا.');
 const pendingSettings=(await listOfflineEdits(user.id)).some(item=>item.entity==='site_settings');
 const desired=normalizeSiteSettings(raw);
 if(!desired.siteName||!desired.aboutTitle)throw Error('اسم المنصة وعنوان التعريف مطلوبان.');
 const owner=await isCurrentSiteOwner().catch(error=>{
  if(false)return false;
  throw error;
 });
 // The database guard remains authoritative for every offline replay.
 let content=desired;
 if(!owner){
  const {loadSiteEditPermissions}=await import('./siteEditPermissions.js');
  const permissions=await loadSiteEditPermissions();
  const allowed=new Set([
   ...(permissions.allow_admin_identity?SITE_IDENTITY_FIELDS:[]),
   ...(permissions.allow_admin_team?SITE_TEAM_FIELDS:[])
  ]);
  let rawStored;
  if(false||pendingSettings)rawStored=await readOfflineSnapshot('site-settings');
  else{
   const {data:row,error:readError}=await localDb.from('site_settings')
    .select('content').eq('id',1).single();
   if(readError||!row)throw Error('تعذّر التحقق من صلاحيات المطور؛ لم تُحفظ التعديلات.');
   rawStored=row.content;
  }
  if(!rawStored)throw Error('افتح إعدادات المنصة متصلًا مرة واحدة قبل تعديلها دون إنترنت.');
  content={...rawStored};
  for(const [key,value] of Object.entries(desired)){
   if(!OWNER_FIELDS.has(key)||allowed.has(key))content[key]=value;
  }
 }
 const old=await readOfflineSnapshot('site-settings');
 const queue=async()=>{
  if(!old)throw Error('لا توجد نسخة محفوظة من إعدادات المنصة؛ يلزم فتحها مرة متصلًا قبل التعديل.');
  const patch=Object.fromEntries(Object.entries(content).filter(([key,value])=>
   JSON.stringify(old[key]??null)!==JSON.stringify(value??null)));
  if(Object.keys(patch).length){
   await queueOfflineEdit({userId:user.id,entity:'site_settings',recordId:'1',patch,base:old});
   await saveOfflineSnapshot('site-settings',{...old,...patch});
  }
  return {...normalizeSiteSettings({...old,...patch}),__offline_queued:true};
 };
 if(false||pendingSettings)return queue();
 const payload={content,updated_by:user.id,updated_at:new Date().toISOString()};
 try{
  const result=owner
   ? await localDb.from('site_settings').upsert({id:1,...payload},{onConflict:'id'}).select('content').single()
   : await localDb.from('site_settings').update(payload).eq('id',1).select('content').single();
  if(result.error)throw result.error;
  await saveOfflineSnapshot('site-settings',result.data?.content).catch(()=>{});
  return normalizeSiteSettings(result.data?.content);
 }catch(error){
  if(error instanceof TypeError||/failed to fetch|networkerror|network request|timeout|fetch failed/i.test(String(error?.message||'')))return queue();
  throw error;
 }
}
