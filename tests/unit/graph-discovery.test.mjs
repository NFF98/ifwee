import test from 'node:test';
import assert from 'node:assert/strict';
import {searchReviewedCapabilities,intentFromCapability} from '../../apps/web/src/graph-discovery.ts';
const cap=(hash,metricKey,title,metricLabel,unit,results)=>({hash,metricKey,title,metricLabel,unit,version:1,results:results.map(semantic=>({semantic,label:semantic})),slots:[],maxValue:100});
const walk=cap('a'.repeat(64),'walk_distance','朋友健走','步行距離','km',['progress','ranking']);
const read=cap('b'.repeat(64),'reading_pages','共讀頁數','讀書頁數','count',['total','ranking']);
test('reviewed catalog local retrieval is only a suggestion; no text is uploaded or invented',()=>{
 assert.equal(searchReviewedCapabilities('大家一起讀書頁數挑戰',[walk,read])[0].hash,read.hash);
 assert.deepEqual(searchReviewedCapabilities('不知道要不要取消',[walk,read]),[]);
 assert.deepEqual(searchReviewedCapabilities('找餐廳可用時段',[walk,read]),[]);
 const intent=intentFromCapability(read);
 assert.deepEqual(intent,{schemaVersion:'0.2',metricKey:'reading_pages',unit:'count',required:['total','ranking'],forbidden:['progress'],slots:{},deadline:null,unresolved:[]});
});
