// 새 전투 규칙 0.1 — 화면을 모르는 순수한 규칙. 브라우저와 node 양쪽에서 쓴다.
// 문서: docs/new-rules.md
export const ELEMS = ['NORMAL', 'FIRE', 'WATER', 'LIGHTNING', 'ICE', 'NATURE', 'HOLY', 'DARK'];
export const KO = { NORMAL: '일반', FIRE: '불', WATER: '물', LIGHTNING: '번개', ICE: '얼음', NATURE: '자연', HOLY: '성', DARK: '어둠' };
export const AFF = { weak: '약점', normal: '보통', resist: '반감', immune: '무효', reflect: '반사' };
export const MULT = { weak: 1.5, normal: 1, resist: 0.5, immune: 0 };
export const P = {
  energyStart: 2, energyGain: 2, energyMax: 6, weakEnergy: 1,
  braceBlock: 6, braceEnergy: 1, scoutCost: 1, scoutCells: 2,
  promoEvery: 2, promoHp: 0.08, promoPower: 1,
  foeHp: [24, 8], foeHit: [3, 2], foeBig: [8, 3], foeBlock: 8, eliteHp: 1.5, bossHp: 2.3, bossHit: 1.25,
  restHeal: 0.4, restRevive: 0.5, afterFightHeal: 0.1,
};
export const BLACK_ART = ['u01', 'u02', 'u06', 'u07', 'u14', 'u23', 'u28', 'u31'];
export const ZONE_NODES = ['fight', 'fight', 'join', 'fight', 'elite', 'rest', 'fight', 'boss'];
export const TIERS = { 1: ['보통'], 2: ['보통', '희귀'], 3: ['희귀', '전설', '원형'] };

