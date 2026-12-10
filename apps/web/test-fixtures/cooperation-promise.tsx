import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CompositionInputFields } from '../src/CooperationComposition';
import type { CompositionGoal } from '../../../packages/social-function-runtime/cooperation-composition.ts';
import '../src/style.css';

const goal:CompositionGoal={kind:'composition',items:[
 {label:'投影幕',count:1,equivalentTo:null},
 {label:'轉接頭',count:0,equivalentTo:null},
 {label:'備用線',count:0,equivalentTo:null},
 {label:'車站接送',count:0,equivalentTo:null,service:'free-pickup'},
],tasks:[]};
function Fixture(){
 const [receipt,setReceipt]=useState('');
 return <main className="shell cooperation-proposals">
  <CompositionInputFields goal={goal} initial={undefined} disabled={false}
   send={(mode,value)=>setReceipt(JSON.stringify({mode,value}))}/>
  <output aria-label="測試回執" style={{overflowWrap:'anywhere'}}>{receipt}</output>
 </main>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Fixture/></StrictMode>);
