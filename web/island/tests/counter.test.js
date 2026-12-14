// 🛒🏦 시장·은행 창구(world/counter.js): 거래는 건물 안 카운터에서 · 은행원(바리스타처럼 은행 앱에서 정함) · 줄 · 일꾼 없으면 스스로 · 품삯 · 돈의 합 · 저장. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as CT from "../src/world/counter.js";
import { newsFor } from "../src/world/news.js";
import { PeekLog } from "../src/world/peekLog.js";
import { peekRole } from "../src/render/peekLife.js";
import { bankCardOf } from "../src/ui/bldView.js";
import { DUTY_PAY_SECS } from "../src/world/duty.js";

const spotFor = (w, d) => {
  const c = w.center, v = w.bank.vault; w.bank.vault = 1e9;
  try { for (let r = 4; r < 60; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + 6 + Math.sin(a) * r); if (w.check(d, x, z, 0).ok) return [x, z]; } return null; }
  finally { w.bank.vault = v; }
};
const place = (w, d) => { const s = spotFor(w, d); return w.placeBuilding(d, s[0], s[1], 0).building; };
function town(seed = 3) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; w.isNight = false;
  for (const n of ["목수", "미니", "황금", "꽃"]) w.addUnitByName(n);
  w.bank.vault = 1e6; w.rank = 3; for (const d of ["market", "clinic", "cafe"]) assert.ok(place(w, d), d); w.instantBuild = false; w.bank.vault = 2000;
  for (const u of w.units) { u.full = 90; u.needs.energy = 90; u.coins = 30; u.saveDue = 0; }
  return w;
}
const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0);
const feed = w => { for (const u of w.units) { u.full = 90; u.needs.energy = Math.max(u.needs.energy, 80); } };

test("은행원 정하기: 은행만 · 한 마리 한 역할(바리스타·당번 의사와 겸하지 않음) · 비우기 · 소식", () => {
  const w = town(), bk = w.bankB(), u = w.units.find(o => o.name === "목수");
  const cafe = [...w.buildings.values()].find(b => b.defId === "cafe"), cl = [...w.buildings.values()].find(b => b.defId === "clinic");
  assert.equal(w.setBanker(cafe.id, u.unitId).ok, false, "은행이 아니면 안 됨"); assert.equal(w.setBanker(bk.id, "nobody").ok, false);
  assert.ok(w.setBarista(cafe.id, u.unitId).ok); assert.ok(w.setBanker(bk.id, u.unitId).ok);
  assert.equal(bk.banker, u.unitId); assert.equal(cafe.barista, null, "바리스타는 풀림"); assert.equal(w.dutyBank(u), bk);
  assert.match(w.newsLog.at(-1).text, /^목수가 .+ 은행원 당번을 맡았어요$/);
  assert.ok(w.setDoctor(cl.id, u.unitId).ok); assert.equal(bk.banker, null, "의사가 되면 은행원은 풀림");
  assert.ok(w.setBanker(bk.id, u.unitId).ok); assert.equal(cl.doctor, null, "은행원이 되면 의사는 풀림");
  assert.ok(w.setBarista(cafe.id, u.unitId).ok); assert.equal(bk.banker, null, "바리스타가 되면 은행원은 풀림");
  assert.ok(w.setBanker(bk.id, u.unitId).ok); assert.ok(w.setBanker(bk.id, null).ok); assert.equal(bk.banker, null);
  assert.match(newsFor("banker", { b: bk, u: null, was: "목수" }, w).text, /^목수의 .+ 당번이 끝났어요$/);
  // 은행 건물 카드 고르기 칸(은행 앱에서 옮김): 가운뎃점·괄호 없는 글
  const html = bankCardOf(bk, w).parts[0]; assert.match(html, /data-act="banker" data-id=""/); assert.ok(w.units.every(o => html.includes(`data-id="${o.unitId}"`)));
  assert.doesNotMatch(html.replace(/<[^>]+>/g, ""), /[·()]/);
  assert.doesNotMatch(bankCardOf(bk, w).parts.join(""), /은행 창구에|사 줘요|같이 못 맡아요|1\.25배|새 일을 찾아요|row-v/, "은행 카드: 규칙 9줄과 머리 칸은 없앰(2026-12-08 화면 가림)");
});

