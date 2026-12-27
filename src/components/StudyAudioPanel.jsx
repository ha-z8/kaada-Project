import {Check,Download,Headphones,Play,Settings2,Square} from 'lucide-react';
import VoiceCompatibilitySetup from './VoiceCompatibilitySetup.jsx';
import StudySettingsGroup from './StudySettingsGroup.jsx';
const SPEEDS=[.75,.85,1,1.15,1.3,1.5,2];
function VoiceSelection({language,groups,selected,onSelect,onPreview,previewing}){
 const choices=[...(groups?.male||[]),...(groups?.female||[])];
 return <div role="group" aria-label={language==='ar'?'الصوت العربي':'الصوت الإنجليزي'}><h3>{language==='ar'?'الصوت العربي':'الصوت الإنجليزي'}</h3>{choices.map(v=><div key={v.id} className="studio-voice-row"><button type="button" className="studio-voice-name" aria-pressed={selected===v.id} onClick={()=>onSelect(v.id)}><span><strong dir="auto">{v.label}</strong><small>{v.quality==='studio'?'جودة عالية، ':''}{v.ready?'جاهز':'يحتاج تنزيلًا'}</small></span>{selected===v.id&&<Check size={18}/>}</button><button type="button" className="icon-btn" disabled={!v.ready} aria-label={'تجربة '+v.label} title="تجربة الصوت" onClick={()=>onPreview(language,v.id)}>{previewing===language+':'+v.id?<Square size={17}/>:<Play size={17}/>}</button></div>)}</div>;
}
export default function StudyAudioPanel({
 continueListening,onContinueChange,speed,onSpeedChange,
 arVoices,enVoices,selectedArVoice,selectedEnVoice,onArabicVoiceChange,onEnglishVoiceChange,
 onPreviewVoice,previewingVoice='',volume=1,onVolumeChange=()=>{},
 recordingAvailable=false,recordingUrl='',recordingRef,onLoadRecording,
}){
 return <div className="studio-settings">
  <StudySettingsGroup title="التشغيل" summary={'السرعة '+speed+'×'} icon={Settings2} initiallyOpen>
   <label className="hsa-setting-line">سرعة القراءة<select value={speed} onChange={e=>onSpeedChange(Number(e.target.value))}>{SPEEDS.map(v=><option key={v} value={v}>{v}×</option>)}</select></label>
   <label className="hsa-setting-line">مستوى الصوت<input type="range" min="0.2" max="1" step="0.1" value={volume} onChange={e=>onVolumeChange(Number(e.target.value))}/></label>
   <label className="hsa-switch-row"><input type="checkbox" checked={continueListening} onChange={e=>onContinueChange(e.target.checked)}/><span>انتقل للمقطع التالي تلقائيًا</span></label>
  </StudySettingsGroup>
  <StudySettingsGroup title="الأصوات" summary="العربية والإنجليزية" icon={Headphones}>
   <VoiceSelection language="ar" groups={arVoices} selected={selectedArVoice} onSelect={onArabicVoiceChange} onPreview={onPreviewVoice} previewing={previewingVoice}/>
   <VoiceSelection language="en" groups={enVoices} selected={selectedEnVoice} onSelect={onEnglishVoiceChange} onPreview={onPreviewVoice} previewing={previewingVoice}/>
  </StudySettingsGroup>
  <StudySettingsGroup title="تنزيل الأصوات" summary="للعمل دون إنترنت" icon={Download}><VoiceCompatibilitySetup onPrepared={(lang,id)=>lang==='ar'?onArabicVoiceChange(id):onEnglishVoiceChange(id)}/></StudySettingsGroup>
   {recordingAvailable&&<details className="recording-more">
     <summary>تسجيل مرفوع من المشرف (اختياري)</summary>
     <p>تسجيل مستقل لهذا المقطع ولا يحل محل القراءة المزدوجة.</p>
     <button type="button" className="outline-btn" onClick={onLoadRecording}>فتح التسجيل</button>
     {recordingUrl&&<audio ref={recordingRef} controls preload="none" src={recordingUrl} aria-label="التسجيل الصوتي"/>}
   </details>}
 </div>;
}
