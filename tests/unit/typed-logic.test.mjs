import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateLogic} from '../../packages/social-function-runtime/logic.ts';
const set=value=>({kind:'set',value});
const integer=value=>({kind:'integer',value});
const boolean=value=>({kind:'boolean',value});
const intervals=value=>({kind:'intervals',value});
const node=(id,op,...args)=>({id,op,args});
test('unseen composition: group choices, exclusions and cost ceiling',()=>{
 const inputs={a:set(['c','b','a']),b:set(['d','b','c']),excluded:set(['c']),cost:integer(4500),budget:integer(5000),consent:boolean(true)};
 const graph=[node('common','intersect@1','a','b'),node('eligible','difference@1','common','excluded'),node('affordable','lte@1','cost','budget'),node('allowed','and@1','affordable','consent'),node('result','choose_set@1','allowed','eligible')];
 assert.deepEqual(evaluateLogic(inputs,graph,['result']),{result:set(['b'])});
 assert.deepEqual(evaluateLogic({...inputs,budget:integer(4499)},graph,['result']),{result:set([])});
});
test('half-open UTC minute intervals: gaps, adjacency and actual overlap',()=>{
 const inputs={a:intervals([[10,20],[20,30],[50,70]]),b:intervals([[0,10],[15,25],[60,80]]),c:intervals([[18,22],[65,69]])};
 const graph=[node('ab','overlap@1','a','b'),node('abc','overlap@1','ab','c')];
 assert.deepEqual(evaluateLogic(inputs,graph,['ab','abc']),{ab:intervals([[15,25],[60,70]]),abc:intervals([[18,22],[65,69]])});
 assert.deepEqual(evaluateLogic({a:intervals([[0,10]]),b:intervals([[10,20]])},[node('x','overlap@1','a','b')],['x']),{x:intervals([])});
});
test('missing response does not silently become empty, zero, or consent',()=>{
 assert.throws(()=>evaluateLogic({a:set(['x'])},[node('x','intersect@1','a','missing')],['x']),/INVALID_LOGIC/);
 assert.throws(()=>evaluateLogic({a:set(['x']),b:{kind:'set',value:null}},[node('x','intersect@1','a','b')],['x']),/INVALID_LOGIC/);
});
test('bounded inputs and closed operators; no forward refs, spoofing or type coercion',()=>{
 for(const [inputs,graph,outputs] of [
  [{a:integer(1),b:boolean(true)},[node('x','and@1','a','b')],['x']],
  [{a:set(['x'])},[node('x','eval@1','a')],['x']],
  [{a:set(['x'])},[node('x','union@1','a','y'),node('y','union@1','a','a')],['x']],
  [{a:set(['x'])},[node('a','union@1','a','a')],['a']],
  [{a:set(['x','x'])},[],['a']],
  [{a:integer(Number.MAX_SAFE_INTEGER),b:integer(1)},[node('x','add@1','a','b')],['x']],
  [{a:intervals([[5,5]])},[],['a']],
  [{a:set(Array.from({length:65},(_,i)=>'x'+i))},[],['a']],
  [{a:boolean(true)},[{...node('x','not@1','a'),actor:'fake'}],['x']],
  [{a:boolean(true)},[node('x','not@1','a')],['missing']],
  [JSON.parse('{"constructor":{"kind":"boolean","value":true}}'),[],['constructor']],
 ]) assert.throws(()=>evaluateLogic(inputs,graph,outputs),/INVALID_LOGIC/);
});
test('deterministic set algebra and numerical boundaries across exhaustive small domain',()=>{
 const subsets=Array.from({length:8},(_,mask)=>['a','b','c'].filter((_,i)=>mask&(1<<i)));
 for(const a of subsets)for(const b of subsets){
  const result=evaluateLogic({a:set([...a].reverse()),b:set(b)},[node('u','union@1','a','b'),node('i','intersect@1','a','b'),node('d','difference@1','a','b')],['u','i','d']);
  assert.deepEqual(result.u.value,['a','b','c'].filter(x=>a.includes(x)||b.includes(x)));
  assert.deepEqual(result.i.value,a.filter(x=>b.includes(x)));
  assert.deepEqual(result.d.value,a.filter(x=>!b.includes(x)));
 }
 for(let a=0;a<=10;a++)for(let b=0;b<=10;b++){
  const r=evaluateLogic({a:integer(a),b:integer(b)},[node('s','add@1','a','b'),node('l','lte@1','a','b')],['s','l']);
  assert.equal(r.s.value,a+b);assert.equal(r.l.value,a<=b);
 }
});
test('quorum is explicit; zero respondents cannot manufacture a group decision',()=>{
 const graph=[node('n','count@1','yes'),node('enough','lte@1','required','n'),node('accepted','and@1','enough','consent')];
 assert.deepEqual(evaluateLogic({yes:set(['a','b']),required:integer(3),consent:boolean(true)},graph,['accepted']),{accepted:boolean(false)});
 assert.deepEqual(evaluateLogic({yes:set(['a','b']),required:integer(2),consent:boolean(true)},graph,['accepted']),{accepted:boolean(true)});
});