// 씨앗으로 정해지는 난수(mulberry32). 전투 안에서는 쓰지 않고, 누가 나오는지 정할 때만 쓴다.
export function rngNext(state) {
  state.seed = (state.seed + 0x6D2B79F5) | 0;
  let t = state.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (state, arr) => arr[Math.floor(rngNext(state) * arr.length)];

export function makeGull(u) { return { id: u.id, maxhp: u.hp, hp: u.hp, bonus: 0, charged: false, block: 0 }; }

export function makeFoe(u, zone, kind) {
  let hp = P.foeHp[0] + P.foeHp[1] * zone, hit = P.foeHit[0] + P.foeHit[1] * zone, big = P.foeBig[0] + P.foeBig[1] * zone;
  if (kind === 'elite') hp *= P.eliteHp;
  if (kind === 'boss') { hp *= P.bossHp; hit *= P.bossHit; big *= P.bossHit; }
  const a = { e: u.main, p: Math.round(hit), label: '치기' }, b = { e: u.second, p: Math.round(hit), label: '치기' };
  const g = { e: 'GUARD', p: P.foeBlock, label: '막기' }, B = { e: u.main, p: Math.round(big), label: '크게 치기' };
  const pattern = { fight: [a, b, B], elite: [a, g, B], boss: [a, b, g, B] }[kind];
  return { id: u.id, kind, maxhp: Math.round(hp), hp: Math.round(hp), block: 0, mark: 0, pattern, step: 0, black: kind !== 'fight' && BLACK_ART.includes(u.id) };
}

/** 규칙이 읽는 자료 묶음: units(id → 갈매미), skills(id → 기술), basic */
export function makeDb(unitsJson, skillsJson) {
  const units = {}; for (const u of unitsJson.units) units[u.id] = u;
  const skills = {}; for (const [id, s] of Object.entries(skillsJson.skills)) skills[id] = { ...s, id };
  return { units, list: unitsJson.units, skills, basic: { ...skillsJson.basic, id: 'basic', kind: 'basic', kindName: '기본 공격', desc: '기력 없이 때린다.' } };
}
export const skillsOf = (db, g) => [db.basic, ...db.units[g.id].skills.map(k => db.skills[k])];
export const isAttack = s => ['basic', 'strike', 'big', 'pierce', 'combo', 'expose'].includes(s.kind);
export const intent = (foe, ahead = 0) => foe.pattern[(foe.step + ahead) % foe.pattern.length];
export const affinity = (db, id, elem) => db.units[id].affinity[elem];

/** 위력과 원소로 맞는 쪽이 받을 피해. 막기는 빼지 않는다. */
export function rawHit(db, power, elem, targetId) {
  const d = affinity(db, targetId, elem);
  if (d === 'reflect') return { dmg: power, reflect: true, aff: d };
  return { dmg: Math.floor(power * MULT[d]), reflect: false, aff: d };
}
export function powerOf(g, sk) {
  const pw = sk.power + (sk.cost > 0 ? g.bonus : 0);
  return g.charged && sk.kind !== 'basic' ? pw * 2 : pw;
}
/** 적의 예고된 공격이 갈매미 g에게 줄 피해(막기 전). 막기 차례면 0 */
export function incoming(db, foe, g, ahead = 0) {
  const it = intent(foe, ahead);
  return it.e === 'GUARD' ? { dmg: 0, reflect: false, aff: 'normal' } : rawHit(db, it.p, it.e, g.id);
}
/** 내 기술이 지금 적에게 줄 피해를 미리 계산한다(상성을 아는지와 상관없이 참값). */
export function preview(db, battle, g, sk) {
  const foe = battle.foes[battle.fi];
  const h = rawHit(db, powerOf(g, sk), sk.element, foe.id);
  if (h.reflect) return { ...h, final: h.dmg };
  let d = h.dmg > 0 ? h.dmg + foe.mark : 0;
  const foeGuards = intent(foe).e === 'GUARD';
  if (foeGuards && sk.kind !== 'pierce') d = Math.max(0, d - P.foeBlock);
  return { ...h, final: d };
}

export function newBattle(team, foes) {
  for (const g of team) { g.charged = false; g.block = 0; }
  return { team, active: team.findIndex(g => g.hp > 0), foes, fi: 0, energy: P.energyStart, turn: 0, scouted: false, log: [], outcome: null, needSwitch: false, turnOpen: false };
}
/** 내 차례를 연다: 기력을 얻는다. */
export function beginTurn(b) {
  if (b.turnOpen || b.outcome) return;
  b.turn++; b.energy = Math.min(P.energyMax, b.energy + P.energyGain); b.scouted = false; b.turnOpen = true;
}
const known = (nb, id, e) => !!(nb[id] && nb[id][e]);
const learn = (nb, id, e) => { (nb[id] ||= {})[e] = true; };

/** 살피기: 차례를 쓰지 않고 상대의 모르는 상성 칸을 적는다. 내 선두의 기술 원소부터. */
export function scout(db, b, nb) {
  const foe = b.foes[b.fi], g = b.team[b.active];
  if (b.scouted || b.energy < P.scoutCost || b.outcome || b.needSwitch) return [];
  const order = [...new Set([...skillsOf(db, g).filter(isAttack).map(s => s.element), ...b.team.flatMap(t => skillsOf(db, t).filter(isAttack).map(s => s.element)), ...ELEMS])];
  const cells = order.filter(e => !known(nb, foe.id, e)).slice(0, P.scoutCells);
  if (!cells.length) return [];
  b.energy -= P.scoutCost; b.scouted = true; cells.forEach(e => learn(nb, foe.id, e));
  b.log.push({ who: 'me', text: `${db.units[foe.id].name}를 살폈다: ${cells.map(e => `${KO[e]} ${AFF[affinity(db, foe.id, e)]}`).join(', ')}` });
  return cells;
}

/** 할 수 있는 행동인지. 안 되면 까닭을 돌려준다. */
export function cannot(db, b, act) {
  const g = b.team[b.active];
  if (b.outcome) return '싸움이 끝났다';
  if (b.needSwitch) return act.type === 'switch' && b.team[act.to]?.hp > 0 && act.to !== b.active ? null : '쓰러진 동료를 먼저 교체한다';
  if (act.type === 'switch') return b.team[act.to] && b.team[act.to].hp > 0 && act.to !== b.active ? null : '교체할 수 없다';
  if (act.type === 'brace') return null;
  const sk = skillsOf(db, g).find(s => s.id === act.skill);
  if (!sk) return '없는 기술';
  if (sk.cost > b.energy) return '기력이 모자란다';
  const others = b.team.filter((t, i) => i !== b.active && t.hp > 0);
  if (sk.kind === 'care' && !others.some(t => t.hp < t.maxhp)) return '돌볼 동료가 없다';
  if (sk.kind === 'charge' && g.charged) return '이미 모았다';
  return null;
}

/** 한 턴을 끝까지 진행한다. act: {type:'skill',skill,to?} | {type:'switch',to} | {type:'brace'} */
export function act(db, b, nb, a) {
  const why = cannot(db, b, a); if (why) return why;
  const name = g => db.units[g.id].name;
  if (b.needSwitch) {                       // 쓰러져서 하는 교체는 차례를 쓰지 않는다
    b.active = a.to; b.needSwitch = false; b.log.push({ who: 'me', text: `${name(b.team[b.active])} 출동` }); return null;
  }
  const foe = b.foes[b.fi], it = intent(foe);
  let g = b.team[b.active];
  const sk = a.type === 'skill' ? skillsOf(db, g).find(s => s.id === a.skill) : null;
  foe.block = it.e === 'GUARD' ? P.foeBlock : 0;        // 적의 막기는 먼저 선다
  const switchTo = i => { b.team[b.active].charged = false; b.active = i; g = b.team[i]; b.log.push({ who: 'me', text: `${name(g)}(으)로 교체` }); };
  const player = () => {
    if (g.hp <= 0) return;                 // 먼저 맞아 쓰러졌으면 움직이지 못한다
    if (a.type === 'switch') return switchTo(a.to);
    if (a.type === 'brace') { g.block = P.braceBlock; b.energy = Math.min(P.energyMax, b.energy + P.braceEnergy); b.log.push({ who: 'me', text: `${name(g)} 버티기: 막기 ${P.braceBlock}, 기력 +${P.braceEnergy}` }); return; }
    b.energy -= sk.cost;
    if (sk.kind === 'guard') { g.block = sk.block; b.log.push({ who: 'me', text: `${name(g)}의 ${sk.name}: 막기 ${sk.block}` }); return; }
    if (sk.kind === 'charge') { g.charged = true; b.log.push({ who: 'me', text: `${name(g)}의 ${sk.name}: 다음 기술 2배` }); return; }
    if (sk.kind === 'care') {
      const t = b.team.filter((t, i) => i !== b.active && t.hp > 0 && t.hp < t.maxhp).sort((x, y) => x.hp / x.maxhp - y.hp / y.maxhp)[0];
      const heal = Math.min(sk.heal, t.maxhp - t.hp); t.hp += heal; b.log.push({ who: 'me', text: `${name(g)}의 ${sk.name}: ${name(t)} 체력 +${heal}` }); return;
    }
    const h = rawHit(db, powerOf(g, sk), sk.element, foe.id);
    if (sk.kind !== 'basic') g.charged = false;
    learn(nb, foe.id, sk.element);
    if (h.reflect) { const d = Math.min(g.hp, h.dmg); g.hp -= d; b.log.push({ who: 'me', text: `${name(g)}의 ${sk.name}! 반사당해 ${d} 피해를 받았다`, aff: 'reflect' }); }
    else {
      let d = h.dmg > 0 ? h.dmg + foe.mark : 0; if (h.dmg > 0) foe.mark = 0;
      const blocked = sk.kind === 'pierce' ? 0 : Math.min(d, foe.block); d -= blocked; d = Math.min(foe.hp, d); foe.hp -= d;
      if (h.aff === 'weak') b.energy = Math.min(P.energyMax, b.energy + P.weakEnergy);
      if (sk.mark) foe.mark += sk.mark;
      b.log.push({ who: 'me', aff: h.aff, text: `${name(g)}의 ${sk.name}! ${d} 피해` + (h.aff !== 'normal' ? ` (${AFF[h.aff]}${h.aff === 'weak' ? ', 기력 +1' : ''})` : '') + (blocked ? ` · 막기에 ${blocked} 막힘` : '') });
    }
    if (sk.kind === 'combo' && g.hp > 0 && foe.hp > 0 && a.to != null && b.team[a.to]?.hp > 0 && a.to !== b.active) switchTo(a.to);
  };
  const enemy = () => {
    if (foe.hp <= 0 || g.hp <= 0) return;
    foe.step++;
    if (it.e === 'GUARD') { b.log.push({ who: 'foe', text: `${name(foe)}: 막기 ${P.foeBlock}` }); return; }
    const h = rawHit(db, it.p, it.e, g.id);
    if (h.reflect) { const d = Math.min(foe.hp, h.dmg); foe.hp -= d; b.log.push({ who: 'foe', aff: 'reflect', text: `${name(foe)}의 ${KO[it.e]} ${it.label}! ${name(g)}가 반사해 ${d} 피해를 돌려줬다` }); }
    else { const d = Math.min(g.hp, Math.max(0, h.dmg - g.block)); g.hp -= d; b.log.push({ who: 'foe', aff: h.aff, text: `${name(foe)}의 ${KO[it.e]} ${it.label}! ${name(g)} ${d} 피해` + (h.aff !== 'normal' ? ` (${AFF[h.aff]})` : '') + (g.block ? ` · 막기 ${Math.min(g.block, h.dmg)}` : '') }); }
  };
  const quick = a.type !== 'skill' || sk.kind === 'guard';       // 교체·버티기·막기는 늘 먼저
  const first = quick || db.units[g.id].speed >= db.units[foe.id].speed;
  if (first) { player(); enemy(); } else { enemy(); player(); }
  for (const t of b.team) t.block = 0;
  foe.block = 0; b.turnOpen = false;
  if (foe.hp <= 0) {
    b.log.push({ who: 'sys', text: `${name(foe)} 제압` });
    if (b.fi + 1 < b.foes.length) { b.fi++; b.log.push({ who: 'sys', text: `${name(b.foes[b.fi])} 등장` }); }
    else b.outcome = 'win';
  }
  if (!b.outcome && b.team[b.active].hp <= 0) {
    if (b.team.some(t => t.hp > 0)) { b.needSwitch = true; b.log.push({ who: 'sys', text: `${name(b.team[b.active])} 쓰러짐. 다음 동료를 고른다` }); }
    else b.outcome = 'loss';
  }
  if (!b.outcome && b.turn >= 80) b.outcome = 'loss';
  if (!b.outcome && !b.needSwitch) beginTurn(b);
  return null;
}

// ── 순찰: 구역 3곳 × 칸 8개 ──
export function newRun(db, seed) {
  const run = { seed: seed | 0, seed0: seed | 0, zone: 1, node: -1, wins: 0, team: [makeGull(db.units.u01)], phase: 'offer', offer: null, battle: null, result: null, stats: { turns: 0, fights: 0 } };
  run.offer = { why: 'start', ids: offerIds(db, run, 3) };
  return run;
}
function offerIds(db, run, n) {
  const pool = db.list.filter(u => TIERS[run.zone].includes(u.tier) && !run.team.some(g => g.id === u.id)), out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rngNext(run) * pool.length), 1)[0].id);
  return out;
}
export function takeOffer(db, run, id) {
  if (run.phase !== 'offer' || !run.offer.ids.includes(id)) return;
  if (run.team.length < 3) run.team.push(makeGull(db.units[id]));
  run.offer = null; advance(db, run);
}
export function rest(db, run, choice) {
  if (run.phase !== 'rest') return;
  const down = run.team.filter(g => g.hp <= 0);
  if (choice === 'revive' && down.length) down[0].hp = Math.round(down[0].maxhp * P.restRevive);
  else for (const g of run.team) if (g.hp > 0) g.hp = Math.min(g.maxhp, g.hp + Math.round(g.maxhp * P.restHeal));
  advance(db, run);
}
export function advance(db, run) {
  run.node++;
  if (run.node >= ZONE_NODES.length) {
    if (run.zone >= 3) { run.phase = 'done'; run.result = 'win'; return; }
    run.zone++; run.node = 0;
  }
  const kind = ZONE_NODES[run.node];
  if (kind === 'join') { if (run.team.length >= 3) return advance(db, run); run.phase = 'offer'; run.offer = { why: 'join', ids: offerIds(db, run, 3) }; return; }
  if (kind === 'rest') { run.phase = 'rest'; return; }
  let pool = db.list.filter(u => TIERS[run.zone].includes(u.tier) && !run.team.some(g => g.id === u.id));   // 우리 팀과 같은 갈매미는 적으로 나오지 않는다
  if (kind !== 'fight') { const b = pool.filter(u => BLACK_ART.includes(u.id)); if (b.length) pool = b; }
  const n = kind === 'fight' ? (rngNext(run) < 0.5 ? 1 : 2) : 1, foes = [];
  for (let i = 0; i < n; i++) foes.push(makeFoe(pick(run, pool), run.zone, kind));
  run.battle = newBattle(run.team, foes); run.phase = 'battle'; beginTurn(run.battle);
}
/** 싸움이 끝난 뒤 정산. 승진 여부를 돌려준다. */
export function settle(db, run) {
  const b = run.battle; if (!b || !b.outcome) return null;
  run.stats.turns += b.turn; run.stats.fights++;
  if (b.outcome === 'loss') { run.phase = 'done'; run.result = 'loss'; run.battle = null; return { promoted: false }; }
  run.wins++;
  for (const g of run.team) if (g.hp > 0) g.hp = Math.min(g.maxhp, g.hp + Math.round(g.maxhp * P.afterFightHeal));
  const promoted = run.wins % P.promoEvery === 0;
  if (promoted) for (const g of run.team) { const add = Math.round(g.maxhp * P.promoHp); g.maxhp += add; if (g.hp > 0) g.hp += add; g.bonus += P.promoPower; }
  run.battle = null; advance(db, run);
  return { promoted };
}
