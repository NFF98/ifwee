import test from 'node:test';
import assert from 'node:assert/strict';
import {deriveChatDraft,draftConfig} from '../../apps/web/src/chat-draft.ts';
test('聊天抽出活動名稱和費用人數，不硬套羽球',()=>{
 const d=deriveChatDraft('週末大家一起打網球，總費用 1600 日圓，2到4人');
 assert.deepEqual(d,{kind:'activity',title:'網球活動',totalCost:'1600',minParticipants:'2',maxParticipants:'4'});
 assert.deepEqual(draftConfig(d),{title:'網球活動',config:{totalCost:1600,minParticipants:2,maxParticipants:4}});
});
test('聊天抽出不同競賽數值、明確係數、無假定規則',()=>{
 const d=deriveChatDraft('我們來比誰省錢最多，每1日圓1分');
 assert.equal(d.kind,'challenge');assert.equal(d.title,'省錢挑戰');assert.equal(draftConfig(d).config.metrics[0].weight,2);
 const incomplete=deriveChatDraft('我們來比誰跑步最多');assert.equal(incomplete.pointsPerUnit,'');assert.throws(()=>draftConfig(incomplete));
});
test('低信心、否定與引用不觸發，手動也不假造未知能力',()=>{
 for(const s of ['週末不要一起打網球','只是說「大家一起打羽球」','晚安','大家一起自動購買股票'])assert.equal(deriveChatDraft(s),null);
 assert.equal(deriveChatDraft('幫我完成銀行轉帳',true),null);
});

test('不把多項規則偷偷轉成單項，也不把否定變成草稿',()=>{
 assert.equal(deriveChatDraft('大家來比跑步和游泳的積分'),null);
 assert.equal(deriveChatDraft('週末不要一起打網球',true),null);
});
