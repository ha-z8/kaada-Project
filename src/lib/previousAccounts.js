// The original staff accounts. Their passwords are checked by the original database
// on the first sign-in of each device; the public site never contains them or their hashes.
const URL_BASE='https://oaihjgmmoxvunuxtucin.supabase.co';
const KEY='sb_publishable_qR2hO5J_jAg5Fh8UKU0d7g_wnDrwbi4';
export async function verifyPreviousAccount(email,password,request=fetch){
 const call=async(path,options={},token='')=>{
  let response;
  try{response=await request(URL_BASE+path,{...options,headers:{apikey:KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},signal:AbortSignal.timeout(20000)});}
  catch{throw Error('أول دخول على هذا الجهاز يحتاج اتصالًا بالإنترنت. اتصل ثم أعد المحاولة.');}
  if(response.ok)return response.json();
  // 400 is Supabase's answer to wrong credentials; anything else is a service problem.
  if(response.status===400)return null;
  throw Error(response.status===429?'محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.':'تعذّر التحقق من الحساب الآن. أعد المحاولة بعد قليل.');
 };
 const login=await call('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})});
 if(!login?.access_token||!login.user?.id)return null;
 const id=login.user.id,mine='?user_id=eq.'+encodeURIComponent(id);
 const [profiles,roles,isOwner]=await Promise.all([
  call('/rest/v1/user_profiles'+mine+'&select=username,display_name,avatar_path,created_at',{},login.access_token),
  call('/rest/v1/app_roles'+mine+'&select=role',{},login.access_token),
  call('/rest/v1/rpc/is_site_owner',{method:'POST',body:'{}'},login.access_token)
 ]);
 const profile=profiles?.[0],role=roles?.[0]?.role;
 if(!profile||!['admin','teacher'].includes(role))return null;
 return {id,profile,role,isOwner:isOwner===true};
}
