// 화면. 규칙은 rules.js에만 있고, 여기는 보여 주고 누른 것을 전하기만 한다.
import * as R from './rules.js';
const { KO, AFF, ELEMS, P } = R;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NODE_KO = { fight: '싸움', join: '합류', elite: '정예', rest: '쉼터', boss: '두목' };
const NB_KEY = 'gmm-patrol-notebook-v1';

let db, S = { run: null, nb: {}, pendingCombo: null, lastSettle: null }, fresh = new Set();

const loadNb = () => { try { return JSON.parse(localStorage.getItem(NB_KEY)) || {}; } catch { return {}; } };
const saveNb = () => { try { localStorage.setItem(NB_KEY, JSON.stringify(S.nb)); } catch { /* 저장이 막힌 곳에서는 이번 방문 동안만 기억한다 */ } };
const nbCount = () => Object.values(S.nb).reduce((n, o) => n + Object.keys(o).length, 0);
const knows = (id, e) => !!(S.nb[id] && S.nb[id][e]);
const unit = id => db.units[id];
const art = (id, black) => `art/${black ? 'black-' + id : id + '-front'}.png`;
const el = e => e ? `<span class="el el-${e}">${KO[e]}</span>` : '';
const affWord = a => a === 'normal' ? '' : `<span class="aff-${a}">${AFF[a]}</span>`;

function newRun() { S.run = R.newRun(db, (Math.random() * 2 ** 31) | 0); S.pendingCombo = null; S.lastSettle = null; render(); }

function track() {
  const run = S.run, items = [`<li class="zone">${run.zone}구역</li>`];
  R.ZONE_NODES.forEach((k, i) => items.push(`<li class="${i < run.node ? 'done' : i === run.node && run.phase !== 'done' ? 'now' : ''}">${NODE_KO[k]}</li>`));
  $('#track').innerHTML = items.join('');
  $('#nb-count').textContent = nbCount();
}

function skillLine(g, sk) {
  const pw = sk.power ? ` 위력 ${sk.power + (sk.cost > 0 ? g.bonus : 0)}` : sk.block ? ` 막기 ${sk.block}` : sk.heal ? ` 회복 ${sk.heal}` : '';
  return `<li>${el(sk.element)}<span>${esc(sk.name)}</span><small>${esc(sk.kindName)}${pw} · 기력 ${sk.cost}</small></li>`;
}
function gullCard(g, button) {
  const u = unit(g.id);
  const weak = ELEMS.filter(e => u.affinity[e] === 'weak').map(el).join(' ') || '없음';
  const strong = ELEMS.filter(e => ['resist', 'immune', 'reflect'].includes(u.affinity[e])).map(e => `${el(e)}<small> ${AFF[u.affinity[e]]}</small>`).join(' ') || '없음';
  return `<article class="card">
    <div class="card-head"><img src="${art(g.id)}" alt="" width="84" height="84">
      <div><h3>${esc(u.name)}</h3><div class="meta">${esc(u.tier)} · ${esc(u.tribe)} · ${esc(u.archetype)}</div>
      <div class="stat-row"><span>체력 <b>${g.hp}/${g.maxhp}</b></span><span>속도 <b>${u.speed}</b></span></div></div></div>
    <ul class="skill-list">${R.skillsOf(db, g).slice(1).map(s => skillLine(g, s)).join('')}</ul>
    <div class="meta">약점 ${weak}</div><div class="meta">잘 버팀 ${strong}</div>
    ${button || ''}</article>`;
}

function viewOffer() {
  const run = S.run, start = run.offer.why === 'start';
  return `<section><h2>${start ? '오늘 밤 같이 나갈 동료' : '순찰 중에 만난 동료'}</h2>
    <p class="lede">${start ? '갈매미맨은 늘 나간다. 세 마리 가운데 한 마리를 골라 둘이서 출발한다. 세 번째 동료는 순찰 도중에 합류한다.' : '세 마리 가운데 한 마리가 합류한다. 지금 팀이 못 때리는 원소를 가진 동료가 있는지 본다.'}</p></section>
    <div class="cards">${run.offer.ids.map(id => gullCard(R.makeGull(unit(id)), `<button class="primary" data-offer="${id}" type="button">${esc(unit(id).name)} 데려가기</button>`)).join('')}</div>
    <section><h2>지금 팀</h2></section><div class="cards">${run.team.map(g => gullCard(g)).join('')}</div>`;
}

