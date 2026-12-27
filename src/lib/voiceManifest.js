/** Fixed on-device neural speakers: four light ones, downloaded independently,
 *  and four high-quality ones that share a single bilingual model. */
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
const SUPERTONIC='https://huggingface.co/Supertone/supertonic-3/resolve/3cadd1ee6394adea1bd021217a0e650ede09a323/';
/** Downloaded once for the four high-quality voices; sizes are exact bytes. */
export const SUPERTONIC_FILES=Object.freeze([
 ['duration','onnx/duration_predictor.onnx',3700147,'c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db'],
 ['text','onnx/text_encoder.onnx',36416150,'c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff'],
 ['vector','onnx/vector_estimator.onnx',256534781,'883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c'],
 ['vocoder','onnx/vocoder.onnx',101424195,'085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba'],
 ['indexer','onnx/unicode_indexer.json',277676,'9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f'],
 ['M1','voice_styles/M1.json',291748,'e35604687f5d23694b8e91593a93eec0e4eca6c0b02bb8ed69139ab2ea6b0a5b'],
 ['F1','voice_styles/F1.json',292046,'bbdec6ee00231c2c742ad05483df5334cab3b52fda3ba38e6a07059c4563dbc2'],
].map(([name,path,size,sha256])=>Object.freeze({name,url:SUPERTONIC+path,size,sha256})));
const studio=(id,style,meta)=>({id:'supertonic:'+id,model:'supertonic-3',modelKey:'supertonic-3',engine:'supertonic',style,
 speakerId:0,quality:'studio',accent:meta.lang==='ar'?'عربي فصيح · جودة عالية':'English · high quality',
 license:'OpenRAIL-M',source:'https://huggingface.co/Supertone/supertonic-3',...meta});
export const OFFLINE_VOICE_PACKS=Object.freeze([
 {...official('ar_JO-kareem-medium','ar/ar_JO/kareem/medium',
    {lang:'ar',gender:'male',label:'فهد',accent:'عربي أردني',license:'راجع بطاقة النموذج',
     source:'https://huggingface.co/rhasspy/piper-voices'}),recommended:true,
  // Measured: added vowels halve this voice's errors but hurt the other Arabic voices.
  tashkeel:true},
 {...custom('hsa-emirati-female','vadimbelsky/arabic-emirati-female-piper','arabic-emirati-female-model',
    {lang:'ar',gender:'female',label:'العنود',accent:'عربي إماراتي',license:'MIT',
     source:'https://huggingface.co/vadimbelsky/arabic-emirati-female-piper',sha256:'1578a9b27d01a0626227225b148179628b770607dd61bdbbc41865bd399106b1'}),recommended:true},
 {...official('en_US-joe-medium','en/en_US/joe/medium',
    {lang:'en',gender:'male',label:'James',accent:'American English',license:'CC0',
     source:'https://huggingface.co/rhasspy/piper-voices'}),recommended:true},
 {...official('en_GB-alba-medium','en/en_GB/alba/medium',
    {lang:'en',gender:'female',label:'Olivia',accent:'British English',license:'CC BY 4.0',sha256:'401369c4a81d09fdd86c32c5c864440811dbdcc66466cde2d64f7133a66ad03b',modelFallbackUrls:['https://huggingface.co/diffusionstudio/piper-voices/resolve/main/en/en_GB/alba/medium/en_GB-alba-medium.onnx'],
     source:'https://huggingface.co/rhasspy/piper-voices'}),recommended:true},
 studio('ar-male','M1',{lang:'ar',gender:'male',label:'نايف'}),
 studio('ar-female','F1',{lang:'ar',gender:'female',label:'نورة'}),
 studio('en-male','M1',{lang:'en',gender:'male',label:'George'}),
 studio('en-female','F1',{lang:'en',gender:'female',label:'Charlotte'}),
].map(pack=>Object.freeze(pack)));

export function findOfflineVoice(id){return OFFLINE_VOICE_PACKS.find(p=>p.id===id)||null}
export const isOnDeviceVoice=id=>typeof id==='string'&&/^(?:piper|supertonic):/.test(id);
export const OFFLINE_VOICE_EVENT='hsa-offline-voice-updated';
export const VOICE_GROUPS=Object.freeze([
 {lang:'ar',gender:'male',title:'أصوات عربية رجالية'},
 {lang:'ar',gender:'female',title:'أصوات عربية نسائية'},
 {lang:'en',gender:'male',title:'English male voices'},
 {lang:'en',gender:'female',title:'English female voices'},
]);
export const uniqueVoiceModels=packs=>new Set(packs.map(pack=>pack.modelKey));
