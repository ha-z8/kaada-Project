import {useEffect,useRef,useState} from 'react';
import {Maximize,Minimize,Pause,PictureInPicture2,Play,RotateCcw,RotateCw,Volume1,Volume2,VolumeX,X} from 'lucide-react';
import HsaLoader from './HsaLoader.jsx';
import {formatVideoTime} from '../lib/introVideo.js';

const SPEEDS=[0.5,0.75,1,1.25,1.5,2];
// iPhones ignore volume changes made by a page, so a slider there would do nothing.
const canSetVolume=()=>{const probe=document.createElement('video');probe.volume=.5;return probe.volume===.5};

/** The site's own video controls. The bar sits below the picture so it never covers its captions. */
export default function VideoPlayer({src,poster,width,height,label,downloading,progress,onError,onClose}){
 const frame=useRef(null),video=useRef(null),idleTimer=useRef(null);
 const [playing,setPlaying]=useState(false);
 const [ended,setEnded]=useState(false);
 const [loading,setLoading]=useState(true);
 const [time,setTime]=useState(0);
 const [duration,setDuration]=useState(0);
 const [buffered,setBuffered]=useState(0);
 const [volume,setVolume]=useState(1);
 const [muted,setMuted]=useState(false);
 const [speed,setSpeed]=useState(1);
 const [full,setFull]=useState(false);
 const [idle,setIdle]=useState(false);
 const [volumeControl]=useState(canSetVolume);
 const busy=downloading||loading;

 const toggle=()=>{const v=video.current;if(v.paused)v.play().catch(()=>{});else v.pause()};
 const seek=value=>{const v=video.current;if(!v.duration)return;v.currentTime=Math.min(v.duration,Math.max(0,value));setTime(v.currentTime)};
 // Read at once as well as on the event, which arrives late for quick presses.
 const readVolume=()=>{setVolume(video.current.volume);setMuted(video.current.muted)};
 const changeVolume=value=>{const v=video.current;v.volume=Math.min(1,Math.max(0,value));v.muted=v.volume===0;readVolume()};
 const toggleMute=()=>{const v=video.current;if(v.muted&&v.volume===0)v.volume=.5;v.muted=!v.muted;readVolume()};
 const changeSpeed=value=>{const v=video.current;v.defaultPlaybackRate=value;v.playbackRate=value;setSpeed(value)};
 const toggleFull=()=>{
  if(document.fullscreenElement)document.exitFullscreen();
  else if(frame.current.requestFullscreen)frame.current.requestFullscreen().catch(()=>{});
  else video.current.webkitEnterFullscreen?.();
 };
 const togglePip=()=>{(document.pictureInPictureElement?document.exitPictureInPicture():video.current.requestPictureInPicture()).catch(()=>{})};
 const wake=()=>{setIdle(false);clearTimeout(idleTimer.current);idleTimer.current=setTimeout(()=>setIdle(true),2600)};
 useEffect(()=>{
  const onFull=()=>setFull(document.fullscreenElement===frame.current);
  document.addEventListener('fullscreenchange',onFull);
  return()=>{document.removeEventListener('fullscreenchange',onFull);clearTimeout(idleTimer.current)};
 },[]);
 const onKeyDown=event=>{
  wake();
  if(event.ctrlKey||event.metaKey||event.altKey||event.target.closest('input,select'))return;
  const v=video.current,key=event.code;
  if(key==='Space'&&event.target.closest('button'))return;
  const action={Space:toggle,KeyK:toggle,KeyM:toggleMute,KeyF:toggleFull,
   ArrowLeft:()=>seek(v.currentTime-5),ArrowRight:()=>seek(v.currentTime+5),
   ArrowUp:()=>changeVolume(v.volume+.1),ArrowDown:()=>changeVolume(v.volume-.1)}[key];
  if(action){event.preventDefault();action()}
 };
 const readBuffered=()=>{const v=video.current;for(let i=0;i<v.buffered.length;i++)if(v.buffered.start(i)<=v.currentTime+.1&&v.buffered.end(i)>=v.currentTime)setBuffered(v.buffered.end(i))};
 const percent=value=>(duration?Math.min(100,value/duration*100):0)+'%';
 const VolumeIcon=muted||!volume?VolumeX:volume<.5?Volume1:Volume2;
 const PlayIcon=playing?Pause:ended?RotateCcw:Play;
 const playLabel=playing?'إيقاف مؤقت':ended?'إعادة من البداية':'تشغيل';
 const button=(name,Icon,action,extra={},mark)=><button type="button" aria-label={name} title={name} onClick={action} {...extra}><Icon size={mark?28:20} strokeWidth={mark?1.6:2}/>{mark&&<span aria-hidden="true">{mark}</span>}</button>;
 return <div ref={frame} dir="ltr" onKeyDown={onKeyDown} onPointerMove={wake} onPointerDown={wake}
   className={'video-player'+(full?' is-full':'')+(full&&idle&&playing?' is-idle':'')}>
  <div className="video-player-picture">
   <video ref={video} src={src} poster={poster} width={width} height={height} aria-label={label} autoPlay playsInline
    onClick={toggle} onError={onError}
    onPlay={()=>{setPlaying(true);setEnded(false)}} onPause={()=>setPlaying(false)} onEnded={()=>setEnded(true)}
    onLoadStart={()=>setLoading(true)} onWaiting={()=>setLoading(true)} onSeeking={()=>{setLoading(true);setEnded(false)}}
    onSeeked={()=>setLoading(false)} onCanPlay={()=>setLoading(false)} onPlaying={()=>setLoading(false)}
    onTimeUpdate={e=>{setTime(e.currentTarget.currentTime);readBuffered()}} onProgress={readBuffered}
    onDurationChange={e=>setDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0)}
    onVolumeChange={readVolume}/>
   {busy?<span className="video-player-loader"><HsaLoader size={84} progress={downloading?progress:undefined} label="جارٍ تحميل الفيديو"/></span>
    :!playing&&<span className="video-player-paused" aria-hidden="true"><PlayIcon size={30}/></span>}
  </div>
  <div className="video-player-bar">
   <div className="video-player-timeline">
    <span>{formatVideoTime(time)}</span>
    <input type="range" className="video-range" min="0" max={duration||1} step="0.1" value={Math.min(time,duration||1)} disabled={!duration}
     aria-label="موضع الفيديو" aria-valuetext={formatVideoTime(time)+' من '+formatVideoTime(duration)}
     style={{'--played':percent(time),'--loaded':percent(buffered)}} onChange={e=>seek(Number(e.target.value))}/>
    <span>{formatVideoTime(duration)}</span>
   </div>
   <div className="video-player-buttons">
    <div>
     {button(playLabel,PlayIcon,toggle,{className:'is-main',disabled:downloading})}
     {button('رجوع 10 ثوانٍ',RotateCcw,()=>seek(video.current.currentTime-10),{},'10')}
     {button('تقديم 10 ثوانٍ',RotateCw,()=>seek(video.current.currentTime+10),{},'10')}
     {button(muted?'إلغاء كتم الصوت':'كتم الصوت',VolumeIcon,toggleMute,{'aria-pressed':muted})}
     {volumeControl&&<input type="range" className="video-range video-player-volume" min="0" max="1" step="0.05" value={muted?0:volume}
      aria-label="مستوى الصوت" aria-valuetext={Math.round((muted?0:volume)*100)+'%'} style={{'--played':(muted?0:volume)*100+'%'}} onChange={e=>changeVolume(Number(e.target.value))}/>}
    </div>
    <div>
     <select aria-label="سرعة الفيديو" title="سرعة الفيديو" value={speed} onChange={e=>changeSpeed(Number(e.target.value))}>{SPEEDS.map(value=><option key={value} value={value}>{value}×</option>)}</select>
     {document.pictureInPictureEnabled&&button('نافذة عائمة',PictureInPicture2,togglePip)}
     {button(full?'الخروج من ملء الشاشة':'ملء الشاشة',full?Minimize:Maximize,toggleFull)}
     {button('إغلاق',X,onClose)}
    </div>
   </div>
  </div>
 </div>;
}
