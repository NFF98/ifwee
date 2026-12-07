import {readFileSync} from 'node:fs';
import {createGraphInstance,readGraphProjection,executeGraph} from '../packages/social-function-runtime/graph.ts';
import {compileExperience} from '../packages/batch-factory/card-factory.ts';
const specs=JSON.parse(readFileSync(new URL('../fixtures/graph-v02/specs.json',import.meta.url),'utf8'));
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),a=id(1),b=id(2),g=id(3),i=id(4);
const all=[];
for(const spec of Object.values(specs)){
 let s=createGraphInstance(spec,Object.fromEntries(spec.slots.map(x=>[x.id,x.min])),{id:i,groupId:g,deadline:100});
 const ctx=(actor=a,now=1)=>({actor,groupId:g,members:[a,b],now});
 let n=20;
 function capture(actor=a,now=1){
  const r=compileExperience(i,readGraphProjection(s,ctx(actor,now)),{viewerId:actor,width:390,fontScale:1,mode:'expanded'});
  if(r.status!=='pass')throw Error(r.reason);
  all.push(r.wire);
 }
 capture();for(const actor of [a,b]){
  const x=executeGraph(s,{instanceId:i,operationId:id(n++),expectedRevision:s.revision,event:'join',payload:{}},ctx(actor));if(!x.ok)throw Error(x.code);s=x.state;
 }
 capture();for(const actor of [a,b]){
  const x=executeGraph(s,{instanceId:i,operationId:id(n++),expectedRevision:s.revision,event:'append_own',payload:{value:1}},ctx(actor));if(!x.ok)throw Error(x.code);s=x.state;
 }
 capture(a,100);
}
process.stdout.write(JSON.stringify(all));
