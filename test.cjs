const assert=require('node:assert/strict');
require('./engine.js');
const validate=globalThis.OPTC.validTeams;
for(const [teams,expected] of [
 [[['ルフィ','ルフィ,ゾロ']],false],[[['シャンクス','シャンクス,ベックマン']],false],
 [[['A,B','B']],false],[[['A,B'],['C'],['B,C']],false],[[['A,B','C']],true],[[['']],false]
]) assert.equal(validate(teams.map(team=>team.map(memberIds=>({memberIds})))),expected);
console.log('6 cases passed');
