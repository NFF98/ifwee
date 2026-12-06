import test from 'node:test';
import assert from 'node:assert/strict';
import {detectIntent} from '../../apps/web/src/intent.ts';
const cases=[
 ['週末大家一起打羽球？','activity'],['下週揪大家打網球','activity'],['週末みんなでバドミントンしよう','activity'],['明日一緒にテニスしませんか','activity'],
 ['我們來比誰跑步最多','challenge'],['大家一起游泳挑戰計分','challenge'],['みんなで筋トレのポイント勝負しよう','challenge'],
 ['週末不要一起打羽球',null],['週末バドミントンは中止',null],['只是說「週末大家一起打羽球」',null],['昨天打羽球很累',null],['晚安',null],['週末大家一起打羽球，開玩笑',null],['週末バドミントン行かない',null],['游泳積分表',null]
];
for(const [message,expected] of cases)test('intent: '+message,()=>assert.equal(detectIntent(message),expected));
