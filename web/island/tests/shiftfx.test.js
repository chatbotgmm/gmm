// ✨ 거들기 효과 층 순수 규칙(ui/shiftFxRules.js): 판정마다 효과 사건이 나오는지 · 콤보 · 별 · 흡족한 손님 · ♨️ 구간 · 결과 카드 차례 ·
//  움직임 줄이기 분기 · 풀 정리(메모리) · 효과 층이 판 값을 바꾸지 않음 · 새 미니게임이 emit 한 줄로 붙음 · 글 관례. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as SH from "../src/world/shift.js";
import * as HL from "../src/world/health.js";
import { ShiftFxWatch, ShiftFxBus, FxPool, sfxMode, sfxCount, popOf, comboTier, hurryOf, resultSteps, sfxSnap, sfxJudges, zoneOf, SFX_CAP, SFX_POP, RES_STAR0 } from "../src/ui/shiftFxRules.js";

const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 2000; w.bank.mon = null;
  const u = w.units[0], v = w.addUnitByName("목수"), cafe = placeNear(w, "cafe", u.x - 6, u.z - 6), bakery = placeNear(w, "bakery", u.x + 8, u.z + 8), cl = placeNear(w, "clinic", u.x + 8, u.z - 8), bath = placeNear(w, "bathhouse", u.x - 9, u.z + 9);
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  w.daily = { key: "2026-12-07", reqs: [], stamped: false };
  return { w, u, v, cafe, bakery, cl, bath };
}
function putIn(w, u, b, act) { u.state = "Inside"; u.insideBuildingId = b.id; u.insideAct = act; u.timer = 100; u.path = null; if (!b.occupants.includes(u.unitId)) b.occupants.push(u.unitId); }
/** 효과 통로를 듣는 기록기 */
function rec() { const bus = new ShiftFxBus(), ev = []; bus.on((type, d) => ev.push({ type, ...d })); return { bus, ev, watch: new ShiftFxWatch(bus), of: t => ev.filter(e => e.type === t) }; }

test("판정마다 judge 사건: 🥐 노릇 good · 덜 익음 ok · 탐 miss · 일찍 early (셈 칸 차이로 저절로)", () => {
  const { w, u, bakery } = town(); putIn(w, u, bakery, "eat"); const R = rec();
  w.shiftStart(bakery); R.watch.step(w, 0); assert.equal(R.of("start").length, 1);
  const bake = f => { w.shift.ovenGap = 0; w.shift.oven = f; const r = w.shiftAct("bake"); R.watch.step(w, 0.016); return r.judge; };
  assert.equal(bake(0.85), "good"); assert.equal(bake(0.6), "ok"); assert.equal(bake(1.0), "burnt"); assert.equal(bake(0.1), "wait");
  assert.deepEqual(R.of("judge").map(e => e.grade), ["good", "ok", "miss", "early"]);
  assert.deepEqual(R.of("judge").map(e => e.src), ["bake", "bake", "burnt", "early"]);
  // 그냥 두어 탄 판(lost)도 miss 하나(두 번 세지 않음)
  w.shift.ovenGap = 0; w.shift.oven = SH.BAKE_LOST - 0.001; w.stepShift(0.1); R.watch.step(w, 0.1);
  assert.deepEqual(R.of("judge").slice(-1).map(e => [e.grade, e.src]), [["miss", "lost"]]);
  assert.equal(R.of("judge").length, 5);
});

test("🩺 숨결: good · ok · miss(누른 수 − 맞춘 수) · 같은 박자 다시 누름(wait)은 사건 없음 · 손님 id가 붙음", () => {
  const { w, u, cl } = town(); u.sick = { kind: "cold", left: 200, med: false }; putIn(w, u, cl, "rest"); const R = rec();
  w.shiftStart(cl); R.watch.step(w, 0);
  const max = HL.SICK.cold.left, per = SH.breathPeriod(u.sick.left, max), off = SH.breathOffset(u.unitId);
  const at = want => { for (let t = 0; t < per * 3; t += 0.01) { const s = SH.breathSize(t + 1, per, off), j = SH.judgeBeat(s); if (j === want) return t + 1; } throw new Error(want); };
  for (const g of ["good", "ok", "miss"]) { w.shift.t = at(g) + (g === "good" ? 0 : per); w.shift.guests[u.unitId] && (w.shift.guests[u.unitId].last = -9); const r = w.shiftAct("beat", u.unitId); assert.equal(r.judge, g); R.watch.step(w, 0.016); }
  const r2 = w.shiftAct("beat", u.unitId); assert.equal(r2.judge, "wait"); R.watch.step(w, 0.016);
  assert.deepEqual(R.of("judge").map(e => e.grade), ["good", "ok", "miss"]);
  assert.ok(R.of("judge").every(e => e.id === u.unitId && e.kind === "clinic"));
  assert.equal(R.of("happy").length, 1, "첫 좋아요 = 흡족한 손님(한 번만)"); assert.equal(R.of("happy")[0].id, u.unitId);
});

