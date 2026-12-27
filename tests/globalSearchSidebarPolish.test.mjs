import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {normalizeSiteSettings} from '../src/lib/siteSettings.js';
import {findSettingsPanels,findSettingsTargets} from '../src/lib/settingsNavigation.js';
import {SIDEBAR_PAGES,PUBLIC_PAGE_IDS,normalizeSidebarMenu} from '../src/lib/sidebarMenu.js';

const source=path=>readFile(new URL('../'+path,import.meta.url),'utf8');

test('Ctrl+F and Cmd+F open study search from any ordinary page, and focus settings search in admin settings',async()=>{
 const app=await source('src/App.jsx');
 const reader=await source('src/components/ReaderAdvancedSearch.jsx');
 assert.match(app,/event\.ctrlKey\|\|event\.metaKey/);
 assert.match(app,/event\.key\.toLowerCase\(\)!=='f'/);
 assert.match(app,/event\.preventDefault\(\)/);
 assert.match(app,/setDialog\('global-search'\)/);
 assert.match(app,/dialog==='global-search'&&<Modal wide/);
 assert.match(app,/input\[aria-label="بحث سريع في إعدادات الموقع"\]/);
 assert.match(app,/input\.focus\(\)/);
 assert.match(app,/onClick=\{\(\)=>\{/);
 assert.match(reader,/autoFocus=\{autoFocus\}/);
 assert.match(app,/onOpenResult=\{\(targetLessonId,targetSectionId\)=>/);
 assert.match(app,/openLesson\(targetLessonId,targetSectionId\)/);
});
test('the top bar holds the three main places and everything else lives in one closable menu',async()=>{
 const app=await source('src/App.jsx');
 assert.match(app,/className="main-links"/);assert.match(app,/aria-label="فتح القائمة"/);
 assert.match(app,/className="drawer" role="dialog" aria-modal="true"/);assert.match(app,/e\.key==='Escape'\)setDrawer\(false\)/);
});
test('standalone help is gone, but the About page content editor remains intact',async()=>{
 const app=await source('src/App.jsx');
 const nav=await source('src/components/SidebarNav.jsx');
 assert.equal(SIDEBAR_PAGES.some(page=>page.id==='help'),false);
 assert.equal(PUBLIC_PAGE_IDS.includes('help'),false);
 assert.doesNotMatch(app,/dialog==='help'/);
 assert.doesNotMatch(nav,/onHelp|isHelp/);
 assert.match(app,/SiteSettingsPage settings=\{siteSettings\}/);
 const legacy=normalizeSidebarMenu({groups:[{id:'support',title:'المساعدة',items:[{id:'help',label:'دليل الاستخدام'}]}]});
 assert.equal(legacy.groups.some(group=>group.id==='support'),false);
});
test('searching settings surfaces direct field shortcuts, with read-only owner targets',()=>{
 const settings=normalizeSiteSettings();
 const landing=findSettingsTargets(settings,'الصفحة الرئيسية');
 assert.ok(landing.length>0);
 assert.equal(landing[0].key,'homePage');
 assert.equal(landing[0].panelId,'public');
 const translation=findSettingsTargets(settings,'الترجمة العربية');
 assert.ok(translation.some(hit=>hit.key==='sampleArabic'));
 const locked=findSettingsTargets(settings,'فريق العمل');
 assert.ok(locked.some(hit=>hit.panelId==='team'&&hit.locked));
 assert.ok(findSettingsPanels(settings,'الصفحة الرئيسية').some(panel=>panel.id==='public'));
});
test('settings shortcut opens the exact field and focuses its enabled editor without losing changes',async()=>{
 const page=await source('src/components/SiteSettingsPage.jsx');
 const nav=await source('src/components/SettingsNavigator.jsx');
 assert.match(page,/onGoTo=\{goToSetting\}/);
 assert.match(page,/setSettingsQuery\(''\)/);
 assert.match(page,/setOpenPanels\(current=>/);
 assert.match(page,/data-setting-key=\{settingKey\}/);
 assert.match(page,/data-setting-key="homePage"/);
 assert.match(page,/data-setting-key="sidebarMenu"/);
 assert.match(page,/input:not\(:disabled\),textarea:not\(:disabled\),select:not\(:disabled\)/);
 assert.match(page,/input\.focus\(\{preventScroll:true\}\)/);
 assert.match(nav,/settings-direct-results/);
 assert.match(nav,/onClick=\{\(\)=>onGoTo\?\.\(target\)\}/);
 assert.match(nav,/target\.locked/);
});
const luminance=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{const [x,y]=[luminance(a),luminance(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)};
test('text and buttons stay readable in light and dark themes',async()=>{
 const css=await source('src/styles.css');
 for(const start of [':root{',':root[data-theme="dark"]{']){
  const block=css.slice(css.indexOf(start),css.indexOf('}',css.indexOf(start)));
  const color=name=>{let v=block.match(new RegExp('--'+name+':(#[0-9a-f]+)'))[1];return v.length===4?'#'+[...v.slice(1)].map(c=>c+c).join(''):v;};
  for(const [text,back] of [['text','bg'],['text','surface-soft'],['muted','bg'],['muted','surface-soft'],['on-primary','primary'],['primary','bg'],['primary','primary-light'],['danger','surface']])
   assert.ok(contrast(color(text),color(back))>=4.5,start+' '+text+' on '+back+' = '+contrast(color(text),color(back)).toFixed(2));
 }
});
