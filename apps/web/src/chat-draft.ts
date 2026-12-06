// 本地將聊天轉成「待確認的規格草稿」，不是選擇固定功能名稱；不傳原文、不呼叫 AI。
export type ActivityDraft={kind:'activity';title:string;totalCost:string;minParticipants:string;maxParticipants:string};
export type MetricDraft={kind:'challenge';title:string;metricLabel:string;metricUnit:string;maxValue:string;pointsPerUnit:string};
export type ChatDraft=ActivityDraft|MetricDraft;
const neg=/[「」『』“”"]|引用|轉發|轉傳|開玩笑|只是說|不要|不想|不去|不參加|取消|沒空|算了|不是|冗談|キャンセル|行かない|やらない|しない|じゃない|無理|中止/;
const nouns=[['羽球','羽球|羽毛球|バドミントン'],['網球','網球|テニス'],['籃球','籃球|バスケ'],['足球','足球|サッカー'],['排球','排球'],['桌球','桌球|卓球'],['跑步','跑步|ランニング'],['游泳','游泳|水泳'],['重訓','重訓|筋トレ'],['聚餐','聚餐|吃飯|食事'],['露營','露營|キャンプ'],['電影','電影|映画'],['唱歌','唱歌|カラオケ'],['桌遊','桌遊|ボードゲーム']];
const metrics=[['省錢','省錢|節省金額|節約','日圓','1000000'],['步數','步數|走路|歩数','步','100000'],['閱讀','閱讀|讀書|看書|読書','頁','10000'],['跑步','跑步|ランニング','分鐘','1440'],['游泳','游泳|水泳','分鐘','1440'],['重訓','重訓|筋トレ','分鐘','1440'],['運動','運動|スポーツ','分鐘','1440']];
export function deriveChatDraft(message:string,manual=false):ChatDraft|null{
 const s=message.normalize('NFKC').trim();
 if(!s||s.length>4000||neg.test(s))return null;
 const group=/一起|大家|揪|約|要不要|有人|誰想|我們|来|來|报名|報名|参加|參加|一緒|みんな|募集|行こう|しよう|どうですか|ませんか|競おう/;
 const contest=/比誰|比賽|競賽|挑戰|計分|積分|排名|勝負|競争|競い|チャレンジ|ポイント|ランキング/;
 const when=/週末|星期|禮拜|下週|今天|明天|幾點|場地|人數|預算|費用|周末|今週|来週|明日|今日|日曜|土曜|何時|人数|予算|会場|聚餐/;
 const matched=metrics.filter(x=>new RegExp(x[1]!).test(s));
 const specific=matched.filter(x=>x[0]!=='運動');
 // 不把複合競賽悄悄壓成單項，未知規則交給批次審核。
 if(contest.test(s)&&specific.length>1)return null;
 const m=specific[0]||matched[0];
 if(m&&contest.test(s)&&(manual||group.test(s))){
  const weight=s.match(/(?:每(?:一|1)?(?:分鐘|分|日圓|円|步|頁)|算)\s*(\d+(?:\.5)?)\s*(?:分|倍)/)?.[1]||'';
  return {kind:'challenge',title:m[0]+'挑戰',metricLabel:m[0]!,metricUnit:m[2]!,maxValue:m[3]!,pointsPerUnit:weight};
 }
 const n=nouns.find(x=>new RegExp(x[1]!).test(s));
 if(n&&(manual||group.test(s)&&when.test(s))){
  const cost=s.match(/(?:總費用|總共|場地費|合計|合計金額)\s*[:：]?\s*([0-9,]+)\s*(?:日圓|円|元)?/)?.[1]?.replace(/,/g,'')||'';
  const range=s.match(/(\d+)\s*(?:至|到|[-~～])\s*(\d+)\s*(?:人|名)/);
  const min=range?.[1]||s.match(/(?:至少|最少|最低)\s*(\d+)\s*(?:人|名)/)?.[1]||'';
  const max=range?.[2]||s.match(/(?:最多|最高|上限)\s*(\d+)\s*(?:人|名)/)?.[1]||'';
  return {kind:'activity',title:n[0]+'活動',totalCost:cost,minParticipants:min,maxParticipants:max};
 }
 return null;
}
export function draftConfig(draft:ChatDraft){
 const title=draft.title.trim();
 if(!title||title.length>100)throw Error('INVALID_INPUT');
 const integer=(s:string,min:number,max:number)=>{if(!/^\d+$/.test(s))throw Error('INVALID_INPUT');const n=Number(s);if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('INVALID_INPUT');return n;};
 if(draft.kind==='activity'){
  const totalCost=integer(draft.totalCost,0,100000000),minParticipants=integer(draft.minParticipants,2,12),maxParticipants=integer(draft.maxParticipants,2,12);
  if(minParticipants>maxParticipants)throw Error('INVALID_INPUT');
  return {title,config:{totalCost,minParticipants,maxParticipants}};
 }
 const label=(draft.metricLabel.trim()+'（'+draft.metricUnit.trim()+'）');
 if(!draft.metricLabel.trim()||!draft.metricUnit.trim()||label.length>50||!/^\d+(?:\.5)?$/.test(draft.pointsPerUnit))throw Error('INVALID_INPUT');
 const points=Number(draft.pointsPerUnit),weight=points*2;
 if(!Number.isSafeInteger(weight)||weight<1||weight>20)throw Error('INVALID_INPUT');
 return {title,config:{metrics:[{key:'entry',label,maxValue:integer(draft.maxValue,1,100000000),weight}],displayDivisor:2,displayUnit:'分'}};
}
