// 🙋 옆에서 거들기 3단계(world/shift.js 아래 블록 · World shiftTask/stepShiftTask · ui/shiftPanelTask.js): 🏦 은행 「동전 세기」 · 📮 우체국 「편지 나누기」.
//  판정 · 점수 · 별 · 마구 누르기 별 1개 이하와 제대로 하면 별 3개 · 보상과 하루 상한(앞 단계와 합산) · 정 · 은행원 있음/없음 · 돈의 합 보존 · 저장 · 글 관례 · 다음 한 가지 표. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import * as SH from "../src/world/shift.js";
import { resultHtml, shiftGuide, shiftTitle } from "../src/ui/shiftPanel.js";
import { COIN_SAY, LETTER_SAY, STAMP_SAY, coinLine, letterLine, slotLabel, taskShell, TASK_PRESS, TASK_TAP } from "../src/ui/shiftPanelTask.js";
import { helpBtn, bankCardOf, postCardOf, islandHelpBtn } from "../src/ui/bldView.js";
import { SHIFT_SPOTS, nextOne } from "../src/world/nextGoal.js";
import { PeekLog, peekLine } from "../src/world/peekLog.js";

const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
/** 은행(처음부터 있음) · 우체국 · 주민이 사는 집 houses채 */
function town(seed = 5, houses = 3) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 2000; w.bank.mon = null;
  for (const n of ["목수", "불씨", "물방울", "그림자"]) w.addUnitByName(n);
  const [u, v, a, c, d] = w.units, bank = w.bankB(), post = placeNear(w, "post", u.x + 8, u.z - 8);
  for (const b of [...w.buildings.values()]) if (BUILDINGS[b.defId].house) { b.owner = null; b.mates = []; }
  const hs = []; for (let i = 0; i < houses; i++) { const h = placeNear(w, "house", u.x - 10 + i * 6, u.z + 10); h.owner = w.units[i + 1].unitId; hs.push(h); }
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  w.daily = { key: "2026-12-07", reqs: [], stamped: false };
  return { w, u, v, a, c, d, bank, post, hs };
}
function putIn(w, u, b, act) { u.state = "Inside"; u.insideBuildingId = b.id; u.insideAct = act; u.timer = 100; u.path = null; if (!b.occupants.includes(u.unitId)) b.occupants.push(u.unitId); }
function out(w, u, b) { u.state = "Idle"; u.insideBuildingId = null; u.insideAct = null; b.occupants = b.occupants.filter(id => id !== u.unitId); }
/** 일감이 뜰 때까지 */
function waitTask(w) { for (let i = 0; i < 60 && !w.shift.task; i++) w.stepShift(0.05); assert.ok(w.shift.task, "일감이 뜸"); return w.shift.task; }
/** 큰 동전부터 딱 맞게(가장 적은 톡) */
function countRight(w) { const o = w.shift.task; let r; for (const c of SH.COINS) while (o.sum + c <= o.target && w.shift.task === o) r = w.shiftAct("coin", c); return r; }
/** 별 3개 은행 판(바로 딱 맞게 COIN_GOAL번) → 시간 끝 */
function perfectBank(w, bank, keep = []) {
  assert.ok(w.shiftStart(bank));
  for (let i = 0; i < SH.COIN_GOAL; i++) { waitTask(w); assert.equal(countRight(w).judge, "good"); for (const u of keep) { u.timer = 100; u.full = 90; } }
  w.shift.t = w.shift.secs; w.stepShift(0.01); return w.shiftResult;
}
/** 별 3개 우체국 판(맞는 칸 POST_GOAL번) → 시간 끝 */
function perfectPost(w, post) {
  assert.ok(w.shiftStart(post));
  for (let i = 0; i < SH.POST_GOAL; i++) { const o = waitTask(w); assert.equal(w.shiftAct("slot", o.slot).judge, "good"); }
  w.shift.t = w.shift.secs; w.stepShift(0.01); return w.shiftResult;
}
const keep = u => { u.timer = 100; u.full = 90; };

