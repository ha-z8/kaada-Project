// Adds short vowels to the SPOKEN copy of Arabic text, so the phonemizer does not
// have to guess them. The displayed text is never changed.
// Model: ahmadsy/tashkeel-nano-1p1m-commercial (Apache-2.0), one class per letter.
const range=(a,b)=>Array.from({length:b-a},(_,i)=>String.fromCharCode(a+i)).join('');
const VOCAB=new Map();
for(const ch of range(0x621,0x64b)+'\u0671\u06400123456789'+range(0x660,0x66a)+range(0x6f0,0x6fa)
 +' \t\n.,!?;:\u060c\u061b\u061f()[]{}<>"\'\u2026\u00ab\u00bb-/=+*&@#%$~^|\\\u00a7'+range(0x21,0x7f))
 if(!VOCAB.has(ch))VOCAB.set(ch,VOCAB.size+4);
const UNKNOWN=3,CLASSES=15,WINDOW=64,STRIDE=32;
export const VOCAB_SIZE=VOCAB.size+4;
const FA='\u064e',DA='\u064f',KA='\u0650',FAN='\u064b',DAN='\u064c',KAN='\u064d',SH='\u0651';
const MARKS=['',FA,DA,KA,'\u0652',FAN,DAN,KAN,SH,SH+FA,SH+DA,SH+KA,SH+FAN,SH+DAN,SH+KAN];
const isLetter=ch=>/[\u0621-\u063f\u0641-\u064a\u0671]/.test(ch);
/** @param predict async (ids:number[]) => logits, 15 values per character. */
export async function addTashkeel(text,predict){
 const source=String(text||'').normalize('NFC').replace(/\u0627\u064b/g,'\u064b\u0627');
 if(!/[\u0621-\u064a]/.test(source))return source;
 // Split the author's own marks from the letters; they win over a prediction.
 const chars=[],written=[];
 for(const ch of source)if(/[\u064b-\u065f\u0670]/.test(ch)&&chars.length)written[chars.length-1]+=ch;else{chars.push(ch);written.push('');}
 const n=chars.length,starts=[];
 for(let s=0;s+WINDOW<n;s+=STRIDE)starts.push(s);
 starts.push(Math.max(0,n-WINDOW));
 const best=chars.map(()=>({distance:Infinity,mark:''}));
 for(const start of new Set(starts)){
  const part=chars.slice(start,start+WINDOW);
  const logits=await predict(part.map(ch=>VOCAB.get(ch)??UNKNOWN));
  part.forEach((ch,i)=>{
   const distance=Math.abs(i-(part.length-1)/2),at=best[start+i];
   if(distance>=at.distance)return;
   let label=0;for(let k=1;k<CLASSES;k++)if(logits[i*CLASSES+k]>logits[i*CLASSES+label])label=k;
   at.distance=distance;at.mark=MARKS[label];
  });
 }
 return chars.map((ch,i)=>{
  if(!isLetter(ch))return ch+written[i];
  const mark=best[i].mark;
  return ch+(!written[i]||[...written[i]].every(m=>mark.includes(m))?mark:written[i]);
 }).join('').normalize('NFC');
}
