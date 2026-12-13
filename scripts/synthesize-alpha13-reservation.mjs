import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {synthesizeReservationOperator} from '../packages/batch-factory/operator-cegis.ts';

const [trainingPath,holdoutPath]=process.argv.slice(2);
if(!trainingPath||!holdoutPath)throw new Error('請提供訓練案例與凍結驗證案例的本機 JSON 檔案。');
const hash=data=>createHash('sha256').update(data).digest('hex');
const window=row=>Array.isArray(row)&&row.length===2&&row.every(value=>Number.isSafeInteger(value)&&value>=0&&value<=100_000_000)&&
 row[0]<row[1]&&row[1]-row[0]<=10_080;
function readCases(bytes){
 const rows=JSON.parse(bytes);
 if(!Array.isArray(rows)||!rows.length||rows.length>5000||!rows.every(row=>row&&window(row.window)&&Number.isSafeInteger(row.duration)&&
    row.duration>0&&row.duration<=10_080&&Array.isArray(row.calendars)&&row.calendars.length<=8&&
    row.calendars.every(calendar=>Array.isArray(calendar)&&calendar.length<=12&&calendar.every(window))))throw new Error('案例超出整數分鐘規格。');
 return rows;
}
const [train,holdout]=await Promise.all([readFile(trainingPath),readFile(holdoutPath)]);
const training=readCases(train);
const frozen=readCases(holdout);
const work=[...training,...frozen].reduce((sum,row)=>sum+(row.window[1]-row.window[0])*row.duration*
 Math.max(1,row.calendars.reduce((count,calendar)=>count+calendar.length,0)),0);
if(work>5_000_000)throw new Error('驗證計畫超出逐分鐘重播上限。');
const trained=new Set(training.map(row=>JSON.stringify([row.window,row.duration,row.calendars])));
if(frozen.some(row=>trained.has(JSON.stringify([row.window,row.duration,row.calendars]))))throw new Error('驗證案例與訓練集重疊。');
const evidence=synthesizeReservationOperator(training,frozen,10_000);
const report={trainingSha256:hash(train),heldOutSha256:hash(holdout),trainingCount:training.length,...evidence};
const verificationHash=hash(JSON.stringify(report));
console.log(JSON.stringify({report,verificationHash,...(evidence.status==='needs-review'?{operator:{reservation:evidence.rule}}:{})},null,2));
if(evidence.status!=='needs-review')process.exitCode=1;
