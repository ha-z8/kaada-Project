let deferredPrompt=null;
// 'installed' or 'declined': the visitor's answer, so the site asks only once.
const ANSWER='hsa-install-answer';
export const installAnswer=()=>{try{return localStorage.getItem(ANSWER)||''}catch{return ''}};
export function rememberInstallAnswer(answer){try{localStorage.setItem(ANSWER,answer)}catch{/* Asked again next time. */}update();}
export const PWA_INSTALL_EVENT='hsa:pwa-install-change';
export function isAppInstalled(win=globalThis.window,nav=globalThis.navigator){return Boolean(win?.matchMedia?.('(display-mode: standalone)').matches||nav?.standalone===true);}
export function hasInstallPrompt(){return Boolean(deferredPrompt);}
function update(){window.dispatchEvent(new Event(PWA_INSTALL_EVENT));}
export function captureInstallPrompt(){
 if(typeof window==='undefined')return;
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredPrompt=event;
  // Browsers offer this only while the app is missing, so it was removed since.
  if(installAnswer()==='installed')rememberInstallAnswer('');
  update();});
 window.addEventListener('appinstalled',()=>{deferredPrompt=null;rememberInstallAnswer('installed');});
}
export async function installFromBrowser(){
 const prompt=deferredPrompt;if(!prompt)return 'manual';
 deferredPrompt=null;update();
 await prompt.prompt();
 const result=await prompt.userChoice;return result?.outcome||'dismissed';
}
const isIos=nav=>/iPhone|iPad|iPod/i.test(nav?.userAgent||'')||/Mac/i.test(nav?.userAgent||'')&&Number(nav?.maxTouchPoints)>1;
const isMacSafari=nav=>/Mac/i.test(nav?.userAgent||'')&&/Safari/i.test(nav?.userAgent||'')&&!/Chrome|Chromium|Edg/i.test(nav?.userAgent||'');
/** Apple browsers can install the site but never offer a prompt for it. */
export const installsByHand=(nav=globalThis.navigator)=>isIos(nav)||isMacSafari(nav);
export function installationGuide(nav=globalThis.navigator){
 if(isIos(nav))return 'اضغط زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».';
 if(isMacSafari(nav))return 'اضغط زر المشاركة، ثم «إضافة إلى Dock».';
 if(/Android/i.test(nav?.userAgent||''))return 'من قائمة المتصفح ⋮ اختر «تثبيت التطبيق».';
 return 'من قائمة المتصفح في Chrome أو Edge اختر «تثبيت التطبيق».';
}
