import {useState} from 'react';
import type {MemoryOption,GraphMemory} from './runtime-api';
export function OneTimeSlotEdit({label,value,unit,min,max,disabled,onSave}:{label:string;value:number;unit:string;min:number;max:number;disabled:boolean;onSave:(n:number)=>void}){
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(String(value));
 const n=/^\d+$/.test(draft)?Number(draft):NaN;
 return editing?<div className="function-column"><label className="function-field">{label}（{unit}，只改本次）<input inputMode="numeric" value={draft} disabled={disabled} onChange={e=>setDraft(e.target.value)}/></label><button disabled={disabled||!Number.isSafeInteger(n)||n<min||n>max} onClick={()=>{onSave(n);setEditing(false);}}>確認本次數值</button><button className="secondary" disabled={disabled} onClick={()=>setEditing(false)}>取消修改</button></div>:<button className="text-button" disabled={disabled} onClick={()=>{setDraft(String(value));setEditing(true);}}>只修改本次{label}</button>;
}
export function MemoryConsentView({options,memories,disabled,onSave,onRevoke}:{options:MemoryOption[];memories:GraphMemory[];disabled:boolean;onSave:(slotId:string,scope:'personal'|'group',days:number)=>void;onRevoke:(id:string)=>void}){
 const [choice,setChoice]=useState<{slotId:string;scope:'personal'|'group';value:number;unit:string;label:string}|null>(null),[days,setDays]=useState(30),[consent,setConsent]=useState(false);
 const current=options.find(o=>o.slotId===choice?.slotId&&o.value===choice?.value&&o.scopes.includes(choice.scope));
 return <details className="dynamic-detail"><summary>下次重用與已保存偏好</summary><div className="function-column">
 <p>預設只使用本次資料。你可明確保存本次已確認的目標，下次仍須核對規格及截止時間。</p>
 {options.map(o=><div className="function-column" key={o.slotId}><p>{o.label}：{o.value} {o.unit}</p>{o.scopes.map(scope=><button className="secondary" key={scope} disabled={disabled} onClick={()=>{setChoice({slotId:o.slotId,value:o.value,unit:o.unit,label:o.label,scope});setDays(30);setConsent(false);}}>{scope==='personal'?'只為自己保存':'為本群組保存'}{o.label}</button>)}</div>)}
 {choice&&current&&<section className="production-question"><p>{choice.label} {choice.value} {choice.unit} · {choice.scope==='personal'?'僅本人在此群組':'本群組成員'}</p><label className="function-field">有效期<select value={days} onChange={e=>{setDays(Number(e.target.value));setConsent(false);}} disabled={disabled}><option value={30}>30天</option><option value={90}>90天</option></select></label><label className="production-option"><input type="checkbox" checked={consent} disabled={disabled} onChange={e=>setConsent(e.target.checked)}/>同意保存以上數值及範圍</label><button disabled={disabled||!consent} onClick={()=>{onSave(choice.slotId,choice.scope,days);setChoice(null);setConsent(false);}}>確認保存偏好</button><button className="secondary" disabled={disabled} onClick={()=>setChoice(null)}>只用本次，不保存</button></section>}
 <h3>有效的已保存偏好</h3>{memories.length===0&&<p>沒有有效的已保存偏好。</p>}
 {memories.map(m=><div className="function-column" key={m.memoryId}><p>{m.title} · {m.label} {m.value} {m.unit}</p><p className="small">{m.scope==='personal'?'僅本人':'本群組'} · 有效至 {new Date(m.expiresAt).toLocaleDateString('zh-TW')}</p>{m.canRevoke&&<button className="secondary" disabled={disabled} onClick={()=>onRevoke(m.memoryId)}>撤銷這項偏好</button>}</div>)}
 </div></details>;
}
