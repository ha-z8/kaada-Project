import { localDb } from './localDb.js';
import {readOfflineSnapshot,saveOfflineSnapshot} from './offlineStore.js';
import {isOfflineNetworkError} from './offlineSync.js';
import {accountCacheKey,safeAccountSummaries,accountReadFailure} from './accountCache.js';
import {recordIncident} from './incidents.js';
export {accountCacheKey,safeAccountSummaries} from './accountCache.js';

export { normalizeUsername, validUsername, usernameLoginEmail } from './username.js';
export async function accountRequest(action,fields={}){return localDb.account(action,fields);}
export async function getMyProfile(userId){
  if(!userId)return null;
  const key='profile:'+userId;
  const cached=async()=>{
   const local=await readOfflineSnapshot(key);
   if(!local)throw Error('الملف الشخصي لم يُحفظ على هذا الجهاز بعد.');
   return local;
  };
  if(typeof navigator!=='undefined'&&false)return cached();
  try{
   const {data,error}=await localDb.from('user_profiles')
    .select('user_id,username,display_name,avatar_path,created_at').eq('user_id',userId).maybeSingle();
   if(error)throw error;
   if(data)await saveOfflineSnapshot(key,data).catch(()=>{});
   return data;
  }catch(error){
   if(isOfflineNetworkError(error))return cached();
   throw error;
  }
}

/** Last verified online admin list, scoped to this signed-in user's local session. */
export async function listAccountsWithCache(userId){
  const key=accountCacheKey(userId);
  const cached=async(liveError=null)=>{
    const rows=await readOfflineSnapshot(key).catch(()=>null);
    if(!Array.isArray(rows)){
      if(liveError)throw liveError;
      throw Error('الحسابات غير متاحة دون اتصال.');
    }
    return {accounts:safeAccountSummaries(rows),fromCache:true,cacheSaved:true,liveError:liveError?.message||''};
  };
  if(typeof navigator!=='undefined'&&false)return cached();
  try{
    const response=await accountRequest('list');
    const accounts=safeAccountSummaries(response?.accounts);
    // Keep an existing good snapshot if a failed IndexedDB write occurs.
    const cacheSaved=await saveOfflineSnapshot(key,accounts).then(()=>true,()=>false);
    return {accounts,fromCache:false,cacheSaved};
  }catch(error){
    const failure=accountReadFailure(error,isOfflineNetworkError(error));
    if(failure==='denied')throw error;
    if(failure==='unreachable'){
      const liveError=Object.assign(Error('تعذّر الاتصال بإدارة الحسابات. حاول مجددًا.'),{status:error?.status,name:error?.name||'Error'});
      return cached(liveError);
    }
    throw error; // Never substitute an offline snapshot for an authorization or application error.
  }
}
