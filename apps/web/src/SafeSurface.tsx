import {useState} from 'react';
import {parseSurface,resolveAction,type Model,type Surface} from '../../../packages/a2ui-adapter/surface.ts';
export function SafeSurface({wire,disabled,onAction}:{wire:unknown;disabled:boolean;onAction:(action:unknown)=>void}){
 let surface:Surface;
 try{surface=parseSurface(wire);}catch{return <p role="alert" className="warning">此功能介面版本不受支援。聊天仍可使用。</p>;}
 return <SurfaceForm surface={surface} disabled={disabled} onAction={onAction}/>;
}
function SurfaceForm({surface,disabled,onAction}:{surface:Surface;disabled:boolean;onAction:(action:unknown)=>void}){
 const [model,setModel]=useState<Model>(()=>structuredClone(surface.model));
 const update=(path:string,value:Model[string])=>setModel(prev=>({...prev,[path]:value}));
 function render(id:string):React.ReactNode{
  const c=surface.components.get(id);if(!c)return null;
  switch(c.component){
   case 'Column':return <div className="function-column" key={id}>{c.children.map(render)}</div>;
   case 'Text':return c.variant==='h2'?<h2 key={id}>{c.text}</h2>:c.variant==='h3'?<h3 key={id}>{c.text}</h3>:<p key={id} className={c.variant==='caption'?'small':undefined}>{c.text}</p>;
   case 'TextField':return <label className="function-field" key={id}>{c.label}<input disabled={disabled} inputMode={c.variant==='number'?'numeric':'text'} maxLength={c.variant==='number'?12:100} value={typeof model[c.path]==='string'?String(model[c.path]):''} onChange={e=>update(c.path,e.target.value)}/></label>;
   case 'ChoicePicker':{const selected=model[c.path];return <label className="function-field" key={id}>{c.label}<select aria-label={c.label} disabled={disabled} value={Array.isArray(selected)&&selected.length?selected[0]:'__empty__'} onChange={e=>update(c.path,e.target.value==='__empty__'?[]:[e.target.value])}><option value="__empty__">請選擇</option>{c.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;}
   case 'Button':{const child=surface.components.get(c.child);return <button type="button" disabled={disabled} key={id} onClick={()=>onAction(resolveAction(c.action,model))}>{child?.component==='Text'?child.text:'執行'}</button>;}
  }
 }
 return <div className="function-surface">{render('root')}</div>;
}
