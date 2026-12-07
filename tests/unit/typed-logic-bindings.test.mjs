import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateBoundLogic} from '../../packages/social-function-runtime/logic-bindings.ts';
const set=value=>({kind:'set',value});
const integer=value=>({kind:'integer',value});
const binding=(unit,source)=>({unit,source});
const run=(inputs,bindings,graph,outputs)=>evaluateBoundLogic({version:'0.1',inputs,graph,outputs},bindings);
const node=(id,op,...args)=>({id,op:op+'@1',args});
test('count domain, quorum and transitive provenance',()=>{
 const result=run({a:set(['x','y']),b:set(['y','z']),q:integer(1)},{a:binding('member','input_a'),b:binding('member','input_b'),q:binding('count:member','policy')},[node('both','intersect','a','b'),node('n','count','both'),node('ok','lte','q','n'),node('selected','choose_set','ok','both')],['selected','n']);
 assert.deepEqual(result,{selected:{kind:'set',value:['y'],unit:'member',sources:['input_a','input_b','policy']},n:{kind:'integer',value:1,unit:'count:member',sources:['input_a','input_b']}});
});
test('money cannot mix currencies, counts or duration',()=>{
 for(const unit of ['quantity:usd_cent','quantity:minute','count:member']){
  for(const op of ['add','lte'])assert.throws(()=>run({a:integer(100),b:integer(100)},{a:binding('quantity:jpy','a'),b:binding(unit,'b')},[node('r',op,'a','b')],['r']),/INVALID_LOGIC_BINDING/);
 }
 assert.deepEqual(run({a:integer(10),b:integer(20)},{a:binding('quantity:jpy','a'),b:binding('quantity:jpy','b')},[node('r','add','a','b')],['r']).r,{kind:'integer',value:30,unit:'quantity:jpy',sources:['a','b']});
});
test('different set namespaces and missing or extra metadata fail closed',()=>{
 const inputs={a:set(['x']),b:set(['x'])},graph=[node('r','intersect','a','b')];
 for(const bindings of [{a:binding('member','a'),b:binding('option','b')},{a:binding('member','a')},{a:binding('member','a'),b:binding('member','b'),c:binding('member','c')},{a:binding('member','a'),b:{unit:'member',source:'b',actor:'spoof'}}])assert.throws(()=>run(inputs,bindings,graph,['r']),/INVALID_LOGIC_BINDING/);
});
test('underlying strict contract remains in force; source refs deduplicate',()=>{
 const b={a:binding('quantity:jpy','same'),b:binding('quantity:jpy','same')};
 assert.deepEqual(run({a:integer(1),b:integer(2)},b,[node('r','add','a','b')],['r']).r.sources,['same']);
 assert.throws(()=>run({a:integer(Number.MAX_SAFE_INTEGER),b:integer(1)},b,[node('r','add','a','b')],['r']),/INVALID_LOGIC/);
 assert.throws(()=>run({a:integer(1),b:integer(2)},b,[node('r','add','a','b')],['r','r']),/INVALID_LOGIC/);
});
test('UTC and boolean metadata cannot be replaced with other units',()=>{
 for(const [value,unit] of [[{kind:'intervals',value:[[1,2]]},'local_minute'],[{kind:'boolean',value:true},'quantity:jpy']])assert.throws(()=>run({a:value},{a:binding(unit,'a')},[],['a']),/INVALID_LOGIC_BINDING/);
});
