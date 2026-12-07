// Trusted-host binding metadata for candidate logic. This is not authentication.
import {evaluateLogic} from './logic.ts';
type Kind='set'|'integer'|'boolean'|'intervals';
type Meta={kind:Kind;unit:string|null;sources:string[]};
const fail=():never=>{throw Error('INVALID_LOGIC_BINDING');};
const record=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const key=(x:unknown):x is string=>typeof x==='string'&&/^[a-z][a-z0-9_]{0,47}$/.test(x)&&!['constructor','prototype'].includes(x);
const quantity=(x:unknown):x is string=>typeof x==='string'&&/^(quantity|count):[a-z][a-z0-9_]{0,47}$/.test(x)&&key(x.split(':')[1]);
function validUnit(kind:unknown,unit:unknown):unit is string|null{
 switch(kind){
 case 'set':return key(unit);
 case 'integer':return quantity(unit);
 case 'boolean':return unit===null;
 case 'intervals':return unit==='utc_minute';
 default:return false;
 }
}
function derive(op:unknown,args:Meta[]):Meta{
 const a=args[0],b=args[1];
 if(!a)return fail();
 const sources=[...new Set(args.flatMap(x=>x.sources))].sort();
 const same=(kind:Kind):Meta=>{
  if(args.length!==2||!b||a.kind!==kind||b.kind!==kind||a.unit!==b.unit)return fail();
  return {kind,unit:a.unit,sources};
 };
 switch(op){
 case 'intersect@1':case 'union@1':case 'difference@1':return same('set');
 case 'add@1':return same('integer');
 case 'lte@1':same('integer');return {kind:'boolean',unit:null,sources};
 case 'and@1':case 'or@1':return same('boolean');
 case 'overlap@1':return same('intervals');
 case 'count@1':if(args.length!==1||a.kind!=='set')return fail();return {kind:'integer',unit:'count:'+a.unit,sources};
 case 'not@1':if(args.length!==1||a.kind!=='boolean')return fail();return {kind:'boolean',unit:null,sources};
 case 'choose_set@1':if(args.length!==2||a.kind!=='boolean'||!b||b.kind!=='set')return fail();return {kind:'set',unit:b.unit,sources};
 default:return fail();
 }
}
// Sources are conservative input-dependency IDs, not proof of truth or permission.
// A trusted host must independently authorize every input, output, and source reference.
export function evaluateBoundLogic(envelope:unknown,bindings:unknown){
 if(!exact(envelope,['version','inputs','graph','outputs'])||envelope.version!=='0.1'||!record(envelope.inputs)||!record(bindings)||!Array.isArray(envelope.graph)||!Array.isArray(envelope.outputs))return fail();
 const inputs=Object.entries(envelope.inputs);
 if(inputs.length>16||Object.keys(bindings).length!==inputs.length||envelope.graph.length>32||envelope.outputs.length<1||envelope.outputs.length>16)return fail();
 const meta=new Map<string,Meta>();
 for(const [id,value] of inputs){
  const binding=bindings[id];
  if(!key(id)||!Object.hasOwn(bindings,id)||!exact(value,['kind','value'])||!exact(binding,['unit','source'])||!key(binding.source)||!validUnit(value.kind,binding.unit))return fail();
  meta.set(id,{kind:value.kind as Kind,unit:binding.unit,sources:[binding.source]});
 }
 for(const node of envelope.graph){
  if(!exact(node,['id','op','args'])||!key(node.id)||meta.has(node.id)||!Array.isArray(node.args)||node.args.length>2)return fail();
  const args=Array.from(node.args,id=>{if(!key(id))return fail();const item=meta.get(id);if(!item)return fail();return item;});
  meta.set(node.id,derive(node.op,args));
 }
 const values=evaluateLogic(envelope.inputs,envelope.graph,envelope.outputs);
 return Object.fromEntries(Object.entries(values).map(([id,value])=>{
  const m=meta.get(id);if(!m||m.kind!==value.kind)return fail();
  return [id,{...value,unit:m.unit,sources:m.sources}];
 }));
}
