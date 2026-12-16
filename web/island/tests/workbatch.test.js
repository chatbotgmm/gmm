// 일 몰아 하기(units/batch.js) 시험: 같은 일 이어 하기 · 멈추는 때 · 급한 일이 먼저 · 다 모으면 가져가기 · 게으르면 짧게 · 두 번 세지 않기 · 저장. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { _pokeApi, updateUnit } from "../src/units/unitBrain.js";
import * as BT from "../src/units/batch.js";
import * as J from "../src/world/jobs.js";
import * as M from "../src/units/mind.js";
import * as E from "../src/world/economy.js";
import { findPath } from "../src/world/pathfinding.js";
import { checkPlacement } from "../src/world/placement.js";
import { BUILDINGS } from "../src/data/catalog.js";

/** 넓은 섬 + 기본 갈매미 한 마리(직업만 바꿈). 병·추위 굴림이 끼지 않게 면역 */
function setup(job = "lumberjack", seed = 3) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false;
  const u = w.units[0]; u.job = job; u.immune = 1e9; u.full = 90; u.needs.energy = 100;
  return { w, u, rnd: seededRandom(5) };
}
/** 배·기력을 든든하게 두고 cond가 될 때까지(최대 secs초) 돌림. 매 프레임 각(fn) */
function run(w, u, secs, cond = () => false, fn = null, keep = true) {
  for (let t = 0; t < secs; t += 0.1) { if (keep) { u.full = 90; u.needs.energy = 100; } w.update(0.1); fn?.(); if (cond()) return true; }
  return false;
}
/** 활동이 바뀔 때마다 적음(null 빼고) */
function tracker(u) { const seq = []; let prev = null; return { seq, tick: () => { if (u.activity !== prev) { if (u.activity) seq.push(u.activity); prev = u.activity; } } }; }
/** 은행 문에서 걸어갈 수 있는 빈 자리에 바로 완공 */
function placeDone(w, d) {
  const c = w.center, bk = w.bankB().door;
  for (let r = 5; r < 60; r++) for (let k = 0; k < 64; k++) {
    const a = k / 64 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + Math.sin(a) * r), ck = checkPlacement(w.grid, BUILDINGS[d], x, z, 0, w.units);
    if (ck.ok && findPath(w.grid, bk.x, bk.z, ck.door.x, ck.door.z)) return w.placeBuilding(d, x, z, 0, null, 1e9).building;
  }
  return null;
}

test("몫 정하기: 일 수·모을 양 — 특기면 조금 더, 너무 부르면 한 번, 몰아 하는 일만", () => {
  const u = { job: "lumberjack", full: 80, inv: E.newBag() };
  assert.deepEqual(BT.goalOf(u, "chop"), { units: BT.BATCH_UNITS.chop + BT.SKILL_EXTRA, haul: BT.SKILL_HAUL, skill: true });
  assert.deepEqual(BT.goalOf(u, "mine"), { units: BT.BATCH_UNITS.mine, haul: BT.HAUL, skill: false });
  assert.equal(BT.HAUL, E.CARRY, "한 짐 = 시장에 팔러 가는 개수");
  u.full = J.OVERFULL + 5; assert.equal(BT.goalOf(u, "chop").units, BT.LAZY_UNITS, "게으르면 한 번만");
  assert.ok(BT.LAZY_UNITS < BT.BATCH_UNITS.chop);
  for (const k of ["rest", "wander", "forage", "eat", "build", "sell"]) { const v = { job: "lumberjack" }; assert.equal(BT.begin(v, k, null), null); assert.equal(v.batch, null, `${k}는 몰아 하지 않음`); }
  const c = { job: "builder", committed: "b1", inv: E.newBag() }; assert.equal(BT.begin(c, "chop", null), null, "공사 재료 모으기는 공사 계획이 이어 감");
});

test("상인은 몰아 하지 않음: 돕는 벌목·낚시는 예전처럼 한 번씩(가공·은행 심부름이 밀려 제 돈이 마르지 않게)", () => {
  const m = { job: "merchant", full: 80, inv: E.newBag() };
  for (const k of ["chop", "mine", "fish"]) { assert.equal(BT.begin(m, k, null), null); assert.equal(m.batch, null, `상인 ${k}`); }
  const { w, u, rnd } = setup("merchant");
  assert.equal(_pokeApi.startActivity(u, "chop", w, rnd), true, "벌목은 그대로 함");
  assert.equal(u.batch, null, "몫은 없음");
});

