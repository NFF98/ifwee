import type {GraphIntent} from '../../../packages/batch-factory/card-factory.ts';
import type {Capability} from './graph-discovery';

type Output=GraphIntent['required'][number];
type Unit=GraphIntent['unit'];
const normalize=(text:string)=>text.normalize('NFKC').toLowerCase().trim().replace(/[’‘]/g,"'");
const glossary=[
 ['climb','登高','爬升','登った','登山'],
 ['elevation','高度','標高','垂直高度'],
 ['walk','walking','健走','步行','散步','歩いた','ウォーキング'],
 ['distance','距離','距离','里程'],
 ['read','reading','共讀','讀書','閱讀','読書'],
 ['book','books','頁數','ページ','圖書'],
 ['page','pages','頁數','ページ'],
 ['budget','預算','予算'],
 ['saving','savings','省下','節省','節約'],
 ['practice','practise','練習'],
 ['time','時間','時數'],
];
const expression=(terms:readonly string[])=>[...terms].sort((a,b)=>b.length-a.length)
 .map(term=>/^[a-z]/.test(term)?'\\b'+term+'\\b':term).join('|');
const matcher=(terms:readonly string[])=>new RegExp(expression(terms),'u');
const concepts=glossary.map(terms=>({pattern:matcher(terms),specific:!['time','distance','page'].includes(terms[0]!)}));
const tokens=(text:string)=>{
 const words=text.match(/[a-z][a-z0-9]+/g)??[];
 const grams=(text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu)??[]).flatMap(part=>{
  const letters=Array.from(part);
  return letters.slice(1).map((letter,index)=>letters[index]+letter);
 });
 return new Set([...words,...grams]);
};

// Lexical evidence is independent of whether an output, unit or action can be satisfied.
export function retrieveCapabilityTopics(text:string,library:Capability[]){
 if(!text||text.length>4000)return [];
 const query=normalize(text),queryTokens=tokens(query);
 const queryConcepts=concepts.filter(concept=>concept.pattern.test(query));
 const hits=library.map(capability=>{
  const label=normalize(capability.title+' '+capability.metricLabel);
  const key=capability.metricKey.replaceAll('_',' ');
  const overlap=[...tokens(label)].filter(token=>queryTokens.has(token)).length;
  const aligned=queryConcepts.filter(concept=>concept.pattern.test(key+' '+label));
  const translated=aligned.some(concept=>concept.specific)?aligned.length:0;
  const exact=[capability.title,capability.metricLabel].some(name=>query.includes(normalize(name)));
  return {capability,score:(exact?5:0)+overlap+3*translated};
 }).filter(hit=>hit.score>=2);
 const topics=new Map<string,typeof hits[number]>();
 for(const hit of hits){
  const key=hit.capability.metricKey;
  if((topics.get(key)?.score??-1)<hit.score)topics.set(key,hit);
 }
 return [...topics.values()].sort((a,b)=>b.score-a.score||a.capability.metricKey.localeCompare(b.capability.metricKey)).slice(0,5);
}

