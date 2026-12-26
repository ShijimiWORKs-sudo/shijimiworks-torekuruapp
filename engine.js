(function (root) {
  'use strict';
  const modes = {
    adventure:'通常冒険', rumbleQual:'海賊祭・予選', rumbleFinal:'海賊祭・決勝',
    rumbleEx:'海賊祭・エキシビション', coop:'共闘', tm:'トレジャーマップ',
    path:'海賊王への軌跡', kizuna:'絆決戦'
  };
  const types = ['STR','DEX','QCK','PSY','INT'];
  const strong = {STR:'DEX',DEX:'QCK',QCK:'STR',PSY:'INT',INT:'PSY'};
  const split = value => String(value || '').split(/[,、]/).map(s => s.trim()).filter(Boolean);
  const n = (value, fallback=0) => value === '' || value == null ? fallback : Number(value);
  const positive = (value, fallback=1) => Math.max(0, n(value, fallback));
  function members(card) {
    return split(card?.memberIds).map(id => id.normalize('NFKC').trim());
  }
  function conflicts(a,b) {
    const left=members(a), right=members(b);
    return !left.length || !right.length || left.some(id=>right.includes(id));
  }
  function validTeams(teams) {
    const cards=teams.flat();
    return cards.every((card,i)=>members(card).length && cards.slice(0,i).every(other=>!conflicts(card,other)));
  }
  function matches(unit, effect) {
    if (!effect) return true;
    return (!effect.types || split(effect.types).includes(unit.type)) &&
      (!effect.classes || split(effect.classes).some(c => split(unit.unitClasses ?? unit.classes).includes(c)));
  }
  function requirements(unit, quest) {
    const rule = quest.rules?.[unit.id] || {};
    return [['level',unit.level,rule.level === 'MAX' ? unit.maxLevel : rule.level,'キャラLv'],
      ['potential',unit.potential,rule.potential === 'MAX' ? unit.maxPotential : rule.potential,'潜在能力Lv'],
      ['special',unit.special,rule.special === 'MAX' ? unit.maxSpecial : rule.special,'必殺Lv']]
      .filter(([key,current,target]) => rule[key] !== undefined &&
        (target == null || current == null || current < target))
      .map(([key,current,target,label]) => ({key,target,missing:current == null || target == null ? null : target-current,label}));
  }
  function deficit(items, needs) {
    const sums = {};
    for (const need of needs) {
      if (need.missing == null) return true;
      sums[need.key] = (sums[need.key] || 0) + need.missing;
    }
    return Object.keys(sums).some(key => sums[key] > n(items[key]));
  }
  function supports(team, pool, quest, needs) {
    const tags = split(quest.gimmicks);
    let states = [{ chosen:[], ids:[], covered:[], buff:0 }];
    for (const unit of team.filter((unit,index)=>index!==1 && !unit.guest)) {
      const eligible = pool.filter(s => s.id !== unit.id && !team.some(t => t.id === s.id || conflicts(t,s)) &&
        (!s.supportStage || s.supportStage === (quest.stage || 'ボス戦')) &&
        (split(s.supportFor).includes(unit.id) || split(s.supportGroups).includes(unit.group)) &&
        n(s.supportLevel) >= n(s.supportMin,1));
      states = states.flatMap(state => [state,...eligible.filter(s=>!state.ids.includes(s.id))
        .map(s=>({chosen:[...state.chosen,{unit:unit.id,support:s}],ids:[...state.ids,s.id],
          covered:[...state.covered,...split(s.supportTags).filter(t=>tags.includes(t))],
          buff:state.buff+n(s.supportAtk)}))]);
      const score = state => new Set([...state.covered,...needs]).size * 1e6 + state.buff;
      states.sort((a,b)=>score(b)-score(a));
      states = states.slice(0,20);
    }
    return states[0].chosen;
  }
  function taps(team, quest, ship, support) {
    const [captain, friend] = team;
    const chain = quest.chain || {};
    const buffs = quest.buffs || {};
    const defense = positive(quest.defense,0);
    const attack = team.map(unit => {
      const assigned = support.find(s=>s.unit === unit.id)?.support;
      const advantage = strong[unit.type] === quest.enemy ? 2 :
        strong[quest.enemy] === unit.type ? 0.5 : 1;
      const slot = {matching:2,wrong:0.5,neutral:1}[unit.slot] ?? 1;
      const multiplier = [captain,friend,ship].reduce((acc, source) =>
        acc * (source && matches(unit, source) ? positive(source.multiplier) : 1), 1);
      const applicable = kind => !buffs[kind]?.types && !buffs[kind]?.classes ||
        matches(unit,buffs[kind]);
      const factor = kind => applicable(kind) ? positive(buffs[kind]?.value) : 1;
      return (n(unit.atk) + n(assigned?.supportAtk) +
        (applicable('base') ? n(buffs.base?.value) : 0)) * multiplier * (advantage * (advantage === 2 ? factor('affinity') : 1)) *
        slot * factor('attack') * factor('slot') * factor('conditional');
    });
    let best = { total:-1, hits:[] };
    const count = team.length;
    const cache = new Map();
    const full = (1 << count) - 1;
    function solve(mask) {
      if (mask === full) return {total:0,hits:[]};
      if (cache.has(mask)) return cache.get(mask);
      const i = mask.toString(2).replace(/0/g,'').length;
      const raw = i === 0 ? 1 : chain.fixed == null
        ? positive(chain.start,1) + positive(chain.add,0) + i*positive(chain.step,0.3)
        : positive(chain.fixed);
      const multi = i === 0 ? 1 : Math.min(positive(chain.cap,Infinity),raw);
      let result = best;
      for (let j=0;j<count;j++) {
        if (mask & (1 << j)) continue;
        const unit = team[j];
        if (n(unit.minTap)>i+1 || (unit.maxTap && i+1>unit.maxTap)) continue;
        const rest = solve(mask | (1 << j));
        if (rest.total < 0) continue;
        const combo = Math.max(1,n(unit.combo,4));
        const damage = Math.floor(Math.max(combo,
          (attack[j]*multi-defense*combo)*positive(quest.perfectMultiplier,1.9)));
        if (rest.total+damage > result.total) {
          result = { total:rest.total+damage, hits:[{name:unit.name, damage, chain:multi},...rest.hits] };
        }
      }
      cache.set(mask,result);
      return result;
    }
    return solve(0);
  }
  function evaluate(team, quest, ship, pool, items, rumble) {
    const tags = split(quest.gimmicks);
    const active = team.flatMap(u=>split(rumble ? u.rumbleTags : u.tags));
    const assigned = rumble ? [] : supports(team,pool,quest,active);
    const covered = new Set([...active,...assigned.flatMap(s=>split(s.support.supportTags))]);
    const unmet = tags.filter(tag=>!covered.has(tag));
    const needs = team.flatMap(u=>u.guest ? [] : requirements(u, quest).map(r=>({...r,id:u.id})));
    if (!rumble && quest.shipLevel != null && (ship?.level == null || ship.level < quest.shipLevel)) {
      needs.push({key:'ship',id:'ship',label:'船Lv',target:quest.shipLevel,
        missing:ship?.level == null ? null : quest.shipLevel-ship.level});
    }
    const cost = team.reduce((sum,u)=>sum+n(u.rumbleCost),0);
    const tooCostly = rumble && quest.costCap != null && (cost>quest.costCap || team.some(u=>u.rumbleCost == null));
    const result = rumble ? {total:null,hits:[]} : taps(team,quest,ship,assigned);
    const blocked = deficit(items,needs) || tooCostly;
    return {team,support:assigned,unmet,needs,blocked,tooCostly,cost,...result,
      score:[Number(blocked),unmet.length,Number(needs.length>0),
        Number(result.total === -1),-(rumble ? team.reduce((sum,u)=>sum+n(u.rumblePower),0) : result.total)]};
  }
  const compare = (a,b) => {
    for (let i=0;i<a.score.length;i++) if(a.score[i]!==b.score[i]) return a.score[i]-b.score[i];
    return 0;
  };
  function optimize({box,quest,ship,items={},limit=10}) {
    const rumble = quest.mode.startsWith('rumble');
    const excluded = split(quest.exclude);
    const pool = box.filter(u=>members(u).length && !excluded.includes(u.id) && matches(u,quest) && (rumble ? u.rumblePower > 0 : u.atk > 0));
    const possible = pool.slice().sort((a,b)=> (rumble ? b.rumblePower-a.rumblePower :
      n(b.atk)-n(a.atk))).sort((a,b)=>{
      const local = u => requirements(u,quest).length - 2*split(quest.gimmicks).filter(t=>split(rumble ? u.rumbleTags : u.tags).includes(t)).length;
      return local(a)-local(b);
    });
    const size = Math.min(rumble ? 8 : 6,Math.max(2,n(quest.size,rumble ? 5 : 6)));
    const leaders = rumble ? [null] : possible.slice().sort((a,b)=>positive(b.multiplier)-positive(a.multiplier)).slice(0,8);
    const teams = new Map();
    const width = 26;
    for (const captain of leaders) {
      const friends = rumble ? [null] : quest.friend ?
        [quest.friend].filter(u=>u.group && !excluded.includes(u.id) && !conflicts(u,captain) && matches(u,quest)).map(u=>({...u,guest:true})) : leaders.filter(u=>!conflicts(u,captain));
      for (const friend of friends) {
        let beam = [{ team:rumble ? [] : [captain,friend], index:0, score:[0,0,0,0,0] }];
        while (beam.length && beam[0].team.length < size) {
          const next = [];
          for (const entry of beam) for(let i=entry.index;i<possible.length;i++) {
            const unit = possible[i];
            if (entry.team.some(t=>conflicts(t,unit))) continue;
            if (possible.length-i < size-entry.team.length) break;
            const team = [...entry.team,unit];
            const covered = new Set(team.flatMap(u=>split(rumble ? u.rumbleTags : u.tags)));
            const needs = team.flatMap(u=>u.guest ? [] : requirements(u,quest));
            const cap = rumble && quest.costCap != null &&
              (team.some(u=>u.rumbleCost==null) || team.reduce((sum,u)=>sum+n(u.rumbleCost),0)>quest.costCap);
            const strength = team.reduce((sum,u)=>sum+(rumble ? n(u.rumblePower) : n(u.atk)*
              (matches(u,captain)?positive(captain?.multiplier):1)*(matches(u,friend)?positive(friend?.multiplier):1)),0);
            next.push({team,index:i+1,score:[Number(cap||deficit(items,needs)),
              split(quest.gimmicks).filter(t=>!covered.has(t)).length,Number(needs.length>0),0,-strength]});
          }
          beam = next.sort(compare).slice(0,width);
        }
        for (const entry of beam) {
          const ids = entry.team.map(u=>u.id);
          const key = rumble ? ids.sort().join('|') : [...ids.slice(0,2).sort(),...ids.slice(2).sort()].join('|');
          if (!teams.has(key)) teams.set(key,evaluate(entry.team,quest,ship,box,items,rumble));
        }
      }
    }
    const ranked = [...teams.values()].sort(compare);
    return ranked.slice(0,limit).map(result=>({...result, alternatives:result.team.map((u,i)=>{
      if((!rumble && i===1) || u.guest || !result.needs.some(r=>r.id===u.id)) return [];
      return possible.filter(replacement=>replacement.id!==u.id && !result.team.some((t,j)=>i!==j&&conflicts(t,replacement)))
        .map(replacement=>({replacement,result:evaluate(result.team.map((t,j)=>i===j?replacement:t),quest,ship,box,items,rumble)}))
        .filter(option=>!option.result.needs.some(r=>r.id===option.replacement.id) &&
          option.result.unmet.every(tag=>result.unmet.includes(tag)) &&
          (!option.result.tooCostly || result.tooCostly) && option.result.total!==-1)
        .sort((a,b)=>compare(a.result,b.result)).slice(0,3);
    })}));
  }
  root.OPTC = {modes,types,split,optimize,taps,validTeams};
})(globalThis);
