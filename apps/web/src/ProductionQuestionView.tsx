import {useState} from 'react';
import type {ProductionQuestion} from '../../../packages/batch-factory/card-factory.ts';
type PublicQuestion=Pick<ProductionQuestion,'id'|'kind'|'label'|'min'|'max'>&{options:{id:string;label:string}[]};
export function ProductionQuestionView({question,disabled,onAnswer}:{question:PublicQuestion;disabled:boolean;onAnswer:(value:string|number)=>void}){
 const [value,setValue]=useState('');
 const n=question.kind==='deadline'?Date.parse(value):/^\d+$/.test(value)?Number(value):NaN;
 const valid=Number.isSafeInteger(n)&&n>=(question.min??0)&&n<=(question.max??Number.MAX_SAFE_INTEGER);
 return <section className="production-question" aria-label="必要確認"><h2>{question.label}</h2>
 {question.kind==='rule'?<fieldset disabled={disabled}><legend>選擇符合你需求的規則</legend>{question.options.map(o=><label key={o.id} className="production-option"><input type="radio" name="factory-rule" checked={value===o.id} onChange={()=>setValue(o.id)}/><span>{o.label}</span></label>)}</fieldset>
 :question.kind==='semantic'?<p>規則含義尚未確認，需重新提供需求或送批次審查。</p>
 :<label className="function-field">{question.kind==='deadline'?'本次截止時間':'本次目標數值'}<input type={question.kind==='deadline'?'datetime-local':'text'} inputMode={question.kind==='deadline'?undefined:'numeric'} value={value} disabled={disabled} onChange={e=>setValue(e.target.value)}/></label>}
 {question.kind!=='semantic'&&<button type="button" disabled={disabled||(question.kind==='rule'?!question.options.some(o=>o.id===value):!valid)} onClick={()=>onAnswer(question.kind==='rule'?value:n)}>確認這個選擇</button>}
 </section>;
}
