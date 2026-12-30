// The untouched file lives in /media of the public repository and streams from GitHub, so it
// uses none of the site's hosting traffic. It stops working if the repository becomes private.
export const INTRO_VIDEO=Object.freeze({
 src:'https://raw.githubusercontent.com/ha-z8/kaada-Project/main/media/hsa-intro-v1.mp4',
 poster:'/media/hsa-intro-poster-v1.webp',
 width:1280,height:720,duration:'2:03',
});
/** GitHub sends no video type, which Safari refuses to stream. Download it and label it instead. */
export async function downloadIntroVideo(signal){
 const response=await fetch(INTRO_VIDEO.src,{signal});
 if(!response.ok)throw Error('Video unavailable');
 return URL.createObjectURL(new Blob([await response.arrayBuffer()],{type:'video/mp4'}));
}
