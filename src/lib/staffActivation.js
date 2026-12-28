// The original staff accounts ship encrypted; the activation code, entered once per
// device, opens them. The code must never be written in this repository.
import {decryptBackup} from './browserBackup.js';
import {localDb} from './localDb.js';
export const cleanCode=code=>String(code).toUpperCase().replace(/[^A-Z0-9]/g,'');
export async function activateStaffAccounts(code){
 const clean=cleanCode(code);if(clean.length!==20)throw Error('رمز التفعيل يتكون من 20 حرفًا ورقمًا.');
 const response=await fetch('/initial-data/staff-accounts.json',{credentials:'same-origin'}).catch(()=>null);
 if(!response?.ok)throw Error('تعذّر تنزيل ملف الحسابات. اتصل بالإنترنت ثم أعد المحاولة.');
 const text=await response.text();let bundle;
 try{bundle=await decryptBackup(text,clean);}catch{throw Error('رمز التفعيل غير صحيح.');}
 await localDb.addStaffAccounts(bundle);
}
