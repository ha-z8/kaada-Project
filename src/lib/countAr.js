// Arabic counted nouns: سؤال واحد، سؤالان، 3 أسئلة، 11 سؤالًا، 100 سؤال.
export function countAr(n,one,two,few,many){
 if(n===1)return one;
 if(n===2)return two;
 const r=n%100;
 return n+' '+(r>=3&&r<=10?few:r>=11?many:one.split(' ')[0]);
}