test("저장: 은행원은 정했을 때만 저장 · 예전 저장은 그대로 열림 · 없는 갈매미면 비움", () => {
  const w = town(), bk = w.bankB(), u = w.units[1];
  const s0 = w.serialize(); assert.ok(s0.buildings.every(b => !("banker" in b)), "안 정하면 저장이 늘지 않음");
  w.setBanker(bk.id, u.unitId); const s1 = JSON.parse(JSON.stringify(w.serialize()));
  const sb = s1.buildings.find(b => b.banker); assert.equal(sb.banker, u.unitId); assert.equal(s1.buildings.filter(b => "banker" in b).length, 1);
  const w2 = World.fromJSON(s1, seededRandom(3)); assert.equal(w2.bankB().banker, u.unitId);
  const old = JSON.parse(JSON.stringify(s0)); const w3 = World.fromJSON(old, seededRandom(3)); assert.equal(w3.bankB().banker ?? null, null);
  const bad = JSON.parse(JSON.stringify(s1)); bad.buildings.find(b => b.banker).banker = "ghost"; assert.equal(World.fromJSON(bad, seededRandom(3)).bankB().banker ?? null, null);
  assert.ok(s1.buildings.every(b => !("room" in b) || !["market", "bank"].includes(b.defId)), "공공 건물에 F.room 안 씀");
});

/** 예금 몫을 정해 둔 손님 둘이 은행 창구에 오게 함 */
function bankRun(w, { banker = null, secs = 400 } = {}) {
  const bk = w.bankB(), cs = w.units.filter(o => o.name === "미니" || o.name === "꽃");
  if (banker) { w.setBanker(bk.id, banker.unitId); banker.state = "Idle"; banker.timer = 0.3; }
  for (const c of cs) { c.coins = 30; c.saved = 0; c.saveDue = 10; c.state = "Idle"; c.timer = 0; c.committed = false; }
  const ev = { queue: [], serve: [], save: [], bankerIn: [], wage: [] }, inside = new Set(); let maxQ = 0;
  w.on("dealQueue", e => ev.queue.push(e)); w.on("dealServe", e => ev.serve.push(e)); w.on("bankSave", e => ev.save.push(e));
  w.on("bankerIn", e => ev.bankerIn.push(e)); w.on("wage", e => banker && e.u === banker && ev.wage.push(e));
  for (let t = 0; t < secs && ev.save.length < cs.length; t += 0.1) {
    feed(w); w.update(0.1);
    for (const c of cs) if (c.insideBuildingId === bk.id && c.deal) inside.add(c.unitId);
    maxQ = Math.max(maxQ, CT.dealQueueOf(w.units, bk).length);
  }
  return { bk, cs, ev, inside, maxQ };
}

