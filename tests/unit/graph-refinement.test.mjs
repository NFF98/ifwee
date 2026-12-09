import test from 'node:test';
import assert from 'node:assert/strict';
import {assessGraphRequest,retrieveCapabilityTopics} from '../../apps/web/src/graph-refinement.ts';
import {proposeGraphCustomization,reviewCandidate} from '../../packages/batch-factory/card-factory.ts';
import fixtures from '../../fixtures/graph-v02/specs.json' with {type:'json'};

const catalog=[
 {hash:'a',metricKey:'walk_distance',title:'步行里程',metricLabel:'步行距離',unit:'km',
  results:[{semantic:'total'},{semantic:'ranking'}],slots:[],maxValue:100,version:1},
 {hash:'b',metricKey:'practice_time',title:'練習時間',metricLabel:'練習時數',unit:'min',
  results:[{semantic:'progress'}],slots:[],maxValue:20,version:1},
];

test('主題檢索保留與否定、單位和相依條件有關的主題',()=>{
 for(const [text,status] of [
  ['步行距離只顯示排名，合計不要顯示','check_custom'],
  ['walking distance ranking, total is not required','check_custom'],
  ['步行距離用分鐘算排名','batch'],
  ['walking distance ranking only after approval','batch'],
  ['步行距離的排名只公開已同意者','batch'],
  ['步行距離和練習時間分開算總量','batch'],
  ['這是他引用「步行距離的排名」','none'],
  ['this is not a request for walking distance ranking','none'],
  ['步行距離到底要合計或排名','clarify'],
 ]){
  assert.ok(retrieveCapabilityTopics(text,catalog).some(topic=>topic.capability.hash==='a'),text);
  const assessment=assessGraphRequest(text,catalog);
  assert.equal(assessment.status,status,text);
  if(status==='check_custom')assert.deepEqual(assessment.intent.required,['ranking']);
 }
 assert.deepEqual(assessGraphRequest('步行距離只列總計，不要進度或排名',catalog).intent.forbidden,['progress','ranking']);
 assert.deepEqual(assessGraphRequest("walking distance total, don't show ranking",catalog).intent.required,['total']);
 assert.deepEqual(assessGraphRequest('歩いた距離の合計、順位を表示しない',catalog).intent.forbidden,['ranking']);
 assert.equal(assessGraphRequest('步行距離的進度訂為 25 公里',catalog).status,'clarify');
 assert.equal(assessGraphRequest('步行距離不排名、也不合計',catalog).status,'clarify');
});

test('客製裁掉無關相依節點及目標欄位，保留授權來源與單位',async()=>{
 const spec=fixtures.mixed;
 const review=await reviewCandidate({metricKey:'walk_distance',spec});
 const source={candidate:review.candidate,approval:{hash:review.hash}};
 const base={schemaVersion:'0.2',metricKey:'walk_distance',unit:'km',required:['ranking'],forbidden:['total','progress'],deadline:null,slots:{},unresolved:[]};
 const proposal=await proposeGraphCustomization(base,[source]);
 assert.equal(proposal.sourceHash,review.hash);
 assert.notEqual(proposal.candidateHash,review.hash);
 assert.deepEqual(proposal.candidate.spec.graph.map(node=>node.op),['sum_by_member@1','rank@1']);
 assert.deepEqual(proposal.candidate.spec.slots,[]);
 assert.deepEqual(proposal.candidate.spec.results.map(result=>result.semantic),['ranking']);
 assert.equal(await proposeGraphCustomization({...base,unit:'m'},[source]),null);
 assert.equal(await proposeGraphCustomization({...base,unresolved:['需要本人同意']},[source]),null);
 assert.equal(await proposeGraphCustomization({...base,slots:{target:5}},[source]),null);
 assert.equal(await proposeGraphCustomization(base,[{...source,approval:{hash:review.hash,revoked:true}}]),null);
});
