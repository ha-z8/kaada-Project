import {useState} from 'react';
import {ChevronDown} from 'lucide-react';
export default function StudySettingsGroup({title,summary,icon:Icon,children,initiallyOpen=false,className=''}) {
 const [opened,setOpened]=useState(initiallyOpen);
 return <details className={'hsa-settings-group '+className} open={opened} onToggle={e=>setOpened(e.currentTarget.open)}>
  <summary><span className="hsa-setting-icon">{Icon&&<Icon size={17}/>}</span><span className="hsa-setting-title"><strong>{title}</strong>{summary&&<small>{summary}</small>}</span><ChevronDown className="hsa-setting-chevron" size={16}/></summary>
  <div className="hsa-setting-body">{children}</div>
 </details>;
}