test("순수 규칙: 판 종류 · 금액은 6~29이고 5의 배수가 아님 · 가장 적은 톡 · 동전 판정 · 편지 칸 · 편지 · 점수와 별", () => {
  assert.equal(SH.shiftKindOf("bank"), "bank"); assert.equal(SH.shiftKindOf("post"), "post"); assert.equal(SH.shiftKindOf("library"), "library"); assert.equal(SH.shiftKindOf("museum"), null);   // 3단계 가(도서관·공연장)와 합친 뒤: 판이 없는 건물만 null
  for (const k of ["bank", "post"]) { const s = SH.shiftSecs(k); assert.ok(s >= 30 && s <= 90); assert.equal(SH.newRun(k, 1).secs, s); }
  assert.equal(SH.SHIFT_KINDS.post.island, true, "우체국은 들여다보기 방이 없어 섬에서"); assert.ok(!SH.SHIFT_KINDS.bank.island);
  for (let n = 0; n < 200; n++) { const v = SH.coinTarget("u" + (n % 7), n); assert.ok(v >= 6 && v <= 29 && v % 5 !== 0, `${v}`); assert.ok(v - SH.coinBest(v) >= 4, "1만 누르면 늘 가장 적은 톡보다 4번 넘게 많음"); }
  assert.equal(SH.coinTarget("a", 3), SH.coinTarget("a", 3));
  assert.deepEqual([6, 9, 17, 29].map(SH.coinBest), [2, 5, 4, 7]);
  assert.equal(SH.judgeCoins(4, 17, 2), "good"); assert.equal(SH.judgeCoins(5, 17, 2), "good", "한 번 더 눌러도 good"); assert.equal(SH.judgeCoins(6, 17, 2), "ok"); assert.equal(SH.judgeCoins(4, 17, SH.COIN_GOOD + 1), "ok");
  const H = (id, n) => ({ id, icon: "🏠", names: Array.from({ length: n }, (_, i) => `${id}${i}`), ids: Array.from({ length: n }, (_, i) => `${id}u${i}`) });
  assert.deepEqual(SH.postSlots([H("a", 1)], "d"), [], "집이 하나면 칸을 못 나눔");
  assert.deepEqual(SH.postSlots([H("a", 1), H("b", 0)], "d"), [], "주민이 없는 집은 안 셈");
  const two = SH.postSlots([H("a", 1), H("b", 2)], "d"); assert.equal(two.length, 3); assert.equal(two[2].key, SH.POST_AWAY);
  const five = SH.postSlots(["a", "b", "c", "d", "e"].map(k => H(k, 1)), "d1"); assert.equal(five.length, 3); assert.ok(five.every(s => s.key !== SH.POST_AWAY));
  assert.deepEqual(SH.postSlots(["a", "b", "c", "d", "e"].map(k => H(k, 1)), "d1"), five, "같은 날이면 같은 칸");
  const L = SH.letterOf(two, "s", 4); assert.deepEqual(L, SH.letterOf(two, "s", 4)); assert.equal(two[L.slot].ids.length ? two[L.slot].ids.includes(L.to) : L.to === null, true);
  assert.equal(SH.judgeLetter(1, 1, 2), "good"); assert.equal(SH.judgeLetter(1, 1, SH.LETTER_GOOD + 1), "ok"); assert.equal(SH.judgeLetter(1, 2, 1), "wrong");
  const r = SH.newRun("bank", 1); r.guests = { a: { good: 8 } }; r.good = SH.COIN_GOAL; assert.equal(SH.scoreRun(r).stars, 3);
  r.miss = 2; assert.equal(SH.scoreRun(r).stars, 2, "넘친 톡이 많으면 별이 줆");
  const k = SH.newRun("bank", 1); k.guests = { a: { good: 0 } }; k.ok = 30; assert.equal(SH.scoreRun(k).stars, 1, "느린 ok만이면 별 1개");
  const p = SH.newRun("bank", 1); p.good = 20; assert.equal(SH.scoreRun(p).stars, SH.PREP_STARS, "손님이 없으면 동전 묶음 별 1개까지");
  const q = SH.newRun("post", 1); q.slots = []; q.prep = 99; assert.equal(SH.scoreRun(q).stars, SH.PREP_STARS, "칸이 없으면 우표 별 1개까지");
});

