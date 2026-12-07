import {useState} from 'react';
import type {GraphVisual} from '../../../packages/batch-factory/card-factory.ts';
import {parseSurface,resolveAction,type Model,type Surface} from '../../../packages/a2ui-adapter/surface.ts';
export function SafeSurface({wire,disabled,onAction,profile='legacy',visuals=[]}:{wire:unknown;disabled:boolean;onAction:(action:unknown)=>void;profile?:'legacy'|'graph';visuals?:GraphVisual[]}){
 let surface:Surface;
 try{surface=parseSurface(wire,profile);}catch{return <p role="alert" className="warning">此功能介面版本不受支援。聊天仍可使用。</p>;}
 return <SurfaceForm surface={surface} disabled={disabled} onAction={onAction} visuals={profile==='graph'?visuals:[]}/>;
}
const collapsed:Record<string,string>={'card-detail':'修改我的意願','card-rules':'計分規則','card-settings':'主辦者設定'};
function SurfaceForm({surface,disabled,onAction,visuals}:{surface:Surface;disabled:boolean;onAction:(action:unknown)=>void;visuals:GraphVisual[]}){
 const [model,setModel]=useState<Model>(()=>structuredClone(surface.model));
 const update=(path:string,value:Model[string])=>setModel(prev=>({...prev,[path]:value}));
 const intent=model['/conditionDraft/intent'];
 const conditional=Array.isArray(intent)&&intent[0]==='conditional';
 function render(id:string):React.ReactNode{
  const c=surface.components.get(id);if(!c)return null;
  switch(c.component){
   case 'Row':return <div className="graph-row" key={id}>{c.children.map(render)}</div>;
   case 'Column':{
    const children=c.children.map(render);
    if(/^result-[a-z][a-z0-9_]*-overflow$/.test(id))return <details className="dynamic-detail graph-ranking-more" key={id}><summary>查看完整排名</summary><div className="function-column">{children}</div></details>;
    const visual=visuals.find(v=>v.componentId===id&&v.kind==='progress'&&Number.isSafeInteger(v.value)&&v.value>=0&&Number.isSafeInteger(v.max)&&v.max>0);
    if(visual)return <div className="function-column graph-progress" key={id}>{children}<progress aria-label={visual.label} value={Math.min(visual.value,visual.max)} max={visual.max}/></div>;
    if(Object.hasOwn(collapsed,id))return <details className="dynamic-detail" key={id}><summary>{collapsed[id]}</summary><div className="function-column">{children}</div></details>;
    if(id==='card-header'||id==='card-summary'||id==='card-primary')return <section aria-label={id==='card-header'?'功能資訊':id==='card-summary'?'目前結果':'下一步'} className={'dynamic-section '+id} key={id}>{children}</section>;
    return <div className="function-column" key={id}>{children}</div>;
   }
   case 'Text':return c.variant==='h2'?<h2 key={id}>{c.text}</h2>:c.variant==='h3'?<h3 key={id}>{c.text}</h3>:<p key={id} className={c.variant==='caption'?'small':/^result-.*-member-/.test(id)?'graph-rank-row':undefined}>{c.text}</p>;
   case 'TextField':
    if(c.path.startsWith('/conditionDraft/')&&!conditional)return null;
    return <label className="function-field" key={id}>{c.label}<input disabled={disabled} inputMode={c.variant==='number'?'numeric':'text'} maxLength={c.variant==='number'?12:100} value={typeof model[c.path]==='string'?String(model[c.path]):''} onChange={e=>update(c.path,e.target.value)}/></label>;
   case 'ChoicePicker':{const selected=model[c.path];return <label className="function-field" key={id}>{c.label}<select aria-label={c.label} disabled={disabled} value={Array.isArray(selected)&&selected.length?selected[0]:'__empty__'} onChange={e=>update(c.path,e.target.value==='__empty__'?[]:[e.target.value])}><option value="__empty__">請選擇</option>{c.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;}
   case 'Button':{
    const child=surface.components.get(c.child);
    const invalidIntent=c.action.name==='save_my_condition'&&(!Array.isArray(intent)||intent.length!==1);
    const metricKey=model['/metricDraft/key'],metricValue=model['/metricDraft/value'];
    const invalidMetric=c.action.name==='submit_entry'&&(!Array.isArray(metricKey)||metricKey.length!==1||typeof metricValue!=='string'||!/^\d+$/.test(metricValue));
    const graphValue=model['/graphDraft/value'];
    const invalidGraph=c.action.name==='append_own'&&(typeof graphValue!=='string'||!/^\d{1,9}$/.test(graphValue));
    return <button type="button" disabled={disabled||invalidIntent||invalidMetric||invalidGraph} key={id} onClick={()=>onAction(resolveAction(c.action,model))}>{child?.component==='Text'?child.text:'執行'}</button>;
   }
  }
 }
 return <div className="function-surface dynamic-card">{render('root')}</div>;
}