function viewRest() {
  const run = S.run, down = run.team.filter(g => g.hp <= 0);
  const heal = run.team.filter(g => g.hp > 0).map(g => `${esc(unit(g.id).name)} +${Math.min(g.maxhp - g.hp, Math.round(g.maxhp * P.restHeal))}`).join(', ');
  return `<section class="panel"><h2>쉼터</h2><p class="lede">둘 가운데 하나만 한다.</p><div class="row">
    <button class="primary" data-rest="heal" type="button">모두 쉬기</button>
    ${down.length ? `<button class="primary" data-rest="revive" type="button">${esc(unit(down[0].id).name)} 깨우기</button>` : ''}</div>
    <p class="meta">모두 쉬기: 서 있는 동료의 체력을 최대 체력의 40%만큼 회복 (${heal || '회복할 동료 없음'})${down.length ? `<br>깨우기: 쓰러진 ${esc(unit(down[0].id).name)}가 체력 ${Math.round(down[0].maxhp * P.restRevive)}로 일어난다` : ''}</p></section>
    <div class="cards">${run.team.map(g => gullCard(g)).join('')}</div>`;
}

function cells(foe) {
  return ELEMS.map(e => {
    const k = knows(foe.id, e), a = R.affinity(db, foe.id, e);
    return `<div class="cell ${k ? a : 'unknown'} ${fresh.has(foe.id + e) ? 'fresh' : ''}"><span>${KO[e]}</span><b>${k ? AFF[a] : '?'}</b></div>`;
  }).join('');
}

function notice(b, foe) {
  const it = R.intent(foe), nx = R.intent(foe, 1), fu = unit(foe.id);
  const nextTxt = nx.e === 'GUARD' ? `막기 ${nx.p}` : `${KO[nx.e]} ${nx.label} ${nx.p}`;
  if (it.e === 'GUARD') return `<div class="notice"><h3>이번 턴 예고: 막기 ${it.p}</h3><div class="after">이번 턴에 받는 피해를 ${it.p} 줄인다. 꿰뚫기는 막기를 무시한다. 그다음 예고: ${nextTxt}</div></div>`;
  const rows = b.team.map((g, i) => {
    if (g.hp <= 0) return '';
    const h = R.rawHit(db, it.p, it.e, g.id);
    const txt = h.reflect ? `반사 (적이 ${h.dmg} 받음)` : `${h.dmg}`;
    return `<li>${esc(unit(g.id).name)}${i === b.active ? ' (선두)' : ''} <b>${txt}</b> ${affWord(h.aff)}</li>`;
  }).join('');
  return `<div class="notice ${it.label === '크게 치기' ? 'big' : ''}"><h3>이번 턴 예고: ${el(it.e)} ${it.label} · 위력 ${it.p}</h3>
    <ul>${rows}</ul><div class="after">누가 맞느냐에 따라 받는 피해. 버티기는 ${P.braceBlock}, 막기 기술은 10을 줄인다. 그다음 예고: ${nextTxt}</div></div>`;
}