test("같은 일 이어 하기: 나무꾼은 한 그루 끝날 때마다 새로 뽑지 않고 가까운 나무로 — 몫(9개 = 3그루)을 채울 때까지", () => {
  const { w, u, rnd } = setup();
  let fell = 0; w.on("treeFell", e => { if (e.tree.claimed === u.unitId || u.focus === e.tree) fell++; });
  const tr = tracker(u);
  assert.equal(_pokeApi.startActivity(u, "chop", w, rnd), true);
  assert.equal(u.batch?.kind, "chop"); assert.equal(u.batch.units, 4); assert.equal(u.batch.goal, 9);
  const ends = []; let last = null;
  run(w, u, 200, () => ends.length >= 1, () => { tr.tick(); if (u.batch !== last) { if (last && last.n > 0 && !u.batch) ends.push(last); last = u.batch; } });
  assert.equal(ends.length, 1);
  assert.equal(ends[0].n, 3, "3그루"); assert.equal(ends[0].haul, 3 * J.woodYield(u), "나무 9개");
  assert.deepEqual(tr.seq.slice(0, 3), ["chop", "chop", "chop"], `사이에 다른 일 없음: ${tr.seq.join(",")}`);
  assert.equal(u.inv.wood >= 9, true);
});

test("숫자 말풍선(건설 모드)은 그루마다 그대로 「나무+N」", () => {
  const { w, u, rnd } = setup(); w.showNumbers = true;
  const said = new Set(); _pokeApi.startActivity(u, "chop", w, rnd);
  run(w, u, 120, () => (u.batch?.n || 0) >= 2, () => { if (u.emoteText) said.add(u.emoteText); });
  assert.ok(said.has(`나무+${J.woodYield(u)}`), [...said].join(" | "));
});

test("멈추는 때: 피곤하면(기력 M.TIRED 아래) 이어 하지 않고 쉼", () => {
  const { w, u, rnd } = setup();
  _pokeApi.startActivity(u, "chop", w, rnd);
  run(w, u, 120, () => u.batch?.n === 1 && u.state === "Idle");
  u.needs.energy = M.TIRED - 2;
  run(w, u, 3, () => u.state !== "Idle", null, false);
  assert.equal(u.batch, null); assert.notEqual(u.activity, "chop");
});

test("멈추는 때: 더 벨 나무가 없으면(다른 갈매미가 다 찜) 끝", () => {
  const { w, u, rnd } = setup();
  _pokeApi.startActivity(u, "chop", w, rnd);
  for (const t of w.trees) if (t !== u.focus) t.claimed = "someone";
  run(w, u, 120, () => u.batch?.n === 1 && u.state === "Idle");
  run(w, u, 3, () => u.state !== "Idle");
  assert.notEqual(u.batch?.kind, "chop"); assert.notEqual(u.activity, "chop");   // 나무꾼은 제 일이 막히면 돕는 일(채광)을 새로 몰아 할 수 있음
});

test("멈추는 때: 특기가 아닌 갈매미는 마을 창고 + 가방이 J.HELP_STOCK에 차면 더 이어 하지 않음(나무꾼은 상관없음)", () => {
  const mk = (job, stock) => ({ job, inv: { ...E.newBag(), wood: 2 }, needs: { energy: 100 }, batch: { kind: "chop", n: 1, units: 3, goal: 6, skill: J.jobOf({ job })?.skill === "chop", haul: 2, mark: 2, ready: true } , _w: { res: { wood: stock } } });
  const a = mk("builder", J.HELP_STOCK - 2); assert.equal(BT.step(a, a._w).why, "stock");
  const more = s => [s?.go, s?.kind];
  const b = mk("builder", J.HELP_STOCK - 3); assert.deepEqual(more(BT.step(b, b._w)), ["more", "chop"]);
  const c = mk("lumberjack", 999); assert.deepEqual(more(BT.step(c, c._w)), ["more", "chop"]);
});

test("급한 일이 먼저: 배고프면 먹으러, 아프면 쉬러 — 몰아 하던 일은 그만둠", () => {
  for (const urgent of ["hungry", "sick"]) {
    const { w, u, rnd } = setup();
    _pokeApi.startActivity(u, "chop", w, rnd);
    run(w, u, 120, () => u.batch?.n === 1 && u.state === "Idle");
    if (urgent === "hungry") u.full = J.HUNGRY - 10; else u.sick = { kind: "cold", left: 300, med: false };
    run(w, u, 3, () => u.state !== "Idle", () => { if (urgent === "hungry") u.full = Math.min(u.full, J.HUNGRY - 10); }, false);
    assert.notEqual(u.activity, "chop", urgent);
    assert.equal(u.batch, null, `${urgent}: 몰아 하던 일 그만`);
    if (urgent === "sick") assert.equal(u.goFor, "sick");
  }
});