test("은행원이 있으면 예금 손님은 은행 안 창구 줄 → 은행원이 한 명씩 받음 · 품삯은 금고에서 · 돈의 합 그대로", () => {
  const w = town(5), bar = w.units.find(o => o.name === "목수"); w.bank.mon = null;
  const m0 = M(w), r = bankRun(w, { banker: bar });
  assert.equal(r.ev.save.length, 2, "둘 다 맡김"); assert.ok(r.ev.save.every(e => e.n === 10 && e.b === r.bk), "은행 안에서 맡김");
  assert.equal(r.inside.size, 2, "둘 다 안으로 들어와 줄에 섬"); { const mine = r.ev.queue.filter(e => r.cs.includes(e.u)); assert.equal(mine.length, 2); assert.ok(mine.every(e => e.kind === "save" && e.b === r.bk)); }
  assert.ok(r.ev.bankerIn.length >= 1, "은행원이 들어옴");
  { const bs = r.ev.serve.filter(e => e.b === r.bk && r.cs.includes(e.to)); assert.equal(bs.length, 2, "은행원이 둘 다 받음"); assert.ok(r.ev.serve.filter(e => e.b === r.bk).every(e => e.u === bar)); }
  assert.ok(r.cs.every(c => c.saved === 10 && c.coins === 20)); assert.equal(M(w), m0, "돈은 옮겨 갈 뿐");
  // 은행원 품삯: 받은 손님 수가 아니라 창구 뒤에 있는 시간으로(금고 → 은행원, wage 알림의 b = 은행, duty.js)
  const c3 = w.units.find(o => o.name === "황금"); c3.saveDue = 5; c3.state = "Idle"; c3.timer = 0; c3.committed = false;
  let wage = 0; w.on("wage", e => e.u === bar && e.b === r.bk && wage++);
  for (let t = 0; t < 300 && c3.saveDue; t += 0.1) { feed(w); w.update(0.1); }
  assert.equal(c3.saveDue, 0); assert.equal(M(w), m0, "품삯도 금고에서 옮겨 갈 뿐");
  for (let t = 0; t < DUTY_PAY_SECS + 10; t += 0.1) { feed(w); w.update(0.1); }                  // 창구 뒤에 품삯 한 번(duty.js DUTY_PAY_SECS)만큼 더 있음(이 동안 시장 거래 돈은 따로라 합은 위에서만 봄)
  const all = r.ev.wage.filter(e => e.b === r.bk).length;
  assert.ok(all >= 1, "품삯을 받음"); assert.equal(r.ev.wage.length, all, "은행원 품삯은 은행에서만");
});

test("은행원이 없으면 손님이 스스로 창구를 씀(그래도 안에서) · 은행원이 안 오면 기다리다 스스로 · 아무도 DEAL_MAX초 넘게 줄에 서지 않음", () => {
  const w = town(5); w.bank.mon = null; const m0 = M(w), r = bankRun(w);
  assert.equal(r.ev.save.length, 2); assert.equal(r.inside.size, 2, "은행원 없이도 안으로"); assert.equal(r.ev.serve.length, 0, "받는 이 없음"); assert.equal(M(w), m0);
  const w2 = town(5); w2.bank.mon = null; const bar = w2.units.find(o => o.name === "목수"); w2.setBanker(w2.bankB().id, bar.unitId);
  bar.state = "Held"; const cs = w2.units.filter(o => o.name === "미니"); let qAt = null, done = null;
  for (const c of cs) { c.saveDue = 8; c.state = "Idle"; c.timer = 0; }
  w2.on("bankSave", () => { done = w2.time; });
  for (let t = 0; t < 300 && done == null; t += 0.1) { feed(w2); bar.state = "Held"; w2.update(0.1); if (cs[0].deal && qAt == null) qAt = w2.time; }
  assert.ok(qAt != null && done != null); assert.ok(done - qAt >= CT.BANKER_WAIT_MAX - 0.3, "정해진 은행원을 잠깐 기다림"); assert.ok(done - qAt < CT.DEAL_MAX + 1);
});

test("frontTurn 규칙: 일꾼 있음·기다림·스스로·DEAL_MAX", () => {
  const f = { dealAt: 0 };
  assert.deepEqual(CT.frontTurn({ srv: null, waitFor: false, front: null, t: 0, at: 0, T: 0 }), { go: false, by: null });
  assert.equal(CT.frontTurn({ srv: { id: 1 }, waitFor: false, front: f, t: 1, at: 0, T: 0.1 }).go, false);
  assert.equal(CT.frontTurn({ srv: { id: 1 }, waitFor: false, front: f, t: 1, at: 0, T: 0 }).go, true);
  assert.equal(CT.frontTurn({ srv: null, waitFor: true, front: f, t: 5, at: 0, T: 0 }).go, false);
  assert.equal(CT.frontTurn({ srv: null, waitFor: true, front: f, t: CT.BANKER_WAIT_MAX, at: 0, T: 0 }).go, true);
  assert.equal(CT.frontTurn({ srv: null, waitFor: false, front: f, t: 1, at: 0, T: 0 }).go, false);
  assert.equal(CT.frontTurn({ srv: null, waitFor: false, front: f, t: CT.COUNTER_SECS, at: 0, T: 0 }).go, true);
  assert.equal(CT.frontTurn({ srv: { id: 1 }, waitFor: false, front: f, t: CT.DEAL_MAX, at: 0, T: 9 }).go, true);
  assert.equal(CT.dealLook({ kind: "save", n: -4 }).label, "예금 찾으러 줄 서는 중");
});

