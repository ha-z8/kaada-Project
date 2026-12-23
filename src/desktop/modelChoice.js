/** Speech chunking uses regional BCP-47 tags, while our four model manifests
 * use base language codes. Never select another gender or a wrong language. */
export function localVoiceForChunk(primary,chunkLanguage,packs){
 const language=String(chunkLanguage||primary?.lang||'').toLowerCase().split('-')[0];
 if(primary?.lang===language)return primary.id;
 return packs.find(v=>v.lang===language&&v.gender===primary?.gender)?.id||null;
}
