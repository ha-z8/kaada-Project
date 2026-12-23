const {app,BrowserWindow,ipcMain,dialog,session,shell}=require('electron');
const {createStore}=require('./db.cjs');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const trace=message=>{if(process.env.HSA_TEST_LOG)try{fs.appendFileSync(process.env.HSA_TEST_LOG,new Date().toISOString()+' '+message+'\n');}catch{}};
trace('main module start: '+process.versions.electron);
const data=path.resolve(process.env.HSA_DATA_DIR||path.join(process.env.PORTABLE_EXECUTABLE_DIR||process.env.LOCALAPPDATA||app.getPath('home'),'HSA Study Data'));
fs.mkdirSync(data,{recursive:true});fs.mkdirSync(path.join(data,'profile'),{recursive:true});
app.setPath('userData',path.join(data,'profile'));app.setPath('sessionData',path.join(data,'profile'));
app.commandLine.appendSwitch('disable-background-networking');app.commandLine.appendSwitch('disable-component-update');app.commandLine.appendSwitch('disable-sync');
const origin='http://127.0.0.1:47831';
const root=app.isPackaged?path.join(process.resourcesPath,'dist-desktop'):path.resolve(__dirname,'../dist-desktop');
let db,server,win,account=null,network=false,attempts=[];
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.ico':'image/x-icon'};
const CSP="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob: data:; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co https://*.xethub.hf.co; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
function serve(){return new Promise((resolve,reject)=>{server=http.createServer((req,res)=>{
 try{if(req.headers.host!=='127.0.0.1:47831'||!['GET','HEAD'].includes(req.method))return res.writeHead(403).end();const name=decodeURIComponent(new URL(req.url,origin).pathname);const p=path.resolve(root,'.'+(name==='/'?'/desktop.html':name));if(!p.startsWith(root+path.sep)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream','Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-cache','Cross-Origin-Resource-Policy':'same-origin'});if(req.method==='HEAD')return res.end();fs.createReadStream(p).on('error',()=>res.destroy()).pipe(res);}catch{res.writeHead(404).end();}
 });server.once('error',reject);server.listen(47831,'127.0.0.1',resolve);});}
function trusted(e){if(!win||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame||new URL(e.senderFrame.url).origin!==origin)throw Error('طلب غير موثوق.');}
async function launch(){
 trace('app ready');
 if(!fs.existsSync(path.join(root,'desktop.html')))throw Error('شغّل npm run desktop:build أولًا.');
 await serve();trace('local static server ready');db=createStore(data);trace('SQLite ready');
 const ses=session.defaultSession;
 ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
 ses.setPermissionCheckHandler(()=>false);
 ses.webRequest.onBeforeRequest((details,callback)=>{
  try{const u=new URL(details.url);const allowed=u.origin===origin||['blob:','data:','devtools:'].includes(u.protocol)||(network&&u.protocol==='https:'&&(u.hostname==='huggingface.co'||u.hostname.endsWith('.huggingface.co')||u.hostname.endsWith('.hf.co')));callback({cancel:!allowed});}catch{callback({cancel:true});}
 });
 ipcMain.handle('hsa:call',async(e,action,p={})=>{
  trusted(e);
  try{
   if(action==='logout'){account=null;network=false;return {ok:true,value:null};}
   if(action==='modelNetwork'){if(!account)throw Error('سجّل الدخول أولًا.');network=p.enabled===true;return {ok:true,value:null};}
   if(action==='folder'){if(!account)throw Error('سجّل الدخول أولًا.');await shell.openPath(data);return {ok:true,value:data};}
   if(action==='location'){if(!account)throw Error('سجّل الدخول أولًا.');return {ok:true,value:data};}
   if(action==='login'){attempts=attempts.filter(t=>Date.now()-t<60000);if(attempts.length>=8)throw Error('انتظر دقيقة قبل إعادة المحاولة.');attempts.push(Date.now());}
   const value=db.call(action,p,account);
   if(action==='login'||action==='setup'){account=value.id;attempts=[];}
   return {ok:true,value};
  }catch(error){return {ok:false,error:String(error.message||error).replace(/UNIQUE constraint failed[^\n]*/,'اسم المستخدم أو الاسم موجود مسبقًا.')};}
 });
 win=new BrowserWindow({width:1440,height:940,minWidth:820,minHeight:620,show:false,title:'HSA 4 Study',icon:path.join(root,'hsa-icon-512.png'),autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,autoplayPolicy:"no-user-gesture-required",spellcheck:false}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',(e,url)=>{if(url!==origin+'/desktop.html')e.preventDefault();});
 win.webContents.on('will-attach-webview',e=>e.preventDefault());
 win.webContents.on('render-process-gone',()=>{network=false;account=null;});
 win.once('ready-to-show',()=>win.show());trace('window created');await win.loadURL(origin+'/desktop.html');trace('renderer loaded');
}
if(!app.requestSingleInstanceLock())app.quit();else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
 app.whenReady().then(launch).catch(e=>{trace('launch error: '+e.message);console.error(e);dialog.showErrorBox('HSA 4 Study',String(e.message));app.quit();});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',()=>{network=false;try{db?.close();}catch{}server?.close();});
}
