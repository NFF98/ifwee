// Offline factory path for typed logic candidates; not wired to public host or automatic publication.
import {evaluateBoundLogic} from '../social-function-runtime/logic-bindings.ts';
import {evaluateLogic} from '../social-function-runtime/logic.ts';
type Kind='set'|'integer'|'boolean'|'intervals';
type Port={id:string;kind:Kind;unit:string|null};
type Signature={functionKey:string;inputs:Port[];outputs:Port[]};
type Spec=Signature&{version:'0.1';graph:unknown[]};
type Approval={hash:string;reviewerId:string;approvedAt:number;scope:'global';revoked?:boolean};
type RecordEntry={spec:unknown;approval:Approval};
type Policy={reviewers:string[];now:number};
const fail=(code:string):never=>{throw Error(code);};
const obj=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>obj(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const key=(x:unknown):x is string=>typeof x==='string'&&/^[a-z][a-z0-9_]{0,47}$/.test(x)&&!['constructor','prototype'].includes(x);
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const nat=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const canonical=(x:unknown):string=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':obj(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
async function hash(x:unknown){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x))))].map(b=>b.toString(16).padStart(2,'0')).join('');}
function ports(raw:unknown):Port[]{
 if(!Array.isArray(raw)||!raw.length||raw.length>16)return fail('INVALID_PORTS');
 const p=Array.from(raw,x=>{
  if(!exact(x,['id','kind','unit'])||!key(x.id))return fail('INVALID_PORT');
  const k=x.kind,u=x.unit;
  const ok=k==='boolean'?u===null:k==='intervals'?u==='utc_minute':k==='set'?key(u):k==='integer'?typeof u==='string'&&/^(quantity|count):/.test(u)&&key(u.split(':')[1])&&u.split(':').length===2:false;
  if(!ok)return fail('INVALID_PORT_UNIT');
  return {id:x.id,kind:k as Kind,unit:u as string|null};
 });
 if(new Set(p.map(x=>x.id)).size!==p.length)return fail('DUPLICATE_PORT');
 return p.sort((a,b)=>cmp(a.id,b.id));
}
function signature(raw:unknown):Signature{
 if(!exact(raw,['functionKey','inputs','outputs'])||!key(raw.functionKey))return fail('INVALID_SIGNATURE');
 return {functionKey:raw.functionKey,inputs:ports(raw.inputs),outputs:ports(raw.outputs)};
}
function run(spec:Spec,inputs:unknown,bindings:unknown){
 if(!obj(inputs)||!obj(bindings)||Object.keys(inputs).length!==spec.inputs.length)return fail('PORT_MISMATCH');
 for(const p of spec.inputs){const v=inputs[p.id],b=bindings[p.id];if(!Object.hasOwn(inputs,p.id)||!Object.hasOwn(bindings,p.id)||!obj(v)||v.kind!==p.kind||!obj(b)||b.unit!==p.unit)return fail('PORT_MISMATCH');}
 const result=evaluateBoundLogic({version:'0.1',inputs,graph:spec.graph,outputs:spec.outputs.map(p=>p.id)},bindings);
 for(const p of spec.outputs){const v=result[p.id];if(!v||v.kind!==p.kind||v.unit!==p.unit)return fail('OUTPUT_PORT_MISMATCH');}
 return result;
}
function specOf(raw:unknown):Spec{
 if(!exact(raw,['version','functionKey','inputs','outputs','graph'])||raw.version!=='0.1'||!Array.isArray(raw.graph)||raw.graph.length>32)return fail('INVALID_SPEC');
 const s:Spec={...signature({functionKey:raw.functionKey,inputs:raw.inputs,outputs:raw.outputs}),version:'0.1',graph:raw.graph};
 const values=Object.fromEntries(s.inputs.map(p=>[p.id,{kind:p.kind,value:p.kind==='integer'?0:p.kind==='boolean'?false:[]}]));
 const bindings=Object.fromEntries(s.inputs.map(p=>[p.id,{unit:p.unit,source:p.id}]));
 run(s,values,bindings); // structural/type check only, NOT a semantic oracle
 return structuredClone(s);
}
function readOracle(spec:Signature,fixtures:unknown){
 if(!Array.isArray(fixtures)||fixtures.length<2||fixtures.length>64)return fail('ORACLE_REQUIRED');
 const uniqueInputs=new Set<string>();
 const inputIds=spec.inputs.map(p=>p.id);
 const cases=Array.from(fixtures,f=>{
  if(!exact(f,['inputs','expected'])||!obj(f.expected))return fail('INVALID_ORACLE');
  const normalized=evaluateLogic(f.inputs,[],inputIds);
  if(!obj(f.inputs)||Object.keys(f.inputs).length!==inputIds.length||spec.inputs.some(p=>normalized[p.id]?.kind!==p.kind))return fail('INVALID_ORACLE');
  if(Object.keys(f.expected).length!==spec.outputs.length)return fail('INVALID_ORACLE');
  const expected=f.expected;
  for(const p of spec.outputs){
   const v=expected[p.id];
   if(!exact(v,['kind','value','unit'])||v.kind!==p.kind||v.unit!==p.unit)return fail('INVALID_ORACLE');
   const normalizedExpected=evaluateLogic({value:{kind:v.kind,value:v.value}},[],['value']);
   if(canonical(normalizedExpected.value)!==canonical({kind:v.kind,value:v.value}))return fail('INVALID_ORACLE');
  }
  uniqueInputs.add(canonical(normalized));
  return {inputs:normalized,expected:canonical(expected)};
 });
 if(uniqueInputs.size<2)return fail('ORACLE_VARIATION_REQUIRED');
 return cases;
}

