// Browsers may clear a site's data when the disk fills up unless the site holds
// persistent storage. Firefox asks the visitor; Chrome and Safari decide themselves.
const ASKED='hsa-persist-asked';
export const PERSIST_EVENT='hsa-persistent-storage';
export async function storageStatus(storage=navigator.storage){
 const supported=typeof storage?.persist==='function';
 const persisted=supported&&await storage.persisted().catch(()=>false);
 const used=(await storage?.estimate?.().catch(()=>null))?.usage||0;
 return {supported,persisted,used};
}
export async function requestPersistentStorage(storage=navigator.storage){
 const granted=await storage?.persist?.().catch(()=>false)||false;
 globalThis.dispatchEvent?.(new Event(PERSIST_EVENT));
 return granted;
}
// Ask on the first click, so Firefox shows its question to someone who is using
// the site. A dismissed question is not repeated; the storage page can ask again.
export function requestPersistentStorageOnce(target=window){
 target.addEventListener('click',async()=>{
  try{
   const prompts=/firefox/i.test(navigator.userAgent);
   if(prompts&&localStorage.getItem(ASKED)||await navigator.storage?.persisted?.())return;
   if(prompts)localStorage.setItem(ASKED,'1');
   await requestPersistentStorage();
  }catch{/* Private windows may refuse storage altogether. */}
 },{once:true});
}