test("은행 판: 손님 머리 위 금액 · 모자라면 더 · 넘치면 처음부터 다시와 잠김 · 딱 맞으면 good · 늦으면 넘김 · 나간 손님 동전도 끝까지 · 손님이 없으면 동전 묶음", () => {
  const { w, u, bank } = town(3); putIn(w, u, bank, "deal"); u.deal = { kind: "save", n: 3 };
  assert.ok(w.canShift(bank)); w.shiftStart(bank);
  const o = waitTask(w); assert.equal(o.id, u.unitId); assert.equal(u.emoteText, `🪙 ${o.target}`, "머리 위 금액");
  assert.equal(w.shiftAct("coin", 7), null, "없는 동전"); assert.equal(w.shiftAct("cup", "tea"), null);
  assert.equal(w.shiftAct("coin", 1).judge, "add"); assert.equal(o.sum, 1);
  for (let i = 0; i < 3; i++) w.shiftAct("coin", 10); assert.equal(o.sum, 0, "넘쳐서 처음부터"); assert.equal(w.shift.miss, 1);
  assert.equal(w.shiftAct("coin", 1).judge, "lock", "잠김"); assert.equal(w.shift.miss, 1);
  w.stepShift(SH.TASK_LOCK + 0.01); assert.equal(countRight(w).judge, "good"); assert.equal(w.shift.task, null); assert.equal(w.shift.guests[u.unitId].good, 1);
  const o2 = waitTask(w); w.shift.t = o2.t0 + SH.COIN_SECS; w.stepShift(0.01); assert.equal(w.shift.late, 1); assert.equal(w.shift.task, null);
  const o3 = waitTask(w); out(w, u, bank); w.stepShift(0.05); assert.equal(w.shift.task, o3, "나간 손님 동전도 끝까지 셈"); assert.equal(countRight(w).judge, "good");
  const o4 = waitTask(w); assert.equal(o4.id, null, "손님이 없으면 동전 묶음"); countRight(w);
  w.shift.t = 40; const r = w.shiftEnd("stop"); assert.equal(r.tasks, 3); assert.equal(r.guests, 1);
  const { w: w2, bank: b2 } = town(4); w2.shiftStart(b2); for (let i = 0; i < 12; i++) { waitTask(w2); countRight(w2); } w2.shift.t = 40; assert.equal(w2.shiftEnd("stop").stars, 1, "손님 없는 판은 별 1개까지");
});

test("우체국 판: 오늘의 집 칸 셋은 실제 주민 집 · 편지는 실제 주민 앞 · 틀리면 다시와 잠김 · 맞으면 받는 갈매미 머리 위 💌 · 늦으면 넘김 · 집이 모자라면 우표 붙이기", () => {
  const { w, post, hs } = town(5); w.shiftStart(post); assert.equal(w.shiftAct("prep"), null, "칸이 있으면 우표 안 됨");
  const o = waitTask(w), slots = w.shift.slots; assert.equal(slots.length, 3);
  for (const s of slots) { const h = hs.find(x => x.id === s.key); assert.ok(h, "실제 집"); assert.deepEqual(s.ids, [h.owner]); assert.deepEqual(s.names, [w.units.find(x => x.unitId === h.owner).name]); }
  assert.ok(slots[o.slot].ids.includes(o.id)); assert.equal(o.name, w.units.find(x => x.unitId === o.id).name);
  const wrong = (o.slot + 1) % 3; assert.equal(w.shiftAct("slot", wrong).judge, "wrong"); assert.equal(w.shift.task, o); assert.equal(w.shiftAct("slot", o.slot).judge, "lock");
  w.stepShift(SH.TASK_LOCK + 0.01); assert.equal(w.shiftAct("slot", o.slot).judge, "good"); const to = w.units.find(x => x.unitId === o.id); assert.equal(to.emoteText, "💌 편지 왔다 ♪");
  const o2 = waitTask(w); w.shift.t = o2.t0 + SH.LETTER_SECS; w.stepShift(0.01); assert.equal(w.shift.late, 1);
  w.shift.t = 40; const r = w.shiftEnd("stop"); assert.equal(r.tasks, 1); assert.ok(r.guests >= 1);
  // 집이 둘이면 ⛵ 다른 섬 칸을 더함 · 하나면 우표 붙이기
  const t2 = town(6, 2); t2.w.shiftStart(t2.post); waitTask(t2.w); assert.equal(t2.w.shift.slots.at(-1).key, SH.POST_AWAY); t2.w.shiftEnd("leave");
  const t1 = town(7, 1); t1.w.shiftStart(t1.post); for (let i = 0; i < 20; i++) t1.w.stepShift(0.05); assert.equal(t1.w.shift.task, null); assert.deepEqual(t1.w.shift.slots, []);
  for (let i = 0; i < 10; i++) assert.equal(t1.w.shiftAct("prep"), true); t1.w.shift.t = 40; const r1 = t1.w.shiftEnd("stop"); assert.equal(r1.stars, 1); assert.equal(r1.guests, 0);
});

