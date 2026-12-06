import {readFileSync} from 'node:fs';
import {createInstance,readProjection} from '../packages/social-function-runtime/runtime.ts';
import {adaptSurface} from '../packages/a2ui-adapter/adapter.ts';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const all=['conditional-activity','sport-challenge'].map((key,i)=>{
 const t=JSON.parse(readFileSync(new URL('../fixtures/templates/'+key+'.json',import.meta.url),'utf8'));
 const s=createInstance(t,{id:id(1),groupId:id(2),ownerId:id(3),deadline:1000});
 return adaptSurface('surface-'+i,t,readProjection(s,{actor:id(3),groupId:id(2),members:[{id:id(3),roles:[]}],now:1}));
});
process.stdout.write(JSON.stringify(all));
