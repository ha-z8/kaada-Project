// The page each chapter was left on, kept on this device.
const KEY='hsa-last-page:';
export function readLastPage(lessonId,storage=globalThis.localStorage){
 try{const n=Number(storage.getItem(KEY+lessonId));return Number.isInteger(n)&&n>0?n:1;}catch{return 1}
}
export function saveLastPage(lessonId,page,storage=globalThis.localStorage){
 try{storage.setItem(KEY+lessonId,String(page))}catch{/* Storage may be full or blocked. */}
}
