// Component interaction harness only; real authorization/persistence is tested separately in SQL/HTTP CI.
import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryConsentView,OneTimeSlotEdit} from '../src/MemoryConsentView';
import type {GraphMemory} from '../src/runtime-api';
import '../src/style.css';
function Harness(){
 const [value,setValue]=useState(240),[memories,setMemories]=useState<GraphMemory[]>([]),[calls,setCalls]=useState(0);
 return <main className="shell"><section className="production-question"><h2>本次目標 {value} km</h2><OneTimeSlotEdit label="目標" value={value} unit="km" min={1} max={1000} disabled={false} onSave={setValue}/></section>
 <MemoryConsentView options={[{slotId:'target',value,unit:'km',label:'共同目標',scopes:['personal','group']}]} memories={memories} disabled={false} onSave={(_,scope,days)=>{setCalls(n=>n+1);setMemories([{memoryId:'fixture',title:'共同健走',label:'共同目標',scope,value,unit:'km',expiresAt:Date.now()+days*86400000,canRevoke:true}]);}} onRevoke={()=>{setCalls(n=>n+1);setMemories([]);}}/><p role="status">保存或撤銷呼叫 {calls}</p></main>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);
