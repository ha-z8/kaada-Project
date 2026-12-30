import {recordIncident} from '../lib/incidents.js';
import React from 'react';
import ErrorPage from './ErrorPage.jsx';
import {errorDetails} from '../lib/errorDetails.js';

/** Prevent one unexpected render exception from blanking the entire platform.
 * Never remove OPFS, IndexedDB, or students' offline drafts as "recovery".
 */
export default class AppErrorBoundary extends React.Component{
 constructor(props){
  super(props);
  this.state={details:null};
 }
 static getDerivedStateFromError(error){return {details:errorDetails(error,{online:navigator.onLine!==false})}}
 componentDidCatch(error,info){
  recordIncident('frontend','runtime');
  console.error('HSA interface error:',error,info?.componentStack||'');
 }
 render(){
  return this.state.details?<ErrorPage details={this.state.details} onRetry={()=>window.location.reload()}/>:this.props.children;
 }
}
