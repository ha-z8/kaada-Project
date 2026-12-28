import {Fragment,useState} from 'react';
import {
 LayoutDashboard,BookOpen,Info,Settings2,ShieldCheck,UserRound,
 FolderOpen,Plus,ChevronDown,Activity,Star,ClipboardList
} from 'lucide-react';
import {chaptersOf} from '../lib/libraryManagement.js';
import {SIDEBAR_PAGES,normalizeSidebarMenu} from '../lib/sidebarMenu.js';

const ICONS={
 home:LayoutDashboard,reader:BookOpen,about:Info,'site-settings':Settings2,
 incidents:Activity,feedback:Star,'feedback-admin':ClipboardList,accounts:ShieldCheck,'my-account':UserRound,subjects:FolderOpen,
};
const allowed=(page,{isAdmin,isStaff,publicPages,feedbackVisible})=>{
 if(page.id==='feedback')return Boolean(feedbackVisible);
 if(page.access==='admin')return isAdmin;
 if(page.access==='auth')return isStaff;
 if(isStaff)return true;
 return publicPages.includes(page.id);
};
export default function SidebarNav({
 menu,isAdmin,isStaff,feedbackVisible=false,publicPages=['home','reader','about','subjects','help'],activeLesson,library,subjectId,screen,
 onNavigate,onSubject,onNewSubject,afterHome,lessonId,onLesson,
}){
 const [collapsed,setCollapsed]=useState({}),[expanded,setExpanded]=useState({});
 const {groups}=normalizeSidebarMenu(menu);
 return <div className="sidebar-dynamic-menu">
  {groups.map(group=>{
   const items=group.items.filter(item=>allowed(
    SIDEBAR_PAGES.find(p=>p.id===item.id)||{access:'all'},
    {isAdmin,isStaff,publicPages,feedbackVisible}
   ));
   if(!items.length)return null;
   const closed=Boolean(collapsed[group.id]);
   return <section className="sidebar-dynamic-group" key={group.id} aria-label={group.title}>
    <button type="button" className={'side-caption sidebar-menu-heading'+(closed?' is-collapsed':'')}
      aria-expanded={!closed} onClick={()=>setCollapsed(c=>({...c,[group.id]:!c[group.id]}))}>
      <span>{group.title}</span><ChevronDown size={15} aria-hidden="true"/>
    </button>
    {!closed&&items.map(item=>{
     if(item.id==='subjects')return <div className="sidebar-subjects-group" key={item.id}>
      {item.label!==group.title&&<div className="side-title"><span>{item.label}</span>{isAdmin&&<button className="icon-btn small-icon" onClick={onNewSubject} aria-label="إضافة مادة"><Plus size={19}/></button>}</div>}
      {library.subjects.map(subject=>{const chapters=chaptersOf(library,subject.id),current=subjectId===subject.id,open=expanded[subject.id]??current;return <div className="subject-tree" key={subject.id}>
       <div className={'subject-row '+(current?'active':'')}>
        <button type="button" className={'subject-link '+(current?'active':'')} title={subject.title} onClick={()=>{setExpanded(e=>({...e,[subject.id]:true}));onSubject(subject.id)}}><FolderOpen size={19}/><span className="ellipsis">{subject.title}</span></button>
        {chapters.length>0&&<button type="button" className="subject-tree-toggle" aria-expanded={open} aria-label={(open?'إخفاء':'عرض')+' شابترات '+subject.title} onClick={()=>setExpanded(e=>({...e,[subject.id]:!open}))}><ChevronDown size={16}/></button>}
       </div>
       {open&&chapters.length>0&&<div className="subject-chapters">{chapters.map(l=><button type="button" key={l.id} className={'chapter-link '+(l.id===lessonId?'active':'')} aria-current={l.id===lessonId?'page':undefined} title={l.title} onClick={()=>onLesson(l.id)}><bdi>{l.title}</bdi></button>)}</div>}
      </div>;})}
      {!library.subjects.length&&<p className="sidebar-empty">لم يضف المشرف أي مادة بعد.</p>}
     </div>;
     const Icon=ICONS[item.id]||Info;
     return <Fragment key={item.id}><button type="button"
      className={'side-nav '+(screen===item.id?'selected':'')}
      title={item.label} disabled={item.id==='reader'&&!activeLesson}
      onClick={()=>onNavigate(item.id)}>
      <Icon size={19}/><span>{item.label}</span>
     </button>{item.id==='home'&&afterHome}</Fragment>;
    })}
   </section>;
  })}
 </div>;
}