test("급한 일이 끝나도 끊긴 몰아 하기를 엉뚱하게 이어 가지 않음(ready는 같은 일을 막 마쳤을 때만)", () => {
  const u = { job: "lumberjack", inv: E.newBag(), needs: { energy: 100 } };
  BT.begin(u, "chop", null); u.activity = "chop"; BT.unitDone(u);
  assert.equal(u.batch.ready, true);
  const s1 = BT.step(u, { res: {} }); assert.deepEqual([s1.go, s1.kind], ["more", "chop"]);
  assert.equal(u.batch, null, "떼어 냄: batchGo가 다시 붙이지 않으면(급한 일이 먼저) 그만");
  BT.begin(u, "chop", null); u.activity = "chop"; BT.unitDone(u); BT.step(u, { res: {} });
  assert.equal(BT.step(u, { res: {} }), null, "같은 일을 다시 마치지 않았으면 이어 가지 않음");
  BT.begin(u, "chop", null); u.activity = "eat"; BT.unitDone(u);
  assert.equal(u.batch.ready, false, "다른 일을 마침");
});

test("다 모으면 바로 가져감: 마지막 나무 다음에 바로 은행 창구로(시장 당번이 없으면 은행, 등짐을 지고), 팔고 나면 짐을 내려놓음", () => {
  const { w, u, rnd } = setup();
  assert.ok(placeDone(w, "market"), "시장");
  w.addUnitByName("황금"); const m = w.units.find(o => o.name === "황금"); m.coins = 200; m.immune = 1e9;
  const tr = tracker(u);
  _pokeApi.startActivity(u, "chop", w, rnd);
  let packMax = 0, carried = null;
  run(w, u, 300, () => u.state === "GoBank" && u.bankFor === "sell", () => { tr.tick(); m.full = 90; packMax = Math.max(packMax, BT.packOf(u)?.n || 0); });
  assert.deepEqual(tr.seq, ["chop", "chop", "chop", "sell"], tr.seq.join(","));
  carried = BT.packOf(u); assert.deepEqual(carried, { kind: "chop", n: 9 }, "가는 길에 등짐");
  assert.equal(packMax, 9, "베는 동안 등짐이 커짐");
  assert.equal(BT.packPieces(9), 5); assert.equal(BT.packPieces(3), 2); assert.equal(BT.packPieces(0), 0);
  const coins0 = u.coins || 0;
  let inBank = false;                                                           // 🏦 은행 안 창구에서 팔고 나옴(world/counter.js)
  run(w, u, 200, () => u.state !== "GoBank" && !u.insideBuildingId, () => { m.full = 90; if (u.insideBuildingId === w.bankB().id) inBank = true; });
  assert.ok(inBank, "은행 안 창구 줄에 섬"); assert.ok((u.coins || 0) > coins0, "팔아서 돈");
  assert.equal(u.carry, null); assert.equal(BT.packOf(u), null);
});

test("팔러 가던 길이 끊기면(도착 없이 멈춤) 등짐을 내려놓음: 다음에 밥 사러 시장에 갈 때 옛 짐이 보이지 않게", () => {
  const u = { job: "lumberjack", inv: { ...E.newBag(), wood: 9 }, needs: { energy: 100 }, state: "GoMarket", shop: { kind: "sell" }, carry: { kind: "chop", n: 9 } };
  assert.deepEqual(BT.packOf(u), { kind: "chop", n: 9 }, "가는 길에는 짐");
  u.state = "Idle"; BT.step(u, { res: {} });                                    // 길을 포기하고 서서 다음 일을 고름(chooseNext 맨 처음)
  u.state = "GoMarket"; u.shop = { kind: "food" };
  assert.equal(BT.packOf(u), null);
});