test("마구 누르기는 별 1개 이하: 은행 아무 동전 연타 · 1만 연타 · 셋 돌려 누르기 · 잠김 기다려 돌려 누르기 · 우체국 칸 돌려 누르기 · 제대로 하면 별 3개", () => {
  const bankRun = (seed, press, dt = 0.05) => { const { w, u, bank } = town(seed); putIn(w, u, bank, "deal"); w.shiftStart(bank); let i = 0; while (w.shift) { press(w, i++); keep(u); w.stepShift(dt); } return w.shiftResult.stars; };
  const rnd = seededRandom(9);
  assert.ok(bankRun(3, w => { if (w.shift.task) w.shiftAct("coin", SH.COINS[Math.floor(rnd() * 3)]); }) <= 1, "아무 동전 연타");
  assert.ok(bankRun(3, w => { if (w.shift.task) w.shiftAct("coin", 1); }, 1 / 60) <= 1, "1만 아주 빨리 연타");
  assert.ok(bankRun(3, w => { if (w.shift.task) w.shiftAct("coin", 1); }, 0.1) <= 1, "1만 연타");
  assert.ok(bankRun(3, (w, i) => { if (w.shift.task) w.shiftAct("coin", SH.COINS[i % 3]); }) <= 1, "셋 돌려 누르기");
  { let i = 0; assert.ok(bankRun(3, w => { if (w.shift.task && w.shift.t >= (w.shift.lock || 0)) w.shiftAct("coin", SH.COINS[i++ % 3]); }) <= 1, "잠김 기다려 돌려 누르기"); }
  assert.equal(bankRun(3, w => { const o = w.shift.task; if (o && w.shift.t - o.t0 > 0.5) countRight(w); }, 1 / 60), 3, "은행 제대로");
  const postRun = (press, dt = 0.05) => { const { w, post } = town(5); w.shiftStart(post); let i = 0; while (w.shift) { press(w, i++); w.stepShift(dt); } return w.shiftResult.stars; };
  assert.ok(postRun((w, i) => { if (w.shift.task) w.shiftAct("slot", i % 3); }) <= 1, "칸 돌려 누르기");
  { let i = 0; assert.ok(postRun(w => { if (w.shift.task && w.shift.t >= (w.shift.lock || 0)) w.shiftAct("slot", i++ % 3); }) <= 1, "잠김 기다려 칸 돌려 누르기"); }
  assert.ok(postRun(w => { if (w.shift.task) w.shiftAct("slot", Math.floor(rnd() * 3)); }) <= 1, "아무 칸 연타");
  assert.ok(postRun(w => { if (w.shift.task) w.shiftAct("slot", 0); }) <= 1, "한 칸만 연타");
  assert.equal(postRun(w => { const o = w.shift.task; if (o && w.shift.t - o.t0 > 0.6) w.shiftAct("slot", o.slot); }, 1 / 60), 3, "우체국 제대로");
});

test("보상: 별 3개 은행·우체국 8 · 앞 단계 판과 같은 장부로 하루 36까지 · 짧은 판 0 · 수고비는 금고로", () => {
  const { w, u, bank, post } = town(6); putIn(w, u, bank, "deal");
  const v0 = w.bank.vault, r1 = perfectBank(w, bank, [u]); assert.equal(r1.stars, 3); assert.equal(r1.coins, 8); assert.equal(r1.tasks, SH.COIN_GOAL); assert.equal(w.bank.vault, v0 + 8);
  const got = [8]; for (let i = 0; i < 4; i++) got.push(perfectPost(w, post).coins);
  assert.deepEqual(got, [8, 8, 8, 8, 4], "건물 모두 합쳐 하루 36"); assert.equal(w.shiftBook.coins, SH.SHIFT_DAY_CAP);
  assert.equal(perfectBank(w, bank, [u]).coins, 0); assert.match(resultHtml(w.shiftResult), /오늘 수고비는 다 받았어요/);
  w.daily.key = "2026-12-08"; w.shiftStart(post); w.shift.t = 5; const quick = w.shiftEnd("stop"); assert.equal(quick.coins, 0); assert.equal(quick.short, true);
});

