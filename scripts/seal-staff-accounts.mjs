// node scripts/seal-staff-accounts.mjs <accounts.json> <avatar folder> <code file>
// Writes the encrypted staff accounts of the site. Inputs stay outside the repository.
import {readFile,writeFile} from 'node:fs/promises';
import {randomInt} from 'node:crypto';
import {encryptBackup,decryptBackup} from '../src/lib/browserBackup.js';
const [input,folder,codeFile]=process.argv.slice(2),bundle=JSON.parse(await readFile(input,'utf8'));
bundle.avatars=await Promise.all(bundle.user_profiles.filter(p=>p.avatar_path).map(async p=>({path:p.avatar_path,data:(await readFile(folder+'/'+p.username+'.webp')).toString('base64')})));
const letters='ABCDEFGHJKMNPQRSTUVWXYZ23456789',code=Array.from({length:20},()=>letters[randomInt(letters.length)]).join('');
const sealed=await encryptBackup(bundle,code);
if(JSON.stringify(await decryptBackup(sealed,code))!==JSON.stringify(bundle))throw Error('Sealed file does not open.');
await writeFile(new URL('../public/initial-data/staff-accounts.json',import.meta.url),sealed+'\n');
await writeFile(codeFile,code.match(/.{5}/g).join('-')+'\n',{mode:0o600});
console.log('Sealed',bundle.users.length,'accounts and',bundle.avatars.length,'pictures.');