function agrees(spec:Spec,fixture:ReturnType<typeof readOracle>[number],bindings:Record<string,{unit:string|null;source:string}>){
 const result=run(spec,fixture.inputs,bindings);
 const actual=Object.fromEntries(Object.entries(result).map(([id,v])=>[id,{kind:v.kind,value:v.value,unit:v.unit}]));
 return canonical(actual)===fixture.expected;
}

// Fixtures must be supplied by an independent trusted reviewer.
export async function prepareTypedCandidate(raw:unknown){
 const spec=specOf(raw);
 return {status:'needs_review' as const,spec,hash:await hash(spec)};
}

export async function reviewTypedCandidate(raw:unknown,fixtures:unknown){
 const candidate=await prepareTypedCandidate(raw);
 const {spec}=candidate,cases=readOracle(spec,fixtures);
 const bindings=Object.fromEntries(spec.inputs.map(p=>[p.id,{unit:p.unit,source:p.id}]));
 for(const [index,fixture] of cases.entries())if(!agrees(spec,fixture,bindings))return fail('ORACLE_MISMATCH:'+index);
 return {...candidate,fixtureCount:cases.length};
}

// Search only finite, supplied DAGs. Verification uses the whole independent oracle.
export async function searchTypedCandidates(raw:unknown,candidates:unknown[],fixtures:unknown,budget:number){
 const wanted=signature(raw),cases=readOracle(wanted,fixtures);
 if(!Array.isArray(candidates)||!candidates.length||candidates.length>64||!nat(budget)||budget>4096)return fail('SEARCH_LIMIT');
 const specs=Array.from(candidates,specOf);
 const expectedSignature=canonical(sigOf(wanted));
 if(specs.some(spec=>canonical(sigOf(spec))!==expectedSignature))return fail('SEARCH_SIGNATURE_MISMATCH');
 const bindings=Object.fromEntries(wanted.inputs.map(p=>[p.id,{unit:p.unit,source:p.id}]));
 const rejections:{candidate:number;fixture:number;reason:string}[]=[];
 const priority=new Set<number>();
 let evaluations=0;
 for(const [candidate,spec] of specs.entries()){
  let rejected=false;
  for(const fixture of new Set([...priority,...cases.keys()])){
   if(evaluations===budget)return {status:'unknown' as const,evaluations,rejections};
   evaluations++;
   let reason='ORACLE_MISMATCH';
   try{
    if(agrees(spec,cases[fixture]!,bindings))continue;
   }catch(error){
    if(!(error instanceof Error)||error.message!=='INVALID_LOGIC')throw error;
    reason='INVALID_LOGIC';
   }
   rejections.push({candidate,fixture,reason});
   priority.add(fixture);
   rejected=true;
   break;
  }
  if(!rejected)return {status:'needs_review' as const,spec,hash:await hash(spec),fixtureCount:cases.length,evaluations,rejections};
 }
 return {status:'unsatisfiable' as const,evaluations,rejections};
}
async function approved(records:RecordEntry[],policy:Policy){
 if(!Array.isArray(records)||records.length>256||!Array.isArray(policy.reviewers)||!policy.reviewers.every(uuid)||!nat(policy.now))return fail('INVALID_REGISTRY');
 const out:{spec:Spec;hash:string}[]=[],seen=new Set<string>();
 for(const r of records){
  const s=specOf(r.spec),a=r.approval,h=await hash(s);
  if(!a||a.scope!=='global'||a.revoked!==undefined&&a.revoked!==false||!policy.reviewers.includes(a.reviewerId)||!nat(a.approvedAt)||a.approvedAt>policy.now||a.hash!==h||seen.has(h))return fail('UNAPPROVED_OR_CHANGED');
  seen.add(h);out.push({spec:s,hash:h});
 }
 return out;
}
const sigOf=(s:Signature)=>({functionKey:s.functionKey,inputs:s.inputs,outputs:s.outputs});
async function selectApproved(raw:unknown,selectedHash:string,records:RecordEntry[],policy:Policy){
 const wanted=signature(raw),library=await approved(records,policy);
 const selected=library.find(r=>r.hash===selectedHash&&canonical(sigOf(r.spec))===canonical(wanted));
 if(!selected)return fail('UNAPPROVED_OR_MISMATCHED_SELECTION');
 return selected.spec;
}
// Exact typed identity precedes ranking. No silent choice between different approved DAGs.
export async function planTypedProduction(raw:unknown,records:RecordEntry[],policy:Policy){
 const wanted=signature(raw),library=await approved(records,policy);
 const matches=library.filter(r=>canonical(sigOf(r.spec))===canonical(wanted)).map(r=>r.hash).sort();
 return {status:matches.length===0?'needs_batch' as const:matches.length===1?'ready_for_review' as const:'clarify' as const,matches};
}
// Trusted host must separately authorize caller/group, input bindings and explicit instance confirmation.
// This is a deterministic factory preview, not a public execution API.
export async function previewTypedProduction(raw:unknown,selectedHash:string,records:RecordEntry[],policy:Policy,inputs:unknown,bindings:unknown){
 const spec=await selectApproved(raw,selectedHash,records,policy);
 return {status:'needs_instance_review' as const,hash:selectedHash,result:run(spec,inputs,bindings)};
}

