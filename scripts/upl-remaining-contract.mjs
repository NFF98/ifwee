export const SOURCE='e67235288c8674c59ef29cdb5aa67e036f2fd98a';
export const TIMEOUT_CASES=Object.freeze(['TC014','TC015','TC025','TC029','TC033','TC051','TC052','TC053','TC054','TC055','TC060','TC062','TC063','TC068','TC069','TC070','TC073','TC083','TC085','TC087','TC088','TC093','TC099']);
export const OTHER_FAILURES=Object.freeze(['TC075','TC076','TC079','TC095','FP-M03','FP-M12','A14-004']);
export const SELECTED=Object.freeze([...TIMEOUT_CASES,...OTHER_FAILURES]);
export const PHASES=Object.freeze([
 {name:'cooperation',original:true,ids:[...TIMEOUT_CASES.filter(id=>id!=='TC099'),...OTHER_FAILURES.filter(id=>id.startsWith('TC'))].sort(),limitMs:45*60_000},
 {name:'messenger',original:false,ids:['FP-M03','FP-M12','A14-004'],limitMs:15*60_000},
 {name:'capacity12',original:true,ids:['TC099'],limitMs:15*60_000,requiresAllPreviousPass:true},
]);
export const ACTIONS=new Set(['cooperation_propose','cooperation_list','cooperation_respond','cooperation_cancel','cooperation_round_get','cooperation_round_input','cooperation_round_select','cooperation_round_confirm','cooperation_round_refuse','cooperation_round_fulfill','cooperation_round_answer','cooperation_round_defer','cooperation_round_dispute','cooperation_round_reward','ifwee_upl_chat_list_v2','ifwee_upl_chat_send_v2','ifwee_list_messages','ifwee_send_message','oracle-cooperation_list','oracle-cooperation_round_get']);
export const COUNTS=['PASS','FAIL','BLOCKED','NOT RUN'];
const safeInteger=x=>Number.isSafeInteger(x)&&x>=0;
export function failureSummary(raw=''){
 const text=String(raw);
 const kind=/QA_PAIR_OCCUPIED|Dedicated QA pair already has friendship history/.test(text)?'QA_PAIR_OCCUPIED':
  /UPL_(?:DELTA|ORACLE|ROUND_SNAPSHOT|PROPOSAL_SNAPSHOT|READ_ENVELOPE)/.test(text)?'UPL_CONTRACT':
  /waitForResponse|Timeout|timeout/i.test(text)?'TIMEOUT':
  /toHaveText|toContainText|toBeVisible|toHaveCount|toBeEnabled|expect\(/.test(text)?'ASSERTION':'OTHER';
 const actions=[...new Set(text.match(/cooperation_[a-z_]+/g)??[])].filter(x=>ACTIONS.has(x));
 const allowedCodes=new Set(['UNAUTHENTICATED','FORBIDDEN','RATE_LIMITED','REVISION_CONFLICT','OPERATION_CONFLICT','EXPIRED','UPSTREAM_TIMEOUT','UPL_DELTA_INVALID','UPL_ORACLE_SCOPE_INVALID','UPL_ORACLE_AUTH_MISSING','UPL_ORACLE_PROTOCOL_MISSING','UPL_ORACLE_TRANSPORT','UPL_ORACLE_SEQUENCE_REGRESSION','UPL_ORACLE_SNAPSHOT_REQUIRED','UPL_PROPOSAL_SNAPSHOT_INVALID','UPL_ROUND_SNAPSHOT_INVALID','UPL_READ_ENVELOPE_INVALID']);
 const codes=[...new Set(text.match(/\b(?:UNAUTHENTICATED|FORBIDDEN|RATE_LIMITED|REVISION_CONFLICT|OPERATION_CONFLICT|EXPIRED|UPSTREAM_TIMEOUT|UPL_[A-Z_]+)\b/g)??[])].filter(x=>allowedCodes.has(x)).slice(0,8);
 const http=[...new Set([...text.matchAll(/HTTP (\d{3})/g)].map(x=>Number(x[1])))].filter(x=>x>=400&&x<=599);
 const result={kind,...(actions.length?{actions}:{}),...(codes.length?{codes}:{}),...(http.length?{http}: {})};
 const lifecycle=/request lifecycle: sent=(\d+), response=(\d+), failed=(\d+), status=(\d+), triggerCompleted=(true|false)/.exec(text);
 if(lifecycle)result.requestLifecycle={sent:Number(lifecycle[1]),response:Number(lifecycle[2]),failed:Number(lifecycle[3]),status:Number(lifecycle[4]),triggerCompleted:lifecycle[5]==='true'};
 const stages=/client stages: pending=(true|false), complete=(true|false), session=(true|false), network=(true|false), decode=(true|false), ack=(true|false)/.exec(text);
 if(stages)result.clientStages=Object.fromEntries(['pending','complete','session','network','decode','ack'].map((key,i)=>[key,stages[i+1]==='true']));
 return result;
}
export function traceSummary(payload){
 const events=Array.isArray(payload?.events)?payload.events:[];
 const httpCounts={};let oracleAttempts=0,oracleTransportFailures=0,rateLimited=0,serverErrors=0,transportFailures=0;
 const failures=[];
 for(const event of events){
  const action=typeof event?.event==='string'?event.event:'';
  if(action.startsWith('oracle-attempt-'))oracleAttempts++;
  if(action.startsWith('oracle-transport-failed-'))oracleTransportFailures++;
  const transport=/^(?:runtime|rest|auth)-requestfailed:(?:net::ERR_[A-Z_]+|transport-error)$/.test(action);
  if(transport)transportFailures++;
  if(Number.isInteger(event?.status)&&event.status>=100&&event.status<=599){
   if(event.status===429)rateLimited++;
   if(event.status>=500)serverErrors++;
   const name=ACTIONS.has(action)?action:'other';
   const key=name+':'+event.status;httpCounts[key]=(httpCounts[key]??0)+1;
   if(event.status>=400&&failures.length<8)failures.push({action:name,status:event.status,...(safeInteger(event.ms)?{ms:event.ms}:{})});
  }else if(transport&&failures.length<8)failures.push({action,...(safeInteger(event.ms)?{ms:event.ms}:{})});
 }
 return {httpCounts,oracleAttempts,oracleTransportFailures,rateLimited,serverErrors,transportFailures,failures};
}
export function assertEnumeration(report,ids){
 const found=[];
 function walk(node){
  if(Array.isArray(node)){for(const row of node)walk(row);return;}
  if(!node||typeof node!=='object')return;
  if(Array.isArray(node.specs))for(const spec of node.specs){
   const id=/^(TC\d{3}|FP-[AM]\d{2}|A14-\d{3})(?:\s|$)/.exec(spec.title??'')?.[1];
   if(id){const n=Array.isArray(spec.tests)?spec.tests.length:1;for(let i=0;i<n;i++)found.push(id);}
  }
  if(Array.isArray(node.suites))walk(node.suites);
 }
 walk(report.suites??[]);
 if(found.length!==ids.length||new Set(found).size!==ids.length||ids.some(id=>!found.includes(id)))throw Error('SELECTED_INVENTORY_MISMATCH');
 return true;
}
export function combinePhaseRows(ids,native,observed,verified){
 const rows=Array.isArray(native?.rows)?native.rows:[];
 const witness=Array.isArray(observed?.rows)?observed.rows:[];
 return ids.map(id=>{
  const n=rows.find(row=>row.id===id), o=witness.find(row=>row.id===id);
  let status=n&&COUNTS.includes(n.status)?n.status:o&&['FAIL','BLOCKED'].includes(o.status)?o.status:'NOT RUN';
  const mismatch=!!n&&!!o&&n.status!==o.status;
  if(status==='PASS'&&(!verified||!o||o.status!=='PASS'||mismatch))status='BLOCKED';
  const failure=n&&n.status!=='PASS'?failureSummary(n.actual):o?.failure;
  const diagnostics=o?.diagnostics??{httpCounts:{},oracleAttempts:0,oracleTransportFailures:0,rateLimited:0,serverErrors:0,transportFailures:0,failures:[]};
  return {id,status,...(safeInteger(o?.durationMs)?{durationMs:o.durationMs}:{}),...(failure?{failure}:{}),diagnostics,...(mismatch?{reportMismatch:true}:{})};
 });
}
export function mergeObserved(current,updates){
 const result=current.map(row=>({...row}));
 for(const row of updates){
  const i=result.findIndex(x=>x.id===row.id);
  if(i<0||result[i].status!=='NOT RUN')throw Error('DUPLICATE_OR_OUT_OF_SCOPE_CASE');
  result[i]=row;
 }
 return result;
}
export function counts(rows){return Object.fromEntries(COUNTS.map(status=>[status,rows.filter(row=>row.status===status).length]));}
