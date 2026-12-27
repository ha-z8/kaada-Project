// Run privately on the owner's machine. Read-only export; never deletes anything.
const fs=require('node:fs'),{Client}=require('pg'),{randomBytes,pbkdf2Sync,createCipheriv,createHash}=require('node:crypto');
const format='hsa-local-v1', quote=x=>'"'+x.replaceAll('"','""')+'"';
async function main(){
 const connection=process.env.HSA_DATABASE_URL,origin=process.env.HSA_STORAGE_URL,service=process.env.HSA_STORAGE_SERVICE_KEY,password=process.env.HSA_BACKUP_PASSWORD,output=process.argv[2]||'hsa-cloud-backup.hsa';
 if(!connection||!origin||!service||!password||password.length<12)throw Error('Set HSA_DATABASE_URL, HSA_STORAGE_URL, HSA_STORAGE_SERVICE_KEY, HSA_BACKUP_PASSWORD (12+ characters).');
 if(fs.existsSync(output))throw Error('Output already exists; choose a new filename.');
 const base=new URL(origin);if(base.protocol!=='https:'||!base.hostname.endsWith('.supabase.co'))throw Error('Invalid source project URL.');
 const client=new Client({connectionString:connection,ssl:{rejectUnauthorized:true,...(process.env.HSA_PG_CA_FILE?{ca:fs.readFileSync(process.env.HSA_PG_CA_FILE,'utf8')}:{})},connectionTimeoutMillis:30000});
 let tables={},users=[],objects=[],buckets=[];try{await client.connect();await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');const rows=async sql=>(await client.query(sql)).rows;
 for(const {tablename} of await rows("SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname='public' ORDER BY tablename")){tables[tablename]=await rows('SELECT * FROM public.'+quote(tablename));console.log(tablename+': '+tables[tablename].length);}
 users=await rows('SELECT id,email,encrypted_password,raw_user_meta_data,created_at FROM auth.users');
 if(users.some(u=>!/^\$2[aby]\$/.test(u.encrypted_password||'')))throw Error('At least one account does not have a compatible password hash. Stop before removing cloud.');
 objects=await rows('SELECT bucket_id,name,metadata FROM storage.objects ORDER BY bucket_id,name');buckets=await rows('SELECT * FROM storage.buckets');await client.query('COMMIT');
 }finally{await client.end().catch(()=>{});}
 const files=[];for(const o of objects){const url=new URL('/storage/v1/object/authenticated/'+encodeURIComponent(o.bucket_id)+'/'+o.name.split('/').map(encodeURIComponent).join('/'),base);
 const res=await fetch(url,{headers:{Authorization:'Bearer '+service,apikey:service},redirect:'error',signal:AbortSignal.timeout(180000)});if(!res.ok)throw Error('Storage export failed: '+res.status);const bytes=Buffer.from(await res.arrayBuffer());if(o.metadata?.size!=null&&Number(o.metadata.size)!==bytes.length)throw Error('Storage size mismatch.');files.push({bucket:o.bucket_id,path:o.name,mime:o.metadata?.mimetype||res.headers.get('content-type')||'application/octet-stream',size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),data:bytes.toString('base64')});console.log('Verified file '+files.length+'/'+objects.length);}
 const manifest={tables:Object.fromEntries(Object.entries(tables).map(([k,v])=>[k,v.length])),accounts:users.length,files:files.length,createdAt:new Date().toISOString()};
 const payload={state:{tables,users,storageMetadata:{buckets,objects}},files,manifest};const salt=randomBytes(16),iv=randomBytes(12),key=pbkdf2Sync(password,salt,310000,32,'sha256'),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(format));const ciphertext=Buffer.concat([cipher.update(JSON.stringify(payload),'utf8'),cipher.final(),cipher.getAuthTag()]);const envelope=JSON.stringify({format,salt:salt.toString('base64'),iv:iv.toString('base64'),ciphertext:ciphertext.toString('base64')});fs.writeFileSync(output,envelope,{flag:'wx',mode:0o600});console.log(JSON.stringify(manifest,null,2));console.log('Encrypted export created: '+output+' — import it and verify BEFORE deleting cloud.');}
main().catch(e=>{console.error('Export failed: '+String(e.message).replace(/postgres(?:ql)?:\/\/[^\s]+/g,'[connection redacted]'));process.exitCode=1;});
