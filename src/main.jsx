import {localDb} from './lib/localDb.js';
import NotificationCenter from './components/NotificationCenter.jsx';
import {captureInstallPrompt} from './lib/pwaInstall.js';
import {installIncidentCapture,recordIncident} from './lib/incidents.js';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import AppErrorBoundary from './components/AppErrorBoundary.jsx';
import {InstallOffer} from './components/InstallStudyApp.jsx';
import ErrorPage from './components/ErrorPage.jsx';
import {errorDetails,isKnownPath,notFoundDetails} from './lib/errorDetails.js';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-500.css';
import '@fontsource/ibm-plex-sans-arabic/latin-700.css';
import './styles.css';
import {requestPersistentStorageOnce} from './lib/persistentStorage.js';
import {saveIntroVideoLater} from './lib/introVideo.js';
import {showCopyrightConsole} from './lib/copyrightConsole.js';

// Register the visible copyright notice immediately after loading the production app.
captureInstallPrompt();
showCopyrightConsole();
installIncidentCapture();
requestPersistentStorageOnce();

const root=createRoot(document.getElementById('root'));
document.documentElement.dataset.theme=(()=>{try{return localStorage.getItem('kaada-study-theme')||'light'}catch{return 'light'}})();
if(!isKnownPath(location.pathname))root.render(<ErrorPage details={notFoundDetails(location.pathname,location.host)}/>);
else localDb.ready().then(()=>root.render(<React.StrictMode><NotificationCenter/><AppErrorBoundary><App /></AppErrorBoundary><InstallOffer/></React.StrictMode>),
 error=>{console.error('HSA storage error:',error);root.render(<ErrorPage details={errorDetails(error,{storage:true})} onRetry={()=>window.location.reload()}/>)});


// Installation and static asset download happen once while connected. IndexedDB
// handles the separately cached catalog and durable unsynchronized edits.
if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
 window.addEventListener('load',()=>{
  navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'})
   .then(registration=>{
    registration.update().catch(()=>{});
    saveIntroVideoLater();
  }).catch(error=>{recordIncident('hosting','runtime');console.warn('HSA offline shell setup failed:',error)});
 },{once:true});
}
