/** Four fixed on-device neural speakers, independently downloaded. */
const hf=(repo,file)=>'https://huggingface.co/'+repo+'/resolve/'+(repo==='rhasspy/piper-voices'?'v1.0.0':'main')+'/'+file;
const official=(voice,path,meta)=>({
 id:'piper:'+voice,model:voice,modelKey:voice,
 modelUrl:hf('rhasspy/piper-voices',path+'/'+voice+'.onnx'),
 configUrl:hf('rhasspy/piper-voices',path+'/'+voice+'.onnx.json'),
 speakerId:0,quality:'medium',...meta
});
const custom=(id,repo,name,meta)=>({
 id:'piper:'+id,model:id,modelKey:id,
 modelUrl:hf(repo,name+'.onnx'),configUrl:hf(repo,name+'.onnx.json'),
 speakerId:0,quality:'high',...meta
});
export const OFFLINE_VOICE_PACKS=Object.freeze([
 {...official('ar_JO-kareem-medium','ar/ar_JO/kareem/medium',
    {lang:'ar',gender:'male',label:'كريم',accent:'عربي أردني',license:'راجع بطاقة النموذج',
     source:'https://huggingface.co/rhasspy/piper-voices'}),recommended:true},
 {...custom('hsa-emirati-female','vadimbelsky/arabic-emirati-female-piper','arabic-emirati-female-model',
    {lang:'ar',gender:'female',label:'ريم',accent:'عربي إماراتي',license:'MIT',
     source:'https://huggingface.co/vadimbelsky/arabic-emirati-female-piper',sha256:'1578a9b27d01a0626227225b148179628b770607dd61bdbbc41865bd399106b1'}),recommended:true},
 {...official('en_US-joe-medium','en/en_US/joe/medium',
    {lang:'en',gender:'male',label:'James',accent:'American English',license:'CC0',
     source:'https://huggingface.co/rhasspy/piper-voices'}),recommended:true},
 {...official('en_GB-alba-medium','en/en_GB/alba/medium',
    {lang:'en',gender:'female',label:'Olivia',accent:'British English',license:'CC BY 4.0',sha256:'401369c4a81d09fdd86c32c5c864440811dbdcc66466cde2d64f7133a66ad03b',modelFallbackUrls:['https://huggingface.co/diffusionstudio/piper-voices/resolve/main/en/en_GB/alba/medium/en_GB-alba-medium.onnx'],
     source:'https://huggingface.co/rhasspy/piper-voices'}),recommended:true},
].map(pack=>Object.freeze(pack)));

export function findOfflineVoice(id){return OFFLINE_VOICE_PACKS.find(p=>p.id===id)||null}
export const isOnDeviceVoice=id=>typeof id==='string'&&id.startsWith('piper:');
export const OFFLINE_VOICE_EVENT='hsa-offline-voice-updated';
export const VOICE_GROUPS=Object.freeze([
 {lang:'ar',gender:'male',title:'أصوات عربية رجالية'},
 {lang:'ar',gender:'female',title:'أصوات عربية نسائية'},
 {lang:'en',gender:'male',title:'English male voices'},
 {lang:'en',gender:'female',title:'English female voices'},
]);
export const uniqueVoiceModels=packs=>new Set(packs.map(pack=>pack.modelKey));