test("정: 동전을 맞게 센 손님 · 편지를 맞게 받은 주민에게 한 판 0.5 · 갈매미마다 하루 1.5(앞 단계 판과 같은 몫) · 틀리기만 하면 없음", () => {
  const { w, u, bank, post } = town(8); putIn(w, u, bank, "deal"); u.bond = 0;
  const got = []; for (let i = 0; i < 4; i++) { const b0 = u.bond; perfectBank(w, bank, [u]); got.push(Math.round((u.bond - b0) * 100) / 100); }
  assert.deepEqual(got, [0.5, 0.5, 0.5, 0], "하루 1.5");
  const t = town(9); for (const o of t.w.units) o.bond = 0; const r = perfectPost(t.w, t.post);
  assert.ok(r.bonds.length >= 1 && r.bonds.every(b => b.amt === SH.SHIFT_BOND), "편지 받은 주민마다 0.5");
  for (const b of r.bonds) assert.ok(t.w.shift === null && t.w.units.find(x => x.name === b.name).bond >= SH.SHIFT_BOND);
  const z = town(10); z.w.shiftStart(z.post); for (let i = 0; i < 30; i++) { const o = z.w.shift.task || waitTask(z.w); z.w.shiftAct("slot", (o.slot + 1) % 3); z.w.stepShift(SH.TASK_LOCK + 0.01); }
  z.w.shift.t = 40; assert.deepEqual(z.w.shiftEnd("stop").bonds, [], "틀리기만 하면 정 없음");
});

test("은행원이 있어도 거들기: 은행원은 손님이 아님 · 창구 차례(누가 언제 받나)와 거래 수는 판이 있든 없든 같음", () => {
  const run = (withBanker, withShift) => {
    const { w, u, v, a, c, bank } = town(11); if (withBanker) { w.setBanker(bank.id, v.unitId); putIn(w, v, bank, "banker"); }
    const qs = [u, a, c]; qs.forEach((q, i) => { putIn(w, q, bank, "deal"); q.deal = { kind: "save", n: 3 }; q.dealAt = w.time + i * 0.01; });
    if (withShift) { assert.ok(w.canShift(bank)); w.shiftStart(bank); assert.deepEqual(w.shiftGuests().map(x => x.unitId).sort(), qs.map(x => x.unitId).sort(), "은행원은 손님이 아님"); }
    const turns = [];
    for (let i = 0; i < 200; i++) { w.time += 0.05; w.stepCounters(0.05); if (w.shift) { if (w.shift.task) countRight(w); w.stepShift(0.05); } for (const q of qs) if (q.dealGo && !turns.some(t => t.id === q.unitId)) turns.push({ id: q.unitId, by: q.dealGo.by, t: Math.round(w.time * 100) }); for (const q of qs) keep(q); }
    return { turns, deals: bank.deals || 0, coins: w.units.map(x => [x.coins || 0, x.saved || 0]), vault: w.bank.vault - (w.shiftBook.coins || 0) };
  };
  for (const banker of [true, false]) { const a = run(banker, true), b = run(banker, false); assert.equal(a.turns.length, 3); assert.deepEqual(a, b, `은행원 ${banker ? "있음" : "없음"}: 창구 차례 · 지갑 · 예금 · 금고(수고비 빼고) 같음`); }
});

