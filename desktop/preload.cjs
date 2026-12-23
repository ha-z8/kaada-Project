const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('hsaDesktop',Object.freeze({call:async(action,payload={})=>{
 const r=await ipcRenderer.invoke('hsa:call',action,payload);if(!r.ok)throw Error(r.error);return r.value;
}}));