test("은행이 사라지면 줄 선 손님은 멈추지 않고 나옴(돈 그대로)", () => {
  const w = town(5); w.bank.mon = null; const bk = w.bankB(), c = w.units.find(o => o.name === "미니"), m0 = M(w);
  w.setBanker(bk.id, w.units.find(o => o.name === "목수").unitId); w.units.find(o => o.name === "목수").state = "Held";
  c.saveDue = 8; c.state = "Idle"; c.timer = 0;
  for (let t = 0; t < 300 && !c.deal; t += 0.1) { feed(w); w.units.find(o => o.name === "목수").state = "Held"; w.update(0.1); }
  assert.ok(c.deal, "줄에 섬"); w.buildings.delete(bk.id);
  for (let t = 0; t < 10; t += 0.1) { feed(w); w.update(0.1); }
  assert.equal(c.deal ?? null, null); assert.equal(c.insideBuildingId ?? null, null); assert.equal(M(w), m0);
});

test("들여다보기: 은행 안 줄 손님은 queue 역할(거래 아이콘) · 은행원은 staff · 이벤트가 로그에 남음", () => {
  const w = town(5); w.bank.mon = null; const bar = w.units.find(o => o.name === "목수"), log = new PeekLog(), seen = [];
  log.attach(w); const note = log.note.bind(log); log.note = (...a) => { const r = note(...a); if (r && r.b === w.bankB().id) seen.push(r.ev); return r; };
  const r = bankRun(w, { banker: bar }); const bk = r.bk;
  const lines = seen; assert.ok(lines.includes("dealQueue") && lines.includes("dealServe") && lines.includes("bankSave"), lines.join(","));
  const q = { ...r.cs[0], insideBuildingId: bk.id, deal: { kind: "save", n: 3 } };
  const role = peekRole(q, { kind: "bank", bar }); assert.equal(role.role, "queue"); assert.equal(role.icon, "🪙");
  const s = { ...bar, insideBuildingId: bk.id, insideAct: "banker" }; assert.equal(peekRole(s, { kind: "bank", bar: s }).role, "staff");
});

test("은행원이 올 수 없으면(자기도 손님으로 줄에 섬·자는 중·아픔) 손님은 기다리지 않고 스스로 창구를 씀", () => {
  assert.equal(CT.bankerMayCome(null), false);
  assert.equal(CT.bankerMayCome({ sick: null, deal: null, insideAct: null }), true);
  assert.equal(CT.bankerMayCome({ sick: { kind: "cold" } }), false, "아픔");
  assert.equal(CT.bankerMayCome({ deal: { kind: "save" } }), false, "자기도 줄에 섬");
  assert.equal(CT.bankerMayCome({ insideAct: "sleep" }), false, "자는 중");
  // 은행원 자신이 예금하러 와서 맨 앞이면 자기를 BANKER_WAIT_MAX초 기다리지 않음
  const w = town(5); w.bank.mon = null; const bar = w.units.find(o => o.name === "목수"), bk = w.bankB(), m0 = M(w);
  w.setBanker(bk.id, bar.unitId); bar.coins = 30; bar.saved = 0; bar.saveDue = 6; bar.state = "Idle"; bar.timer = 0; bar.committed = false;
  let qAt = null, done = null; w.on("bankSave", e => { if (e.u === bar) done = w.time; });
  for (let t = 0; t < 300 && done == null; t += 0.1) { feed(w); w.update(0.1); if (bar.deal && qAt == null) qAt = w.time; }
  assert.ok(qAt != null && done != null, "은행원도 손님으로 맡김");
  assert.ok(done - qAt < 2 * CT.COUNTER_SECS + 1, `자기를 기다리지 않음 ${(done - qAt).toFixed(1)}초`); assert.equal(M(w), m0);   // 당번(duty.js)은 예금 심부름을 먼저 해서 같은 날 예금하러 온 손님 하나가 앞에 설 수 있음(그 손님도 스스로 COUNTER_SECS)
});
