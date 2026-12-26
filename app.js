'use strict';
const $ = id => document.getElementById(id);
const {modes,types,optimize} = OPTC;
const key = 'dominika-web-beta-v1';
const empty = () => ({version:1,box:[],quests:[],ships:[],items:{}});
let state = empty();
const status = message => $('status').textContent = message;
try {
  const saved = localStorage.getItem(key);
  if (saved) state = JSON.parse(saved);
} catch { status('保存データを開けませんでした。'); }
const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const option = (id,name) => '<option value="'+escape(id)+'">'+escape(name)+'</option>';
const typeOptions = [['','指定なし'],...types.map(t=>[t,({STR:'力',DEX:'技',QCK:'速',PSY:'心',INT:'知'})[t]])];
const modeOptions = Object.entries(modes);
const fields = {
  unitFields:[['id','図鑑番号 *','required'],['name','表示名 *','required'],['group','同名判定用のキャラ名 *','required'],['memberIds','構成員ID全員（カンマ区切り）','required'],['type','属性',typeOptions],['classes','タイプ（カンマ区切り）'],['atk','現在の基礎ATK','number'],['combo','コンボ数（未入力は4）','number'],['level','現在のキャラLv','number'],['maxLevel','最大キャラLv','number'],['potential','現在の潜在能力Lv','number'],['maxPotential','最大潜在能力Lv','number'],['special','現在の必殺Lv','number'],['maxSpecial','最大必殺Lv','number'],['multiplier','船長効果の攻撃倍率','decimal'],['types','船長効果の対象属性（例 STR,QCK）'],['tags','船員効果・必殺技の対策タグ'],['captainClasses','船長効果の対象タイプ'],['slot','ボス戦でのスロット',[['matching','有利'],['neutral','通常'],['wrong','不利']]]],
  extraFields:[['rumblePower','海賊祭 戦闘力','number'],['rumbleCost','海賊祭 コスト','number'],['rumbleTags','海賊祭の対策タグ'],['supportFor','サポート対象の図鑑番号'],['supportGroups','サポート対象キャラ名'],['supportLevel','サポートLv','number'],['supportMin','発動に必要なサポートLv','number'],['supportTags','サポートで対策できるタグ'],['supportStage','発動ステージ名'],['supportAtk','サポート加算ATK','number'],['minTap','攻撃順 最も早い位置','number'],['maxTap','攻撃順 最も遅い位置','number']],
  shipFields:[['id','識別名 *','required'],['name','船名 *','required'],['level','現在の船Lv','number'],['multiplier','現在の攻撃倍率','decimal'],['types','対象属性（例 STR,QCK）'],['classes','対象タイプ']],
  questFields:[['id','識別名 *','required'],['name','イベント・ボス名 *','required'],['mode','モード',modeOptions],['enemy','敵の属性',typeOptions],['hp','敵のHP','number'],['defense','敵の防御力','number'],['stage','対象ステージ名'],['gimmicks','必須の対策タグ'],['exclude','使用不可の図鑑番号'],['types','編成可能な属性'],['classes','編成可能なタイプ'],['size','編成人数（フレンド含む）','number'],['costCap','海賊祭の上限コスト','number'],['shipLevel','必要な船Lv','number'],['perfectMultiplier','PERFECT攻撃倍率（既定1.9）','decimal'],['source','攻略情報のURL','url'],['checked','情報を確認した日','date']],
  items:[['level','キャラLv','number'],['potential','潜在能力Lv','number'],['special','必殺Lv','number'],['ship','船Lv','number']]
};
function renderFields() {
  for (const [id,definitions] of Object.entries(fields)) $(id).innerHTML=definitions.map(([key,label,type])=>{
    const field=Array.isArray(type) ? '<select name="'+key+'">'+type.map(x=>option(...x)).join('')+'</select>' :
      '<input name="'+key+'" '+(type==='number'||type==='decimal'?'type="number" min="0" step="'+(type==='decimal'?'any':'1')+'"':type==='required'?'required':type?'type="'+type+'"':'')+'>';
    return '<label>'+label+field+'</label>';
  }).join('');
}
function setOptions(id,records,first) {
  const el=$(id), previous=el.value;
  el.innerHTML=(first ? option('',first) : '')+records.map(x=>option(x.id,x.name)).join('');
  if ([...el.options].some(o=>o.value===previous)) el.value=previous;
}
function fill(form,obj={}) {
  for (const el of $(form).elements) if(el.name)
    el.value=obj[el.name] == null ? (el.tagName==='SELECT'?el.options[0].value:'') :
      typeof obj[el.name]==='object' ? JSON.stringify(obj[el.name],null,2) : obj[el.name];
}
function serialize(form) {
  const obj={};
  for (const el of $(form).elements) {
    if(!el.name || !el.value.trim()) continue;
    if(el.tagName==='TEXTAREA') {
      obj[el.name]=JSON.parse(el.value);
      if (!obj[el.name] || typeof obj[el.name]!=='object' || Array.isArray(obj[el.name])) throw Error(el.name+' はJSONオブジェクトで入力してください。');
    } else obj[el.name]=el.type==='number'?Number(el.value):el.value.trim();
  }
  return obj;
}
function refreshSources() {
  const q=modes[$('mode').value]+' '+$('query').value.trim();
  $('sources').innerHTML=[
    ['公式お知らせ','https://optc-ww.channel.or.jp/news/'],
    ['キャラ・船のデータベース','https://optc-db.github.io/'],
    ['公式X','https://x.com/ONEPIECE_trecru'],
    ['Xで検索','https://x.com/search?f=live&q='+encodeURIComponent('トレクル '+q)],
    ['攻略記事を検索','https://www.google.com/search?q='+encodeURIComponent('トレクル '+q+' 攻略 編成')]
  ].map(([label,href])=>'<a target="_blank" rel="noopener noreferrer" href="'+escape(href)+'">'+label+'</a>').join('');
}
function refreshMode() {
  setOptions('questPick',state.quests.filter(q=>q.mode===$('mode').value),'攻略データを選ぶ');
  refreshSources();
  syncConsultQuest();
  $('results').replaceChildren();
}
function refresh() {
  setOptions('unitPick',state.box,'新規キャラ');
  setOptions('shipEdit',state.ships,'新規の船');
  setOptions('shipPick',state.ships,'船なし・倍率1.0');
  setOptions('questEdit',state.quests,'新規攻略データ');
  refreshMode();
}
function commit(message) {
  try { localStorage.setItem(key,JSON.stringify(state)); }
  catch { status('ブラウザ保存に失敗しました。保存・取込画面からJSONを書き出してください。');return; }
  status(message);
}
function bindEditor(form,pick,list) {
  $(pick).onchange=()=>fill(form,state[list].find(x=>x.id===$(pick).value));
  $(form).onsubmit=event=>{
    event.preventDefault();
    try {
      const item=serialize(form);
      if (!item.id || !item.name || (list==='box'&&!item.group)) throw Error('必須項目を入力してください。');
      const index=state[list].findIndex(x=>x.id===item.id);
      if(index===-1) state[list].push(item);
      else state[list][index]=item;
      refresh();
      $(pick).value=item.id;
      if(list==='quests') {
        $('mode').value=item.mode;
        refreshMode();
        $('questPick').value=item.id;
        syncConsultQuest();
      }
      commit(item.name+'を保存しました。');
    } catch(error) { status(error.message); }
  };
}
function closeDemo() {
  if ($('demoNotice').hidden) return;
  $('demoNotice').hidden=true;
  $('conditions').hidden=false;
  $('consult').hidden=false;
  $('results').replaceChildren();
  status('');
}
function show(tab) {
  closeDemo();
  for (const button of document.querySelectorAll('[data-tab]')) {
    const current=button.dataset.tab===tab;
    button.setAttribute('aria-current',current);
    $(button.dataset.tab).hidden=!current;
  }
}
function demo() {
  const box=Array.from({length:8},(_,i)=>({
    id:'D'+(i+1),name:['蒼の船長','潮風の航海士','大波の砲手','砂浜の剣士','夜空の見張り','灯台の料理人','白帆の操舵手','波止場の医師'][i],
    memberIds:'demo'+i,group:'demo'+i,type:i<4?'QCK':'DEX',classes:'自由',atk:1900-i*75,level:i===2?74:99,maxLevel:99,
    potential:i===2?2:5,maxPotential:5,multiplier:i<2?4.75:2.75,slot:'matching',
    tags:i===3||i===6?'封じ':i===2||i===5?'防御アップ':'',rumblePower:8000-300*i,rumbleCost:30,
    rumbleTags:i===3?'速属性対策':''
  }));
  box.push({id:'DS',name:'港の補給係',memberIds:'demoSupport',group:'demoSupport',supportFor:'D2,D4',supportLevel:5,supportMin:5,supportStage:'ボス戦',supportTags:'船長無効',supportAtk:110});
  const quests=modeOptions.map(([mode,name])=>({id:'demo-'+mode,name:'サンプル｜'+name,mode,enemy:'STR',hp:5100000,
    stage:'ボス戦',gimmicks:mode.startsWith('rumble')?'速属性対策':'封じ,防御アップ,船長無効',
    costCap:155,shipLevel:10,rules:{D3:{level:'MAX',potential:5}},
    buffs:{attack:{value:2.5,classes:'自由'},slot:{value:2.25}}}));
  show('planner');
  $('conditions').hidden=true;
  $('consult').hidden=true;
  $('demoNotice').hidden=false;
  displayTeams(box,quests.find(q=>q.mode==='kizuna'),{name:'サンプル船',level:10,multiplier:1.5},{});
  $('endDemo').focus();

}
const number=value=>Math.round(value).toLocaleString('ja-JP');
const safeURL=value=>{try {const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';}};
// Only the selected result is included. Never expose the whole BOX or post
// automatically; the player reviews the text and decides where to paste it.
const discordChannel='https://discord.com/channels/1585872320034115666/1585918934937239573';
function shareValue(value,limit=65) {
  const text=String(value??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/@/g,'＠').replace(/[<>]/g,c=>c==='<'?'＜':'＞').replace(/[\\`*_~|]/g,c=>'\\'+c).trim();
  return Array.from(text).slice(0,limit).join('')+(Array.from(text).length>limit?'…':'');
}
function resultCondition(result) {
  if (result.total === -1) return 'タップ順が成立しません';
  if (result.blocked) return '育成・編成条件不足';
  if (result.unmet.length) return '未対策あり';
  return result.needs.length ? '要育成' : '登録条件を満たす';
}
function syncConsultQuest() {
  $('consultQuest').value=state.quests.find(q=>q.id===$('questPick').value)?.name || '';
  updateConsult();
}
function updateConsult() {
  const panel=$('consult');
  const quest=shareValue($('consultQuest').value);
  const note=shareValue($('consultNote').value,400);
  panel.querySelector('.share-text').value=note ? [
    '【DOMiNiKA｜編成相談】',modes[$('mode').value]+(quest?'／'+quest:''),
    '相談内容：'+note
  ].join('\n') : '';
  panel.querySelector('button').disabled=!note;
  panel.querySelector('.share-feedback').textContent='';
}
function formatShare(result,index,quest,ship) {
  const rumble=quest.mode.startsWith('rumble');
  const condition=resultCondition(result);
  const sample=String(quest.id).startsWith('demo-');
  const lines=[`【DOMiNiKA｜編成共有${sample?'・架空サンプル':''}】`,`${shareValue(modes[quest.mode])}／${shareValue(quest.name)}｜候補${index+1}`,
    `判定：${condition}`,
    rumble?`海賊祭コスト：${number(result.cost)}${quest.costCap?'／'+number(quest.costCap):''}（勝率は未計算）`:
      `推定火力：${result.total<0?'タップ順の条件が競合':number(result.total)+' ダメージ'}`,
    ...(rumble?[]:[`船：${ship?shareValue(ship.name):'未指定'}`]),
    '', '■ 編成'];
  result.team.forEach((u,i)=>{
    const role=rumble?'枠'+(i+1):i===0?'船長':i===1?(quest.friend?'フレンド':'フレンド候補（要確認）'):'船員'+(i-1);
    const support=result.support.find(s=>s.unit===u.id)?.support;
    lines.push(`${role}：${shareValue(u.name)}［${shareValue(u.id,20)}］${support?'（サポート：'+shareValue(support.name,30)+'）':''}`);
  });
  if(result.unmet.length) lines.push('', '■ 未対策：'+shareValue(result.unmet.join('、'),160));
  if(result.needs.length){
    lines.push('', '■ 育成・条件不足');
    result.needs.slice(0,8).forEach(n=>{const unit=result.team.find(u=>u.id===n.id);lines.push(`${unit?shareValue(unit.name,24):n.id==='ship'?'船':'条件'}：${shareValue(n.label||'必要Lv',20)} ${shareValue(n.target??'要確認',15)}${n.missing==null?'（現在値等未登録）':'（あと '+number(n.missing)+'）'}`);});
    if(result.needs.length>8) lines.push('ほか '+(result.needs.length-8)+' 件');
  }
  if(result.hits.length)lines.push('', '■ タップ順：'+result.hits.map((h,i)=>`${i+1}.${shareValue(h.name,24)}`).join(' → '));
  const footer='\n\n※入力値からの概算です。実際のゲームで編成・攻略を確認してください。'+(sample?' この結果は架空データの動作例です。':'');
  const body=lines.join('\n');
  if(body.length+footer.length<=1800)return body+footer;
  let shortBody='';for(const line of lines){if((shortBody+line+'\n（以下省略）'+footer).length>1800)break;shortBody+=line+'\n';}
  return shortBody+'（以下省略）'+footer;
}
function renderResult(result,index,quest,ship) {
  const rumble=quest.mode.startsWith('rumble');
  const title=resultCondition(result);
  const cards=result.team.map((u,i)=>{
    const needs=result.needs.filter(n=>n.id===u.id);
    const support=result.support.find(s=>s.unit===u.id)?.support;
    const alternatives=result.alternatives[i];
    return '<div class="card '+(needs.length?(result.blocked?'blocked':'missing'):'')+'"><small>'+
      (rumble?'枠 '+(i+1):i===0?'船長':i===1?(quest.friend?'フレンド':'フレンド候補（要確認）'):'船員 '+(i-1))+'</small><strong>'+escape(u.name)+'</strong><small>図鑑番号 '+escape(u.id)+'</small>'+
      (support?'<small>サポート '+escape(support.name)+(support.supportTags?' ／ '+escape(support.supportTags):'')+'</small>':'')+
      needs.map(n=>'<small>'+escape(n.label)+' '+escape(n.target??'要確認')+' ／ '+(n.missing==null?'現在値か上限が未登録':'あと '+n.missing)+'</small>').join('')+
      (quest.rules?.[u.id]&&Object.values(quest.rules[u.id]).includes('MAX')?'<small>上限到達が必要</small>':'')+
      (needs.length?'<small>交代候補 '+(alternatives.map(a=>escape(a.replacement.name)+(rumble?'':a.result.total>=0?'（'+number(a.result.total)+'）':'')).join('、')||'条件に合う候補なし')+'</small>':'')+'</div>';
  }).join('');
  const source=safeURL(quest.source);
  const warning=result.needs.find(n=>n.id==='ship');
  const stale=quest.checked && Date.now()-Date.parse(quest.checked)>7*86400000;
  return '<article class="panel"><div class="result-title"><h2>候補 '+(index+1)+' · '+title+'</h2><span class="value">'+
    (rumble?'海賊祭コスト '+number(result.cost)+(quest.costCap?' / '+escape(quest.costCap):''):
    result.total<0?'タップ順の条件が競合':'推定 '+number(result.total)+' ダメージ')+'</span></div>'+
    (result.unmet.length?'<p>未対策 '+escape(result.unmet.join('、'))+'</p>':'')+
    (warning?'<p>船Lv '+escape(warning.target)+' が必要。'+(warning.missing==null?'現在Lv未登録':'あと '+warning.missing)+'</p>':'')+
    (result.tooCostly?'<p>コスト上限超過、またはコスト未登録。</p>':'')+
    (!rumble&&quest.hp&&result.total>=0?'<p>登録HP '+number(quest.hp)+' ／ '+(result.total>=quest.hp?'推定値が到達':'あと '+number(quest.hp-result.total))+'</p>':'')+
    '<div class="cards">'+cards+'</div>'+
    (result.hits.length?'<details '+(index===0?'open':'')+'><summary>タップ順 · 全員 PERFECT</summary><table><thead><tr><th>順</th><th>キャラ</th><th>チェイン</th><th>推定火力</th></tr></thead><tbody>'+
      result.hits.map((hit,i)=>'<tr><td>'+(i+1)+'</td><td>'+escape(hit.name)+'</td><td>'+hit.chain.toFixed(2)+'</td><td>'+number(hit.damage)+'</td></tr>').join('')+'</tbody></table></details>':'')+
    (source?'<p><a target="_blank" rel="noopener noreferrer" href="'+escape(source)+'">攻略出典</a> · 確認日 '+escape(quest.checked||'未入力')+(stale?' ／ 7日以上経過。現行ボスの条件を確認してください。':'')+'</p>':'')+
    '<details class="share-panel"><summary>Discordで共有</summary><p>この候補だけの共有文です。内容を確認してからコピーし、Discordで貼り付けて送信してください。BOX全体やアカウント情報は含みません。</p><label>共有文<textarea class="share-text" readonly rows="10">'+escape(formatShare(result,index,quest,ship))+'</textarea></label><div class="share-actions"><button type="button" class="copy-share">共有文をコピー</button><a href="'+discordChannel+'" target="_blank" rel="noopener noreferrer">編成アプリチャンネルを開く</a></div><small class="share-feedback" role="status"></small></details></article>';
}
// Fallback for older/insecure browsers: select the preview for manual copy.
$('planner').addEventListener('click',async event=>{
  const button=event.target.closest('.copy-share');if(!button)return;
  const panel=button.closest('.share-panel'), preview=panel.querySelector('.share-text'), feedback=panel.querySelector('.share-feedback');
  try{await navigator.clipboard.writeText(preview.value);feedback.textContent='共有文をコピーしました。Discordに貼り付けて送信してください。';}
  catch{preview.focus();preview.select();feedback.textContent='自動コピーに対応していません。選択された共有文を手動でコピーしてください。';}
});
function run() {
  const quest=state.quests.find(q=>q.id===$('questPick').value);
  if(!quest) { status(state.quests.some(q=>q.mode===$('mode').value)?'攻略データを選択してください。':'このモードの攻略データを登録するか、下の相談欄に冒険名を入力してください。');$('consult').open=true;return; }
  const ship=state.ships.find(s=>s.id===$('shipPick').value);
  displayTeams(state.box,quest,ship,state.items);
}
function displayTeams(units,quest,ship,items) {
  try {
    const box=units.map(u=>({...u,unitClasses:u.classes,classes:u.captainClasses}));
    const result=optimize({box,quest,ship,items,limit:5});
    $('results').innerHTML=result.length?
      '<p>'+ (quest.mode.startsWith('rumble')?'対策・コスト・登録戦闘力で評価。勝率と戦闘進行は未計算。':
      '登録値に基づくボス1ターンの概算。育成後のATK、共闘相手の行動、特殊な必殺効果は手動で反映してください。')+
      '</p>'+result.map((r,i)=>renderResult(r,i,quest,ship)).join(''):
      '<div class="panel">指定条件で編成人数を満たす候補がありません。キャラの登録値と制限を確認してください。</div>';
    if (!result.length) $('consult').open=true;
    status(result.length?'候補 '+result.length+' 件':'');
  } catch(error) { $('results').replaceChildren();status('計算できませんでした。'+error.message); }
}
renderFields();
$('mode').innerHTML=modeOptions.map(x=>option(...x)).join('');
refresh();
fill('items',state.items);
show('planner');
for(const b of document.querySelectorAll('[data-tab]')) b.onclick=()=>show(b.dataset.tab);
$('mode').onchange=refreshMode;
$('query').oninput=refreshSources;
$('questPick').onchange=()=>{syncConsultQuest();$('results').replaceChildren();};
$('shipPick').onchange=()=>$('results').replaceChildren();
$('run').onclick=run;
$('items').onchange=()=>{state.items=serialize('items');commit('育成アイテムを保存しました。');$('results').replaceChildren();};
bindEditor('unitForm','unitPick','box');
bindEditor('shipForm','shipEdit','ships');
bindEditor('questForm','questEdit','quests');
$('deleteUnit').onclick=()=>{
  const id=$('unitPick').value;
  if(id&&confirm('このキャラを削除しますか？')) {
    state.box=state.box.filter(u=>u.id!==id);refresh();fill('unitForm');commit('削除しました。');
  }
};
$('demo').onclick=demo;
$('endDemo').onclick=()=>{closeDemo();$('questPick').focus();};
$('startBox').onclick=()=>{show('box');$('unitPick').focus();};
$('consultQuest').oninput=$('consultNote').oninput=updateConsult;
$('consult').querySelector('.channel').href=discordChannel;
let clipURL;
$('videoFile').onchange=()=>{
  const file=$('videoFile').files[0];
  if(!file)return;
  if(clipURL)URL.revokeObjectURL(clipURL);
  $('video').src=clipURL=URL.createObjectURL(file);
  $('video').hidden=$('videoTools').hidden=false;
  $('frame').hidden=$('ocrTools').hidden=true;
};
$('video').onerror=()=>status('この動画形式を再生できません。MP4（H.264）をお試しください。');
function seek(delta){const v=$('video');if(Number.isFinite(v.duration)){v.pause();v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+delta));}}
$('prevFrame').onclick=()=>seek(-0.5);
$('nextFrame').onclick=()=>seek(0.5);
$('capture').onclick=()=>{
  const v=$('video'),c=$('frame');
  if(!v.videoWidth)return;
  v.pause();c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);c.hidden=false;$('ocrTools').hidden=false;$('ocrText').value='';
};
$('ocr').onclick=()=>status('Web試用版ではOCRを利用できません。手動で登録してください。');
$('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='optc-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('import').onchange=async()=>{
  const file=$('import').files[0];if(!file)return;
  try {
    const data=JSON.parse(await file.text());
    const validList=(list,check)=>Array.isArray(list)&&list.every(x=>x && typeof x.id==='string' && x.id &&
      typeof x.name==='string' && x.name && check(x))&&new Set(list.map(x=>x.id)).size===list.length;
    if(data?.version!==1 || !validList(data.box,x=>typeof x.group==='string'&&x.group) ||
      !validList(data.quests,x=>Object.hasOwn(modes,x.mode)) || !validList(data.ships,()=>true) ||
      !data.items || typeof data.items!=='object' || Array.isArray(data.items)) throw Error('バックアップ形式が一致しません。');
    if((state.box.length||state.quests.length||state.ships.length)&&!confirm('現在のデータを読み込んだ内容で置き換えますか？'))return;
    state=data;refresh();fill('items',state.items);fill('unitForm');fill('shipForm');fill('questForm');commit('読み込みました。');
  } catch(error){status(error.message);} finally{$('import').value='';}
};

document.querySelector('#news').ontoggle = function () {
  if (!this.open) return;
  const list = document.querySelector('#posts');
  const link = document.createElement('a');
  link.href = 'https://optc-ww.channel.or.jp/news/';
  link.target = '_blank'; link.rel = 'noopener noreferrer';
  link.textContent = '公式サイトで最新情報を確認';
  list.replaceChildren(link);
};
