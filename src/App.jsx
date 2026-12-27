import TextMarkPanel from './components/TextMarkPanel.jsx';
import HsaLoader from './components/HsaLoader.jsx';
import OriginalDocumentReader from './components/OriginalDocumentReader.jsx';
import AcademicReviewCenter from './components/AcademicReviewCenter.jsx';
import {documentAccess,publishStudyDocument} from './lib/studyDocuments.js';
import IncidentCenter from './components/IncidentCenter.jsx';
import {useNotice,notifyUser} from './lib/notifications.js';
import {setIncidentContext,recordIncident} from './lib/incidents.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, BookOpen, BookText, Check, CheckCircle2, ChevronLeft, ChevronRight,
  CirclePlay, Cloud, FileAudio, FileText, FolderOpen, Headphones, Info, Languages,
  LayoutDashboard, LogOut, Menu, Moon, Pause, Pencil, Plus, Search, Library, List, Play,
  Settings2, ShieldCheck, SkipBack, SkipForward, Sparkles, Square, Sun, Upload,
  Volume2, X, AlertTriangle, LockKeyhole, Trash2, UserRound, SlidersHorizontal, ArrowRight, Eye, EyeOff
} from 'lucide-react';
import { configured, localDb } from './lib/localDb.js';
import { extractText, splitIntoSections, detectChapters, extractPdfStudy, supportedImportType } from './lib/import.js';
import { speechParts, speakAdaptiveParts as speakParts, compatibleVoiceGroups, readPreparedVoiceFlags, PREPARED_VOICE_EVENT, VOICE_FALLBACK_EVENT, stopSpeech, pauseSpeech, resumeSpeech, sourceLanguage, getAvailableVoices, retryOnlineVoices, voiceTestText, unlockSpeechAudio, ONLINE_VOICE_UNAVAILABLE_EVENT } from './lib/speech.js';
import LocalStudyPage from './components/LocalStudyPage.jsx';
import {HardDrive as HardDriveIcon,ClipboardList} from 'lucide-react';
import QuizStudio from './components/QuizStudio.jsx';
import {allCategories,collectAllMarks,loadMarkCategories} from './lib/markCategories.js';
import {studySections} from './lib/studySections.js';
import {countAr} from './lib/countAr.js';
import * as api from './lib/api.js';
import { lockVoiceCatalog, FIXED_VOICE_CATALOG_KEY } from './lib/systemVoices.js';
import { lessonPlaybackPlan } from './lib/lessonPlayback.js';
import { synchronizedSectionUpdate } from './lib/explanationSync.js';
import AccountManager from './components/AccountManager.jsx';
import {listAccountsWithCache} from './lib/accounts.js';
import {loadSiteEditPermissions} from './lib/siteEditPermissions.js';
import AccountAvatar from './components/AccountAvatar.jsx';
import MyAccountSettings from './components/MyAccountSettings.jsx';
import StudyAudioPanel from './components/StudyAudioPanel.jsx';
import ReaderAdvancedSearch from './components/ReaderAdvancedSearch.jsx';
import OfflineSyncCenter from './components/OfflineSyncCenter.jsx';
import {saveOrQueueEdit,isOfflineNetworkError} from './lib/offlineSync.js';
import {queueOfflineEdit,clearStaffSnapshots,readOfflineSnapshot,saveOfflineSnapshot,removeOfflineSnapshot,listOfflineEdits} from './lib/offlineStore.js';
import AboutPage from './components/AboutPage.jsx';
import SiteSettingsPage from './components/SiteSettingsPage.jsx';
import SidebarNav from './components/SidebarNav.jsx';
import StudyHome from './components/StudyHome.jsx';
import FeedbackAdmin,{PublicFeedback,FeedbackSyncNotice} from './components/SiteFeedback.jsx';
import {loadPublicFeedbackForm,rememberPublicFeedbackForm,syncFeedbackQueue} from './lib/feedbackOffline.js';
import {SubjectLibrary,ChapterLibrary} from './components/LibraryManagement.jsx';
import {librarySelectionCount,selectedLibraryIds} from './lib/libraryManagement.js';
import {subjectCurriculum,curriculumStats,splitBilingualDescription,joinBilingualDescription,isLegacyExtractiveDescription} from './lib/subjectDescription.js';
import {readDeviceProgress,writeDeviceProgress} from './lib/deviceProgress.js';
import {DEFAULT_SITE_SETTINGS,loadSiteSettings,isCurrentSiteOwner} from './lib/siteSettings.js';
import {getMyProfile,normalizeUsername,usernameLoginEmail} from './lib/accounts.js';
import {teamAvatarPublicUrl} from './lib/teamAvatars.js';

const emptyData = () => ({ subjects: [], lessons: [], sections: [], progress: [] });
const sample = {
  subjects: [{ id: 'demo-subject', title: 'مادة تجريبية', description: 'مقدمة توضيحية عن طريقة الدراسة' }],
  lessons: [{ id: 'demo-lesson', subject_id: 'demo-subject', title: 'Introduction to Biology', position: 0 }],
  sections: [
    { id:'demo-1',lesson_id:'demo-lesson',position:0,
      content_en:'Biology is the scientific study of living organisms. It explores how organisms grow, reproduce, interact with their environment, and maintain life.',
      content_ar:'علم الأحياء هو الدراسة العلمية للكائنات الحية. ويبحث في كيفية نمو الكائنات وتكاثرها وتفاعلها مع بيئتها والمحافظة على الحياة.',
      explanation_mixed:'Biology هو علم الأحياء، أي دراسة living organisms أو الكائنات الحية. ويركّز على النمو والتكاثر والتفاعل مع البيئة.',
      explanation_ar:'يركّز هذا التعريف على أن علم الأحياء يستخدم منهجًا علميًا لدراسة الكائنات الحية ووظائفها.',
      explanation_en:'Biology investigates living things by examining growth, reproduction and interactions with the environment.',
    },
    { id:'demo-2',lesson_id:'demo-lesson',position:1,
      content_en:'A cell is the basic structural and functional unit of life. Some organisms consist of one cell, while others contain many cells working together.',
      content_ar:'الخلية هي الوحدة الأساسية للتركيب والوظيفة في الكائنات الحية. تتكون بعض الكائنات من خلية واحدة، بينما تتكون كائنات أخرى من خلايا عديدة تعمل معًا.',
      explanation_mixed:'A cell تعني الخلية، وهي أصغر وحدة أساسية للتركيب والوظيفة في الكائن الحي.',
      explanation_ar:'الخلية أساس بناء الكائنات الحية، وقد يعمل كائن بخلية واحدة أو بعدد كبير من الخلايا المتعاونة.',
      explanation_en:'The cell is the smallest fundamental structural and functional component of living organisms.',
    },
  ],
  progress: [],
};
const tracks = [
  { id: 'mixed', label:'الإنجليزية ثم العربية', hint:'الفقرة بالإنجليزية، ثم ترجمتها، وبعدها الفقرة التالية' },
  { id: 'en', label:'الإنجليزية فقط', hint:'الاستماع إلى النص الإنجليزي' },
  { id: 'ar', label:'العربية فقط', hint:'الاستماع إلى النص العربي' },
];
const shortError = e => e?.message || 'حدث خطأ غير متوقع.';
const parentTitle = (d,id) => d.subjects.find(x=>x.id===id)?.title || 'المكتبة';
const makeId = () => crypto.randomUUID();

function AuthScreen({onBack,site}){
  const [username,setUsername]=useState('');
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [showPassword,setShowPassword]=useState(false);
  const [message,setMessage]=useState('');
  useNotice(message,'error');
  const submit=async e=>{
    e.preventDefault();setBusy(true);setMessage('');
    try{
      const email=usernameLoginEmail(normalizeUsername(username));
      const {data,error}=await localDb.auth.signInWithPassword({email,password});
      if(error)throw Error('اسم المستخدم أو كلمة المرور غير صحيح.');
      const staffRole=await api.loadMyRole(data?.user?.id);
      if(!['admin','teacher'].includes(staffRole)){
       await localDb.auth.signOut();
       throw Error('الدخول مخصّص للمشرفين وأعضاء هيئة التدريس فقط.');
      }
      setPassword('');notifyUser('تم تسجيل الدخول بنجاح.','success');onBack();
    }catch(error){setMessage(error?.message||'تعذّر تسجيل الدخول.')}
    finally{setBusy(false)}
  };
  return <div className="staff-auth-shell">
   <div className="staff-auth-card">
    <button type="button" className="staff-auth-back" onClick={onBack}><ArrowRight size={17}/> العودة للمذاكرة</button>
    <img src="/hsa-logo.svg" className="staff-auth-logo brand-logo-auth" alt="شعار HSA 4 Study"/>
    <h1>دخول المشرفين وهيئة التدريس</h1>
    <p>هذه الصفحة لإدارة المحتوى فقط.</p>
    <form className="form-stack" onSubmit={submit}>
     <label>اسم المستخدم<input type="text" required minLength={3} maxLength={24}
      autoComplete="username" dir="ltr" placeholder="اسم المستخدم"
      value={username} onChange={e=>setUsername(e.target.value)}/></label>
     <label>كلمة المرور<div className="staff-password-input">
      <input type={showPassword?'text':'password'} required autoComplete="current-password"
       dir="ltr" value={password} onChange={e=>setPassword(e.target.value)}
       placeholder="كلمة المرور"/>
      <button type="button" onClick={()=>setShowPassword(x=>!x)}
       aria-label={showPassword?'إخفاء كلمة المرور':'إظهار كلمة المرور'}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button>
     </div></label>

     <button className="primary-btn wide" disabled={busy}>{busy&&<HsaLoader size={17}/>} دخول</button>
    </form>
   </div>
  </div>;
}

function Modal({ title, subtitle, children, onClose, wide=false }) {
  return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div className={'modal '+(wide?'modal-wide':'')} role="dialog" aria-modal="true" aria-label={title}>
      <header className="modal-header"><div><h2>{title}</h2>{subtitle&&<p className="subtle">{subtitle}</p>}</div><button className="icon-btn" onClick={onClose} aria-label="إغلاق"><X size={20}/></button></header>
      {children}
    </div>
  </div>;
}