function actButton(b, g, sk, foe) {
  const why = R.cannot(db, b, { type: 'skill', skill: sk.id });
  let out = '';
  if (R.isAttack(sk)) {
    if (knows(foe.id, sk.element)) {
      const p = R.preview(db, b, g, sk);
      out = p.reflect ? `<span class="aff-reflect">반사: 내가 ${p.final} 받음</span>` : `피해 <b>${p.final}</b> ${affWord(p.aff)}${p.aff === 'weak' ? ' · 기력 +1' : ''}`;
    } else out = `위력 ${R.powerOf(g, sk)} · 상성 모름`;
  } else if (sk.kind === 'guard') out = `이번 턴 받는 피해 −${sk.block} · 먼저 움직임`;
  else if (sk.kind === 'charge') out = '다음 기술 위력 2배';
  else if (sk.kind === 'care') out = `대기 동료 체력 +${sk.heal}`;
  if (sk.kind === 'combo') out += ' · 때리고 교체';
  if (sk.kind === 'pierce') out += ' · 막기 무시';
  if (sk.mark) out += ` · 다음 피해 +${sk.mark}`;
  return `<button class="act" type="button" data-skill="${sk.id}" ${why ? 'disabled' : ''} title="${esc(why || sk.desc)}">
    <span class="name"><span>${esc(sk.name)}</span><span class="cost">기력 ${sk.cost}</span></span>
    <span class="what">${el(sk.element)} ${esc(sk.kindName)}</span><span class="out">${why ? esc(why) : out}</span></button>`;
}

function viewBattle() {
  const run = S.run, b = run.battle, foe = b.foes[b.fi], g = b.team[b.active], u = unit(g.id), fu = unit(foe.id);
  const hpBar = (x) => `<div class="bar ${x.hp / x.maxhp <= 0.3 ? 'low' : ''}"><i style="width:${Math.max(0, x.hp / x.maxhp * 100)}%"></i></div><div class="hp-num">체력 ${x.hp} / ${x.maxhp}</div>`;
  const faster = u.speed >= fu.speed;
  const bench = b.team.map((t, i) => i === b.active ? '' : `<div class="bench-slot ${t.hp <= 0 ? 'down' : ''}"><img src="${art(t.id)}" alt="" width="36" height="36"><span>${esc(unit(t.id).name)}<br>${t.hp <= 0 ? '쓰러짐' : `체력 ${t.hp}/${t.maxhp}`}</span></div>`).join('');
  const kindKo = { fight: '', elite: '정예 ', boss: '두목 ' }[foe.kind];
  const board = `<div class="board">
    <section class="side me"><div class="fighter"><img src="${art(g.id)}" alt="${esc(u.name)}" width="128" height="128">
      <div class="fighter-info"><h2>${esc(u.name)}</h2>${hpBar(g)}
      <div class="tags"><span class="tag">속도 ${u.speed} · ${faster ? '먼저 움직임' : '나중에 움직임'}</span>${g.charged ? '<span class="tag hot">모음: 다음 기술 2배</span>' : ''}${g.bonus ? `<span class="tag">승진 +${g.bonus}</span>` : ''}</div></div></div>
      <div class="bench">${bench || '<span class="meta">대기 중인 동료 없음</span>'}</div></section>
    <section class="side foe"><div class="fighter"><img src="${art(foe.id, foe.black)}" alt="${esc(fu.name)}" width="128" height="128">
      <div class="fighter-info"><h2>${kindKo}${esc(fu.name)}</h2>${hpBar(foe)}
      <div class="tags"><span class="tag">속도 ${fu.speed}</span>${foe.mark ? `<span class="tag hot">빈틈: 다음 피해 +${foe.mark}</span>` : ''}${b.foes.length > 1 ? `<span class="tag">${b.fi + 1}번째 / ${b.foes.length}</span>` : ''}</div></div></div>
      <div class="notebook"><h3>수첩: ${esc(fu.name)} <small>때리거나 살피면 적힌다</small></h3><div class="cells">${cells(foe)}</div></div>
      ${b.outcome ? '' : notice(b, foe)}</section></div>`;
  const log = `<ul class="log">${b.log.slice(-7).reverse().map(l => `<li class="${l.who}">${esc(l.text)}</li>`).join('')}</ul>`;
  let cmd;
  if (b.outcome) {
    cmd = `<section class="panel"><h2>${b.outcome === 'win' ? '제압 완료' : '순찰 실패'}</h2><p class="lede">${b.turn}턴 걸렸다.${b.outcome === 'win' ? ' 서 있는 동료는 최대 체력의 10%를 회복한다.' : ''}</p><button class="primary" data-settle type="button">${b.outcome === 'win' ? '다음으로' : '결과 보기'}</button></section>`;
  } else if (b.needSwitch || S.pendingCombo) {
    const title = b.needSwitch ? `${esc(u.name)} 쓰러짐. 누가 나갈까` : '때린 뒤 누구와 교체할까';
    cmd = `<section class="command"><div class="group-label">${title}</div><div class="acts">${b.team.map((t, i) => i === b.active || t.hp <= 0 ? '' : `<button class="act" type="button" data-to="${i}"><span class="name">${esc(unit(t.id).name)}</span><span class="what">체력 ${t.hp}/${t.maxhp} · 속도 ${unit(t.id).speed}</span></button>`).join('')}
      ${S.pendingCombo ? '<button class="act util" type="button" data-cancel><span class="name">취소</span></button>' : ''}</div></section>`;
  } else {
    const pips = Array.from({ length: P.energyMax }, (_, i) => `<span class="pip ${i < b.energy ? 'on' : ''}"></span>`).join('');
    const unknownLeft = ELEMS.some(e => !knows(foe.id, e));
    const scoutWhy = b.scouted ? '이번 턴에 이미 살폈다' : b.energy < P.scoutCost ? '기력이 모자란다' : !unknownLeft ? '다 알고 있다' : '';
    const switches = b.team.map((t, i) => {
      if (i === b.active || t.hp <= 0) return '';
      const h = R.incoming(db, foe, t);
      return `<button class="act util" type="button" data-switch="${i}"><span class="name"><span>${esc(unit(t.id).name)}(으)로 교체</span><span class="cost">기력 0</span></span><span class="what">먼저 움직임 · 체력 ${t.hp}/${t.maxhp}</span><span class="out">${R.intent(foe).e === 'GUARD' ? '적은 막기만 한다' : h.reflect ? '적의 공격을 반사한다' : `대신 맞아 ${h.dmg} 피해`}</span></button>`;
    }).join('');
    cmd = `<section class="command">
      <div class="energy"><span>팀 기력</span>${pips}<span>${b.energy} / ${P.energyMax} · 매 턴 +${P.energyGain}</span><span class="meta">· ${b.turn}턴째</span></div>
      <div class="group-label">기술</div><div class="acts">${R.skillsOf(db, g).map(sk => actButton(b, g, sk, foe)).join('')}</div>
      <div class="group-label">그 밖에</div><div class="acts">
        <button class="act util" type="button" data-brace><span class="name"><span>버티기</span><span class="cost">기력 +${P.braceEnergy}</span></span><span class="what">먼저 움직임</span><span class="out">이번 턴 받는 피해 −${P.braceBlock}</span></button>
        ${switches}
        <button class="act util" type="button" data-scout ${scoutWhy ? 'disabled' : ''}><span class="name"><span>살피기</span><span class="cost">기력 ${P.scoutCost}</span></span><span class="what">턴을 쓰지 않음 · 턴마다 한 번</span><span class="out">${scoutWhy || `모르는 칸 ${P.scoutCells}개를 수첩에 적는다`}</span></button>
      </div></section>`;
  }
  return board + cmd + log;
}

