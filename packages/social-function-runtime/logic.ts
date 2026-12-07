// Candidate bounded pure algebra for a future graph contract. NOT an authorization boundary.
// Only a trusted host may supply scoped inputs. No publication or Graph 0.2 changes.
type Interval=[number,number];
type Value={kind:'set';value:string[]}|{kind:'integer';value:number}|{kind:'boolean';value:boolean}|{kind:'intervals';value:Interval[]};
type Kind=Value['kind'];
type ValueMap={set:string[];integer:number;boolean:boolean;intervals:Interval[]};
type Node={id:string;op:string;args:string[]};
type Signature={args:Kind[];out:Kind};
const bad=():never=>{throw Error('INVALID_LOGIC');};
const record=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const key=(x:unknown):x is string=>typeof x==='string'&&/^[a-z][a-z0-9_]{0,47}$/.test(x)&&!['constructor','prototype'].includes(x);
const integer=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const signatures:Record<string,Signature>={
 'intersect@1':{args:['set','set'],out:'set'},'union@1':{args:['set','set'],out:'set'},'difference@1':{args:['set','set'],out:'set'},
 'count@1':{args:['set'],out:'integer'},'add@1':{args:['integer','integer'],out:'integer'},'lte@1':{args:['integer','integer'],out:'boolean'},
 'and@1':{args:['boolean','boolean'],out:'boolean'},'or@1':{args:['boolean','boolean'],out:'boolean'},'not@1':{args:['boolean'],out:'boolean'},
 'choose_set@1':{args:['boolean','set'],out:'set'},'overlap@1':{args:['intervals','intervals'],out:'intervals'}
};
function normalize(x:unknown):Value{
 if(!exact(x,['kind','value']))return bad();
 const v=x.value;
 switch(x.kind){
 case 'integer':if(!integer(v))return bad();return {kind:'integer',value:v};
 case 'boolean':if(typeof v!=='boolean')return bad();return {kind:'boolean',value:v};
 case 'set':{
  if(!Array.isArray(v)||v.length>64||!Array.from(v).every(key)||new Set(v).size!==v.length)return bad();
  return {kind:'set',value:[...v].sort()};
 }
 case 'intervals':{
  if(!Array.isArray(v)||v.length>64)return bad();
  const sorted:Interval[]=Array.from(v,p=>{
   if(!Array.isArray(p)||p.length!==2||!integer(p[0])||!integer(p[1])||p[0]>=p[1])return bad();
   return [p[0],p[1]];
  });
  sorted.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const merged:Interval[]=[];
  for(const [start,end] of sorted){const last=merged.at(-1);if(last&&start<=last[1])last[1]=Math.max(end,last[1]);else merged.push([start,end]);}
  return {kind:'intervals',value:merged};
 }
 default:return bad();
 }
}
function get<K extends Kind>(v:Value|undefined,kind:K):ValueMap[K]{
 if(!v||v.kind!==kind)return bad();
 return v.value as ValueMap[K];
}
function compute(op:string,vs:Value[]):Value{
 const s=(i:number)=>get(vs[i],'set'),n=(i:number)=>get(vs[i],'integer'),b=(i:number)=>get(vs[i],'boolean');
 switch(op){
 case 'intersect@1':return {kind:'set',value:s(0).filter(x=>s(1).includes(x))};
 case 'union@1':return {kind:'set',value:[...new Set([...s(0),...s(1)])]};
 case 'difference@1':return {kind:'set',value:s(0).filter(x=>!s(1).includes(x))};
 case 'count@1':return {kind:'integer',value:s(0).length};
 case 'add@1':return {kind:'integer',value:n(0)+n(1)};
 case 'lte@1':return {kind:'boolean',value:n(0)<=n(1)};
 case 'and@1':return {kind:'boolean',value:b(0)&&b(1)};
 case 'or@1':return {kind:'boolean',value:b(0)||b(1)};
 case 'not@1':return {kind:'boolean',value:!b(0)};
 case 'choose_set@1':return {kind:'set',value:b(0)?s(1):[]};
 case 'overlap@1':{
  const a=get(vs[0],'intervals'),b=get(vs[1],'intervals');let i=0,j=0;const result:Interval[]=[];
  while(i<a.length&&j<b.length){const x=a[i]!,y=b[j]!,start=Math.max(x[0],y[0]),end=Math.min(x[1],y[1]);
   if(start<end)result.push([start,end]);
   if(x[1]<=y[1])i++;else j++;
  }
  return {kind:'intervals',value:result};
 }
 default:return bad();
 }
}
// UTC integer minutes are half-open [start,end); no timezone guessing or absent input coercion.
// All nodes are checked before execution; values are cloned and outputs bounded.
export function evaluateLogic(inputs:unknown,graph:unknown,outputs:unknown):Record<string,Value>{
 if(!record(inputs)||Object.keys(inputs).length>16||!Array.isArray(graph)||graph.length>32||!Array.isArray(outputs)||outputs.length<1||outputs.length>16||!Array.from(outputs).every(key)||new Set(outputs).size!==outputs.length)return bad();
 const values=new Map<string,Value>(),kinds=new Map<string,Kind>(),nodes:Node[]=[];
 for(const [id,raw] of Object.entries(inputs)){if(!key(id))return bad();const value=normalize(raw);values.set(id,value);kinds.set(id,value.kind);}
 for(const raw of graph){
  if(!exact(raw,['id','op','args'])||!key(raw.id)||kinds.has(raw.id)||typeof raw.op!=='string'||!Object.hasOwn(signatures,raw.op)||!Array.isArray(raw.args))return bad();
  const sig=signatures[raw.op]!;
  if(raw.args.length!==sig.args.length||!Array.from(raw.args).every((a,i)=>key(a)&&kinds.get(a)===sig.args[i]))return bad();
  nodes.push({id:raw.id,op:raw.op,args:[...raw.args]});kinds.set(raw.id,sig.out);
 }
 for(const id of outputs)if(!kinds.has(id))return bad();
 for(const node of nodes)values.set(node.id,normalize(compute(node.op,node.args.map(a=>values.get(a)!))));
 return Object.fromEntries(outputs.map(id=>[id,values.get(id)!]));
}