test("☕ 주문: 맞는 잔 good(주문 손님 id) · 틀린 잔 miss(src wrong) · 늦어 넘김 miss(src late) · 콤보는 good으로 오르고 miss에 끊김", () => {
  const { w, u, cafe } = town(); putIn(w, u, cafe, "rest"); const R = rec();
  w.shiftStart(cafe); R.watch.step(w, 0);
  const order = () => { for (let i = 0; i < 60 && !w.shift.order; i++) { w.stepShift(0.05); R.watch.step(w, 0.05); } return w.shift.order; };
  for (let i = 0; i < 3; i++) { const o = order(); w.shiftAct("cup", o.drink); R.watch.step(w, 0.016); }
  const o = order(), bad = SH.DRINK_IDS.find(d => d !== o.drink); w.shiftAct("cup", bad); R.watch.step(w, 0.016);
  w.shift.t = o.t0 + SH.ORDER_SECS + 0.01; w.stepShift(0.01); R.watch.step(w, 0.01);
  const js = R.of("judge"); assert.deepEqual(js.map(e => e.grade), ["good", "good", "good", "miss", "miss"]); assert.deepEqual(js.slice(3).map(e => e.src), ["wrong", "late"]);
  assert.ok(js.every(e => e.id === u.unitId));
  assert.deepEqual(R.of("combo").map(e => e.n), [2, 3]); assert.equal(R.watch.combo, 0); assert.equal(R.watch.best, 3);
});

test("♨️ 온도: 구간에 들어가면 zone in + good, 너무 뜨거우면 zone hot + miss, 판 처음 상태는 판정 아님 · 구간 안 BATH_HELPED초면 happy", () => {
  const { w, u, bath } = town(); putIn(w, u, bath, "soak"); const R = rec();
  w.shiftStart(bath); w.shift.water = 30; R.watch.step(w, 0);
  assert.deepEqual(R.of("zone").map(e => e.state), ["cold"]); assert.equal(R.of("judge").length, 0);
  const band = SH.bathBand("기본"); w.shift.water = (band[0] + band[1]) / 2; for (let i = 0; i < 40; i++) { w.stepShift(0.1); w.shift.water = (band[0] + band[1]) / 2; R.watch.step(w, 0.1); }
  w.shift.water = SH.BATH_MAX; R.watch.step(w, 0.016);
  assert.deepEqual(R.of("zone").map(e => e.state), ["cold", "in", "hot"]); assert.deepEqual(R.of("judge").map(e => [e.grade, e.src]), [["good", "zone"], ["miss", "hot"]]);
  assert.equal(R.of("happy").length, 1); assert.ok(R.of("combo").length >= 1, "모두 구간 안에 머물면 콤보가 오름");
});

test("별 사건: 점수로 센 별이 오를 때마다 하나씩 · 결과 카드가 뜨면 end 하나(이미 있던 결과는 다시 안 띄움)", () => {
  const { w, u, bakery } = town(); putIn(w, u, bakery, "eat"); const R = rec();
  w.shiftStart(bakery); R.watch.step(w, 0);
  for (let i = 0; i < SH.BAKE_GOAL; i++) { w.shift.ovenGap = 0; w.shift.oven = 0.85; w.shiftAct("bake"); R.watch.step(w, 0.016); }
  assert.deepEqual(R.of("star").map(e => e.n), [1, 2, 3]);
  w.shift.t = w.shift.secs; w.stepShift(0.01); R.watch.step(w, 0.01); R.watch.step(w, 0.01);
  assert.equal(R.of("end").length, 1); assert.equal(R.of("end")[0].res.stars, 3);
  const R2 = rec(); R2.watch.step(w, 0); assert.equal(R2.of("end").length, 0, "새로 붙은 지켜보기는 옛 결과를 다시 내지 않음");
});

test("효과 층은 판 값을 바꾸지 않음(읽기만): 지켜본 판과 안 지켜본 판의 결과가 같음", () => {
  const play = watch => { const { w, u, cafe } = town(9); putIn(w, u, cafe, "rest"); const R = rec(); w.shiftStart(cafe);
    for (let i = 0; i < 400; i++) { w.stepShift(0.05); if (w.shift?.order && i % 3 === 0) w.shiftAct("cup", w.shift.order.drink); if (watch) R.watch.step(w, 0.05); if (!w.shift) break; }
    if (w.shift) w.shiftEnd("stop"); const r = w.shiftResult; return JSON.stringify({ stars: r.stars, score: r.score, coins: r.coins, vault: w.bank.vault, made: r.made }); };
  assert.equal(play(true), play(false));
});

