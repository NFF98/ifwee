// Read-only semantic result compiler. Uses existing fixed A2UI v0.9.1 graph profile.
import {CATALOG} from './adapter.ts';
import {parseSurface} from './surface.ts';
type Projection=Awaited<ReturnType<typeof import('../social-function-runtime/typed-group.ts').readTypedGroup>>;
type Labels={title:string;outputs:Record<string,string>;options:Record<string,Record<string,string>>;units:Record<string,string>};
type Component={id:string;component:'Text';text:string;variant:'h2'|'h3'|'body'|'caption'}|{id:string;component:'Column';children:string[]};
const fail=():never=>{throw Error('INVALID_TYPED_EXPERIENCE');};
const safe=(s:unknown):s is string=>typeof s==='string'&&s.trim().length>0&&s.length<=100&&!/[<>\x00-\x1f\x7f]/.test(s);
function label(map:Record<string,string>|undefined,id:string){if(!map||!Object.hasOwn(map,id)||!safe(map[id]))return fail();return map[id]!;}
function minute(n:number){
 const date=new Date(n*60000);
 if(Number.isNaN(date.getTime()))return 'UTC 分鐘 '+String(n);
 const [day,time]=date.toISOString().split('T');
 return `${day} ${time!.slice(0,5)} UTC`;
}
// Labels must originate from the reviewed host configuration, not from arbitrary result data.
// No raw input, ownership, source lineage or result actions are exposed.
export function compileTypedResult(surfaceId:string,p:Projection,labels:Labels){
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(surfaceId)||!safe(labels.title)||!Number.isSafeInteger(p.total)||p.total<1||p.total>16||!Number.isSafeInteger(p.submitted)||p.submitted<0||p.submitted>p.total)return fail();
 const components:Component[]=[],root:string[]=[];
 function section(id:string,lines:{text:string;variant:'h2'|'h3'|'body'|'caption'}[]){
  const children=lines.map((l,i)=>{const k=id+'-'+i;components.push({id:k,component:'Text',...l});return k;});
  root.push(id);components.push({id,component:'Column',children});
 }
 section('card-header',[{text:labels.title,variant:'h2'},{text:'已提交 '+p.submitted+' / '+p.total+' 項',variant:'caption'}]);
 if(p.status==='awaiting_inputs'){
  if(p.results!==null||p.submitted===p.total)return fail();
  section('card-summary',[{text:'等待成員提交條件',variant:'h3'},{text:'所有必要條件提交後才會顯示共同結果。',variant:'body'}]);
 }else if(p.status==='withheld'){
  if(p.results!==null||p.submitted!==p.total)return fail();
  section('card-summary',[{text:'尚無可公開的共同結果',variant:'h3'},{text:'部分條件可能只供本人與系統使用。',variant:'body'}]);
 }else{
  if(p.status!=='ready_for_review'||p.submitted!==p.total||!p.results)return fail();
  const entries=Object.entries(p.results);
  if(!entries.length||entries.length>16)return fail();
  section('card-summary',[{text:'共同結果 · 待確認',variant:'h3'}]);
  for(const [id,r] of entries){
   const lines:{text:string;variant:'h3'|'body'|'caption'}[]=[{text:label(labels.outputs,id),variant:'h3'}];
   const add=(text:string)=>lines.push({text,variant:'body'});
   switch(r.kind){
   case 'integer':if(typeof r.value!=='number'||!Number.isSafeInteger(r.value)||r.value<0||typeof r.unit!=='string')return fail();add(r.value.toLocaleString('zh-TW')+' '+label(labels.units,r.unit));break;
   case 'boolean':if(typeof r.value!=='boolean'||r.unit!==null)return fail();add(r.value?'符合條件':'不符合條件');break;
   case 'set':{
    if(!Array.isArray(r.value)||r.value.length>64||typeof r.unit!=='string')return fail();
    const values=r.value;if(!values.length)add('沒有共同選項');
    else for(const v of values){if(typeof v!=='string')return fail();add(label(Object.hasOwn(labels.options,r.unit)?labels.options[r.unit]:undefined,v));}
    break;
   }
   case 'intervals':{
    if(!Array.isArray(r.value)||r.value.length>64||r.unit!=='utc_minute')return fail();
    if(!r.value.length)add('沒有共同時段');
    for(const x of r.value){if(!Array.isArray(x)||x.length!==2||!x.every(n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0)||x[0]>=x[1])return fail();add(minute(x[0])+' ～ '+minute(x[1]));}
    break;
   }
   default:return fail();
   }
   section('typed-result-'+id,lines);
  }
 }
 // Renderer has a strict 512-component cap. Reject instead of silently truncating.
 if(components.length+1>512)return fail();
 const wire=[{version:'v0.9.1',createSurface:{surfaceId,catalogId:CATALOG,sendDataModel:false}},{version:'v0.9.1',updateComponents:{surfaceId,components:[{id:'root',component:'Column',children:root},...components]}},{version:'v0.9.1',updateDataModel:{surfaceId,path:'/',value:{}}}];
 parseSurface(wire,'graph');
 return wire;
}