test("가져갈 곳(예전 규칙과 같은 조건): 원자재 한 짐은 시장, 농부·어부의 남는 음식은 저장고, 아니면 없음", () => {
  const w = { economy: true, granary: 0, granaryB: () => ({}), granaryCanBuy: () => true };
  const u = { job: "lumberjack", inv: { ...E.newBag(), wood: E.CARRY }, needs: { energy: 100 } };
  assert.equal(BT.homeFor(u, "chop", w), "sell");
  u.inv.wood = E.CARRY - 1; assert.equal(BT.homeFor(u, "chop", w), null, "한 짐이 안 되면 안 감");
  u.inv.wood = 9; u.needs.energy = M.TIRED - 1; assert.equal(BT.homeFor(u, "chop", w), null, "피곤하면 쉬고 나서");
  const f = { job: "fisher", inv: { ...E.newBag(), fish: E.FOOD_KEEP + 5 }, needs: { energy: 100 } };
  assert.equal(BT.homeFor(f, "fish", w), "stock");
  assert.equal(BT.homeFor(f, "fish", { ...w, granaryB: () => null }), null, "저장고가 없으면 없음");
  assert.equal(BT.homeFor({ ...f, job: "builder" }, "fish", w), null, "농부·어부만 저장고에 팖");
  assert.equal(BT.homeFor(u, "chop", { economy: false }), null, "경제 없는 섬");
});

test("게으르면(너무 부름) 한 그루만 하고 끝", () => {
  const { w, u, rnd } = setup();
  u.full = J.OVERFULL + 10; _pokeApi.startActivity(u, "chop", w, rnd);
  assert.equal(u.batch.units, BT.LAZY_UNITS);
  const tr = tracker(u); let n = 0;
  run(w, u, 120, () => n >= 1 && u.state !== "Idle", () => { tr.tick(); u.full = J.OVERFULL + 10; u.needs.energy = 100; if (u.batch?.n === 1) n = 1; }, false);
  assert.equal(u.batch?.kind === "chop" && u.batch.n >= 1, false, "이어 하지 않음");
});

test("두 번 세지 않음: 배움(tries)·성장(noteGrowth)은 그루마다 한 번씩만, 몰아 하기는 아무것도 더 주지 않음", () => {
  const { w, u, rnd } = setup();
  const tries0 = u.tries.chop, v0 = u.value.chop; let grow = 0, fell = 0;
  const ng = w.noteGrowth.bind(w); w.noteGrowth = (who, k, ...a) => { if (who === u && k === "big") grow++; return ng(who, k, ...a); };   // 벌목 성장(World.hitTree)
  w.on("treeFell", () => fell++);
  _pokeApi.startActivity(u, "chop", w, rnd);
  let ends = 0, last = null;                                                     // 첫 몫이 끝날 때까지(다음 몫이 같은 프레임에 새로 시작될 수 있어 몫 객체가 바뀌는 것으로 셈)
  run(w, u, 200, () => ends > 0, () => { if (last && u.batch !== last && last.n > 0) { ends++; assert.equal(last.n, 3, "한 몫 3그루"); } last = u.batch; });
  assert.equal(fell, 3); assert.equal(u.tries.chop - tries0, 3, "배움 3번");
  assert.equal(grow, 3, "벌목 성장 3번(나무가 쓰러질 때마다)");
  // 이동 평균 3번(보상은 예전과 같은 식): 0.8 + 3/5 = 1.4
  let v = v0; for (let i = 0; i < 3; i++) v += M.LEARN_RATE * (0.8 + J.woodYield(u) / 5 - v);
  assert.ok(Math.abs(u.value.chop - v) < 1e-9, `${u.value.chop} vs ${v}`);
});

test("플레이어가 들면 몰아 하던 일은 그만(놓은 자리에서 새로 고름)", () => {
  const { w, u, rnd } = setup();
  _pokeApi.startActivity(u, "chop", w, rnd);
  run(w, u, 120, () => u.batch?.n === 1 && u.state === "Idle");
  assert.equal(w.pickUpUnit(u), true); updateUnit(u, 0.1, w, rnd);
  assert.equal(u.batch, null);
});

test("저장: 몰아 하던 일(u.batch·u.carry)은 저장하지 않고, 불러오면 없음 → 그대로 잘 돎", () => {
  const { w, u, rnd } = setup();
  _pokeApi.startActivity(u, "chop", w, rnd);
  run(w, u, 120, () => u.batch?.n === 1);
  u.carry = { kind: "chop", n: 3 };
  const js = JSON.parse(JSON.stringify(w.serialize()));
  assert.equal(JSON.stringify(js.units).includes("batch"), false); assert.equal(JSON.stringify(js.units).includes("carry"), false);
  const w2 = World.fromJSON(js, seededRandom(1)), u2 = w2.units[0];
  assert.equal(u2.batch, undefined); assert.equal(u2.carry, undefined);
  for (let i = 0; i < 600; i++) w2.update(0.1);
  assert.ok(Number.isFinite(u2.x) && Number.isFinite(u2.z));
});

