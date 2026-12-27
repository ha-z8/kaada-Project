import {useCallback,useState} from 'react';
import {
 BookOpen,Headphones,Languages,FileText,ShieldCheck,
 Volume2,CheckCircle2,Sparkles,SunMoon,Globe2,
 Mail,Link2,Settings2,Info,Heart,Search,UserRound,Library
} from 'lucide-react';
import {DEFAULT_SITE_SETTINGS,SOCIAL_PLATFORMS,normalizeSiteSettings,socialHref} from '../lib/siteSettings.js';
import {SOCIAL_BRANDS} from '../lib/socialBrands.js';
import {teamAvatarPublicUrl} from '../lib/teamAvatars.js';
import {getAvatarFrame,avatarImageGeometry} from '../lib/avatarFrame.js';
import TeamImageViewer from './TeamImageViewer.jsx';
import AboutNarration from './AboutNarration.jsx';

const FEATURE_ICONS={
 book:BookOpen,library:Library,file:FileText,language:Languages,headphones:Headphones,
 speaker:Volume2,heart:Heart,settings:Settings2,sun:SunMoon,check:CheckCircle2,
 sparkles:Sparkles,search:Search,user:UserRound,shield:ShieldCheck,
};
function BrandIcon({platform,size=21}){
 if(platform==='email')return <Mail size={size}/>;
 if(platform==='website')return <Globe2 size={size}/>;
 const logo=SOCIAL_BRANDS[platform];
 if(!logo)return <Link2 size={size}/>;
 return <svg aria-hidden="true" width={size} height={size}
   viewBox={logo.viewBox||'0 0 24 24'} focusable="false"
   fill="currentColor" role="img">
  {logo.paths.map((path,i)=><path key={i} d={path}/>)}
 </svg>;
}
export function SocialLinks({links=[],className='',compact=false}){
 const visible=links.filter(s=>socialHref(s.platform,s.url));
 if(!visible.length)return null;
 return <div className={'about-social-links '+className}>
  {visible.map((item,i)=>{
   const platform=SOCIAL_PLATFORMS.find(p=>p.id===item.platform);
   const label=platform?.label||'رابط';
   return <a key={item.id||i} href={socialHref(item.platform,item.url)}
     target={item.platform==='email'?undefined:'_blank'}
     rel={item.platform==='email'?undefined:'noopener noreferrer'}
     title={label} aria-label={'زيارة حساب '+label}
     data-platform={item.platform}
     className={'about-social-link'+(compact?' is-compact':'')}>
     <BrandIcon platform={item.platform} size={compact?20:22}/>
     {!compact&&<span>{label}</span>}
   </a>;
  })}
 </div>;
}
export function TeamAvatar({member,scale=1,onImageSize}){
 const [imageDimensions,setImageDimensions]=useState(null);
 const imageUrl=teamAvatarPublicUrl(member?.avatarPath);
 const initial=String(member?.name||'').trim().slice(0,1)||'؟';
 const frame=getAvatarFrame(member);
 const width=frame.width*scale,height=frame.height*scale;
 const natural=imageDimensions?.url===imageUrl?imageDimensions:null;
 const image=natural?avatarImageGeometry(member,natural.width,natural.height,scale):null;
 return <span className="about-member-avatar"
   style={{width,height,minWidth:width,flex:'0 0 auto'}}
   aria-label={'صورة '+(member?.name||'عضو الفريق')}>
  <span className="about-avatar-initial" aria-hidden="true"
    style={{fontSize:Math.round(Math.min(width,height)*.43)}}>{initial}</span>
  {imageUrl&&<img key={imageUrl} src={imageUrl} loading="lazy" decoding="async" draggable={false}
    width={Math.round(width)} height={Math.round(height)}
    alt={'الصورة الشخصية لـ '+member.name}
    style={image?{
      inset:'auto',right:'auto',bottom:'auto',left:image.left,top:image.top,
      width:image.width,height:image.height,maxWidth:'none',maxHeight:'none',objectFit:'fill'
    }:undefined}
    onLoad={e=>{
      const img=e.currentTarget;
      const size={url:imageUrl,width:img.naturalWidth,height:img.naturalHeight};
      setImageDimensions(size);
      onImageSize?.({width:size.width,height:size.height});
    }}
    onError={e=>{e.currentTarget.style.display='none'}}/>}
 </span>;
}
export default function AboutPage({
 settings=DEFAULT_SITE_SETTINGS,onSettings,onBack,preview=false,
 backLabel='ابدأ الدراسة',narrationVoice='',narrationVoices,
 onNarrationVoiceChange,narrationSpeed=1,onNarrationSpeedChange,narrationVolume=1
}){
 const site=normalizeSiteSettings(settings);
 const [viewedMember,setViewedMember]=useState(null);
 const closeViewer=useCallback(()=>setViewedMember(null),[]);
 const renderSection=id=>{
  if(site.hiddenSections.includes(id))return null;
  switch(id){
   case 'mission':return <section className="about-section" key={id}><h2>{site.missionTitle}</h2><p>{site.mission}</p>
    {!!site.highlights.length&&<ul className="about-points">{site.highlights.map(item=><li key={item.id}><CheckCircle2 size={20}/>{item.text}</li>)}</ul>}</section>;
   case 'features':return <section className="about-section" key={id}><h2>{site.featuresTitle}</h2>
    <dl className="about-features">{site.features.map(({id,icon,title,text})=>{const Icon=FEATURE_ICONS[icon]||BookOpen;return <div key={id}><Icon size={24} aria-hidden="true"/><dt>{title}</dt><dd>{text}</dd></div>;})}</dl></section>;
   case 'steps':return <section className="about-section" key={id}><h2>{site.stepsTitle}</h2><ol className="about-steps">{site.steps.map(step=><li key={step.id}><strong>{step.title}</strong><p>{step.text}</p></li>)}</ol></section>;
   case 'sample':return <section className="about-section" key={id}><h2>{site.sampleTitle}</h2><p dir="ltr">{site.sampleEnglish}</p><p>{site.sampleArabic}</p></section>;
   case 'notes':return <section className="about-section" key={id}><h2>{site.notesTitle}</h2><ul className="about-points">{site.notes.map(note=><li key={note.id}><Info size={20}/>{note.text}</li>)}</ul></section>;
   case 'team':return <section className="about-section about-team-section" key={id}><h2>{site.teamTitle}</h2>
    {site.team.length?<div className="about-team">{site.team.map(member=><article key={member.id}>
     {teamAvatarPublicUrl(member.avatarPath)?<button type="button" className="about-member-photo-trigger" aria-label={'عرض صورة '+member.name+' بحجم كبير'} onClick={()=>setViewedMember(member)}><TeamAvatar member={member}/></button>:<TeamAvatar member={member}/>}
     <div><h3>{member.name}</h3>{member.role&&<strong>{member.role}</strong>}{member.bio&&<p>{member.bio}</p>}<SocialLinks links={member.socials} compact/></div>
    </article>)}</div>:<p>{site.teamEmpty}</p>}</section>;
   default:return null;
  }
 };
 return <div className="about-page">
  <header className="about-hero">
   <img src="/hsa-logo.svg" width="200" height="125" alt={'شعار '+site.siteName}/>
   <h1>{site.aboutTitle}</h1>
   <p>{site.aboutIntro}</p>
   <div className="about-hero-actions">
    {onBack&&<button type="button" onClick={onBack} className="primary-btn">{preview?'العودة للإعدادات':backLabel}</button>}
    {onSettings&&<button type="button" className="outline-btn" onClick={onSettings}><Settings2 size={18}/> تخصيص الصفحة</button>}
   </div>
  </header>
  {!preview&&site.aboutNarrationEnabled&&<div className="about-narration-slot">
   <AboutNarration settings={site}
    voiceName={narrationVoice} voiceGroups={narrationVoices}
    onVoiceChange={onNarrationVoiceChange}
    speed={narrationSpeed} onSpeedChange={onNarrationSpeedChange}
    volume={narrationVolume}/>
  </div>}
  {site.sectionOrder.map(renderSection)}
  {viewedMember&&<TeamImageViewer member={viewedMember} onClose={closeViewer}/>}
 </div>;
}