function viewDone() {
  const run = S.run, win = run.result === 'win';
  return `<section class="panel"><h2>${win ? '순찰 완료' : '순찰 실패'}</h2>
    <p class="lede">${win ? '세 구역의 두목을 모두 제압했다.' : `${run.zone}구역 ${NODE_KO[R.ZONE_NODES[run.node]] || ''}에서 팀이 모두 쓰러졌다.`} 싸움 ${run.stats.fights}번, 모두 ${run.stats.turns}턴. 수첩에 적힌 칸은 ${nbCount()}개이고 다음 순찰에도 남는다.</p>
    <button class="primary" data-new type="button">새 순찰 나가기</button></section>
    <div class="cards">${run.team.map(g => gullCard(g)).join('')}</div>`;
}

function render() {
  const run = S.run; track();
  let html = { offer: viewOffer, rest: viewRest, battle: viewBattle, done: viewDone }[run.phase]();
  if (S.lastSettle?.promoted && run.phase !== 'done') html = `<p class="notice"><span>승진: 두 번 이길 때마다 모든 동료의 최대 체력 +8%, 기력을 쓰는 기술의 위력 +1.</span></p>` + html;
  $('#view').innerHTML = html; fresh.clear(); saveNb();
}

function doAct(a) {
  const b = S.run.battle, before = JSON.stringify(S.nb);
  const foeId = b.foes[b.fi].id, known0 = { ...(S.nb[foeId] || {}) };
  R.act(db, b, S.nb, a); S.pendingCombo = null; S.lastSettle = null;
  if (JSON.stringify(S.nb) !== before) for (const e of Object.keys(S.nb[foeId] || {})) if (!known0[e]) fresh.add(foeId + e);
  render();
}

