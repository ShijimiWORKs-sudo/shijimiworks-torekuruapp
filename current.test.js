import test from 'node:test';
import assert from 'node:assert/strict';
import './engine.js';
const {modes,optimize,validTeams,taps}=globalThis.OPTC;
const box=()=>Array.from({length:8},(_,i)=>({id:String(i),memberIds:String(i),group:String(i),atk:100+i*10,type:'QCK',level:90,maxLevel:99,rumblePower:100,rumbleCost:10}));
test('all eight modes return legal owned crews',()=>{
  for(const mode of Object.keys(modes)) {
    const cards=box(),results=optimize({box:cards,quest:{mode},limit:2});
    assert.ok(results.length,mode);
    for(const r of results){assert.ok(validTeams([r.team]));assert.ok(r.team.every(c=>cards.includes(c)));assert.equal(r.team.length,mode.startsWith('rumble')?5:6);}
  }
});
test('shared training stock cannot be spent twice',()=>{
  const cards=box().slice(0,6),rules=Object.fromEntries(cards.map(c=>[c.id,{level:99}]));
  const quest={mode:'adventure',rules};
  assert.ok(optimize({box:cards,quest,items:{level:9},limit:1})[0].blocked);
  assert.equal(optimize({box:cards,quest,items:{level:54},limit:1})[0].blocked,false);
});
test('tap constraints and damage are applied',()=>{
  const team=box().slice(0,2);team[0].minTap=2;team[0].name='Last';
  const result=taps(team,{enemy:'STR'},null,[]);
  assert.ok(result.total>0);assert.equal(result.hits[1].name,'Last');
});
for (const [single,crew,ids] of [
  ['ルフィ','麦わらの一味','ルフィ,ゾロ,ナミ,ウソップ,サンジ,チョッパー,ロビン,フランキー,ブルック,ジンベエ'],
  ['シャンクス','赤髪海賊団','シャンクス,ベックマン,ヤソップ,ラッキー・ルウ']
]) test(`${single} cannot coexist with ${crew}`,()=>{
  const cards=box().slice(0,6);
  Object.assign(cards[0],{name:single,memberIds:single});
  Object.assign(cards[1],{name:crew,memberIds:ids});
  assert.equal(validTeams([[cards[0],cards[1]]]),false);
  assert.equal(validTeams([[cards[0]],[cards[1]]]),false);
  assert.deepEqual(optimize({box:cards,quest:{mode:'adventure'},limit:1}),[]);
  cards.push({...box()[6],id:'replacement'});
  const results=optimize({box:cards,quest:{mode:'adventure'},limit:2});
  assert.ok(results.length);assert.ok(results.every(r=>validTeams([r.team])));
});
test('ship shortage and unavailable support remain visible in results',()=>{
  const cards=box().slice(0,6);
  const quest={mode:'adventure',gimmicks:'封じ',shipLevel:10};
  const result=optimize({box:cards,quest,ship:{level:1},limit:1})[0];
  assert.ok(result.blocked);assert.ok(result.needs.some(n=>n.id==='ship' && n.missing===9));
  assert.deepEqual(result.unmet,['封じ']);assert.deepEqual(result.support,[]);
});
