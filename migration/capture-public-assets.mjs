import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const items=[
  {
    "bucket": "study-source",
    "path": "2c78de9c-68e9-4727-80ce-d11b60123e12/4f3a1e0b-942f-4330-b5a3-c08ac62f01ef/source.pdf",
    "file": "curriculum.pdf",
    "size": 836790,
    "mime": "application/pdf"
  },
  {
    "bucket": "team-avatars",
    "path": "team/652b5cae-bb83-4ba7-b705-4872f7f3a4ac.webp",
    "file": "hazzaa.webp",
    "size": 27658,
    "mime": "image/webp"
  },
  {
    "bucket": "team-avatars",
    "path": "team/1d0e783c-a544-4c4a-93b7-164dad30d007.webp",
    "file": "salem.webp",
    "size": 30726,
    "mime": "image/webp"
  },
  {
    "bucket": "team-avatars",
    "path": "team/7dedac75-a150-4a95-8245-028ecac03db6.webp",
    "file": "abdulwahab.webp",
    "size": 23204,
    "mime": "image/webp"
  }
];
const base='https://oaihjgmmoxvunuxtucin.supabase.co/storage/v1/object/';
const key=process.env.PUBLIC_ANON_KEY;
if(!key)throw Error('Public API key required');
const manifest=[];
await mkdir('public/initial-data/assets',{recursive:true});
for(const item of items){const route=item.bucket==='team-avatars'?'public/':'authenticated/';const res=await fetch(base+route+item.bucket+'/'+item.path.split('/').map(encodeURIComponent).join('/'),{headers:{apikey:key,Authorization:'Bearer '+key}});if(!res.ok)throw Error(item.file+' HTTP '+res.status);const data=Buffer.from(await res.arrayBuffer());if(data.length!==item.size||!(item.mime==='application/pdf'?data.subarray(0,5).toString()==='%PDF-':data.subarray(0,4).toString()==='RIFF'&&data.subarray(8,12).toString()==='WEBP'))throw Error('Invalid source asset '+item.file+' size '+data.length);await writeFile('public/initial-data/assets/'+item.file,data);manifest.push({...item,sha256:createHash('sha256').update(data).digest('hex')});console.log('Verified '+item.file+' '+data.length+' bytes');}
await writeFile('public/initial-data/asset-manifest.json',JSON.stringify(manifest,null,2)+'\n');
