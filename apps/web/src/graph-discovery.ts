// Local, reviewed-catalog retrieval only. Ranking is a suggestion, never semantic inference or automatic approval.
export type Capability={hash:string;metricKey:string;title:string;metricLabel:string;unit:string;version:number;results:{semantic:string;label:string}[];slots:{id:string;min:number;max:number}[];maxValue:number};
const tokens=(value:string)=>{
 const s=value.normalize('NFKC').toLowerCase();const words=s.match(/[a-z0-9]+/g)??[];
 const chars=s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu)??[];
 const grams=chars.flatMap(part=>{
  const letters=Array.from(part);
  return letters.slice(0,-1).map((letter,index)=>letter+letters[index+1]);
 });
 return new Set([...words,...grams]);
};
export function searchReviewedCapabilities(message:string,library:Capability[]){
 if(!message||message.length>4000)return [];
 const queryText=message.normalize('NFKC').toLowerCase();
 if(/取消|不想|引用|轉述|冗談|キャンセル|中止|「|」|『|』|[?？]/.test(queryText))return [];
 const required=new Set<string>(),forbidden=new Set<string>();
 const outputs:Record<string,string>={排名:'ranking',排行榜:'ranking',順位:'ranking',ranking:'ranking',進度:'progress',共同目標:'progress',progress:'progress',總量:'total',合計:'total',總計:'total',總頁數:'total',total:'total'};
 for(const clause of queryText.split(/[，,。；;！!]/)){
  const mentions=clause.matchAll(/(不需要|不要|不|no\s+|without\s+)?(排行榜|排名|順位|\branking\b|進度|共同目標|\bprogress\b|總量|合計|總計|總頁數|\btotal\b)/g);
  for(const [,negation,output] of mentions)(negation?forbidden:required).add(outputs[output!]!);
  if(/不要/.test(clause)&&!/不要(?:排行榜|排名|順位|進度|共同目標|總量|合計|總計|總頁數)/.test(clause))return [];
 }
 if([...required].some(output=>forbidden.has(output)))return [];
 const units:Record<string,string>={公里:'km',公尺:'m',分鐘:'min',日圓:'yen',日元:'yen',円:'yen',km:'km',metres:'m',meters:'m',minutes:'min',yen:'yen'};
 const explicitUnits=new Set(Array.from(queryText.matchAll(/公里|公尺|分鐘|日圓|日元|円|\b(?:km|metres|meters|minutes|yen)\b/g),match=>units[match[0]]));
 if(explicitUnits.size>1)return [];
 const query=tokens(message);
 const hasTaskEvidence=required.size>0||forbidden.size>0||explicitUnits.size>0||
  /挑戰|競賽|記錄|紀錄|追蹤|記録|チャレンジ|\b(?:challenge|track|record)\b/.test(queryText);
 return library.filter(c=>{
  if(!hasTaskEvidence&&![c.title,c.metricLabel].some(label=>label.normalize('NFKC').toLowerCase()===queryText.trim()))return false;
  if(explicitUnits.size&&!explicitUnits.has(c.unit))return false;
  const available=new Set(c.results.map(result=>result.semantic));
  return [...required].every(output=>available.has(output))&&[...forbidden].every(output=>!available.has(output));
 }).map(c=>{
  const keys=tokens(c.title+' '+c.metricLabel),overlap=[...keys].filter(t=>query.has(t)).length;
  return {c,score:overlap};
 }).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score||a.c.hash.localeCompare(b.c.hash)).slice(0,5).map(x=>x.c);
}
export function intentFromCapability(c:Capability){
 const required=c.results.map(r=>r.semantic);
 return {schemaVersion:'0.2',metricKey:c.metricKey,unit:c.unit,required,forbidden:['progress','ranking','total'].filter(s=>!required.includes(s)),slots:{},deadline:null,unresolved:[]};
}
