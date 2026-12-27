import {Settings2,ShieldCheck,UserRound,Activity,Star,ClipboardList,Library,BookOpen,Info} from 'lucide-react';
import {SIDEBAR_PAGES,normalizeSidebarMenu} from '../lib/sidebarMenu.js';

const ICONS={
 home:Library,reader:BookOpen,about:Info,'site-settings':Settings2,
 incidents:Activity,feedback:Star,'feedback-admin':ClipboardList,accounts:ShieldCheck,'my-account':UserRound,
};
// These already have their own place on the page: the top links and the library.
const ELSEWHERE=new Set(['home','reader','about','subjects']);
const allowed=(page,{isAdmin,isStaff,publicPages,feedbackVisible})=>{
 if(page.id==='feedback')return Boolean(feedbackVisible);
 if(page.access==='admin')return isAdmin;
 if(page.access==='auth')return isStaff;
 return isStaff||publicPages.includes(page.id);
};
// Labels and order stay editable by the owner in the site settings.
export default function SidebarNav({menu,isAdmin,isStaff,feedbackVisible=false,publicPages,screen,onNavigate}){
 return normalizeSidebarMenu(menu).groups.flatMap(group=>group.items).filter(item=>!ELSEWHERE.has(item.id)&&allowed(
  SIDEBAR_PAGES.find(p=>p.id===item.id)||{access:'all'},{isAdmin,isStaff,publicPages,feedbackVisible}
 )).map(item=>{const Icon=ICONS[item.id]||Info;return <button key={item.id} type="button" className="side-nav" aria-current={screen===item.id?'page':undefined} onClick={()=>onNavigate(item.id)}><Icon size={20}/><span>{item.label}</span></button>;});
}