const outputs:Record<Output,string[]>={
 total:['總量','總和','總計','總頁數','累計','合計','加總','集計','加总','total','sum'],
 ranking:['排行榜','ランキング','領先榜','排名','名次','排行','順位','leaderboard','ranking','rank'],
 progress:['共同目標','進捗','進度','progress'],
};
const units:Record<Unit,string[]>={
 m:['公尺','メートル','metres','meters','metre','meter'],km:['公里','キロメートル','kilometres','kilometers','km'],
 min:['分鐘','分钟','分で','minutes','minute','mins','min'],yen:['日圓','日元','円','yen'],
 count:['count'],point:['點數','ポイント','points'],
};
const unitPatterns=(Object.keys(units) as Unit[]).map(unit=>({unit,pattern:matcher(units[unit])}));
const outputTerms=Object.values(outputs).flat();
const labels=new Map(Object.entries(outputs).flatMap(([semantic,terms])=>terms.map(term=>[term,semantic as Output])));
const mentions=new RegExp(expression(outputTerms),'gu');
const stop=/^(?:請)?取消|\bnot a request\b|^what (?:is|are)\b|キャンセル|中止|引用|轉述|冗談|^(?:聽說|據說)|["「『“]|[?？]/u;
const cancelAction=/^(?:請)?(?:不要(?:記|追蹤|建立)|不想(?:記|建立))|\b(?:don't|do not|never)\s+(?:track|record|create)\b/u;
const condition=/如果|若要|必須|才能|才(?:能|顯示|公開)|等全員|只(?:計入|統計|算)|只(?:公開|顯示)[^,，。]*(?:同意|核准|確認)|排除|依條件|但書|平均|加權|倍率|每週|每天|昨天|上週|分隊|倒序|外部|上傳|ただし|もし|同意したら|賛成したら|承認されたら|\b(?:if|unless|excluding|except|provided that|after approval|after consent|average|weighted|weekly|daily|yesterday|last week|descending|ascending|upload)\b/u;
const task=/要|顯示|統計|記錄|紀錄|追蹤|挑戰|競賽|幫我|預約|蒐集|收集|上傳|分攤|\b(?:show|record|track|challenge|reserve|calculate)\b|表示|記録|したい/u;
const alternatives=/或許|擇一|要麼|か(?:どちらか|一方)|\bor\b|或/u;
const joined=/^(?:\s*(?:和|與|及|或|、|and\b|or\b)\s*)+$/u;
const negativePrefix=/(?:不需要|不想要|不用|不要(?:記錄?|顯示|公布)?|禁止|不算|不顯示|不|rather than|without|(?:do not|don't|never)(?:\s+(?:show|display|include))?|no)\s*(?:the\s*)?$/u;
const negativeSuffix=/^\s*(?:は(?:不要|なし|表示しない)|を表示しない|なし|免了|不要(?:顯示|計算)?\s*$|(?:is |are )?not (?:needed|required)\s*$)/u;

function parseOutputs(text:string){
 const required=new Set<Output>(),forbidden=new Set<Output>();
 let alternative=false;
 for(const clause of text.split(/[,，。！？！;；]|\bbut\b|但是|然而/u)){
  const found=[...clause.matchAll(mentions)];
  let end=0,previousNegative=false,clauseHasNegation=false;
  for(const [index,match] of found.entries()){
   const start=match.index,term=match[0],between=clause.slice(end,start);
   end=start+term.length;
   const suffix=clause.slice(end,found[index+1]?.index??clause.length);
   const negative:boolean=negativePrefix.test(between)||negativeSuffix.test(suffix)||previousNegative&&joined.test(between);
   if(!negative&&alternatives.test(between))alternative=true;
   clauseHasNegation ||= negative;
   previousNegative=negative;
   (negative?forbidden:required).add(labels.get(term)!);
  }
  if(!clauseHasNegation&&alternatives.test(clause))alternative=true;
 }
 return {required:[...required],forbidden:[...forbidden],alternative};
}

function explicitUnits(text:string){
 const positive=text.split(/\bnot in\b|\bbut in\b/u);
 const segment=positive.length===3?positive[2]!:text;
 return unitPatterns.filter(item=>item.pattern.test(segment)).map(item=>item.unit);
}

export const outputLabels:Record<Output,string>={total:'合計',ranking:'排名',progress:'共同目標進度'};

export function assessGraphRequest(message:string,library:Capability[]){
 const topics=retrieveCapabilityTopics(message,library);
 const text=message.length<=4000?normalize(message):'',parsed=parseOutputs(text);
 const {required,forbidden}=parsed;
 const output={topics,required,forbidden,intent:null as GraphIntent|null,exact:[] as Capability[]};
 if(!text||stop.test(text)||cancelAction.test(text)&&(!required.length||!forbidden.length))
  return {...output,status:'none' as const,reason:'no_action' as const};
 const requested=required.length>0||forbidden.length>0||task.test(text);
 if(!requested)return {...output,status:'none' as const,reason:'no_action' as const};
 if(parsed.alternative||required.some(result=>forbidden.includes(result))||/不要公開/u.test(text))
  return {...output,status:'clarify' as const,reason:'ambiguous_outputs' as const};
 if(condition.test(text)||topics.length>1)return {...output,status:'batch' as const,reason:'dependency_or_composition' as const};
 const topic=topics[0]?.capability;
 if(!topic)return {...output,status:'batch' as const,reason:'unknown_topic' as const};
 const matching=library.filter(item=>item.metricKey===topic.metricKey);
 const namedUnits=explicitUnits(text),availableUnits=[...new Set(matching.map(item=>item.unit))] as Unit[];
 const unit=namedUnits[0]??availableUnits[0];
 if(namedUnits.length>1||!namedUnits.length&&availableUnits.length>1||!required.length||/\d/u.test(text))
  return {...output,status:'clarify' as const,reason:'unresolved_parameters' as const};
 if(!unit||!availableUnits.includes(unit))return {...output,status:'batch' as const,reason:'incompatible_unit' as const};
 const intent:GraphIntent={schemaVersion:'0.2',metricKey:topic.metricKey,unit,required,forbidden,slots:{},deadline:null,unresolved:[]};
 const exact=matching.filter(item=>item.unit===unit&&item.results.length===required.length&&required.every(result=>item.results.some(row=>row.semantic===result)));
 return {...output,intent,exact,status:exact.length?'direct' as const:'check_custom' as const,reason:exact.length?'exact_outputs' as const:'registry_gap' as const};
}