$('#view').addEventListener('click', ev => {
  const t = ev.target.closest('button'); if (!t || t.disabled) return;
  const d = t.dataset, run = S.run, b = run.battle;
  if (d.offer) { S.lastSettle = null; R.takeOffer(db, run, d.offer); return render(); }
  if (d.rest) { S.lastSettle = null; R.rest(db, run, d.rest); return render(); }
  if ('new' in d) return newRun();
  if ('settle' in d) { S.lastSettle = R.settle(db, run); return render(); }
  if ('cancel' in d) { S.pendingCombo = null; return render(); }
  if ('brace' in d) return doAct({ type: 'brace' });
  if ('scout' in d) { const foe = b.foes[b.fi]; R.scout(db, b, S.nb).forEach(e => fresh.add(foe.id + e)); return render(); }
  if (d.switch) return doAct({ type: 'switch', to: +d.switch });
  if (d.to) return doAct(S.pendingCombo ? { type: 'skill', skill: S.pendingCombo, to: +d.to } : { type: 'switch', to: +d.to });
  if (d.skill) {
    const sk = db.skills[d.skill];
    if (sk?.kind === 'combo') {
      const others = b.team.map((x, i) => i).filter(i => i !== b.active && b.team[i].hp > 0);
      if (others.length > 1) { S.pendingCombo = d.skill; return render(); }
      return doAct({ type: 'skill', skill: d.skill, to: others[0] });
    }
    return doAct({ type: 'skill', skill: d.skill });
  }
});

$('#btn-new').addEventListener('click', newRun);
$('#btn-notebook').addEventListener('click', () => {
  const rows = db.list.filter(u => S.nb[u.id]).map(u => `<tr><td>${esc(u.name)}</td>${ELEMS.map(e => `<td>${knows(u.id, e) ? AFF[u.affinity[e]] : '?'}</td>`).join('')}</tr>`).join('');
  $('#sheet').innerHTML = `<h2>수사 수첩</h2><p>갈매미 60마리 × 원소 8개 = 480칸 가운데 ${nbCount()}칸을 적었다. 순찰이 끝나도 남는다.</p>
    <div class="table-wrap"><table><thead><tr><th>이름</th>${ELEMS.map(e => `<th>${KO[e]}</th>`).join('')}</tr></thead><tbody>${rows || '<tr><td colspan="9">아직 적은 것이 없다</td></tr>'}</tbody></table></div>
    <form method="dialog"><button class="close">닫기</button> <button class="close" value="wipe">수첩 지우기</button></form>`;
  $('#sheet').showModal();
});
$('#sheet').addEventListener('close', () => { if ($('#sheet').returnValue === 'wipe') { S.nb = {}; saveNb(); render(); } $('#sheet').returnValue = ''; });

async function boot() {
  const [u, s] = await Promise.all(['data/new-units.json', 'data/new-skills.json'].map(p => fetch(p).then(r => r.json())));
  db = R.makeDb(u, s);
  const hot = window.claude?.hot, kept = hot?.restore?.();
  S.nb = loadNb();
  if (kept?.run) { S.run = kept.run; S.nb = { ...S.nb, ...kept.nb }; if (S.run.battle) S.run.battle.team = S.run.team; render(); } else newRun();
  hot?.snapshot?.(() => ({ run: S.run, nb: S.nb }));
  hot?.ready?.();
}
boot().catch(e => { $('#view').innerHTML = `<p class="loading">불러오지 못했습니다: ${esc(e.message)}</p>`; });