test("돈의 합 보존: 은행 판을 하면서 마을을 돌려도 돈의 합 = 시작 + 찍은 돈(수고비도 찍은 돈으로 셈) · 손님 지갑과 예금은 판이 바꾸지 않음", () => {
  const { w, u, v, bank } = town(12); w.bank.mon = undefined; const W2 = World.create(7, seededRandom(12), { wild: true, firstGull: true }); w.bank.mon = W2.bank.mon;   // 중앙은행 켠 섬
  w.setBanker(bank.id, v.unitId);
  const M = () => w.bank.vault + w.units.reduce((s, o) => s + (o.coins || 0) + (o.saved || 0), 0) + [...w.buildings.values()].reduce((s, b) => s + (b.order?.left || 0), 0);
  const m0 = M(), p0 = w.bank.printed || 0, g0 = w.bank.guestIn || 0, c0 = w.bank.custom || 0, l0 = w.bank.leftOut || 0;
  putIn(w, u, bank, "deal"); w.shiftStart(bank); let n = 0;
  for (let i = 0; i < 1200; i++) { if (w.shift?.task) { countRight(w); n++; } w.update(0.05); if (!w.shift && i < 1100) w.shiftStart(bank); }
  assert.ok(n > 0 && w.shiftBook.coins > 0, "판을 해서 수고비를 받음");
  assert.equal(M() - m0, ((w.bank.printed || 0) - p0) + ((w.bank.guestIn || 0) - g0) - ((w.bank.custom || 0) - c0) - ((w.bank.leftOut || 0) - l0));
});

test("저장: 하루 장부만(판은 저장 안 함) — 은행·우체국 판 몫도 같은 장부", () => {
  const { w, post } = town(13); perfectPost(w, post); w.shiftStart(post);
  const j = JSON.parse(JSON.stringify(w.serialize())); assert.equal(j.shiftBook.coins, 8); assert.equal(j.shift, undefined);
  const w2 = World.fromJSON(j); assert.equal(w2.shift, null); assert.equal(w2.shiftBook.coins, 8); assert.ok(Object.keys(w2.shiftBook.bond).length >= 1);
});

test("글 관례와 입구: 판 이름 · 안내 · 대사 · 일감 줄 · 결과 카드에 가운뎃점·괄호 없음 · 은행 카드와 들여다보기에만 단추 · 우체국은 섬 단추 · 다음 한 가지 표", () => {
  const strip = h => h.replace(/<[^>]*>/g, " ");
  const texts = [shiftTitle("bank"), shiftTitle("post"), shiftGuide("bank", 0), shiftGuide("bank", 1), shiftGuide("post", 0), shiftGuide("post", 1),
    ...Object.values(COIN_SAY).filter(Boolean), ...Object.values(LETTER_SAY), STAMP_SAY, coinLine("보리", 17), coinLine("", 9), coinLine("", 0), letterLine("보리"), letterLine(null),
    slotLabel({ names: ["보리", "구름", "솔"] }), SH.TASK_ROW.bank(3), SH.TASK_ROW.post(4), strip(taskShell(SH.newRun("bank", 1))), strip(taskShell(SH.newRun("post", 1)))];
  for (const r of [{ kind: "bank", stars: 3, guests: 2, coins: 8, economy: true, tasks: 8, bonds: [{ name: "보리", amt: 0.5 }], say: SH.RESULT_SAY[3] },
    { kind: "post", stars: 1, guests: 0, coins: 4, economy: true, tasks: 0, bonds: [], say: SH.RESULT_SAY[1] }])
    for (const again of [true, false]) texts.push(strip(resultHtml(r, { canAgain: again })));
  for (const t of texts) { assert.ok(t.trim(), "빈 글"); assert.ok(!/[·()]/.test(t), t); }
  assert.match(resultHtml({ kind: "bank", stars: 2, guests: 1, coins: 6, economy: true, tasks: 5, bonds: [], say: "x" }), /동전 5번을 딱 맞게 셌어요/);
  assert.match(resultHtml({ kind: "post", stars: 2, guests: 1, coins: 6, economy: true, tasks: 7, bonds: [], say: "x" }), /편지 7통을 맞는 칸에 넣었어요/);
  assert.ok(TASK_TAP.every(a => TASK_PRESS[a]));
  const { w, v, bank, post } = town(14);
  assert.ok(bankCardOf(bank, w).parts.some(p => /data-act="help"/.test(p)), "은행 카드"); assert.match(helpBtn(bank, w), /내가 맡아 볼래요/);
  w.setBanker(bank.id, v.unitId); assert.ok(bankCardOf(bank, w).parts.some(p => /data-act="help"/.test(p)), "은행원이 있어도 단추");
  assert.ok(!/data-act="help"|내가 맡아/.test(readFileSync(new URL("../src/ui/bankApp.js", import.meta.url), "utf8")), "은행 앱에는 없음");
  assert.equal(helpBtn(post, w), "", "우체국은 들여다보기 방이 없음"); assert.ok(postCardOf(post, w).parts.some(p => /data-act="help"/.test(p)), "우체국 카드는 섬 단추");
  assert.equal(islandHelpBtn(bank, w), "", "은행은 섬 단추가 아님(들여다보기 단추)");
  // 다음 한 가지: 표에 한 줄씩 · 손님이 있으면 후보
  assert.ok(SHIFT_SPOTS.some(s => s.kind === "bank") && SHIFT_SPOTS.some(s => s.kind === "post"));
  for (const s of SHIFT_SPOTS) assert.ok(SH.SHIFT_KINDS[s.kind], s.kind);
  const t = town(15); const g = t.w.units[1]; putIn(t.w, g, t.bank, "deal"); t.w.wishes = []; t.w.sparkles = [];
  const n = nextOne(t.w, {}); assert.equal(n?.src, "shift"); assert.deepEqual(n.at, { b: t.bank.id }); assert.ok(!/[·()]/.test(n.text), n.text);
  out(t.w, g, t.bank); putIn(t.w, g, t.post, "warm"); const n2 = nextOne(t.w, {}); assert.equal(n2?.src, "shift"); assert.deepEqual(n2.at, { b: t.post.id }, "우체국은 섬 판이라 들여다보기 없이도 후보");
});