export default function App() {
  const [session,setSession] = useState(null);
  const [role,setRole] = useState('user');
  const [ownerAccess,setOwnerAccess] = useState(false);
  const [profile,setProfile] = useState(null);
  const [demo,setDemo] = useState(!configured);
  const [staffLogin,setStaffLogin] = useState(false);
  const [booting,setBooting] = useState(configured);
  const [library,setLibrary] = useState(configured ? emptyData() : structuredClone(sample));
  const [subjectId,setSubjectId] = useState(configured ? null : 'demo-subject');
  const [lessonId,setLessonId] = useState(configured ? null : 'demo-lesson');
  const [screen,setScreen] = useState('home');
  const [siteSettings,setSiteSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [siteSettingsError,setSiteSettingsError] = useState('');
  const [drawer,setDrawer] = useState(false);
  const [storageOpen,setStorageOpen] = useState(false);
  const [textPanel,setTextPanel] = useState('');
  const [search,setSearch] = useState('');
  const [theme,setTheme] = useState(() => localStorage.getItem('kaada-study-theme') || 'light');
  const [mode,setMode] = useState('both');
  const [track,setTrack] = useState('mixed');
  const [purpose,setPurpose] = useState('read');
  const [explainMode,setExplainMode] = useState('ar');
  const [speed,setSpeed] = useState(1);
  const [continueListening,setContinueListening] = useState(()=>localStorage.getItem('kaada-continue-listening')!=='false');
  const [speakingLanguage,setSpeakingLanguage] = useState('');
  const [previewingVoice,setPreviewingVoice] = useState('');
  const [listeningVolume,setListeningVolume] = useState(()=>{const saved=Number(localStorage.getItem('kaada-listening-volume'));return saved>=0.2&&saved<=1?saved:1});
  const [recordingUrl,setRecordingUrl] = useState('');
  const [installedVoices,setInstalledVoices] = useState([]);
  const [preparedVoices,setPreparedVoices]=useState(readPreparedVoiceFlags);
  useEffect(()=>{const update=()=>setPreparedVoices(readPreparedVoiceFlags());window.addEventListener(PREPARED_VOICE_EVENT,update);return()=>window.removeEventListener(PREPARED_VOICE_EVENT,update)},[]);
  const [voiceAssignments,setVoiceAssignments] = useState(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(FIXED_VOICE_CATALOG_KEY)||'{}');
      return saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};
    }catch{return {}}
  });
  // Retire old neural model IDs; only the two explicit compatibility choices
  // and genuine browser voices are accepted by the current catalogue.
  const [selectedArVoice,setSelectedArVoice] = useState(()=>{
    const saved=localStorage.getItem('kaada-device-ar')||'';
    return saved;
  });
  const [selectedEnVoice,setSelectedEnVoice] = useState(()=>{
    const saved=localStorage.getItem('kaada-device-en')||'';
    return saved;
  });
  const [sectionIndex,setSectionIndex] = useState(0);
  const [dialog,setDialog] = useState('');
  const [subjectTitle,setSubjectTitle] = useState('');
  const [subjectDescription,setSubjectDescription] = useState('');
  const [descriptionAr,setDescriptionAr]=useState(''),[descriptionEn,setDescriptionEn]=useState('');
  const [subjectDescriptionAuto,setSubjectDescriptionAuto]=useState(null);
  const [descriptionBusy,setDescriptionBusy]=useState(false);
  const [subjectSettingsTab,setSubjectSettingsTab]=useState('general');
  const [libraryDelete,setLibraryDelete]=useState(null);const libraryDeleteLock=useRef(false);
  const [editingSubjectId,setEditingSubjectId] = useState(null);
  const [editingLessonTitle,setEditingLessonTitle] = useState('');
  const [importWarnings,setImportWarnings] = useState([]);
  const [aiReadiness,setAiReadiness] = useState({checked:false,ready:false,message:''});
  const [autoProgress,setAutoProgress] = useState(null);
  const [bulkReplaceTranslation,setBulkReplaceTranslation] = useState(false);
  const [bulkIncludeExplanations,setBulkIncludeExplanations] = useState(false);
  const [translationApproved,setTranslationApproved] = useState(false);
  const [translationWarnings,setTranslationWarnings] = useState([]);
  const [draft,setDraft] = useState(null);
  const [editDraft,setEditDraft] = useState({});
  const [generatedDraft,setGeneratedDraft] = useState(false);
  const [consent,setConsent] = useState(false);
  const [studyLevel,setStudyLevel] = useState('intermediate');
  const [saving,setSaving] = useState(false);
  const [processing,setProcessing] = useState(false);
  const [playing,setPlaying] = useState(false);
  const [paused,setPaused] = useState(false);
  const [error,setError] = useState('');
  const [notification,setNotification] = useState('');
  useNotice(error,'error');useNotice(localDb.seedError,'warning');useNotice(notification,'success');useNotice(siteSettingsError,'error');
  useNotice(translationWarnings.length?'راجع الأرقام والرموز والمصطلحات قبل اعتماد الترجمة.':'','warning');
  const cancelSpeech = useRef(null);
  const playbackRunRef=useRef(0);
  const recordingRef=useRef(null);
  const generationJobRef=useRef(0);
  const manuallyEditedRef=useRef(new Set());

  useEffect(()=>{
    localStorage.setItem('kaada-device-ar',selectedArVoice);
    localStorage.setItem('kaada-device-en',selectedEnVoice);
    localStorage.setItem('kaada-continue-listening',String(continueListening));
    localStorage.setItem('kaada-listening-volume',String(listeningVolume));
  },[selectedArVoice,selectedEnVoice,continueListening,listeningVolume]);
  useEffect(()=>{
    // Never expose localService=true or unknown voices from this browser.
    if(!('speechSynthesis' in window))return;
    const update=()=>setInstalledVoices(getAvailableVoices());
    update();
    window.speechSynthesis.addEventListener?.('voiceschanged',update);
    window.addEventListener(ONLINE_VOICE_UNAVAILABLE_EVENT,update);
    window.addEventListener('online',update);
    return()=>{
      window.speechSynthesis.removeEventListener?.('voiceschanged',update);
      window.removeEventListener(ONLINE_VOICE_UNAVAILABLE_EVENT,update);
      window.removeEventListener('online',update);
    };
  },[]);

  useEffect(()=>{
    document.documentElement.dataset.theme=theme;
    localStorage.setItem('kaada-study-theme',theme);
  },[theme]);

  useEffect(()=>{
    if(!configured) return;
    let mounted=true;
    // Never leave public study pages behind an indefinite Supabase auth lock.
    // If the network or browser storage is unavailable, visitors still reach
    // the library safely; staff permissions remain ungranted until verified.
    const bootstrapTimeout=setTimeout(()=>{
      if(mounted)setBooting(false);
    },5000);
    if(false)setBooting(false);
    localDb.auth.getSession().then(async({data})=>{
      if(!mounted)return;
      if(false){
       setSession(data?.session?.user||null);
       setBooting(false);
       return;
      }
      try{
       const result=await localDb.auth.getUser();
       const safeUser=result.error&&isOfflineNetworkError(result.error)
        ?data?.session?.user:null;
       if(mounted){setSession(safeUser||result.data?.user||null);setBooting(false)}
      }catch{
       if(mounted){setSession(data?.session?.user||null);setBooting(false)}
      }
    }).catch(()=>{if(mounted)setBooting(false)});
    const {data:{subscription}}=localDb.auth.onAuthStateChange((_event,current)=>{
      if(!mounted)return;
      if(current?.user){setSession(current.user);setDemo(false)}
      else setSession(null);
    });
    return ()=>{mounted=false;clearTimeout(bootstrapTimeout);subscription.unsubscribe()};
  },[]);

  const isAdmin=Boolean(session)&&role==='admin'&&!demo;
  const isTeacher=Boolean(session)&&role==='teacher'&&!demo;
  const isStaff=isAdmin||isTeacher;
  useEffect(()=>{setIncidentContext(isAdmin,screen,rows=>localDb.from('platform_incidents').insert(rows));},[isAdmin,screen]);
  useEffect(()=>{if(!isAdmin&&screen==='incidents')setScreen('home')},[isAdmin,screen]);
  useEffect(()=>{const offline=()=>notifyUser('انقطع الاتصال بالإنترنت.','warning');const online=()=>notifyUser('عاد الاتصال بالإنترنت.','success');window.addEventListener('offline',offline);window.addEventListener('online',online);return()=>{window.removeEventListener('offline',offline);window.removeEventListener('online',online)}},[]);
  const canReview=isStaff;
  const isSiteOwner=isAdmin&&ownerAccess;
  const publicPages=siteSettings.publicPages;
  const [feedbackForm,setFeedbackForm]=useState(null);
  useEffect(()=>{if(!localDb)return;let alive=true;const load=()=>{void loadPublicFeedbackForm().then(f=>{if(alive)setFeedbackForm(f)}).catch(()=>{if(alive)setFeedbackForm(null)});void syncFeedbackQueue().catch(()=>{});};load();const timer=setInterval(load,45000);window.addEventListener('focus',load);window.addEventListener('online',load);return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',load);window.removeEventListener('online',load)}},[session?.id,isAdmin]);
  const feedbackChanged=f=>{setFeedbackForm(f?.published?f:null);void rememberPublicFeedbackForm(f);};
  const feedbackVisible=Boolean(feedbackForm?.published);
  const publicAllowed=page=>page==='feedback'?feedbackVisible:page==='feedback-admin'?isAdmin:isStaff||publicPages.includes(page);
  useEffect(()=>{if(screen==='feedback-admin'&&!isAdmin)setScreen(siteSettings.homePage);},[screen,isAdmin,siteSettings.homePage]);
  useEffect(()=>{
    // Direct navigation and stale saved state must never expose hidden staff screens to visitors.
    if(isStaff)return;
    if(['site-settings','accounts','my-account'].includes(screen)||
       (['home','reader','about'].includes(screen)&&!publicPages.includes(screen))){
      setScreen(siteSettings.homePage);
    }
  },[screen,isStaff,publicPages,siteSettings.homePage]);
  useEffect(()=>{
    if(!session?.id||demo){setRole('user');return;}
    let active=true;
    const refreshRole=()=>api.loadMyRole(session.id).then(next=>{if(active){setRole(next);if(next!=='admin'){void removeOfflineSnapshot('feedback:staff:'+session.id).catch(()=>{});void removeOfflineSnapshot('feedback:staff-draft:'+session.id).catch(()=>{});}if(!['admin','teacher'].includes(next))void localDb.auth.signOut();}}).catch(e=>{if(active)setError(shortError(e))});
    void refreshRole();window.addEventListener('online',refreshRole);
    return()=>{active=false;window.removeEventListener('online',refreshRole)};
  },[session?.id,demo]);
  useEffect(()=>{
    if(!session?.id||!isAdmin){setOwnerAccess(false);return;}
    let active=true;
    setOwnerAccess(false);
    isCurrentSiteOwner().then(value=>{if(active)setOwnerAccess(value)})
      .catch(()=>{if(active)setOwnerAccess(false)});
    return ()=>{active=false};
  },[session?.id,isAdmin]);
  useEffect(()=>{
    if(!session?.id||demo){setProfile(null);return;}
    let active=true;
    getMyProfile(session.id).then(next=>{
     if(active){setProfile(next);void saveOfflineSnapshot('profile:'+session.id,next).catch(()=>{})}
    }).catch(async e=>{
     const cached=await readOfflineSnapshot('profile:'+session.id).catch(()=>null);
     if(active&&cached)setProfile(cached);
     else if(active&&true)setError(shortError(e));
    });
    return()=>{active=false};
  },[session?.id,demo]);

  const refresh = async()=>{
    if(demo||!configured)return;
    const next = await api.loadLibrary({includePrivate:isStaff,userId:session?.id});
    next.progress=readDeviceProgress();
    setLibrary(next);
    setSubjectId(current=>next.subjects.some(s=>s.id===current)?current:next.subjects[0]?.id||null);
    setLessonId(current=>next.lessons.some(l=>l.id===current)?current:next.lessons[0]?.id||null);
    return next;
  };
  useEffect(()=>{if(!demo&&configured)refresh().catch(e=>setError(shortError(e)))},[session?.id,demo,isStaff]);
  useEffect(()=>{
   // Warm every authorised, actively displayed dataset while online. An
   // administrator should not have to visit each screen before disconnecting.
   if(!isStaff||!session?.id||demo||false)return;
   const tasks=[
    getMyProfile(session.id),
    loadSiteEditPermissions(),
   ];
   if(isAdmin)tasks.push(listAccountsWithCache(session.id));
   void Promise.allSettled(tasks);
  },[session?.id,isStaff,isAdmin,demo]);
  useEffect(()=>{
    if(demo||!configured)return undefined;
    let active=true;
    const reconnect=async()=>{
      if(!active)return;
      try{
       await refresh();
       const pending=await listOfflineEdits(session?.id);
       if(!pending.some(item=>item.entity==='site_settings')){
        const saved=await loadSiteSettings();
        if(active)setSiteSettings(saved);
       }
      }catch(error){
       if(active)setError('تعذّر تحديث المكتبة بعد عودة الإنترنت: '+shortError(error));
      }
    };
    window.addEventListener('online',reconnect);
    return()=>{active=false;window.removeEventListener('online',reconnect)};
  },[session?.id,isStaff,demo]);

  useEffect(()=>{ if(notification){const timer=setTimeout(()=>setNotification(''),4700);return()=>clearTimeout(timer)} },[notification]);
  useEffect(()=>{ if(error){const timer=setTimeout(()=>setError(''),7500);return()=>clearTimeout(timer)} },[error]);

  useEffect(()=>{document.title=siteSettings.siteName+' — المنصة التعليمية'},[siteSettings.siteName]);
  useEffect(()=>{
    if(false||!('caches' in window))return;
    let cancelled=false;
    const prefetch=async()=>{
      try{
        const cache=await caches.open('hsa-public-images-v1');
        for(const person of siteSettings.team||[]){
          if(cancelled)return;
          const url=teamAvatarPublicUrl(person.avatarPath);
          if(!url||await cache.match(url))continue;
          const response=await fetch(url,{mode:'cors'});
          if(response.ok)await cache.put(url,response).catch(()=>{});
        }
      }catch{/* Image cache is optional; educational text remains the priority. */}
    };
    void prefetch();
    return()=>{cancelled=true};
  },[siteSettings.team]);

  useEffect(()=>{
    const onSearchKey=event=>{
      if(!(event.ctrlKey||event.metaKey)||event.altKey||event.shiftKey||event.key.toLowerCase()!=='f'||event.isComposing)return;
      if(staffLogin||document.querySelector('.team-image-lightbox-backdrop')||(dialog&&dialog!=='global-search'))return;
      event.preventDefault();
      if(dialog==='global-search'){
       document.querySelector('.global-search-modal-body input[aria-label="ابحث في محتوى الدروس"]')?.focus();
       return;
      }
      if(screen==='site-settings'&&isAdmin){
       const input=document.querySelector('input[aria-label="بحث سريع في إعدادات الموقع"]');
       if(input){input.scrollIntoView({behavior:'smooth',block:'center'});input.focus();input.select();return;}
      }
      setDialog('global-search');
    };
    document.addEventListener('keydown',onSearchKey);
    return()=>document.removeEventListener('keydown',onSearchKey);
  },[screen,dialog,staffLogin,isAdmin]);
  useEffect(()=>{
    if(dialog!=='global-search')return undefined;
    const onEscape=e=>{if(e.key==='Escape'){e.preventDefault();setDialog('')}};
    document.addEventListener('keydown',onEscape);
    return()=>document.removeEventListener('keydown',onEscape);
  },[dialog]);
  useEffect(()=>{
    let alive=true;
    loadSiteSettings().then(settings=>{if(alive){setSiteSettings(settings);setSiteSettingsError('');setScreen(current=>current==='home'?settings.homePage:current)}})
      .catch(error=>{if(alive)setSiteSettingsError(
       false?'إعدادات المنصة غير محفوظة على هذا الجهاز بعد؛ اتصل بالإنترنت لتحميلها.':
       'تعذّر تحميل الإعدادات: '+shortError(error)
      )});
    return()=>{alive=false};
  },[session?.id]);

  const subjects = library.subjects.filter(s=>!search||[s.title,s.description].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const [visibilityBusy,setVisibilityBusy]=useState(null);
  const lessons = library.lessons.filter(l=>l.subject_id===subjectId).sort((a,b)=>(a.position??0)-(b.position??0)||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id)));
  const changeVisibility=async lesson=>{if(!isAdmin||visibilityBusy)return;const next=!lesson.is_published;setVisibilityBusy(lesson.id);setError('');try{if(next){const access=await documentAccess(lesson,session.id);if(access.path&&!access.published)await publishStudyDocument(lesson,true,access.path);}await api.setLessonVisibility(lesson.id,next);setLibrary(prev=>({...prev,lessons:prev.lessons.map(l=>l.id===lesson.id?{...l,is_published:next}:l)}));await refresh();notify(next?'نُشر المنهج.':'أُخفي المنهج.');}catch(e){setError(shortError(e));}finally{setVisibilityBusy(null);}};
  const activeLesson = library.lessons.find(x=>x.id===lessonId);
  const [documentMode,setDocumentMode]=useState('original');
  const lessonSections = useMemo(()=>library.sections.filter(s=>s.lesson_id===lessonId).sort((a,b)=>a.position-b.position),[library.sections,lessonId]);
  const activeSections = useMemo(()=>studySections(lessonSections),[lessonSections]);
  const [quizOpen,setQuizOpen]=useState(false);
  const [textView,setTextView]=useState('both');
  useEffect(()=>{
    if((!['import','generate-lesson','generate'].includes(dialog)&&screen!=='reader')||demo||!isAdmin)return;
    let active=true;
    setAiReadiness({checked:false,ready:false,message:'جارٍ فحص خدمة الشرح الذكي...'});
    api.getGeneratorStatus().then(status=>{
      if(active)setAiReadiness({checked:true,...status});
    }).catch(()=>{if(active)setAiReadiness({checked:true,ready:false,message:'تعذر التحقق من خدمة الشرح.'})});
    return()=>{active=false};
  },[dialog,demo,screen]);

  const importPreview=useMemo(()=>{
    if(draft?.pdfStudy)return [{title:draft.title||'منهج',sections:draft.pdfStudy.sections.map(s=>s.text),pageNumbers:draft.pdfStudy.sections.map(s=>s.page)}];
    if(!draft?.text?.trim())return draft?.file&&/\.pdf$/i.test(draft.file.name)?[{title:draft.title||'مستند',sections:[]}]:[];
    return draft.autoChapters?detectChapters(draft.text,draft.title):[{title:draft.title||'درس',sections:splitIntoSections(draft.text)}];
  },[draft?.text,draft?.title,draft?.autoChapters,draft?.file,draft?.pdfStudy]);
  const current = activeSections[sectionIndex];
  const lessonStats=useMemo(()=>curriculumStats(lessonSections),[lessonSections]);
  const editingSubjectStats=useMemo(()=>{const c=subjectCurriculum(library,editingSubjectId);return {...curriculumStats(c.sections),lessons:c.chapters.length};},[library,editingSubjectId]);
  const importHasContent=Boolean(draft?.text?.trim().length>=100);
  const importSubject=library.subjects.find(s=>s.id===draft?.subject_id);
  const shouldUpdateDescription=subjectDescriptionAuto??(!importSubject?.description?.trim()||isLegacyExtractiveDescription(importSubject.description));
  const originalLanguage = sourceLanguage(current?.content_en || '');
  const currentRecordedPath=purpose==='explain'&&!demo&&session?current?.[{mixed:'audio_mixed_path',en:'audio_en_path',ar:'audio_ar_path'}[track]]:null;
  useEffect(()=>{
    recordingRef.current?.pause();
    setRecordingUrl(previous=>{
      if(previous?.startsWith?.('blob:'))URL.revokeObjectURL(previous);
      return '';
    });
  },[current?.id,track,purpose]);
  const speechContent = speechParts(current, track, purpose);

  const pairedExplanationReady=Boolean(current?.explanation_en?.trim()&&current?.explanation_ar?.trim());
  const explanationText = explainMode==='ar' ? current?.explanation_ar
    : explainMode==='en' ? current?.explanation_en
    : pairedExplanationReady ? current?.explanation_en+'\n'+current?.explanation_ar : '';
  // If the visitor's chosen starting page is the reader, open the first available lesson.
  useEffect(()=>{
    if(screen==='reader'&&!activeLesson&&library.lessons.length)setLessonId(library.lessons[0].id);
  },[screen,activeLesson,library.lessons]);
  const percentage = activeSections.length ? Math.round(((sectionIndex+1)/activeSections.length)*100) : 0;
  const notify = s=>{notifyUser(s,'success')};
  const stop = () => {
    playbackRunRef.current+=1;
    cancelSpeech.current?.(); cancelSpeech.current=null;stopSpeech();
    if(recordingRef.current){recordingRef.current.pause();recordingRef.current.currentTime=0;}
    setPlaying(false);setPaused(false);setSpeakingLanguage('');setPreviewingVoice('');
  };
  useEffect(()=>()=>{stopSpeech()},[]);
  useEffect(()=>{
    if(screen!=='reader')stop();
  },[screen]);

  const saveLocation=(lesson,section,lang=track,r=speed)=>{
    if(!lesson||!section||demo)return;
    const progress=writeDeviceProgress(lesson,section,lang,r);
    setLibrary(prev=>({...prev,progress}));
  };
  const openLesson = (id, targetSectionId=null) => {
    setDocumentMode(targetSectionId?'sections':'original');
    stop();
    const item=library.lessons.find(l=>l.id===id);
    const p=library.progress.find(p=>p.lesson_id===id);
    const list=studySections(library.sections.filter(s=>s.lesson_id===id).sort((a,b)=>a.position-b.position));
    setLessonId(id);setSubjectId(item?.subject_id||subjectId);
    // A search hit overrides device resume and opens its exact matching paragraph.
    const targetIndex=targetSectionId?list.findIndex(section=>section.id===targetSectionId):-1;
    const resumeIndex=targetIndex>=0?targetIndex:Math.max(0,list.findIndex(s=>s.id===p?.section_id));
    setSectionIndex(resumeIndex);
    const resumed=list[resumeIndex];
    const preferred=p?.audio_track||'mixed';
    setTrack(targetSectionId?(speechParts(resumed,'mixed','read').length?'mixed':sourceLanguage(resumed?.content_en)==='ar'?'ar':'en'):(speechParts(resumed,preferred,'read').length?preferred:(sourceLanguage(resumed?.content_en)==='ar'?'ar':'en')));
    setPurpose('read');
    setSpeed(Number(p?.speed||1));
    // Opening the lesson counts as starting it, even before navigating to another paragraph.
    if(resumed?.id&&!demo){
      const progress=writeDeviceProgress(id,resumed.id,preferred,Number(p?.speed||1));
      setLibrary(prev=>({...prev,progress}));
    }
    setScreen('reader');setDrawer(false);
  };
  const changeSection = i => {
    if(i<0||i>=activeSections.length)return;
    stop();setSectionIndex(i);saveLocation(lessonId,activeSections[i]?.id);
  };
  // Browser/provider voice identities are device-specific. We display the genuine
  // remote voice name instead of inventing fixed Saudi aliases or 12 available voices.
  const lockedVoices=useMemo(()=>lockVoiceCatalog(installedVoices,voiceAssignments),[installedVoices,voiceAssignments]);
  const arVoiceGroups=compatibleVoiceGroups(null,'ar',preparedVoices);
  const enVoiceGroups=compatibleVoiceGroups(null,'en',preparedVoices);
  useEffect(()=>{const handler=e=>notifyUser(e.detail?.method==='independent'?'يُستخدم الصوت المستقل.':'تم استخدام صوت متوافق مع جهازك.','info');window.addEventListener(VOICE_FALLBACK_EVENT,handler);return()=>window.removeEventListener(VOICE_FALLBACK_EVENT,handler)},[]);
  useEffect(()=>{
    if(JSON.stringify(lockedVoices.assignments)!==JSON.stringify(voiceAssignments)){
      setVoiceAssignments(lockedVoices.assignments);
    }
  },[lockedVoices,voiceAssignments]);
  useEffect(()=>{
    try{localStorage.setItem(FIXED_VOICE_CATALOG_KEY,JSON.stringify(voiceAssignments))}catch{/* Private browser storage disabled */}
  },[voiceAssignments]);
  const listedVoices=groups=>[...groups.female,...groups.male,...groups.other].filter(Boolean);
  const arChoices=listedVoices(arVoiceGroups);
  const enChoices=listedVoices(enVoiceGroups);
  // The six curated slots remain genuine browser voices. Compatibility
  // choices are separate; no unavailable named speaker is impersonated.
  const effectiveArVoice=arChoices.find(v=>v.id===selectedArVoice)?.id||arChoices.find(v=>v.gender==='male')?.id||'';
  const effectiveEnVoice=enChoices.find(v=>v.id===selectedEnVoice)?.id||enChoices.find(v=>v.gender==='male')?.id||'';
  useEffect(()=>{
    // Keep the selected genuine voice when available; otherwise use the
    // compatibility choice or another real catalogue entry.
    if(effectiveArVoice&&selectedArVoice!==effectiveArVoice)setSelectedArVoice(effectiveArVoice);
    if(effectiveEnVoice&&selectedEnVoice!==effectiveEnVoice)setSelectedEnVoice(effectiveEnVoice);
  },[selectedArVoice,selectedEnVoice,effectiveArVoice,effectiveEnVoice]);
  const onlineVoiceMissing=speechContent.some(part=>{
    const lang=part.lang.slice(0,2);
    return lang==='ar'?!effectiveArVoice:lang==='en'?!effectiveEnVoice:true;
  });
  const canPlayAudio=!onlineVoiceMissing&&Boolean(speechContent.length);

  const play = async(targetTrack=track,targetPurpose=purpose)=>{
    if(!current)return;
    const changed=targetTrack!==track||targetPurpose!==purpose;
    if(playing&&!changed){
      pauseSpeech();
      setPaused(true);setPlaying(false);return;
    }
    if(paused&&!changed){
      resumeSpeech();
      setPaused(false);setPlaying(true);return;
    }
    const plan=lessonPlaybackPlan(activeSections,sectionIndex,targetTrack,targetPurpose,continueListening);
    if(!plan.queue.length){
      const number=(plan.stopAt??sectionIndex)+1;
      setError(targetTrack==='mixed'
        ? 'الفقرة '+number+' تحتاج النسختين الإنجليزية والعربية '+(targetPurpose==='explain'?'للشرح':'للقراءة')+' قبل بدء الاستماع المزدوج.'
        : 'لا يوجد نص '+(targetPurpose==='explain'?'للشرح':'للقراءة')+' بهذه اللغة في الفقرة '+number+'.');
      return;
    }
    stop();unlockSpeechAudio();
    if(changed){setTrack(targetTrack);setPurpose(targetPurpose)}
    const runId=playbackRunRef.current;
    const names={ar:effectiveArVoice,en:effectiveEnVoice};
    const runSection=(at)=>{
      if(runId!==playbackRunRef.current)return;
      if(at>=plan.queue.length){
        setPlaying(false);setPaused(false);setSpeakingLanguage('');
        if(plan.stopAt!==null)setError('توقف الاستماع عند الفقرة '+(plan.stopAt+1)+' لأنها لا تحتوي على النص الإنجليزي والعربي المتطابقين. راجع ترجمتها ثم أكمل.');
        else notify('اكتمل الاستماع إلى '+plan.queue.length+' فقرة.');
        return;
      }
      const item=plan.queue[at];
      setSectionIndex(item.sectionIndex);
      void saveLocation(lessonId,item.sectionId,targetTrack,speed);
      cancelSpeech.current=speakParts(item.parts,speed,
        ()=>{if(runId===playbackRunRef.current){setPlaying(true);setPaused(false)}},
        ()=>{if(runId===playbackRunRef.current)runSection(at+1)},
        msg=>{if(runId!==playbackRunRef.current)return;setPlaying(false);setPaused(false);setSpeakingLanguage('');recordIncident('audio','operation');setError(msg)},
        names,
        chunk=>{if(runId===playbackRunRef.current)setSpeakingLanguage(chunk.lang.startsWith('ar')?'ar':'en')},listeningVolume,undefined,{cacheScope:isStaff?undefined:'public-lesson:'+lessonId}
      );
    };
    runSection(0);
  };
  const previewVoice=(language,name)=>{
    const key=language+':'+name;
    if(previewingVoice===key){stop();return;}
    stop();
    const runId=playbackRunRef.current;
    setPreviewingVoice(key);
    const example=voiceTestText(language);
    cancelSpeech.current=speakParts([{lang:language==='ar'?'ar-SA':'en-US',text:example}],
      .94,()=>{},()=>{if(runId===playbackRunRef.current)setPreviewingVoice('')},
      message=>{if(runId===playbackRunRef.current){setPreviewingVoice('');setError(message)}},
      {[language]:name},undefined,listeningVolume,undefined,{strictPreview:true});
  };
  const loadRecording=async()=>{
    if(!currentRecordedPath)return;
    stop();
    setRecordingUrl('');
    const id=playbackRunRef.current;
    try{
      const url=await api.signedAudioUrl(currentRecordedPath,session?.id);
      if(id===playbackRunRef.current)setRecordingUrl(url);
    }catch(err){if(id===playbackRunRef.current)setError(shortError(err))}
  };
  const setAudioTrack=value=>{
    stop();setTrack(value);
    if(current)void saveLocation(lessonId,current.id,value,speed);
  };
  const setListenPurpose=value=>{stop();setPurpose(value)};
  const setAudioSpeed=value=>{
    const n=Number(value);if(!Number.isFinite(n))return;
    stop();setSpeed(n);
    if(current)void saveLocation(lessonId,current.id,track,n);
  };

  const startNewSubject=()=>{setSubjectTitle('');setSubjectDescription('');setDialog('subject');};
  const startImport=()=>{setDraft(null);setSubjectDescriptionAuto(null);setImportWarnings([]);setDialog('import');};
  const createSubject = async e=>{
    e.preventDefault();
    if(!isAdmin)return setError('إدارة المواد متاحة للمشرف فقط.');
    if(!subjectTitle.trim())return;
    if(library.subjects.some(s=>s.title.trim().toLocaleLowerCase()===subjectTitle.trim().toLocaleLowerCase()))return setError('توجد مادة بهذا الاسم بالفعل. افتحها بدلًا من تكرارها.');
    setSaving(true);
    try {
      let queued=false;
      let subject;
      if(demo)subject={id:makeId(),title:subjectTitle.trim(),description:''};
      else if(false){
       subject={id:crypto.randomUUID(),title:subjectTitle.trim(),description:''};
       await queueOfflineEdit({userId:session.id,entity:'subjects:create',recordId:subject.id,
        patch:{title:subject.title,description:subject.description},base:{}});
       queued=true;
      }else subject=await api.addSubject(subjectTitle.trim(),'');
      if(demo||queued)setLibrary(prev=>({...prev,subjects:[...prev.subjects,{...subject,offline_pending:queued}]}));
      else await refresh();
      setSubjectId(subject.id);setSubjectTitle('');setSubjectDescription('');setDialog('');setScreen('home');
      notify(queued?'حُفظت المادة محليًا وستتم المزامنة عند عودة الاتصال.':'تم إنشاء المادة. ارفع المنهج لتوليد وصفه تلقائيًا.');
       if(!queued&&!demo){setDraft(null);setSubjectDescriptionAuto(null);setImportWarnings([]);setDialog('import');}
    }catch(e){setError(shortError(e))}finally{setSaving(false)}
  };
  const startSubjectEdit=(item)=>{
    if(!canReview||!item)return;
    setSubjectSettingsTab('general');setEditingSubjectId(item.id);setSubjectTitle(item.title);setSubjectDescription(item.description||'');const pair=splitBilingualDescription(item.description);setDescriptionAr(pair.ar);setDescriptionEn(pair.en);setDialog('subject-edit');
  };
  const updateSubject = async e=>{
    e.preventDefault();if(!canReview||!editingSubjectId)return;
    setSaving(true);
    try{
      const patch={title:subjectTitle.trim(),description:joinBilingualDescription(descriptionAr,descriptionEn)};
      const base=library.subjects.find(x=>x.id===editingSubjectId);
      const result=demo?{status:'applied'}:await saveOrQueueEdit({
       userId:session?.id,entity:'subjects',recordId:editingSubjectId,patch,base,
       send:()=>api.updateSubject(editingSubjectId,patch)
      });
      if(result.status==='queued')setLibrary(prev=>({...prev,subjects:prev.subjects.map(x=>
       x.id===editingSubjectId?{...x,...patch,offline_pending:true}:x)}));
      else if(!demo)await refresh();
      setDialog('');notify(result.status==='queued'?'تم حفظ تعديل المادة على هذا الجهاز وبانتظار المزامنة.':'تم تعديل المادة.');
    }catch(e){setError(shortError(e))}finally{setSaving(false)}
  };
  const requestLibraryDelete=(kind,ids,scope=null)=>{
    if(!isAdmin||demo||saving)return;
    if(false)return setError('الحذف النهائي يتطلب اتصالًا بالإنترنت.');
    const rows=kind==='subjects'?library.subjects:library.lessons.filter(l=>l.subject_id===scope);
    const chosen=selectedLibraryIds(ids,rows);if(!chosen.length)return;
    setLibraryDelete({kind,ids:chosen,scope,names:rows.filter(r=>chosen.includes(r.id)).map(r=>r.title),counts:librarySelectionCount(library,kind,chosen)});
  };
  const confirmLibraryDelete=async()=>{
    if(!isAdmin||!libraryDelete||libraryDeleteLock.current)return;
    if(false)return setError('الحذف النهائي يتطلب اتصالًا بالإنترنت.');
    const target=libraryDelete;libraryDeleteLock.current=true;setSaving(true);
    try{
      const deleted=await api.deleteLibraryItems(target.kind,target.ids,target.scope);
      const ids=new Set(target.ids),removedLessons=new Set(library.lessons.filter(l=>target.kind==='subjects'?ids.has(l.subject_id):ids.has(l.id)).map(l=>l.id));
      stop();setLibrary(prev=>({...prev,subjects:target.kind==='subjects'?prev.subjects.filter(s=>!ids.has(s.id)):prev.subjects,lessons:prev.lessons.filter(l=>!removedLessons.has(l.id)),sections:prev.sections.filter(s=>!removedLessons.has(s.lesson_id)),progress:prev.progress.filter(r=>!removedLessons.has(r.lesson_id))}));
      if(target.kind==='subjects'&&ids.has(subjectId))setSubjectId(null);
      if(removedLessons.has(lessonId)){setLessonId(null);setScreen('home');}
      setLibraryDelete(null);setDialog('');notify('تم حذف '+deleted+(target.kind==='subjects'?' مادة':' شابتر')+' من المكتبة.');
      await refresh();
    }catch(e){setError(e?.code==='40001'?'تغيّرت العناصر المحددة. حدّث المكتبة وأعد التحديد.':shortError(e));}
    finally{libraryDeleteLock.current=false;setSaving(false);}
  };
  const startChapterSettings=lesson=>{if(!canReview||!lesson)return;stop();setSubjectId(lesson.subject_id);setLessonId(lesson.id);setSectionIndex(0);setDialog('lesson-settings');};
  const renameLesson=async e=>{
    e.preventDefault();if(!canReview||!activeLesson)return;
    setSaving(true);try{
      const patch={title:editingLessonTitle.trim()};
      const result=await saveOrQueueEdit({userId:session?.id,entity:'lessons',
       recordId:activeLesson.id,patch,base:activeLesson,
       send:()=>api.updateLesson(activeLesson.id,editingLessonTitle)});
      if(result.status==='queued')setLibrary(prev=>({...prev,lessons:prev.lessons.map(x=>
       x.id===activeLesson.id?{...x,...patch,offline_pending:true}:x)}));
      else await refresh();
      setDialog('');notify(result.status==='queued'?'تم حفظ عنوان الدرس محليًا بانتظار المزامنة.':'تم تعديل اسم الدرس.');
    }catch(e){setError(shortError(e))}finally{setSaving(false)}
  };
  const deleteLesson=()=>{if(isAdmin&&activeLesson)requestLibraryDelete('lessons',[activeLesson.id],activeLesson.subject_id);};
  const selectFile = async e=>{
    if(!isAdmin)return setError('استيراد الملفات من صلاحيات المشرف فقط.');
    const file=e.target.files?.[0];e.target.value='';
    if(!file)return;
    setSubjectDescriptionAuto(null);
    setSaving(true);
    try{
      const pdfStudy=supportedImportType(file)==='pdf'?await extractPdfStudy(file):null;
      const extracted=pdfStudy?pdfStudy.text:await extractText(file);
      if(!extracted&&!/\.pdf$/i.test(file.name))throw Error('تعذّر استخراج نص من الملف.');
      setDraft({file,pdfStudy,title:file.name.replace(/\.[^.]+$/,''),text:extracted,autoChapters:!pdfStudy&&!!extracted,autoTranslate:!!extracted,autoExplain:false,aiConsent:false,subject_id:subjectId||library.subjects[0]?.id});
      setImportWarnings(pdfStudy?.unreadable.length?['صفحات بلا نص قابل للقراءة: '+pdfStudy.unreadable.join('، ')+'؛ تحتاج استخراجًا نصيًا قبل الترجمة.']:extracted.length<80?['النص المستخرج قصير. قد يحتوي الملف على صور أو صفحات ممسوحة لا تقرؤها هذه الأداة.']:[]);
      setDialog('import');
    }catch(err){setError(shortError(err))}finally{setSaving(false)}
  };
  const automaticallyGenerateCourse = async(lessonIds,level,options={translate:true,explain:true,replace:false})=>{
    const jobId=++generationJobRef.current;
    const failures=[];
    let done=0,total=0,phase='translation';
    // The local worker processes passages sequentially. Yield to the UI without cloud rate-limit delays.
    const rest=()=>new Promise(resolve=>setTimeout(resolve,0));
    const reflect=(id,changes)=>setLibrary(prev=>({
      ...prev,sections:prev.sections.map(s=>s.id===id?{...s,...changes}:s),
    }));
    const showProgress=()=>setAutoProgress({status:'running',done,total,phase,failures:[...failures],lessonIds});
    const limited=err=>/429|quota|credit|الرصيد|حد استخدام|rate.?limit/i.test(shortError(err));
    try{
      const sections=await api.getNewSections(lessonIds);
      total=sections.length;

      if(total>5000)throw Error('الحد الأقصى للمعالجة 5000 فقرة لكل ملف.');
      // Pass 1: translate ALL source passages. Never begin explanations while
      // any English passage lacks its matching Arabic translation.
      showProgress();
      for(const section of sections){
        if(jobId!==generationJobRef.current)return;
        try{
          const isArabicSource=sourceLanguage(section.content_en)==='ar';
          const shouldTranslate=options.translate&&!isArabicSource
            && !section.translation_reviewed_at
            && (!section.content_ar?.trim()||options.replace===true)
            && !manuallyEditedRef.current.has(section.id);
          if(shouldTranslate){
            const translated=await api.translateSection(section.id);
            if(jobId!==generationJobRef.current)return;
            if(!translated.auto_save)throw Error('تحتاج الترجمة إلى مراجعة بشرية قبل اعتماد هذا المقطع.');
            if(!manuallyEditedRef.current.has(section.id)){
              const changes=synchronizedSectionUpdate(section,{content_ar:translated.translation});
              const saved={...changes,translated_at:new Date().toISOString(),translation_reviewed_at:null};
              await api.saveSection(section.id,saved);
              Object.assign(section,saved);
              reflect(section.id,saved);
              await rest();
            }
          }
          if(!isArabicSource&&!section.content_ar?.trim()){
            throw Error('لم تُجهّز الترجمة العربية المطابقة لهذا المقطع بعد.');
          }
        }catch(err){
          failures.push({section:done+1,phase,reason:shortError(err)});
          if(limited(err)||/انتهت جلسة|الصلاحيات|المشرف المصرح|انقطع الاتصال|تعذّر الاتصال|تعذر الاتصال/.test(shortError(err))){done++;showProgress();break;}
        }
        done++;showProgress();
      }
      if(jobId!==generationJobRef.current)return;
      if(failures.length||done<total){
        await refresh();
        setAutoProgress({status:'partial',done,total,phase,failures,lessonIds});
        notify('حُفظت الترجمات المكتملة. استخدم إكمال الترجمة للمتابعة.');
        return;
      }
      // Pass 2: prepare bilingual explanations only after the entire lesson
      // has its English/Arabic text pairs. The original translation is never
      // replaced by the separate explanatory model.
      if(false){
        phase='explanation';done=0;showProgress();
        for(const section of sections){
          if(jobId!==generationJobRef.current)return;
          try{
            const shouldExplain=!manuallyEditedRef.current.has(section.id)
              && !section.reviewed_at
              && !(section.processed_at&&section.explanation_ar?.trim()&&section.explanation_en?.trim());
            if(shouldExplain){
              const generated=await api.generateTranslation(section.id,level);
              if(jobId!==generationJobRef.current)return;
              if(!manuallyEditedRef.current.has(section.id)){
                const {content_ar:_notTheSourceTranslation,...explanation}=generated;
                const updated=synchronizedSectionUpdate(section,explanation);
                const saved={...updated,processed_at:new Date().toISOString(),reviewed_at:null};
                await api.saveSection(section.id,saved);
                Object.assign(section,saved);
                reflect(section.id,saved);
                await rest();
              }
            }
          }catch(err){
            failures.push({section:done+1,phase,reason:shortError(err)});
            if(limited(err)){done++;showProgress();break;}
          }
          done++;showProgress();
        }
      }
      if(jobId!==generationJobRef.current)return;
      await refresh();
      const complete=!failures.length&&done===total;
      setAutoProgress({status:complete?'done':'partial',done,total,phase,failures,lessonIds});
      notify(complete
        ? (options.explain?'اكتملت الترجمة والشرح.':'اكتملت ترجمة المنهج.')
        : 'حُفظت النتائج المكتملة. يمكنك إكمال الناقص لاحقًا.');
    }catch(err){
      if(jobId===generationJobRef.current){
        setAutoProgress({status:'error',done,total,phase,error:shortError(err),failures,lessonIds});
        setError('تعذرت المعالجة التلقائية: '+shortError(err));
      }
    }
  };
  const saveImport = async()=>{
    if(!isAdmin)return setError('الاستيراد متاح للمشرف فقط.');
    if(false)return setError(
     'يتطلب نشر الدرس اتصالًا بالإنترنت.'
    );
    if(!draft?.title.trim()||!draft.subject_id)return setError('أضف مادة أولًا وحدد عنوانًا للدرس.');
    const chapters=importPreview;
    const count=chapters.reduce((sum,chapter)=>sum+chapter.sections.length,0);
    if(count>5000)return setError('الملف يتجاوز 5000 فقرة. قسّمه إلى ملفات أصغر.');
    if(draft.text.length>800000)return setError('الملف كبير جدًا من حيث النص. يُفضّل استيراد فصل واحد في كل مرة.');
    if(!chapters.length || (!chapters.some(chapter=>chapter.sections.length)&&!(/\.pdf$/i.test(draft.file?.name||''))))return setError('لا توجد فقرات قابلة للحفظ.');
    const shouldGenerate=Boolean(count&&(draft.autoTranslate||draft.autoExplain)&&!demo);
    // The clearly labeled save-and-translate action authorizes processing; no separate rights checkbox.
    if(shouldGenerate){
      let status=await api.getGeneratorStatus();
      if(!status.ready){
        // First chapter on this device: fetch the translator as part of the same action.
        setSaving(true);notify('جارٍ تنزيل المترجم لأول مرة على هذا الجهاز. أبقِ الصفحة مفتوحة.');
        try{const {prepareLocalTranslation}=await import('./lib/localTranslation.js');await prepareLocalTranslation();status=await api.getGeneratorStatus();}
        catch{return setError('تعذّر تنزيل المترجم. تحقق من الاتصال وأعد المحاولة، أو ألغِ خيار الترجمة لحفظ الملف فقط.');}
        finally{setSaving(false);}
      }
      setAiReadiness({checked:true,...status});
    }
    setSaving(true);
    try{
      let createdLessons;
      if(demo){
        const newLessons=[]; const newSections=[];
        for(const [position,chapter] of chapters.entries()){
          const lesson={id:makeId(),subject_id:draft.subject_id,title:chapter.title,position:library.lessons.length+position};
          newLessons.push(lesson);
          newSections.push(...chapter.sections.map((content_en,i)=>({id:makeId(),lesson_id:lesson.id,position:i,content_en,content_ar:sourceLanguage(content_en)==='ar'?content_en:''})));
        }
        setLibrary(prev=>({...prev,lessons:[...prev.lessons,...newLessons],sections:[...prev.sections,...newSections]}));
        createdLessons=newLessons;
      } else {
        createdLessons=await api.addLessonBundle(draft.subject_id,chapters,draft.file,session.id);
        if(shouldUpdateDescription&&importHasContent){
         try{const result=await api.generateSubjectDescription(draft.subject_id);const existing=library.subjects.find(s=>s.id===draft.subject_id);if(existing)await api.updateSubject(existing.id,{title:existing.title,description:joinBilingualDescription(result.ar,result.en)});}
         catch(e){notifyUser('تم حفظ المنهج، لكن تعذر توليد الوصف باللغتين. أعد المحاولة من إعدادات المادة.','warning');}
        }
        await refresh();
      }
      setSubjectId(draft.subject_id);setDraft(null);setDialog('');setLessonId(createdLessons[0].id);setSectionIndex(0);setDocumentMode('original');
      stop();
      setPurpose('read');setTrack(sourceLanguage(chapters[0]?.sections[0])==='ar'?'ar':'mixed');setScreen('reader');
      notify(!count?'حُفظ المستند الأصلي. صفحاته لا تحتوي نصًا قابلًا للاستخراج.':shouldGenerate
        ? 'حُفظت الدروس بمقاطع قصيرة مترابطة. بدأت ترجمة جميع المقاطع على الجهاز.'
        : 'حُفظت الدروس بمقاطع قصيرة. يمكنك الاستماع إلى النص الأصلي، وتحتاج القراءة المدمجة إلى ترجمة عربية لكل مقطع.');
      if(shouldGenerate) void automaticallyGenerateCourse(createdLessons.map(l=>l.id),studyLevel,{
        translate:draft.autoTranslate!==false,explain:false,replace:false,
      });
      
    }catch(e){setError(shortError(e))}finally{setSaving(false)}
  };
  const translateCurrent = async()=>{
    if(!isAdmin||!current)return;
    if(false)return setError('الترجمة الآلية تحتاج الإنترنت؛ عدّل النص والترجمة يدويًا وسيُحفظان محليًا.');
    if(!aiReadiness.ready)return setError('تعذر الاتصال بخدمة الترجمة العلمية.');

    setProcessing(true);
    try{
      const {translation,warnings,auto_save}=await api.translateSection(current.id);
      const keys=['content_en','content_ar','explanation_ar','explanation_en','explanation_mixed','speech_ar','speech_en'];
      const existing=Object.fromEntries(keys.map(key=>[key,current[key]||'']));
      setEditDraft({...existing,content_ar:translation});
      setTranslationWarnings(auto_save===false?(warnings||[]):[]);
      setTranslationApproved(false);
      setGeneratedDraft(true);
      setDialog('edit');
      notify(auto_save===false?'الترجمة تحتاج مراجعة معادلات وأرقام قبل الحفظ.':'تم إعداد ترجمة عربية جديدة. قارنها بالأصل ثم احفظها بعد المراجعة.');
    }catch(err){setError(shortError(err))}
    finally{setProcessing(false)}
  };
  const editSection = ()=>{
    if(!canReview)return setError('تصحيح النصوص والترجمة متاح لأعضاء هيئة التدريس والمشرفين فقط.');
    if(!current)return;
    const keys=['content_en','content_ar','explanation_ar','explanation_en','explanation_mixed','speech_ar','speech_en'];
    setEditDraft(Object.fromEntries(keys.map(k=>[k,current[k]||''])));
    setConsent(false);setGeneratedDraft(false);setTranslationWarnings([]);setTranslationApproved(Boolean(current.translation_reviewed_at));setDialog('edit');
  };
  const saveEdit = async()=>{
    if(!canReview)return setError('لا تملك صلاحية تدقيق المادة.');
    if(!current)return;
    if(translationWarnings.length&&!translationApproved)return setError('هذه الترجمة تحتوي اختلافًا محتملًا في أرقام أو رموز علمية. صححها وقارنها بالمصدر ثم فعّل خانة مراجعة الترجمة قبل الحفظ.');
    setSaving(true);
    try{
      stop();
      if(demo) {
        manuallyEditedRef.current.add(current.id);
        setLibrary(prev=>({...prev,sections:prev.sections.map(s=>s.id===current.id?{...s,...editDraft}:s)}));
      }
      else{
        const sourceChanged=String(editDraft.content_en||'')!==String(current.content_en||'');
        const arChanged=String(editDraft.content_ar||'')!==String(current.content_ar||'');
        const merged={...editDraft};
        // If the original was corrected but the translation wasn't, never keep a stale translation silently.
        if(sourceChanged&&!arChanged&&sourceLanguage(editDraft.content_en)==='en'){
          if(!window.confirm('تم تعديل النص الإنجليزي دون تعديل ترجمته. سيتم إفراغ الترجمة القديمة لتجنب عدم التطابق؛ هل تريد المتابعة؟'))return;
          merged.content_ar='';
        }
        manuallyEditedRef.current.add(current.id);
        const updated=synchronizedSectionUpdate(current,merged);
        if(isTeacher)for(const field of ['audio_ar_path','audio_en_path','audio_mixed_path'])delete updated[field];
        const explanations=['explanation_ar','explanation_en','explanation_mixed','speech_ar','speech_en'];
        const explanationChanged=explanations.some(key=>String(merged[key]||'')!==String(current[key]||''));
        const approval={
          ...(sourceChanged?{processed_at:null,reviewed_at:null}:explanationChanged?{
            reviewed_at:new Date().toISOString(),
          }:{})
        };
        const reviewedTranslation=merged.content_ar?.trim()&&translationApproved?new Date().toISOString():null;
        if(arChanged||sourceChanged){
          approval.translated_at=merged.content_ar?.trim()?new Date().toISOString():null;
          approval.translation_reviewed_at=reviewedTranslation;
        }else if(Boolean(current.translation_reviewed_at)!==Boolean(translationApproved)){
          approval.translation_reviewed_at=reviewedTranslation;
        }
        const patch={...updated,...approval};
        // Only record changed fields; the server checks their original values atomically.
        const changed=Object.fromEntries(Object.entries(patch).filter(([key,value])=>
         Object.hasOwn(current,key)&&JSON.stringify(current[key]??null)!==JSON.stringify(value??null)));
        const result=Object.keys(changed).length?
         await saveOrQueueEdit({userId:session?.id,entity:'sections',recordId:current.id,
          patch:changed,base:current,send:()=>api.saveSection(current.id,patch)}):{status:'applied'};
        if(result.status==='queued')setLibrary(prev=>({...prev,sections:prev.sections.map(x=>
         x.id===current.id?{...x,...changed,offline_pending:true}:x)}));
        else await refresh();
        if(result.status==='queued')notify('حُفظت الترجمة والشرح محليًا وستُزامن بعد الاتصال.');
      }
      setGeneratedDraft(false);setTranslationWarnings([]);setDialog('');
      if(true)notify('تم حفظ الترجمة، ويمكن الآن الاستماع إلى النص المعدّل.');
    }catch(e){setError(shortError(e))}finally{setSaving(false)}
  };
  const processTranslation = async()=>{
    if(!isAdmin)return setError('المشرف فقط يستطيع توليد شرح للمادة المشتركة.');
    if(false)return setError('التوليد الذكي يحتاج الإنترنت؛ يمكنك تعديل الشرح يدويًا وحفظه محليًا.');
    if(demo || !configured || !session) {
      setError('التوليد التلقائي غير متاح حاليًا. يمكنك كتابة الشرح يدويًا.');
      return;
    }
    if(!aiReadiness.ready)return setError('خدمة الشرح العلمي غير متاحة حاليًا. يمكنك تعديل النص يدويًا.');

    if(!current)return;
    setProcessing(true);
    try{
      const result=await api.generateTranslation(current.id,studyLevel);
      let arabicTranslation=current.content_ar?.trim()||'';
      let newTranslationWarnings=[];
      // The academic translation is prepared independently; the teaching explanation
      // model must never supply or overwrite the authoritative translated paragraph.
      if(!arabicTranslation&&sourceLanguage(current.content_en)==='en'){
        const translated=await api.translateSection(current.id);
        arabicTranslation=translated.translation;
        if(!translated.auto_save)newTranslationWarnings=translated.warnings||[];
      }
      const keys=['content_en','content_ar','explanation_ar','explanation_en','explanation_mixed','speech_ar','speech_en'];
      const present=Object.fromEntries(keys.map(k=>[k,current[k]||'']));
      setEditDraft({...present,...result,content_ar:arabicTranslation||result.content_ar});
      setTranslationWarnings(newTranslationWarnings);
      setTranslationApproved(Boolean(current.translation_reviewed_at));
      setGeneratedDraft(true);
      setDialog('edit');
      notify('تم إنشاء مسودة بالعربي والإنجليزي. راجعها وعدّلها قبل الضغط على «حفظ الشرح».');
    }catch(e){setError(shortError(e))}
    finally{setProcessing(false)}
  };
  const handleAudioFile = async(e,targetTrack)=>{
    const file=e.target.files?.[0];e.target.value='';
    if(!isAdmin||!file||!current||demo)return;
    if(false)return setError('رفع التسجيلات يحتاج اتصالًا بالخادم؛ احتفظ بالملف على جهازك.');
    if(!file.type.startsWith('audio/'))return setError('الملف يجب أن يكون صوتيًا.');
    setSaving(true);
    try{await api.uploadAudio(current,targetTrack,file,session.id);await refresh();notify('تم حفظ الملف الصوتي الخاص بهذا المسار.')}
    catch(err){setError(shortError(err))}finally{setSaving(false)}
  };
  const logout=async()=>{
    generationJobRef.current+=1;stop();
    const oldUserId=session?.id;
    if(configured&&!demo)await localDb.auth.signOut({scope:'local'}).catch(()=>{});
    if(oldUserId)await clearStaffSnapshots(oldUserId).catch(()=>{});
    setSession(null);setRole('user');setProfile(null);setDemo(false);setStaffLogin(false);setLibraryDelete(null);setDialog('');setScreen(siteSettings.homePage);
  };
  const renderSource=type=>mode==='both'||mode===type;

  if(booting)return <div className="loading-page" role="status" aria-live="polite"><HsaLoader size={88}/><p>جارٍ فتح المنصة…</p></div>;
  if(staffLogin&&!session&&!demo)return <AuthScreen site={siteSettings} onBack={()=>setStaffLogin(false)}/>;

  const inReader=screen==='reader'&&Boolean(activeLesson)&&publicAllowed('reader');
  const goTo=id=>{stop();setScreen(id);setDrawer(false);};
  const mainLinks=[publicAllowed('home')&&['home','المكتبة',Library],['local-study','ملفاتي',FolderOpen],publicAllowed('about')&&['about','عن المنصة',Info]].filter(Boolean);
  return <div className={'app-shell'+(inReader?' is-reading':'')}>
    {!inReader&&<header className="topbar">
      <button type="button" className="topbar-logo" onClick={()=>goTo(siteSettings.homePage)} aria-label="الصفحة الأولى"><img src="/hsa-logo.svg" width="90" height="56" alt="HSA 4 Study"/></button>
      <nav className="main-links" aria-label="الصفحات">{mainLinks.map(([id,label,Icon])=><button type="button" key={id} aria-current={screen===id?'page':undefined} onClick={()=>goTo(id)}><Icon size={20}/><span>{label}</span></button>)}</nav>
      <div className="topbar-tools">
        {demo&&<span className="demo-pill">وضع تجريبي</span>}
        <button type="button" className="icon-btn" onClick={()=>{
          if(screen==='site-settings'&&isAdmin){
           const field=document.querySelector('input[aria-label="بحث سريع في إعدادات الموقع"]');
           field?.scrollIntoView({behavior:'smooth',block:'center'});field?.focus();
          }else setDialog('global-search');
        }} aria-label="بحث داخل الموقع" title="بحث"><Search size={21}/></button>
        <button type="button" className="icon-btn" onClick={()=>setDrawer(true)} aria-label="فتح القائمة" aria-expanded={drawer} title="القائمة"><Menu size={22}/></button>
      </div>
    </header>}
    {drawer&&<><button className="drawer-shade" onClick={()=>setDrawer(false)} aria-label="إغلاق القائمة"/>
     <aside className="drawer" role="dialog" aria-modal="true" aria-label="القائمة" onKeyDown={e=>{if(e.key==='Escape')setDrawer(false)}}>
      <header><h2>القائمة</h2><button type="button" autoFocus className="icon-btn" onClick={()=>setDrawer(false)} aria-label="إغلاق"><X size={21}/></button></header>
      {isStaff&&<div className="account-card"><AccountAvatar path={profile?.avatar_path} name={profile?.display_name||profile?.username} size="small"/><div className="account-text"><strong>{profile?.display_name||profile?.username}</strong><span dir="ltr">{'@'+(profile?.username||'')}</span></div></div>}
      <SidebarNav menu={siteSettings.sidebarMenu} isAdmin={isAdmin} isStaff={isStaff} publicPages={publicPages} feedbackVisible={feedbackVisible} screen={screen}
        onNavigate={pageId=>{if(!publicAllowed(pageId)||(pageId==='incidents'&&!isAdmin))return;goTo(pageId);}}/>
      {isAdmin&&<button type="button" className="side-nav" onClick={()=>{startNewSubject();setDrawer(false)}}><Plus size={20}/><span>إضافة مادة</span></button>}
      <hr/>
      <button type="button" className="side-nav" onClick={()=>{setStorageOpen(true);setDrawer(false)}}><HardDriveIcon size={20}/><span>التخزين المحلي</span></button>
      <button type="button" className="side-nav" onClick={()=>setTheme(t=>t==='light'?'dark':'light')} aria-label="تغيير المظهر">{theme==='light'?<Moon size={20}/>:<Sun size={20}/>}<span>{theme==='light'?'الوضع الليلي':'الوضع النهاري'}</span></button>
      {isStaff?<button type="button" className="side-nav" onClick={logout}><LogOut size={20}/><span>تسجيل الخروج</span></button>:
       configured&&<button type="button" className="side-nav" onClick={()=>{stop();setStaffLogin(true);setDrawer(false)}}><ShieldCheck size={20}/><span>دخول المشرفين وهيئة التدريس</span></button>}
      <footer><span>{siteSettings.footerText}</span><span>{siteSettings.footerNote}</span></footer>
     </aside></>}
    <OfflineSyncCenter open={storageOpen} onClose={()=>setStorageOpen(false)} userId={isStaff?session?.id:null}/>
      <main className="page-content">
        <FeedbackSyncNotice/>
        {screen==='local-study'&&<LocalStudyPage key={session?.id||'device'} library={library} isStaff={isStaff} voices={{ar:effectiveArVoice,en:effectiveEnVoice}} onVoiceChange={(lang,id)=>lang==='ar'?setSelectedArVoice(id):setSelectedEnVoice(id)} speed={speed} volume={listeningVolume}/>}
        {isAdmin&&screen==='incidents'&&<IncidentCenter/>}
        {isAdmin&&screen==='feedback-admin'&&<FeedbackAdmin key={session.id} userId={session.id} onFormChange={feedbackChanged}/>}
        {screen==='feedback'&&(feedbackVisible?<PublicFeedback key={feedbackForm.version} form={feedbackForm} onBack={()=>setScreen(siteSettings.homePage)} onRefresh={()=>loadPublicFeedbackForm().then(setFeedbackForm).catch(()=>{})}/>:<div className="feedback-card"><h2>التقييم غير متاح حاليًا</h2><button className="outline-btn" onClick={()=>setScreen(siteSettings.homePage)}>العودة إلى المكتبة</button></div>)}
        {isAdmin&&screen==='accounts'&&<AccountManager currentUserId={session?.id} isSiteOwner={isSiteOwner} onNotify={notify}
          teamPhotos={siteSettings.team}
          onOwnAccountUpdated={async()=>{if(session?.id)setProfile(await getMyProfile(session.id))}}/>}
        {isStaff&&screen==='my-account'&&<MyAccountSettings profile={profile} role={role} teamPhotos={siteSettings.team} onAvatarUpdated={setProfile}/>}
        {publicAllowed('about')&&screen==='about'&&<AboutPage settings={siteSettings}
          narrationVoice={effectiveArVoice} narrationVoices={arVoiceGroups}
          onNarrationVoiceChange={setSelectedArVoice}
          narrationSpeed={speed} onNarrationSpeedChange={setSpeed}
          narrationVolume={listeningVolume}
          onBack={publicAllowed('home')?()=>setScreen('home'):undefined}
          onSettings={isAdmin?()=>setScreen('site-settings'):undefined}/>}
        {isAdmin&&screen==='site-settings'&&<><SiteSettingsPage settings={siteSettings} isSiteOwner={isSiteOwner} onSaved={value=>{setSiteSettings(value);setSiteSettingsError('');
         notify(value.__offline_queued?'تم حفظ إعدادات المنصة محليًا، وستُنشر بعد المزامنة.':
          'تم حفظ إعدادات المنصة وصفحة التعريف على هذا الجهاز.')}} onBack={()=>setScreen('about')} demo={demo}/></>}

        {autoProgress?.status==='running'&&<div className={'auto-progress '+(autoProgress.status==='error'?'auto-progress-error':'')} role="status">
          <div>{autoProgress.status==='running'?<HsaLoader size={28}/>:<Languages size={18}/>}<strong>{autoProgress.status==='running'?(autoProgress.phase==='translation'?'ترجمة الفقرات ومراجعة الأرقام':'إعداد الشرح بعد الترجمة'):autoProgress.status==='done'?'اكتملت معالجة المادة':autoProgress.status==='partial'?'بعض الفقرات تحتاج إعادة محاولة':'توقفت المعالجة التلقائية'}</strong></div>
          <p>{autoProgress.done} / {autoProgress.total} مقطع — {autoProgress.error||(autoProgress.failures?.length?'تعذر معالجة '+autoProgress.failures.length+' مقطع: '+(autoProgress.failures[0]?.reason||'أعد المحاولة من صفحة الدرس.'):autoProgress.phase==='translation'?'تُترجم جميع المقاطع قبل إعداد أي شرح. أبقِ الصفحة مفتوحة حتى انتهاء المعالجة.':'اكتملت الترجمة، ويجري إعداد الشرح الإنجليزي والعربي لكل مقطع. أبقِ الصفحة مفتوحة.')}</p>
          {autoProgress.status==='running'&&<div className="hsa-task-progress"><HsaLoader size={54} progress={autoProgress.total?100*autoProgress.done/autoProgress.total:undefined} label="تقدّم معالجة المادة"/><strong>{autoProgress.total?Math.floor(100*autoProgress.done/autoProgress.total)+'%':'جارٍ المعالجة'}</strong></div>}
        </div>}
        {publicAllowed('home')&&screen==='home'&&<>
          {!isStaff?<StudyHome subjects={library.subjects} subjectId={subjectId} lessons={lessons} progress={library.progress} onSelect={setSubjectId} onOpen={openLesson}/>:<>
          <SubjectLibrary library={library} subjects={subjects} subjectId={subjectId} search={search} setSearch={setSearch} isAdmin={isAdmin} canReview={canReview} busy={saving} onSelect={setSubjectId} onCreate={startNewSubject} onSettings={startSubjectEdit} onDelete={ids=>requestLibraryDelete('subjects',ids)}/>
          {subjectId&&library.subjects.some(s=>s.id===subjectId)&&<ChapterLibrary key={subjectId} subject={library.subjects.find(s=>s.id===subjectId)} rows={lessons} sections={library.sections} progress={library.progress} isStaff={isStaff} canReview={canReview} isAdmin={isAdmin} busy={saving} visibilityBusy={visibilityBusy} onImport={startImport} onOpen={openLesson} onSettings={startChapterSettings} onVisibility={changeVisibility} onDelete={ids=>requestLibraryDelete('lessons',ids,subjectId)}/>}
          </>}
        </>}

        {publicAllowed('reader')&&screen==='reader'&&!activeLesson&&<div className="no-lessons">
          <BookOpen size={34}/><h2>لا توجد دروس متاحة حاليًا</h2>
          <p>ستظهر هنا الدروس المنشورة من المشرف. يمكنك العودة إلى المكتبة أو صفحة التعريف.</p>
          {publicAllowed('home')&&<button className="outline-btn" onClick={()=>setScreen('home')}>العودة إلى المكتبة</button>}
        </div>}
        {publicAllowed('reader')&&screen==='reader'&&activeLesson&&<>
          <header className="reader-bar">
            <button type="button" className="icon-btn" onClick={()=>goTo('home')} aria-label="العودة إلى المكتبة" title="العودة إلى المكتبة"><ArrowRight size={22}/></button>
            <h1 dir="auto">{activeLesson.title}</h1>
            <div className="document-mode-tabs segmented" role="group" aria-label="طريقة عرض المنهج">
              <button aria-pressed={documentMode==='original'} className={documentMode==='original'?'is-active':''} onClick={()=>{stop();setDocumentMode('original')}}>المنهج الأصلي</button>
              <button aria-pressed={documentMode==='sections'} className={documentMode==='sections'?'is-active':''} onClick={()=>{stop();setPurpose('read');setTrack('mixed');setDocumentMode('sections')}}>النص والترجمة</button>
              {canReview&&<button aria-pressed={documentMode==='review'} className={documentMode==='review'?'is-active':''} onClick={()=>{stop();setDocumentMode('review')}}>التدقيق والاعتماد</button>}
            </div>
            {canReview&&<button type="button" className="icon-btn" onClick={()=>setDialog('lesson-settings')} aria-label="إعدادات الشابتر" title="إعدادات الشابتر"><Settings2 size={21}/></button>}
            {activeSections.length>0&&<button type="button" className="primary-btn chapter-quiz-trigger" onClick={()=>{stop();setQuizOpen(true)}}><ClipboardList size={18}/> <span>الاختبار الذكي</span></button>}
          </header>
          {quizOpen&&(()=>{const owner=isStaff&&session?.id||null,categories=allCategories(loadMarkCategories(owner)),all=collectAllMarks(owner,null,[],categories);return <QuizStudio voices={{ar:effectiveArVoice,en:effectiveEnVoice}} speed={speed} volume={listeningVolume} lesson={activeLesson} sections={activeSections} categories={categories} marks={[]} allMarks={all} start="chapter" scope={'account:'+(owner||'public')} onClose={()=>setQuizOpen(false)}/>;})()}
          {documentMode==='review'&&canReview?<AcademicReviewCenter key={activeLesson.id} sections={lessonSections} onSave={async(id,patch)=>{const base=library.sections.find(s=>s.id===id);if(!base)throw Error('لم تعد الفقرة موجودة.');const changed=Object.fromEntries(Object.entries(patch).filter(([key,value])=>JSON.stringify(base[key]??null)!==JSON.stringify(value??null)));if(!Object.keys(changed).length)return {status:'applied'};let result;if(Object.hasOwn(changed,'english_reviewed_at')){if(false)throw Error('اعتماد النص الأصلي يتطلب اتصالًا بالإنترنت. يمكنك حفظ بقية التعديلات دون تغيير حالة الاعتماد.');await api.saveAcademicReview(id,changed);result={status:'applied'};}else result=await saveOrQueueEdit({userId:session?.id,entity:'sections',recordId:id,patch:changed,base,send:()=>api.saveAcademicReview(id,changed)});if(result.status==='queued')setLibrary(prev=>({...prev,sections:prev.sections.map(s=>s.id===id?{...s,...patch,offline_pending:true}:s)}));else await refresh();return result;}} onDelete={!demo?async id=>{if(!canReview)throw Error('لا تملك صلاحية حذف الفقرات.');await api.deleteAcademicSection(id);await refresh();}:undefined} onTranslate={isAdmin&&!demo?api.translateSection:undefined} onOriginal={()=>setDocumentMode('original')}/>:documentMode==='original'?<OriginalDocumentReader key={activeLesson.id+':'+(session?.id||'public')} lesson={activeLesson} sections={lessonSections} userId={isStaff?session?.id:null} isAdmin={isAdmin&&!demo}
            speed={speed} volume={listeningVolume} voices={{ar:effectiveArVoice,en:effectiveEnVoice}} voiceGroups={{ar:arVoiceGroups,en:enVoiceGroups}} onSpeedChange={setAudioSpeed} onVoiceChange={(lang,id)=>lang==='ar'?setSelectedArVoice(id):setSelectedEnVoice(id)} onVolumeChange={setListeningVolume} onRefreshVoices={()=>{void import('./lib/speech.js').then(m=>m.refreshPreparedVoices()).catch(()=>{})}} onTranslateMissing={isAdmin&&!demo?()=>{setConsent(false);setBulkIncludeExplanations(false);setBulkReplaceTranslation(false);setDialog('generate-lesson')}:undefined}/>:<>
          <section className="text-reader">
            <div className="studio-toolbar" role="group" aria-label="أدوات النص">
              {[['sections','المقاطع',List],['search','بحث',Search],['settings','الصوت',Headphones]].map(([id,label,Icon])=><button key={id} type="button" className="studio-tool" aria-pressed={textPanel===id} onClick={()=>setTextPanel(v=>v===id?'':id)}><Icon size={20}/><span>{label}</span></button>)}
            </div>
            <div className={'studio-workspace'+(textPanel?' has-panel':'')}>
              <div className="studio-document-area reading-column">
                {current?<article className="reading-paper">
                  <div className="segmented text-view-switch" role="group" aria-label="طريقة عرض النص">{[['both','اللغتان'],['en','English'],['ar','العربية']].map(([id,label])=><button key={id} type="button" className={textView===id?'is-active':''} aria-pressed={textView===id} onClick={()=>setTextView(id)}>{label}</button>)}</div>
                  {textView!=='ar'&&<TextMarkPanel key={activeLesson.id+':'+(session?.id||'public')} lesson={activeLesson} section={current} sections={activeSections} voices={{ar:effectiveArVoice,en:effectiveEnVoice}} speed={speed} volume={listeningVolume} userId={isStaff?session?.id:null}/>}
                  {textView!=='en'&&<section className="reading-translation"><p dir="rtl">{current.content_ar||'لم تُترجم الفقرة بعد.'}</p>{current.content_ar?.trim()&&<small>{current.translation_reviewed_at?'ترجمة معتمدة من هيئة التدريس':'ترجمة آلية لم تُعتمد بعد'}</small>}{canReview&&<button className="outline-btn" onClick={editSection}><Pencil size={15}/> تعديل الترجمة</button>} {isAdmin&&!current.content_ar&&<button className="outline-btn" onClick={()=>setDialog('translate-one')}>ترجمة محلية</button>}</section>}
                </article>:<div className="no-lessons"><p>لا توجد فقرات في هذا الدرس.</p></div>}
                <div className="document-reader-dock" aria-label="التنقل والاستماع">
                  <div className="document-dock-navigation">
                    <button className="outline-btn" disabled={sectionIndex===0} onClick={()=>changeSection(sectionIndex-1)}><ChevronRight size={18}/><span>السابقة</span></button>
                    <span className="dock-position">{activeSections.length?sectionIndex+1:0} / {activeSections.length}</span>
                    <button className="outline-btn" disabled={sectionIndex>=activeSections.length-1} onClick={()=>changeSection(sectionIndex+1)}><span>التالية</span><ChevronLeft size={18}/></button>
                  </div>
                  <div className="document-dock-audio">
                    <select aria-label="لغة القراءة" value={track} onChange={e=>setAudioTrack(e.target.value)}><option value="mixed">إنجليزي ثم عربي</option><option value="en">الإنجليزية فقط</option><option value="ar">العربية فقط</option></select>
                    <button className="primary-btn" disabled={!current} onClick={()=>{if(canPlayAudio)play(track,'read');else{setTextPanel('settings');notifyUser(onlineVoiceMissing?'الصوت غير متاح حاليًا. اختر صوتًا آخر أو نزّل صوتًا.':'لا يوجد نص جاهز للاستماع بهذه اللغة.','warning');}}}>{playing?<Pause size={18}/>:<Play size={18}/>} {playing?'إيقاف مؤقت':paused?'متابعة':'استماع'}</button>
                    {(playing||paused)&&<button className="icon-btn" onClick={stop} aria-label="إيقاف الصوت"><Square size={18}/></button>}
                  </div>
                </div>
              </div>
              {textPanel&&<aside className="studio-panel" aria-label={{sections:'مقاطع الدرس',search:'البحث',settings:'إعدادات الصوت'}[textPanel]}>
                <header className="studio-panel-head"><h2>{{sections:'مقاطع الدرس',search:'البحث في الدروس',settings:'إعدادات الصوت'}[textPanel]}</h2><button type="button" className="icon-btn" onClick={()=>setTextPanel('')} aria-label="إغلاق اللوحة"><X size={20}/></button></header>
                <div className="studio-panel-scroll">
                {textPanel==='sections'&&<div className="paragraph-list">{activeSections.map((section,i)=><button key={section.id} className={'paragraph-link'+(i===sectionIndex?' paragraph-active':'')} aria-current={i===sectionIndex?'true':undefined} onClick={()=>changeSection(i)}><b>{i+1}</b><span dir="auto">{section.content_en.slice(0,90)}{section.content_en.length>90?'…':''}</span></button>)}</div>}
                {textPanel==='search'&&<ReaderAdvancedSearch library={library} activeLessonId={lessonId} onOpenResult={(targetLessonId,targetSectionId)=>{openLesson(targetLessonId,targetSectionId);if(window.innerWidth<=860)setTextPanel('');}}/>}
                {textPanel==='settings'&&<StudyAudioPanel speed={speed} onSpeedChange={setAudioSpeed} continueListening={continueListening} onContinueChange={value=>{stop();setContinueListening(value)}}
                  arVoices={arVoiceGroups} enVoices={enVoiceGroups} selectedArVoice={effectiveArVoice} selectedEnVoice={effectiveEnVoice}
                  onArabicVoiceChange={v=>{stop();setSelectedArVoice(v)}} onEnglishVoiceChange={v=>{stop();setSelectedEnVoice(v)}}
                  onPreviewVoice={previewVoice} previewingVoice={previewingVoice} volume={listeningVolume} onVolumeChange={v=>{stop();setListeningVolume(v)}}
                  recordingAvailable={Boolean(currentRecordedPath)} recordingUrl={recordingUrl} recordingRef={recordingRef} onLoadRecording={loadRecording}/>}
                </div>
              </aside>}
            </div>
          </section></>}
        </>}
      </main>
    {isAdmin&&libraryDelete&&<Modal title={libraryDelete.kind==='subjects'?'تأكيد حذف المواد':'تأكيد حذف الشابترات'} subtitle="هذا الإجراء نهائي ولا يمكن التراجع عنه." onClose={()=>{if(!saving)setLibraryDelete(null)}}><div className="modal-body form-stack library-delete-confirm"><div className="library-delete-summary"><Trash2 size={23}/><div><strong>سيتم حذف المحتوى المحدد فقط</strong><p>{libraryDelete.counts.subjects?libraryDelete.counts.subjects+' مادة · ':''}{libraryDelete.counts.lessons} شابتر · {libraryDelete.counts.sections} فقرة، بما فيها الترجمات والشروح المرتبطة.</p></div></div><div className="library-delete-names">{libraryDelete.names.map((name,i)=><div key={i}><span>{i+1}</span><strong dir="auto">{name}</strong></div>)}</div><p className="helper-text">لن تُحذف العناصر الأخرى. الملفات المشتركة في التخزين لا تُحذف تلقائيًا.</p><div className="modal-actions"><button className="outline-btn" disabled={saving} onClick={()=>setLibraryDelete(null)}>إلغاء</button><button className="feedback-danger-btn" disabled={saving} onClick={confirmLibraryDelete}>{saving?'جارٍ الحذف…':'تأكيد الحذف النهائي ('+libraryDelete.ids.length+')'}</button></div></div></Modal>}
    {canReview&&!libraryDelete&&dialog==='subject-edit'&&<Modal wide title="إعدادات المادة" subtitle={subjectTitle} onClose={()=>setDialog('')}>
      <div className="modal-body form-stack curriculum-settings">
       <div className="curriculum-overview"><div><span>الشابترات</span><strong>{editingSubjectStats.lessons}</strong></div><div><span>الفقرات</span><strong>{editingSubjectStats.total}</strong></div><div><span>بانتظار الترجمة</span><strong>{editingSubjectStats.missing}</strong></div><div><span>معتمدة</span><strong>{editingSubjectStats.percent}%</strong></div></div>
       <div className="segmented curriculum-tabs" role="group" aria-label="أقسام إعدادات المادة"><button className={subjectSettingsTab==='general'?'is-active':''} onClick={()=>setSubjectSettingsTab('general')}>بيانات المادة</button><button className={subjectSettingsTab==='content'?'is-active':''} onClick={()=>setSubjectSettingsTab('content')}>الشابترات المرتبطة</button>{isAdmin&&<button className={subjectSettingsTab==='danger'?'is-active':''} onClick={()=>setSubjectSettingsTab('danger')}>إدارة متقدمة</button>}</div>
       {subjectSettingsTab==='general'&&<form className="form-stack" onSubmit={updateSubject}><section className="curriculum-setting-card"><h3><BookOpen size={18}/> المعلومات الأساسية</h3><label>اسم المادة<input required maxLength={120} value={subjectTitle} onChange={e=>setSubjectTitle(e.target.value)}/></label><label>الوصف بالعربية<textarea rows={4} dir="rtl" lang="ar" maxLength={650} value={descriptionAr} onChange={e=>setDescriptionAr(e.target.value)}/></label><label>Course description — English<textarea rows={4} dir="ltr" lang="en" maxLength={650} value={descriptionEn} onChange={e=>setDescriptionEn(e.target.value)}/></label>{isAdmin&&<button type="button" className="outline-btn" disabled={saving||descriptionBusy} onClick={async()=>{if(false)return setError('توليد وصف جديد يتطلب اتصالًا بالإنترنت. يمكنك تعديل الوصف المحفوظ محليًا.');if((descriptionAr.trim()||descriptionEn.trim())&&!window.confirm('إعداد وصف جديد باللغتين بدل الوصف الحالي؟'))return;setDescriptionBusy(true);try{const result=await api.generateSubjectDescription(editingSubjectId);setDescriptionAr(result.ar);setDescriptionEn(result.en);}catch(e){setError(shortError(e))}finally{setDescriptionBusy(false)}}}>{descriptionBusy?<HsaLoader size={16}/>:<Sparkles size={16}/>} {descriptionBusy?'جارٍ تحليل المنهج…':'توليد وصف أكاديمي باللغتين'}</button>}<p className="helper-text">يُبنى الوصف من عناوين الدروس ويُترجم على جهازك؛ راجعه قبل الحفظ.</p></section><div className="modal-actions"><button type="button" className="outline-btn" onClick={()=>setDialog('')}>إلغاء</button><button className="primary-btn" disabled={saving||descriptionBusy}><Check size={16}/> حفظ بيانات المادة</button></div></form>}
       {subjectSettingsTab==='content'&&<section className="curriculum-setting-card"><h3><FolderOpen size={18}/> الشابترات المرتبطة</h3>{library.lessons.filter(l=>l.subject_id===editingSubjectId).map(l=><div className="curriculum-lesson-row" key={l.id}><div><strong dir="auto">{l.title}</strong><small>{library.sections.filter(s=>s.lesson_id===l.id).length} فقرة · {l.is_published?'منشور':'مخفي'}</small></div><button className="outline-btn" onClick={()=>startChapterSettings(l)}>إعدادات الشابتر <ChevronLeft size={15}/></button></div>)}{!editingSubjectStats.lessons&&<p className="helper-text">لم يُرفع منهج لهذه المادة بعد.</p>}{isAdmin&&<button className="primary-btn" onClick={()=>{setSubjectId(editingSubjectId);startImport()}}><Upload size={16}/> استيراد شابتر</button>}</section>}
       {subjectSettingsTab==='danger'&&isAdmin&&<section className="curriculum-setting-card curriculum-danger"><h3><Trash2 size={18}/> حذف المادة</h3><p>حذف المادة يؤدي إلى حذف جميع دروسها وفقراتها نهائيًا. يتطلب اتصالًا بالإنترنت.</p><button className="outline-btn danger-btn" disabled={saving} onClick={()=>requestLibraryDelete('subjects',[editingSubjectId])}>حذف المادة نهائيًا</button></section>}
      </div>
    </Modal>}
    {canReview&&!libraryDelete&&dialog==='lesson-settings'&&activeLesson&&<Modal wide title="إعدادات الشابتر" subtitle={activeLesson.title} onClose={()=>setDialog('')}>
      <div className="modal-body form-stack curriculum-settings">
       <div className="curriculum-overview"><div><span>الفقرات</span><strong>{lessonStats.total}</strong></div><div><span>مترجمة</span><strong>{lessonStats.translated}</strong></div><div><span>ترجمة ناقصة</span><strong>{lessonStats.missing}</strong></div><div><span>معتمدة</span><strong>{lessonStats.percent}%</strong></div></div>
       <section className="curriculum-setting-card"><h3><BookOpen size={18}/> بيانات الشابتر والنشر</h3><div className="curriculum-lesson-row"><div><strong dir="auto">{activeLesson.title}</strong><small>{activeLesson.is_published?'منشور للمستخدمين':'مخفي عن المستخدمين'}</small></div><button className="outline-btn" onClick={()=>{setEditingLessonTitle(activeLesson.title);setDialog('lesson-edit')}}><Pencil size={15}/> تعديل الاسم</button></div>{isAdmin&&<button className="outline-btn" disabled={!!visibilityBusy} onClick={()=>changeVisibility(activeLesson)}>{activeLesson.is_published?<EyeOff size={16}/>:<Eye size={16}/>} {activeLesson.is_published?'إخفاء المنهج':'نشر المنهج'}</button>}</section>
       <section className="curriculum-setting-card"><h3><Languages size={18}/> إدارة الفقرات والترجمة</h3><p>راجع النص الأصلي والترجمة من مكان واحد.</p><div className="curriculum-action-grid"><button className="outline-btn" onClick={()=>{stop();setDocumentMode('review');setScreen('reader');setDialog('')}}><ShieldCheck size={17}/> التدقيق والاعتماد</button><button className="outline-btn" onClick={editSection} disabled={!current}><Pencil size={16}/> تعديل الفقرة الحالية</button>{isAdmin&&<><button className="outline-btn" onClick={()=>{setConsent(false);setBulkIncludeExplanations(false);setBulkReplaceTranslation(false);setDialog('generate-lesson')}}><Languages size={16}/> ترجمة المنهج كاملًا</button><button className="outline-btn" onClick={()=>{setConsent(false);setDialog('translate-one')}} disabled={!current}><Languages size={16}/> تحسين ترجمة الفقرة</button></>}</div></section>
       {isAdmin&&<details className="curriculum-setting-card curriculum-danger"><summary>إدارة متقدمة</summary><p>حذف المنهج يزيل فقراته وترجماته من المكتبة نهائيًا.</p><button className="outline-btn danger-btn" disabled={saving} onClick={deleteLesson}><Trash2 size={15}/> حذف المنهج</button></details>}
      </div>
    </Modal>}
    {canReview&&dialog==='lesson-edit'&&<Modal title="تعديل اسم الدرس" onClose={()=>setDialog('')}>
      <form className="modal-body form-stack" onSubmit={renameLesson}>
        <label>اسم الدرس<input required value={editingLessonTitle} onChange={e=>setEditingLessonTitle(e.target.value)}/></label>
        <div className="modal-actions"><button type="button" className="outline-btn" onClick={()=>setDialog('')}>إلغاء</button><button className="primary-btn" disabled={saving}><Check size={16}/> حفظ</button></div>
      </form>
    </Modal>}

    {isAdmin&&dialog==='subject'&&<Modal title="إضافة مادة دراسية" subtitle="اكتب اسم المادة فقط، ثم أرفق المنهج لإنشاء وصفه." onClose={()=>setDialog('')}>
      <form className="modal-body form-stack" onSubmit={createSubject}><label>اسم المادة<input value={subjectTitle} onChange={e=>setSubjectTitle(e.target.value)} required maxLength={120} placeholder="مثال: بحوث عمليات"/></label>
        <div className="curriculum-auto-description"><Sparkles size={22}/><div><strong>وصف تلقائي من المنهج</strong><p>بعد استيراد الملف، تُصاغ نبذة أكاديمية جديدة بالعربية والإنجليزية من محتوى المنهج، دون نسخ عناوينه أو فقراته.</p></div></div>
        <div className="modal-actions"><button type="button" className="outline-btn" onClick={()=>setDialog('')}>إلغاء</button><button className="primary-btn" disabled={saving}>{saving&&<HsaLoader size={16}/>}<Plus size={16}/> إضافة المادة</button></div>
      </form>
    </Modal>}

    {isAdmin&&dialog==='import'&&<Modal wide title="استيراد درس جديد" subtitle="يُحفظ الملف الأصلي، ويمكن مراجعة النص المستخرج للمقاطع والترجمة." onClose={()=>setDialog('')}>
      <div className="modal-body form-stack">
        <label>المادة الدراسية<select value={draft?.subject_id||subjectId||''} onChange={e=>{setSubjectDescriptionAuto(null);setSubjectId(e.target.value);setDraft(d=>d?{...d,subject_id:e.target.value}:d)}} disabled={!library.subjects.length}>
          {!library.subjects.length&&<option value="">أنشئ مادة أولًا</option>}
          {library.subjects.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}
        </select></label>
        <label className="upload-zone"><input type="file" accept=".pdf,.docx,.txt,.md" onChange={selectFile} disabled={saving} aria-label="اختيار ملف دراسي"/>{saving?<HsaLoader size={36}/>:<Upload size={28}/>}<strong>{saving?'جاري استخراج المحتوى...':'اختر ملف PDF أو Word أو TXT أو MD'}</strong><small>الملف يُفحص على جهازك أولًا، ثم تُراجع الفقرات قبل الحفظ</small></label>
        <div className="import-toolbar"><button type="button" className="outline-btn" onClick={()=>{
          setDraft({file:null,title:'درس جديد',text:'',autoChapters:false,autoTranslate:true,autoExplain:false,aiConsent:false,subject_id:subjectId||library.subjects[0]?.id});
          setImportWarnings([]);
        }}><Pencil size={15}/> كتابة أو لصق نص بدل رفع ملف</button></div>
        {draft&&<>{draft.fromLessonId&&<div className="short-copy-banner"><BookOpen size={18}/><span><strong>تجهيز نسخة بمقاطع قصيرة</strong> — سيبقى الدرس الأصلي وتعديلاته كما هي. راجع المقاطع أدناه قبل الحفظ.</span></div>}
          <label>عنوان الدرس<input value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
          <div className="import-stats"><FileText size={17}/> {draft.file?.name||'نص أُدخل يدويًا'} — {importPreview.length} دروس — {importPreview.reduce((sum,c)=>sum+c.sections.length,0)} فقرات — لغة المصدر {sourceLanguage(draft.text)==='ar'?'العربية':'الإنجليزية'}</div>
          {!draft.pdfStudy&&<label className="checkbox-line"><input type="checkbox" checked={draft.autoChapters} onChange={e=>setDraft({...draft,autoChapters:e.target.checked})}/> اكتشاف الفصول والوحدات والمحاضرات بالعربية أو الإنجليزية تلقائيًا. ويمكن إيقافه لحفظ الملف كدرس واحد.</label>}
          {draft.pdfStudy&&<p className="helper-text">{draft.pdfStudy.totalPages} صفحة · تُحفظ كل فقرة مرتبطة بصفحتها.</p>}
          <section className="curriculum-setting-card"><h3><Sparkles size={18}/> وصف المادة تلقائيًا</h3>{importHasContent?<><p className="curriculum-description-preview">ستُصاغ نبذة أكاديمية أصلية بالعربية والإنجليزية بعد حفظ المنهج، من عناوين الدروس باستخدام المترجم المحلي.</p><label className="checkbox-line"><input type="checkbox" checked={shouldUpdateDescription} disabled={saving} onChange={e=>setSubjectDescriptionAuto(e.target.checked)}/> {importSubject?.description?.trim()?"تحديث وصف المادة باللغتين":"توليد وصف باللغتين عند حفظ المنهج"}</label></>:<p className="helper-text">لم يُستخرج نص كافٍ لتوليد وصف موثوق.</p>}</section><section className="auto-explanation-box">
            <div className="auto-explanation-title"><Languages size={18}/><strong>ترجمة علمية محلية</strong></div>
            <p>بعد رفع الملف، يُقسّم النص إلى مقاطع قصيرة متصلة بالمعنى وتُترجم جميع المقاطع إلى العربية تلقائيًا، مع الاحتفاظ بالنص الإنجليزي حرفيًا وبترتيبه.  في الوضع المدمج تسمع كل مقطع إنجليزيًا، ثم ترجمته العربية مباشرة، ثم المقطع التالي. الترجمات الآلية تحتاج مراجعة للمصطلحات العلمية.</p>
            <div className={'ai-service-status '+(aiReadiness.ready?'ai-service-ready':'ai-service-offline')}>
              {aiReadiness.checked?(aiReadiness.ready?<CheckCircle2 size={16}/>:<AlertTriangle size={16}/>):<HsaLoader size={16}/>}
              {aiReadiness.message||'جارٍ فحص الخدمة...'}
            </div>
            <label className="checkbox-line"><input type="checkbox" checked={!!draft.autoTranslate} disabled={saving} onChange={e=>setDraft({...draft,autoTranslate:e.target.checked})}/> <strong>ترجمة عربية تلقائية للملف كاملًا</strong> لكل مقطع مطابق</label>
            {(draft.autoTranslate||draft.autoExplain)&&<p className="helper-text">عند اختيار الحفظ والترجمة، تُترجم الفقرات على جهازك دون إرسالها خارجيًا. يمكن حفظ الملف دون ترجمة بإلغاء الخيار.</p>}
          </section>
          <details className="curriculum-setting-card"><summary>معاينة النص المستخرج</summary><label>النص المستخرج<textarea readOnly={!!draft.pdfStudy} className="extracted-text" dir="auto" rows={11} value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})}/></label></details>
          {importWarnings.map((warning,i)=><p className="restriction" key={i}><AlertTriangle size={16}/>{warning}</p>)}
          {!!importPreview.length&&<details className="import-preview curriculum-preview"><summary>معاينة توزيع الدروس والفقرات قبل الحفظ</summary>
            {importPreview.slice(0,6).map((chapter,i)=><div className="import-preview-item" key={i}>
              <strong>{i+1}. {chapter.title||'درس بلا عنوان'} — {chapter.sections.length} فقرة</strong>
              <div className="short-passage-preview">{chapter.sections.slice(0,3).map((passage,j)=>
                <div key={j}><span>المقطع {j+1}</span><p dir="auto">{passage.slice(0,255)}{passage.length>255?'…':''}</p></div>)}
                {chapter.sections.length>3&&<small>… وبقية المقاطع بنفس الطول التقريبي</small>}
              </div>
            </div>)}
            {importPreview.length>6&&<p className="helper-text">باقي {importPreview.length-6} دروس أخرى ستُحفظ بعد التأكيد.</p>}
          </details>}
          <p className="helper-text">راجع ترتيب الفصول والأرقام والمعادلات قبل الحفظ. ملفات PDF الممسوحة ضوئيًا تحتاج OCR ولن تُستخرج صورها كنص تلقائيًا.</p>
        </>}
        {demo&&<p className="demo-warning"><Info size={16}/> في وضع التجربة يمكنك استيراد النص وقراءته مؤقتًا، لكن التحديث سيزيله.</p>}
        <div className="modal-actions"><button className="outline-btn" onClick={()=>setDialog('')}>إلغاء</button><button className="primary-btn" disabled={(!draft?.text?.trim()&&!/\.pdf$/i.test(draft?.file?.name||''))||!draft.subject_id||saving} onClick={saveImport}>{saving&&<HsaLoader size={16}/>}<Check size={17}/> {(draft?.autoTranslate||draft?.autoExplain)&&!demo?'حفظ وترجمة المنهج':'حفظ المنهج'}</button></div>
      </div>
    </Modal>}

    {isAdmin&&dialog==='generate-lesson'&&<Modal title="ترجمة الدرس وتحسين المصطلحات" subtitle="ترجمة جميع الفقرات دفعة واحدة دون توليد يدوي لكل فقرة." onClose={()=>setDialog('')}>
      <div className="modal-body form-stack">
        <p className="helper-text">تُترجم الفقرات غير المترجمة تلقائيًا. تُحفظ النسخة الإنجليزية كما هي، ويجري التحقق من الأرقام والرموز. الترجمات التي اعتمدها المشرف يدويًا لن تُمس.</p>
        <div className={'ai-service-status '+(aiReadiness.ready?'ai-service-ready':'ai-service-offline')}>
          {!aiReadiness.checked?<HsaLoader size={18}/>:aiReadiness.ready?<CheckCircle2 size={16}/>:<AlertTriangle size={16}/>} {aiReadiness.message||'جارٍ فحص خدمة الترجمة'}
        </div>
        <label className="checkbox-line"><input type="checkbox" checked={bulkReplaceTranslation} onChange={e=>setBulkReplaceTranslation(e.target.checked)}/> تحسين الترجمات الآلية أو القديمة غير المعتمدة، وليس الاكتفاء بالفقرات الناقصة</label>
        <p className="helper-text">تتم المعالجة في جهازك دون إرسال النص إلى أي خدمة خارجية.</p>
        <div className="modal-actions">
          <button className="outline-btn" onClick={()=>setDialog('')}>إلغاء</button>
          <button className="primary-btn" disabled={!aiReadiness.ready||!activeLesson||autoProgress?.status==='running'} onClick={()=>{
            if(lessonSections.length>5000)return setError('الحد الأقصى 5000 فقرة في الملف.');
            setDialog('');
            void automaticallyGenerateCourse([activeLesson.id],studyLevel,{translate:true,explain:false,replace:bulkReplaceTranslation});
          }}><Languages size={16}/> ترجمة الدرس كاملًا</button>
        </div>
      </div>
    </Modal>}

    {isAdmin&&dialog==='translate-one'&&<Modal title="تحسين الترجمة العربية" subtitle="ينشئ المترجم المحلي مسودة مستقلة. راجعها ثم احفظ ما توافق عليه." onClose={()=>{if(!processing)setDialog('')}}>
      <div className="modal-body form-stack">
        <p className="helper-text">ستُقارن المعادلات والأرقام بالإنجليزية ويُراجع النص العربي مرة ثانية. الترجمة الأصلية الموجودة لن تتغيّر إلا بعد حفظك للمسودة في شاشة التعديل.</p>
        <div className={'ai-service-status '+(aiReadiness.ready?'ai-service-ready':'ai-service-offline')}>{!aiReadiness.checked&&<HsaLoader size={18}/>} {aiReadiness.message||'جارٍ فحص الخدمة'}</div>
        <p className="helper-text">تتم المعالجة على جهازك دون إرسال النص.</p>
        <div className="modal-actions"><button className="outline-btn" disabled={processing} onClick={()=>setDialog('')}>إلغاء</button>
          <button className="primary-btn" disabled={!aiReadiness.ready||processing} onClick={translateCurrent}>{processing&&<HsaLoader size={16}/>}<Languages size={16}/> إعداد ترجمة دقيقة للمراجعة</button>
        </div>
      </div>
    </Modal>}

    {false&&isAdmin&&dialog==='generate'&&<Modal title="توليد الشرح تلقائيًا" subtitle="سيظهر الشرح أولًا كمسودة قابلة للتعديل قبل حفظها." onClose={()=>{if(!processing)setDialog('')}}>
      <div className="modal-body form-stack">
        <div className="generation-note">
          <BookOpen size={20}/>
          <div><strong>ماذا سيتم إعداده؟</strong>
            <p>ترجمة أكاديمية وشرح باللغتين مع قراءة صوتية.</p>
          </div>
        </div>
        {!aiReadiness.ready&&<div className="generation-service-status" role="status">
          <strong><Info size={15}/> الشرح الذكي غير مفعل حتى الآن</strong>
          <span>المواد محفوظة ويمكن قراءتها صوتيًا، لكن إنشاء شرح عربي وإنجليزي جديد يحتاج تفعيل خدمة التوليد من إعدادات الاستضافة. يمكنك تحريره يدويًا الآن.</span>
          <a href="https://app.netlify.com/projects/kaada-pro" target="_blank" rel="noreferrer">فتح إعدادات الموقع للمشرف</a>
        </div>}
        <label>مستوى الشرح<select value={studyLevel} onChange={e=>setStudyLevel(e.target.value)}><option value="basic">مبسّط — للفهم الأولي</option><option value="intermediate">متوسط — شرح متوازن</option><option value="advanced">متقدم — شرح مفصل</option></select></label>
        <p className="helper-text">تتم المعالجة على جهازك دون إرسال النص.</p>
        {demo&&<p className="demo-warning"><Info size={16}/> التوليد غير متاح في الوضع التجريبي.</p>}
        <div className="modal-actions">
          <button className="outline-btn" disabled={processing} onClick={editSection}><Pencil size={15}/> تحرير المحتوى يدويًا</button>
          <button className="primary-btn" disabled={processing||demo||!aiReadiness.ready} onClick={processTranslation}>{processing&&<HsaLoader size={16}/>}<Sparkles size={16}/> توليد مسودة قابلة للتعديل</button>
        </div>
      </div>
    </Modal>}

    {canReview&&dialog==='edit'&&<Modal wide title="تعديل الترجمة" subtitle="كل تغيير تحفَظه هنا سيظهر في القارئ ويُستخدم عند القراءة الصوتية." onClose={()=>setDialog('')}>
      <div className="modal-body form-stack edit-form">
        
        <section className="editor-section">
          <h3><Languages size={17}/> الترجمة العربية</h3>
          <p>راجع دقة الترجمة ومطابقتها للنص الأصلي.</p>
          
          <textarea dir="rtl" rows={4} aria-label="الترجمة العربية" value={editDraft.content_ar||''} onChange={e=>setEditDraft(prev=>({...prev,content_ar:e.target.value}))} placeholder="اكتب الترجمة العلمية للفقرة هنا..."/>
        </section>
        <details className="editor-advanced"><summary>خيارات إضافية: تعديل النص الأصلي ورفع تسجيل صوتي</summary>
          <div className="editor-extras">
            <label>النص الأصلي<textarea dir={originalLanguage==='ar'?'rtl':'ltr'} rows={4} value={editDraft.content_en||''} onChange={e=>setEditDraft(prev=>({...prev,content_en:e.target.value}))}/></label>
            <p className="helper-text">تعديل النص الأصلي يغيّر ما يُقرأ من الملف في هذا الدرس، لذا استخدمه لتصحيح أخطاء الاستخراج فقط.</p>
            {isAdmin&&<div className="audio-upload-box"><strong><FileAudio size={17}/> رفع تسجيلات صوتية (اختياري)</strong><p>يمكن رفع تسجيل لكل لغة.</p>
              <div className="audio-upload-grid">{tracks.map(option=><label key={option.id} className="audio-upload-input">{option.label}<input type="file" accept="audio/*" disabled={demo||saving} onChange={e=>handleAudioFile(e,option.id)}/></label>)}</div>
            </div>}
          </div>
        </details>
        <label className="checkbox-line translation-approval"><input type="checkbox" checked={translationApproved} onChange={e=>setTranslationApproved(e.target.checked)} disabled={!editDraft.content_ar?.trim()}/> راجعت الترجمة العربية وقارنت المصطلحات العلمية والأرقام بالنص الأصلي (اعتماد بشري).</label>
        <div className="modal-actions">
          <button className="outline-btn" onClick={()=>setDialog('')} disabled={saving}>إلغاء</button>
          <button className="primary-btn" onClick={saveEdit} disabled={saving}>{saving&&<HsaLoader size={16}/>}<Check size={17}/> حفظ الترجمة</button>
        </div>
      </div>
    </Modal>}


    {dialog==='global-search'&&<Modal wide title="بحث" onClose={()=>setDialog('')}>
      <div className="modal-body global-search-modal-body">
       {publicAllowed('reader')
        ?<ReaderAdvancedSearch library={library} activeLessonId={lessonId} autoFocus
          onOpenResult={(targetLessonId,targetSectionId)=>{
           setDialog('');openLesson(targetLessonId,targetSectionId);
           requestAnimationFrame(()=>document.querySelector('.reading-paper')?.scrollIntoView({behavior:'smooth',block:'start'}));
          }}/>
        :<div className="inline-alert" role="status">تم إخفاء قارئ الدروس عن الزوار من إعدادات المنصة؛ البحث في محتواه غير متاح حاليًا.</div>}
      </div>
     </Modal>}
  </div>;
}
