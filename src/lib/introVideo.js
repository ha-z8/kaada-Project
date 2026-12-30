// The untouched file lives in /media of the public repository and streams from GitHub, so it
// uses none of the site's hosting traffic. It stops working if the repository becomes private.
export const INTRO_VIDEO=Object.freeze({
 src:'https://raw.githubusercontent.com/ha-z8/kaada-Project/main/media/hsa-intro-v1.mp4',
 poster:'/media/hsa-intro-poster-v1.webp',
 width:1280,height:720,duration:'2:03',
});
/** GitHub sends no video type, which Safari refuses to stream. Download it and label it instead. */
export async function downloadIntroVideo(signal,onProgress=()=>{}){
 const response=await fetch(INTRO_VIDEO.src,{signal});
 if(!response.ok)throw Error('Video unavailable');
 const total=Number(response.headers.get('content-length')),parts=[];
 let received=0;
 for(let reader=response.body.getReader(),chunk;!(chunk=await reader.read()).done;){
  parts.push(chunk.value);received+=chunk.value.length;
  if(total)onProgress(Math.min(100,received/total*100));
 }
 return URL.createObjectURL(new Blob(parts,{type:'video/mp4'}));
}
export const formatVideoTime=seconds=>{const s=Math.max(0,Math.floor(seconds||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
