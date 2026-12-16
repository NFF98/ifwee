import test from 'node:test';
import assert from 'node:assert/strict';
import {SOURCE,SELECTED,TIMEOUT_CASES,OTHER_FAILURES,PHASES,assertEnumeration,failureSummary,traceSummary,combinePhaseRows,mergeObserved,counts} from '../../scripts/upl-remaining-contract.mjs';

const enumeration=ids=>({suites:[{title:'suite',specs:[{title:'infrastructure',tests:[{}]},...ids.map(id=>({title:id+' original recipe',tests:[{}]}))],suites:[]}]});
test('all 30 outstanding failures appear exactly once; passed probes are excluded and 12-member capacity is last',()=>{
 assert.equal(TIMEOUT_CASES.length,23);assert.equal(OTHER_FAILURES.length,7);
 assert.equal(new Set(SELECTED).size,30);
 assert.deepEqual(PHASES.map(x=>x.ids.length),[26,3,1]);
 assert.deepEqual(PHASES.flatMap(x=>x.ids).sort(),[...SELECTED].sort());
 assert.equal(PHASES.at(-1).requiresAllPreviousPass,true);
 for(const id of ['TC001','TC006','TC007'])assert.equal(SELECTED.includes(id),false);
});
test('enumeration accepts nested original Playwright specs and rejects missing, duplicate, and extra cases',()=>{
 assert.equal(assertEnumeration(enumeration(['TC014','TC075']),['TC014','TC075']),true);
 for(const ids of [['TC014'],['TC014','TC014'],['TC014','TC075','TC006']])
  assert.throws(()=>assertEnumeration(enumeration(ids),['TC014','TC075']),/INVENTORY/);
 const multi=enumeration(['TC014']);multi.suites[0].specs[1].tests.push({});
 assert.throws(()=>assertEnumeration(multi,['TC014']),/INVENTORY/);
});
test('trace aggregation excludes message bodies, tokens, scope IDs, and uncontrolled strings',()=>{
 const secret='fixture-secret-DO-NOT-EXPORT';
 const result=traceSummary({groups:[secret],measurements:[{payload:secret}],events:[
  {event:'cooperation_list',status:200,ms:3,user:secret,body:secret},
  {event:'cooperation_round_input',status:429,ms:4},
  {event:secret,status:403,ms:5},
  {event:'oracle-attempt-cooperation_list'},
  {event:'oracle-transport-failed-cooperation_list'},
  {event:'runtime-requestfailed:net::ERR_ABORTED',ms:6},
  {event:secret,status:999,ms:7},
 ]});
 assert.equal(result.rateLimited,1);assert.equal(result.oracleAttempts,1);assert.equal(result.oracleTransportFailures,1);
 assert.equal(result.transportFailures,1);assert.equal(result.httpCounts['other:403'],1);
 assert.equal(JSON.stringify(result).includes(secret),false);
});
test('failure summary retains actionable stages and lifecycle while dropping raw error payload',()=>{
 const secret='fixture-secret-DO-NOT-EXPORT';
 const result=failureSummary('cooperation_round_input Timeout HTTP 429 '+secret+' UPL_SECRET_TOKEN\nrequest lifecycle: sent=1, response=0, failed=1, status=0, triggerCompleted=true\nclient stages: pending=true, complete=true, session=true, network=false, decode=false, ack=false');
 assert.equal(result.kind,'TIMEOUT');assert.deepEqual(result.http,[429]);assert.equal(result.requestLifecycle.sent,1);
 assert.equal(result.clientStages.session,true);assert.equal(result.clientStages.network,false);
 assert.equal(JSON.stringify(result).includes(secret),false);assert.equal(JSON.stringify(result).includes('UPL_SECRET_TOKEN'),false);
});
test('unverified success, missing independent evidence, and conflicting reporters never become PASS',()=>{
 const native={source:SOURCE,rows:[{id:'TC014',status:'PASS'}]};
 const observed={rows:[{id:'TC014',status:'PASS',durationMs:12,diagnostics:traceSummary({})}]};
 assert.equal(combinePhaseRows(['TC014'],native,observed,true)[0].status,'PASS');
 assert.equal(combinePhaseRows(['TC014'],native,observed,false)[0].status,'BLOCKED');
 assert.equal(combinePhaseRows(['TC014'],native,{rows:[]},true)[0].status,'BLOCKED');
 assert.equal(combinePhaseRows(['TC014'],native,{rows:[{id:'TC014',status:'FAIL'}]},true)[0].status,'BLOCKED');
});
test('interrupted runs retain independently observed failures but cannot invent positive results',()=>{
 const observed={rows:[{id:'TC014',status:'FAIL',failure:{kind:'TIMEOUT'}},{id:'TC075',status:'PASS'}]};
 const result=combinePhaseRows(['TC014','TC075','TC076'],null,observed,false);
 assert.deepEqual(result.map(x=>x.status),['FAIL','NOT RUN','NOT RUN']);
});
test('completed evidence cannot be overwritten or receive an unselected case',()=>{
 const current=[{id:'TC014',status:'NOT RUN'},{id:'TC075',status:'PASS'}];
 const result=mergeObserved(current,[{id:'TC014',status:'FAIL'}]);
 assert.deepEqual(counts(result),{'PASS':1,'FAIL':1,'BLOCKED':0,'NOT RUN':0});
 assert.throws(()=>mergeObserved(result,[{id:'TC075',status:'FAIL'}]),/DUPLICATE/);
 assert.throws(()=>mergeObserved(result,[{id:'TC006',status:'PASS'}]),/SCOPE/);
 assert.equal(current[0].status,'NOT RUN');
});