test("낚시도 몰아 함: 낚시꾼은 한 번 낚고 같은 자리에서 다시 던지고, 폭풍이 오면 그만둠", () => {
  const { w, u, rnd } = setup("fisher");
  assert.ok(placeDone(w, "dock"), "낚시터(넓은 섬엔 낚시 자리가 없어서 지음)");
  assert.equal(w.spots.length, 1);
  const tr = tracker(u); assert.equal(_pokeApi.startActivity(u, "fish", w, rnd), true);
  assert.equal(u.batch.units, BT.BATCH_UNITS.fish + BT.SKILL_EXTRA);
  run(w, u, 200, () => u.batch?.n === 2 && u.state === "Idle", tr.tick);
  assert.deepEqual(tr.seq, ["fish", "fish"], "두 번째 던지기도 새로 뽑지 않고");
  w.weather = { kind: "storm", t: 999 };                                        // 폭풍: 낚시 못 함(startActivity fish가 거절) → 몫 끝
  run(w, u, 3, () => u.state !== "Idle", null, false);
  assert.notEqual(u.activity, "fish"); assert.notEqual(u.batch?.kind, "fish");
});

test("시작 말풍선은 가져갈 짐을 아직 안 들었을 때만: 시장이 없어 한 짐(HAUL) 넘게 들고 다시 베기 시작하면 '넉넉히 해 오자'를 하지 않음(방금 '한 짐 다 했다'와 앞뒤 안 맞게 덮지 않게)", () => {
  const u = { job: "lumberjack", full: 80, inv: E.newBag() };
  const b = { kind: "chop", units: 4 };
  assert.equal(BT.cheerStart(u, b), true);
  u.inv.wood = BT.HAUL; assert.equal(BT.cheerStart(u, b), false);
  u.inv.wood = BT.HAUL - 1; assert.equal(BT.cheerStart(u, b), true);
  assert.equal(BT.cheerStart(u, null), false);                                     // 이어 가는 중(begin이 null)
  assert.equal(BT.cheerStart(u, { kind: "chop", units: 1 }), false);              // 너무 불러 한 번만
  // 팔 데가 없는 날(상인 B안: 오늘 매입 예산을 다 씀): 나무꾼이 몫을 채운 뒤 다시 베러 갈 때 그 시작 말풍선이 뜨지 않음
  const { w, u: g } = setup("lumberjack"); w.rawCanSell = () => false;
  const said = []; let last = null;
  run(w, g, 240, () => false, () => { if (g.emoteT > 0 && g.emoteText !== last) said.push(g.emoteText); last = g.emoteT > 0 ? g.emoteText : null; });
  assert.ok((g.inv.wood || 0) >= BT.HAUL, `나무를 한 짐 넘게 모음(${g.inv.wood})`);
  const starts = said.filter(s => BT.START_SAY.chop.includes(s));
  assert.ok(starts.length <= 1, `시작 말풍선은 처음 한 번만: ${JSON.stringify(said)}`);
});

test("이미 피곤할 때 고른 일은 한 번만 몫으로 잡음: '몇 그루 더 베자' 해 놓고 한 그루 만에 쉬지 않게(시작 말풍선 없음)", () => {
  const u = { job: "lumberjack", full: 80, inv: E.newBag(), needs: { energy: M.TIRED - 2 } };
  assert.equal(BT.goalOf(u, "chop").units, BT.LAZY_UNITS);
  assert.equal(BT.cheerStart(u, BT.begin(u, "chop", null)), false);
  u.needs.energy = M.TIRED + 5; u.batch = null;
  assert.equal(BT.goalOf(u, "chop").units, BT.BATCH_UNITS.chop + BT.SKILL_EXTRA, "기력이 있으면 예전대로");
  const { w, u: g, rnd } = setup(); g.needs.energy = M.TIRED - 2; let said = null;
  assert.equal(_pokeApi.startActivity(g, "chop", w, rnd), true);
  said = g.emoteText || null;
  assert.equal(g.batch.units, BT.LAZY_UNITS);
  assert.ok(!BT.START_SAY.chop.includes(said), `시작 말풍선 없음: ${said}`);
});