test("새 미니게임: 셈 칸(good·ok·miss)만 늘려도 judge가 나옴 · 셈 칸으로 안 되는 일은 emit 한 줄", () => {
  const R = rec(), world = { shift: { kind: "library", bId: 1, t: 0, secs: 50, guests: {}, good: 0, ok: 0, miss: 0 }, shiftResult: null, shiftGuests: () => [] };
  R.watch.step(world, 0); world.shift.good++; world.shift.guests.g1 = { good: 1 }; R.watch.step(world, 0.1); world.shift.miss++; R.watch.step(world, 0.1);
  assert.deepEqual(R.of("judge").map(e => [e.kind, e.grade, e.id]), [["library", "good", "g1"], ["library", "miss", null]]);
  R.bus.emit("judge", { kind: "library", grade: "ok", src: "page" }); assert.equal(R.of("judge").length, 3);
  assert.deepEqual(popOf("library", "good"), SFX_POP.good, "그림 표에 없는 판은 공통 그림");
});

test("효과 통로: 받는 쪽 하나가 터져도 다른 받는 쪽과 판은 계속", () => {
  const bus = new ShiftFxBus(); let got = 0; const warn = console.warn; console.warn = () => {};
  try { bus.on(() => { throw new Error("x"); }); bus.on(() => got++); bus.emit("judge", {}); } finally { console.warn = warn; }
  assert.equal(got, 1); const off = bus.on(() => got++); off(); bus.emit("judge", {}); assert.equal(got, 2);
});

test("움직임 줄이기 분기: 기기 설정 · 설정 「움직임 줄이기」 · 효과 끄기 → calm(입자 0 · 결과 차례 모두 0ms), 「움직임 그대로」는 기기 설정보다 앞섬", () => {
  assert.deepEqual(sfxMode({}, false), { on: true, calm: false });
  assert.deepEqual(sfxMode({}, true), { on: true, calm: true });
  assert.deepEqual(sfxMode({ motion: "full" }, true), { on: true, calm: false });
  assert.deepEqual(sfxMode({ motion: "reduce" }, false), { on: true, calm: true });
  assert.deepEqual(sfxMode({ juice: "off" }, false), { on: false, calm: true });
  assert.equal(sfxCount(9, { on: true, calm: true }), 0); assert.equal(sfxCount(9, { on: false, calm: true }), 0);
  assert.equal(sfxCount(9, { on: true, calm: false }), 9); assert.equal(sfxCount(99, { on: true, calm: false }), SFX_CAP.dom, "상한");
  const res = { stars: 2, coins: 6, bonds: [{ name: "가", amt: 0.5 }, { name: "나", amt: 0 }] };
  const full = resultSteps(res), calm = resultSteps(res, { on: true, calm: true });
  assert.deepEqual(full.map(s => s.type), ["star", "star", "star", "coin", "heart"]); assert.deepEqual(full.map(s => s.on).slice(0, 3), [true, true, false]);
  assert.equal(full[0].at, RES_STAR0); assert.ok(full.every((s, i) => !i || s.at >= full[i - 1].at), "별 → 동전 → 하트 차례");
  assert.ok(calm.every(s => s.at === 0)); assert.equal(calm.length, full.length);
  assert.deepEqual(resultSteps({ stars: 0, coins: 0, bonds: [] }).map(s => s.type), ["star", "star", "star"]);
});

test("풀 정리(메모리): 상한을 넘게 넣어도 살아 있는 칸은 상한까지, 수명이 지나면 모두 돌려받음 · 지켜보기는 판이 바뀌면 비워짐", () => {
  const P = new FxPool(SFX_CAP.sprites); let got = 0; for (let i = 0; i < 100; i++) if (P.alloc(0.5 + (i % 5) * 0.1) >= 0) got++;
  assert.equal(got, SFX_CAP.sprites); assert.equal(P.alloc(1), -1, "가득 차면 새 것을 건너뜀(오래된 것을 끊지 않음)");
  for (let k = 0; k < 20; k++) P.step(0.1); assert.equal(P.alive, 0);
  const Q = new FxPool(3); Q.alloc(); Q.alloc(); Q.free(0); Q.free(0); assert.equal(Q.alive, 1); Q.clear(); assert.equal(Q.alive, 0);
  const { w, u, cafe, bakery } = town(); putIn(w, u, cafe, "rest"); const R = rec();
  w.shiftStart(cafe); R.watch.step(w, 0); R.watch.happy.add("x"); R.watch.combo = 5; w.shiftEnd("stop"); R.watch.step(w, 0);
  assert.equal(R.watch.run, null); assert.equal(R.watch.combo, 0); assert.equal(R.watch.happy.size, 0); assert.equal(R.watch.snap, null);
  putIn(w, u, bakery, "eat"); w.shiftStart(bakery); R.watch.step(w, 0); assert.equal(R.of("start").length, 2);
});

