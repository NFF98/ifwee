// US-03：僅本地規則，低信心不觸發，永遠不建立卡片。
export type Intent = 'activity' | 'challenge';
export function detectIntent(message: string): Intent | null {
  const s=message.normalize('NFKC').trim().toLowerCase();
  if(!s || s.length>4000 || /[「」『』“”"]|引用|轉發|轉傳|開玩笑|只是說|不要|不想|不去|不參加|取消|沒空|算了|不是|冗談|引用|キャンセル|行かない|やらない|しない|じゃない|無理|中止/.test(s)) return null;
  const invite=/一起|大家|揪|約|要不要|有人|誰想|我們|报名|報名|参加|參加|一緒|みんな|募集|行こう|しよう|どうですか|ませんか/;
  const sport=/羽球|羽毛球|網球|籃球|足球|排球|桌球|跑步|游泳|重訓|バドミントン|テニス|バスケ|サッカー|卓球|ランニング|水泳|筋トレ/;
  const schedule=/週末|星期|禮拜|下週|今天|明天|幾點|場地|人數|預算|費用|周末|今週|来週|週末|明日|今日|日曜|土曜|何時|人数|予算|会場/;
  if(sport.test(s)&&/比誰|比賽|競賽|挑戰|計分|積分|排名|勝負|競争|競い|チャレンジ|ポイント|ランキング/.test(s)&&/來|一起|大家|我們|要不要|一緒|みんな|しよう|勝負し|競おう/.test(s)) return 'challenge';
  if(sport.test(s)&&invite.test(s)&&schedule.test(s)) return 'activity';
  return null;
}
