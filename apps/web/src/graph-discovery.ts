// Local, reviewed-catalog retrieval only. Ranking is a suggestion, never semantic inference or automatic approval.
export type Capability={hash:string;metricKey:string;title:string;metricLabel:string;unit:string;version:number;results:{semantic:string;label:string}[];slots:{id:string;min:number;max:number}[];maxValue:number};
const tokens=(value:string)=>{
 const s=value.normalize('NFKC').toLowerCase();const words=s.match(/[a-z0-9]+/g)??[];
 const chars=s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu)??[];
 const grams=chars.flatMap(part=>Array.from(part).slice(0,-1).map((x,i)=>x+Array.from(part)[i+1]));
 return new Set([...words,...grams]);
};
export function searchReviewedCapabilities(message:string,library:Capability[]){
 if(!message||message.length>4000||/取消|不要|不想|引用|冗談|キャンセル|中止|「|」|『|』/.test(message))return [];
 const query=tokens(message);
 return library.map(c=>{
  const keys=tokens(c.title+' '+c.metricLabel),overlap=[...keys].filter(t=>query.has(t)).length;
  return {c,score:overlap};
 }).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score||a.c.hash.localeCompare(b.c.hash)).slice(0,5).map(x=>x.c);
}
export function intentFromCapability(c:Capability){
 const required=c.results.map(r=>r.semantic);
 return {schemaVersion:'0.2',metricKey:c.metricKey,unit:c.unit,required,forbidden:['progress','ranking','total'].filter(s=>!required.includes(s)),slots:{},deadline:null,unresolved:[]};
}
