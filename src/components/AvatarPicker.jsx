import HsaLoader from './HsaLoader.jsx';
import {useNotice} from '../lib/notifications.js';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Camera,Check,CheckCircle2,ImagePlus,Pencil,RotateCcw,Trash2,X} from 'lucide-react';
import AccountAvatar from './AccountAvatar.jsx';
import {uploadAccountAvatar,teamAvatarPublicUrl,accountAvatarPublicUrl,validAccountAvatarPath,validateAvatarFile,createCroppedAccountAvatar,accountCropGeometry} from '../lib/teamAvatars.js';

const initialFrame={zoom:1,x:50,y:50};
const clamp=n=>Math.max(0,Math.min(100,n));
function PhotoEditor({src,frame,setFrame,natural,setNatural,busy,onError}){
 const stage=useRef(null),drag=useRef(null);
 const geometry=natural?accountCropGeometry(natural.width,natural.height,frame):null;
 const move=(dx,dy)=>{const size=stage.current?.clientWidth||192;if(!geometry)return;setFrame(old=>({...old,x:geometry.overflowX?clamp(old.x-100*dx/(size*geometry.overflowX)):old.x,y:geometry.overflowY?clamp(old.y-100*dy/(size*geometry.overflowY)):old.y}));};
 return <div className="account-crop-editor">
  <div className="account-crop-stage" ref={stage} tabIndex={busy?-1:0} aria-label="معاينة الصورة، اسحب لتغيير موضعها أو استخدم الأسهم"
   onPointerDown={e=>{if(busy||!geometry||e.button!==0)return;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId)}}
   onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId||busy)return;move(e.clientX-d.x,e.clientY-d.y);drag.current={id:d.id,x:e.clientX,y:e.clientY}}}
   onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}
   onKeyDown={e=>{const d={ArrowUp:[0,-8],ArrowDown:[0,8],ArrowRight:[8,0],ArrowLeft:[-8,0]}[e.key];if(d&&!busy){e.preventDefault();move(...d)}}}>
   <img key={src} src={src} alt="معاينة الصورة الشخصية" draggable={false} onLoad={e=>setNatural({width:e.currentTarget.naturalWidth,height:e.currentTarget.naturalHeight})} onError={onError}
    style={geometry?{width:geometry.width*100+'%',height:geometry.height*100+'%',left:geometry.left*100+'%',top:geometry.top*100+'%'}:{width:'100%',height:'100%',objectFit:'cover'}}/>
  </div>
  <div className="account-crop-controls"><label><span>تكبير الصورة <output>{Math.round(frame.zoom*100)}%</output></span><input type="range" min="1" max="3" step=".05" value={frame.zoom} disabled={busy} onChange={e=>setFrame(v=>({...v,zoom:Number(e.target.value)}))}/></label>
  <label><span>الموضع الأفقي</span><input type="range" min="0" max="100" value={frame.x} disabled={busy} onChange={e=>setFrame(v=>({...v,x:Number(e.target.value)}))}/></label>
  <label><span>الموضع الرأسي</span><input type="range" min="0" max="100" value={frame.y} disabled={busy} onChange={e=>setFrame(v=>({...v,y:Number(e.target.value)}))}/></label>
  <button type="button" className="outline-btn" disabled={busy} onClick={()=>setFrame(initialFrame)}><RotateCcw size={14}/> إعادة الضبط</button></div>
 </div>;
}
export default function AvatarPicker({value='',onChange,team=[],name='',allowUpload=true,targetUserId,disabled=false,requiresSave=false,iconOnly=false}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[path,setPath]=useState(''),[file,setFile]=useState(null),[localUrl,setLocalUrl]=useState(''),[frame,setFrame]=useState(initialFrame),[natural,setNatural]=useState(null),[imageFailed,setImageFailed]=useState(false);
 const dialog=useRef(null),trigger=useRef(null),input=useRef(null),lock=useRef(false);
 useNotice(notice,/^تم/.test(notice)?'success':'error');
 const photos=[...new Map((Array.isArray(team)?team:[]).filter(p=>teamAvatarPublicUrl(p.avatarPath)).map(p=>[p.avatarPath,p])).values()];
 useEffect(()=>{if(!file){setLocalUrl('');return;}const url=URL.createObjectURL(file);setLocalUrl(url);return()=>URL.revokeObjectURL(url)},[file]);
 useEffect(()=>{if(open){dialog.current?.showModal();}else if(dialog.current?.open)dialog.current.close()},[open]);
 const launch=()=>{if(disabled||busy)return;setPath(validAccountAvatarPath(value)?value:'');setFile(null);setNatural(null);setImageFailed(false);setFrame(initialFrame);setNotice('');setOpen(true)};
 const close=()=>{if(lock.current)return;setOpen(false);setFile(null);setNotice('');requestAnimationFrame(()=>trigger.current?.focus())};
 const select=next=>{setPath(next);setFile(null);setFrame(initialFrame);setNatural(null);setImageFailed(false);setNotice('')};
 const choose=f=>{if(!f)return;try{validateAvatarFile(f);setFile(f);setPath('');setFrame(initialFrame);setNatural(null);setImageFailed(false);setNotice('')}catch(e){setNotice(e.message)}};
 const src=file?localUrl:accountAvatarPublicUrl(path);
 const adjusted=frame.zoom!==1||frame.x!==50||frame.y!==50;
 const save=async()=>{
  if(disabled||lock.current)return;
  if(navigator.onLine===false){setNotice('تغيير الصورة الشخصية يتطلب اتصالًا بالإنترنت.');return;}
  lock.current=true;setBusy(true);setNotice('');
  try{
   let next=path;
   if(file||(adjusted&&path)){
    if(!allowUpload||!natural||imageFailed)throw Error('تعذر تجهيز الصورة. اختر صورة صالحة.');
    let original=file;
    if(!original){const response=await fetch(accountAvatarPublicUrl(path),{credentials:'omit'});if(!response.ok)throw Error('تعذر تحميل الصورة الأصلية.');const blob=await response.blob();original=new File([blob],'portrait.webp',{type:blob.type||'image/webp'});}
    const cropped=await createCroppedAccountAvatar(original,frame);
    next=await uploadAccountAvatar(cropped,targetUserId);
   }
   await onChange(next);
   setOpen(false);setFile(null);setNotice(requiresSave?'تم تجهيز الصورة. اضغط حفظ التعديلات لاعتمادها.':'تم حفظ الصورة الشخصية.');
   requestAnimationFrame(()=>trigger.current?.focus());
  }catch(e){setNotice(e?.message||'تعذّر حفظ الصورة الشخصية.')}
  finally{lock.current=false;setBusy(false)}
 };
 return <>{iconOnly?<button ref={trigger} type="button" className="profile-photo-edit" aria-label="تعديل الصورة الشخصية" title="تعديل الصورة الشخصية" disabled={disabled} onClick={launch}><Camera size={15}/></button>:<div className="account-photo-compact"><AccountAvatar path={value} name={name}/><div><strong>الصورة الشخصية</strong><small>{value?'صورة الحساب الحالية':'لم تُضف صورة بعد'}</small></div><button ref={trigger} type="button" className="outline-btn" disabled={disabled} onClick={launch}><Pencil size={15}/> تعديل</button></div>}
 {open&&createPortal(<dialog ref={dialog} className="account-photo-dialog" dir="rtl" aria-labelledby="account-photo-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <div className="account-photo-dialog-inner"><header><div><h2 id="account-photo-title">تعديل الصورة الشخصية</h2><p>اختر صورة واضبطها قبل الحفظ.</p></div><button type="button" className="icon-btn" aria-label="إغلاق" disabled={busy} onClick={close}><X size={20}/></button></header>
  <div className="account-photo-dialog-body">
   {src&&allowUpload?<PhotoEditor src={src} frame={frame} setFrame={setFrame} natural={natural} setNatural={setNatural} busy={busy} onError={()=>{setImageFailed(true);setNatural(null);setNotice('تعذّر عرض الصورة. اختر صورة أخرى.')}}/>:<div className="account-photo-empty"><AccountAvatar path={path} name={name} size="large"/><small>{allowUpload?'اختر صورة من جهازك أو من فريق العمل.':'يمكن تعديل إطار الصورة بعد إنشاء الحساب.'}</small></div>}
   <div className="account-photo-actions">{allowUpload&&<><input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value='';choose(f)}}/><button type="button" className="outline-btn" disabled={busy} onClick={()=>input.current?.click()}><ImagePlus size={16}/> اختيار صورة</button></>}{(path||file)&&<button type="button" className="account-photo-remove" disabled={busy} onClick={()=>select('')}><Trash2 size={15}/> إزالة الصورة</button>}</div>
   {!!photos.length&&<details className="account-photo-team"><summary>صور فريق العمل <span>{photos.length}</span></summary><div className="account-photo-team-grid">{photos.map(person=><button key={person.avatarPath} type="button" className={'account-photo-option '+(!file&&path===person.avatarPath?'is-selected':'')} aria-pressed={!file&&path===person.avatarPath} disabled={busy} onClick={()=>select(person.avatarPath)} title={person.name}><img src={teamAvatarPublicUrl(person.avatarPath)} alt="" loading="lazy"/><span>{person.name}</span>{!file&&path===person.avatarPath&&<CheckCircle2 size={14}/>}</button>)}</div></details>}
   {notice&&<p className="account-avatar-picker-note" role="alert">{notice}</p>}
  </div><footer><button className="outline-btn" type="button" disabled={busy} onClick={close}>إلغاء</button><button className="primary-btn" type="button" disabled={busy||!!(src&&allowUpload&&(!natural||imageFailed))} onClick={()=>void save()}>{busy?<HsaLoader size={16}/>:<Check size={16}/>} {requiresSave?'اعتماد الصورة':'حفظ الصورة'}</button></footer></div>
 </dialog>,document.body)}</>;
}