test("작은 규칙: 콤보 단계 · 시간 막대 맥박 · 구간 · 판정 그림", () => {
  assert.deepEqual([2, 3, 4, 6, 9, 30].map(comboTier), [0, 0, 1, 2, 3, 3]);
  assert.equal(hurryOf(0, 50), 0); assert.equal(hurryOf(40, 50), 0); assert.ok(hurryOf(45, 50) > 0 && hurryOf(49.5, 50) > hurryOf(45, 50)); assert.equal(hurryOf(1, 0), 0);
  assert.deepEqual([30, 42, 50].map(T => zoneOf(T, [40, 44])), ["cold", "in", "hot"]);
  assert.equal(popOf("cafe", "miss", "wrong").icon, "🤔"); assert.equal(popOf("bakery", "miss", "lost").icon, "💨"); assert.equal(popOf("clinic", "miss", "beat").icon, "💦");
  const a = sfxSnap({ good: 0, taps: 0, guests: {} }), b = sfxSnap({ good: 1, taps: 2, guests: { g: { good: 1, last: 3 } } });
  assert.deepEqual(sfxJudges("clinic", a, b).map(j => [j.grade, j.id]), [["miss", "g"], ["good", "g"]], "나쁜 것 먼저 · 좋은 것 나중(콤보가 좋은 것으로 끝남)");
});

test("글 관례: 판정 그림 글에 가운뎃점·괄호 없음 · 효과 모듈은 world를 고치지 않음(shiftAct·shiftEnd·emit 부르지 않음)", () => {
  for (const p of [...Object.values(SFX_POP), ...["clinic", "bath", "cafe", "bakery"].flatMap(k => ["good", "ok", "miss", "early", "wrong", "late", "burnt", "lost", "hot"].map(g => popOf(k, g, g)))]) assert.ok(!/[·()]/.test(p.text), p.text);
  for (const f of ["src/ui/shiftFxRules.js", "src/ui/shiftFx.js", "src/render/shiftFx3d.js"]) {
    const s = readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
    assert.ok(!/\.shiftAct\(|\.shiftEnd\(|\.shiftStart\(|world\.emit\(|w\.emit\(/.test(s), `${f}: 월드를 고치지 않음`);
  }
});

test("♨️ 구간을 빨리 넘나들어도 같은 손님 good은 BATH_GOOD_GAP초에 한 번(miss는 그대로) · 지나면 다시 good", async () => {
  const { BATH_GOOD_GAP } = await import("../src/ui/shiftFxRules.js");
  const { w, u, bath } = town(); putIn(w, u, bath, "soak"); const R = rec();
  w.shiftStart(bath); w.shift.water = 30; R.watch.step(w, 0);
  const band = SH.bathBand("기본"), mid = (band[0] + band[1]) / 2, go = (T, dt = 0.1) => { w.shift.water = T; R.watch.step(w, dt); };
  go(mid); go(SH.BATH_MAX); go(mid); go(SH.BATH_MAX); go(mid);          // 0.5초 안에 들어옴·뜨거움을 세 번
  assert.deepEqual(R.of("judge").map(e => e.grade), ["good", "miss", "miss"]);
  go(SH.BATH_MAX, BATH_GOOD_GAP); go(mid);
  assert.deepEqual(R.of("judge").map(e => e.grade), ["good", "miss", "miss", "miss", "good"]);
});

test("출처 이름 표 SFX_SRC: 표에 없는 새 판은 beat · miss, 표에 한 줄 더하면 그 이름", async () => {
  const { SFX_SRC } = await import("../src/ui/shiftFxRules.js");
  const a = sfxSnap({ good: 0, ok: 0, miss: 0 }), b = sfxSnap({ good: 1, ok: 1, miss: 1 });
  assert.deepEqual(sfxJudges("library", a, b).map(j => [j.grade, j.src]), [["miss", "miss"], ["ok", "beat"], ["good", "beat"]]);
  assert.deepEqual(sfxJudges("cafe", a, b).map(j => j.src), ["wrong", "cup", "cup"]);
  SFX_SRC.library = { good: "page", miss: "drop" };
  try { assert.deepEqual(sfxJudges("library", a, b).map(j => j.src), ["drop", "beat", "page"]); } finally { delete SFX_SRC.library; }
});