// Public output is computed only from reviewed dependencies whose owners opted in.
// Unreachable nodes are excluded so private operands cannot influence public errors.
export async function projectReviewedTypedOutputs(raw:unknown,selectedHash:string,records:RecordEntry[],policy:Policy,sharedInputs:Record<string,unknown>,reviewed:readonly string[]){
 const spec=await selectApproved(raw,selectedHash,records,policy);
 const graph=spec.graph as {id:string;args:string[]}[];
 const dependencies=new Map(graph.map(node=>[node.id,node.args]));
 const result:Record<string,{kind:Kind;value:unknown;unit:string|null}>={};
 for(const output of spec.outputs){
  if(!reviewed.includes(output.id))continue;
  const required=new Set<string>();
  function visit(id:string){
   if(required.has(id))return;
   required.add(id);
   for(const input of dependencies.get(id)??[])visit(input);
  }
  visit(output.id);
  const ports=spec.inputs.filter(port=>required.has(port.id));
  if(!ports.every(port=>Object.hasOwn(sharedInputs,port.id)))continue;
  const inputs=Object.fromEntries(ports.map(port=>[port.id,sharedInputs[port.id]]));
  const bindings=Object.fromEntries(ports.map(port=>[port.id,{unit:port.unit,source:port.id}]));
  try{
   const value=run({...spec,inputs:ports,outputs:[output],graph:graph.filter(node=>required.has(node.id))},inputs,bindings)[output.id]!;
   result[output.id]={kind:value.kind,value:value.value,unit:value.unit};
  }catch(e){
   if(!(e instanceof Error&&e.message==='INVALID_LOGIC'))throw e;
  }
 }
 return result;
}