test("들여다보기: 은행 판의 금액과 맞게 센 일이 그 손님 말풍선 사건으로 쌓임(판이 없으면 안 남)", () => {
  const { w, u, bank } = town(3); const log = new PeekLog(); log.attach(w); putIn(w, u, bank, "deal");
  for (let i = 0; i < 40; i++) w.stepShift(0.05); assert.equal(log.of(bank.id).filter(e => e.ev.startsWith("shift")).length, 0);
  w.shiftStart(bank); const o = waitTask(w); const ev = log.of(bank.id).at(-1); assert.equal(ev.ev, "shiftTaskAsk"); assert.equal(ev.say, `🪙 ${o.target} 세어 주세요`);
  countRight(w); assert.equal(log.of(bank.id).at(-1).ev, "shiftTaskDone");
  for (const e of log.of(bank.id)) { const line = peekLine(e); assert.ok(line && !/[·()]/.test(line + e.say), line); }
});

test("검토 고침: 우체국 받는 이는 맞게 넣어야 손님 · 우체국 안 갈매미는 안 붙잡음 · 집이 있으면 우체국 안이 비어도 후보 · 판 동안 거들기 단추 숨김 · 끝나면 금액 말풍선 지움", () => {
  const t = town(7); const { w, post, bank, u } = t; w.wishes = []; w.sparkles = [];
  assert.ok(w.shiftStart(post)); const o = waitTask(w); const wrong = (o.slot + 1) % w.shift.slots.length;
  assert.equal(w.shiftAct("slot", wrong).judge, "wrong"); assert.equal(Object.keys(w.shift.guests).length, 0, "틀린 편지의 받는 이는 손님이 아님");
  w.shift.t = o.t0 + SH.LETTER_SECS; w.stepShift(0.01); assert.equal(Object.keys(w.shift.guests).length, 0, "놓친 편지의 받는 이도 손님이 아님");
  putIn(w, u, post, "warm"); assert.equal(w.shiftHolds(u), false, "섬 판은 우체국 안 갈매미를 붙잡지 않음");
  assert.equal(helpBtn(bank, w), "", "판 동안 은행 카드 단추 숨김"); assert.equal(islandHelpBtn(post, w), "");
  w.shift.t = 40; const r = w.shiftEnd("stop"); assert.equal(r.guests, 0); assert.ok(r.stars <= 1, "맞게 넣은 편지가 없으면 별 상한");
  out(w, u, post); w.shiftResult = null; const n = nextOne(w, {}); assert.equal(n?.src, "shift"); assert.deepEqual(n.at, { b: post.id }, "집이 있으면 우체국 안이 비어도 후보");
  putIn(w, u, bank, "deal"); assert.ok(w.shiftStart(bank)); const k = waitTask(w); assert.equal(u.emoteText, `🪙 ${k.target}`); assert.ok(u.emoteT > 0);
  w.shiftEnd("stop"); assert.ok(!(u.emoteT > 0), "그만두면 금액 말풍선이 사라짐");
});
