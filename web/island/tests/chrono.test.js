// 잠: 지치면(기력 20 이하) 낮에도 잠(낮잠은 70에서 깸) · 잘 때(아침형의 밤·야행성의 낮)엔 기력 85 아래면 자러 가 잘 때가 끝날 때까지 잠(2026-12-14).
// 아침형은 밤에·야행성은 낮에 피로가 OFF_FATIGUE배로 쌓임(회복은 같음). 카드 표시 · 저장 호환. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import * as CH from "../src/units/chrono.js";
import * as M from "../src/units/mind.js";
import * as F from "../src/world/furniture.js";
import * as J from "../src/world/jobs.js";
import * as E from "../src/world/economy.js";

/** 넓은 섬 + 기본(아침형) + 그림자(야행성). 첫 집은 주인 없음(빈 집 손님) */
function isle(seed = 4) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; w.addUnitByName("그림자");
  return { w, u: w.units.find(o => o.name === "기본"), n: w.units.find(o => o.name === "그림자"), h: [...w.buildings.values()].find(b => BUILDINGS[b.defId].house) };
}
const asleep = o => o.state === "Sleep" || o.insideAct === "sleep";
/** 일하는 동작에 묶어 둠(한 동작이 끝나지 않게): 기력이 닳는 빠르기만 봄 */
const holdChop = o => { o.state = "Chop"; o.once = { key: "Attack", t: 0, len: 1e9, hit: 1e9, onHit: null, then: null }; o.sick = null; };

test("체질: 기본은 아침형, 불씨·그림자는 야행성 · 어긋난 시간 = 아침형의 밤·야행성의 낮 · 밤낮을 모르면 효과 없음", () => {
  const day = { isNight: false }, night = { isNight: true }, none = {};
  assert.equal(CH.isNocturnal({ name: "기본" }), false); assert.equal(CH.isNocturnal({ name: "불씨" }), true); assert.equal(CH.isNocturnal({ name: "그림자" }), true);
  assert.equal(CH.offHours({ name: "기본" }, night), true); assert.equal(CH.offHours({ name: "기본" }, day), false);
  assert.equal(CH.offHours({ name: "그림자" }, day), true); assert.equal(CH.offHours({ name: "그림자" }, night), false);
  assert.equal(CH.fatigueMult({ name: "기본" }, none), 1); assert.equal(CH.fatigueMult({ name: "기본" }, night), CH.OFF_FATIGUE);
  for (const who of ["기본", "그림자"]) for (const t of [day, night, none]) assert.equal(CH.sleepBelow({ name: who }, t), 20, "잠 문턱은 체질·밤낮과 상관없이 20");
  assert.equal(CH.SLEEP_BELOW, 20); assert.equal(CH.SLEEP_BELOW_OFF, undefined, "어긋난 시간 문턱(예전 30)은 없앰");
});

test("체질별 피로 배율: 일 10초에 기력 −5.5(맞는 시간) · −8.25(어긋난 시간, ×1.5) — 아침형의 밤·야행성의 낮", () => {
  for (const [who, night, k] of [["기본", false, 1], ["기본", true, CH.OFF_FATIGUE], ["그림자", true, 1], ["그림자", false, CH.OFF_FATIGUE]]) {
    const { w, u, n } = isle(); const o = who === "기본" ? u : n; w.isNight = night;
    for (const g of w.units) { g.full = 90; holdChop(g); g.needs.energy = 80; }
    for (let i = 0; i < 100; i++) { for (const g of w.units) g.full = 90; w.update(0.1); }
    assert.ok(Math.abs((80 - o.needs.energy) - 5.5 * k) < 0.05, `${who} ${night ? "밤" : "낮"}: 기력 −${(80 - o.needs.energy).toFixed(2)} (기대 −${(5.5 * k).toFixed(2)})`);
  }
});

test("잠 회복 속도 값: 밖 0.16 · 건물 안 0.24 · 침대 0.32(초당, 게임 시계 하루 600초에 맞춰 예전의 두 배) — 침대에서 밤 한 번(240초)이면 기력 20 → 약 97", () => {
  assert.deepEqual({ ...M.SLEEP_GAIN }, { out: 0.16, inside: 0.24, bed: 0.32 });
  assert.ok(M.SLEEP_GAIN.bed > M.SLEEP_GAIN.inside && M.SLEEP_GAIN.inside > M.SLEEP_GAIN.out, "침대 > 건물 안 > 밖");
  assert.ok(Object.isFrozen(M.SLEEP_GAIN), "고정 값");
  assert.ok(Math.abs(20 + 240 * M.SLEEP_GAIN.bed - 96.8) < 1e-6, "침대 밤 한 번 = 240 × 0.32 = 76.8");
});

test("회복 속도는 체질과 상관없이 같음: 밖에서 자면 초당 +0.16(아침형의 밤·낮, 야행성 모두)", () => {
  for (const night of [false, true]) {
    const { w, u, n } = isle(); w.isNight = night;
    for (const o of [u, n]) { o.state = "Sleep"; o.timer = 999; o.nap = false; o.needs.energy = 30; o.full = 90; }
    for (let i = 0; i < 500; i++) { for (const o of w.units) o.full = 90; w.update(0.1); }
    assert.ok(Math.abs(u.needs.energy - 38) < 0.05 && Math.abs(n.needs.energy - 38) < 0.05, `50초 잠 → 38 (${u.needs.energy.toFixed(2)}, ${n.needs.energy.toFixed(2)})`);
  }
});

test("잠자리별 회복: 빈 집 손님(건물 안) 초당 +0.24 · 내 집 침대 +0.32 · 밖 +0.16 — 같은 50초에 침대가 가장 많이 참", () => {
  const gain = {};
  { const { w, u } = isle(); w.isNight = true; u.state = "Sleep"; u.timer = 999; u.nap = false; u.needs.energy = 30;
    for (let i = 0; i < 500; i++) { u.full = 90; w.update(0.1); } gain.out = u.needs.energy - 30; }
  for (const bed of [false, true]) {
    const { w, u, h } = isle(); w.isNight = true; if (bed) { h.owner = u.unitId; u.home = h.id; F.autoPlace(w, h, "bed"); }
    u.needs.energy = 10; u.state = "Idle"; u.timer = 0; let e0 = -1, t0 = -1, e1 = -1;
    for (let t = 0; t < 400 && e1 < 0; t += 0.1) { u.full = 90; w.update(0.1); const inBed = u.insideBuildingId === h.id && u.insideAct === "sleep";
      if (inBed && e0 < 0) { e0 = u.needs.energy; t0 = t; } else if (inBed && t - t0 >= 50 - 1e-6) e1 = u.needs.energy; }
    assert.ok(e0 >= 0 && e1 >= 0, (bed ? "침대" : "손님") + "로 50초 넘게 잠");
    gain[bed ? "bed" : "inside"] = e1 - e0;
  }
  assert.ok(Math.abs(gain.out - 8) < 0.05, `밖 50초 +${gain.out.toFixed(2)}(기대 +8)`);
  assert.ok(Math.abs(gain.inside - 12) < 0.1, `건물 안 50초 +${gain.inside.toFixed(2)}(기대 +12)`);
  assert.ok(Math.abs(gain.bed - 16) < 0.1, `침대 50초 +${gain.bed.toFixed(2)}(기대 +16)`);
});

test("🌙 잘 때(아침형의 밤)엔 기력이 가득 차도 밤이 끝날 때까지 잠 → 낮이 되면 깸 · 낮잠은 기력 NAP_WAKE(70)에서 깸", () => {
  assert.equal(CH.wakeAt({ name: "기본" }, { isNight: true }), Infinity); assert.equal(CH.wakeAt({ name: "기본" }, { isNight: false }), CH.NAP_WAKE);
  assert.equal(CH.wakeAt({ name: "그림자" }, { isNight: false }), Infinity); assert.equal(CH.wakeAt({ name: "기본" }, {}), CH.WAKE_AT, "시각을 모르면 예전처럼 가득 차야 깸");
  const { w, u, h } = isle(); w.isNight = true; u.needs.energy = 10; u.state = "Idle"; u.timer = 0;
  let slept = -1, outAtNight = false;
  for (let t = 0; t < 700; t += 0.1) { u.full = 90; w.update(0.1); if (slept < 0 && u.insideBuildingId === h.id && u.insideAct === "sleep") slept = t; else if (slept >= 0 && !u.insideBuildingId) outAtNight = true; }
  assert.ok(slept >= 0, "지쳐서 빈 집에 들어가 잠"); assert.ok(!outAtNight, "밤 동안은 기력이 가득 차도 안 나옴"); assert.ok(u.needs.energy > 99, "기력은 가득");
  w.isNight = false; let out = -1; for (let t = 0; t < 30 && out < 0; t += 0.1) { u.full = 90; w.update(0.1); if (!u.insideBuildingId) out = t; }
  assert.ok(out >= 0, "아침이 되면 나옴");
  // 낮잠(밖, 잘 곳 없음): 기력 60에서 자면 70까지 (70 − 60) / 0.16 = 62.5초 만에 깸
  const g = isle(5); for (const b of g.w.buildings.values()) if (BUILDINGS[b.defId].house) b.owner = 999;
  g.w.isNight = false; g.u.state = "Sleep"; g.u.timer = 999; g.u.nap = false; g.u.needs.energy = 60; let woke = -1;
  for (let t = 0; t < 150 && woke < 0; t += 0.1) { g.u.full = 90; g.w.update(0.1); if (g.u.state !== "Sleep") woke = t; }
  assert.ok(woke >= 0 && Math.abs(woke - 10 / 0.16) < 1, `낮잠: 기력 60 → 70에 약 62.5초 만에 깸(${woke.toFixed(1)}초)`);
});

test("자러 가는 때: 낮엔 기력 20 이하면 자고 25면 숨만 돌림 · 밤(아침형의 잘 때)엔 기력 85 아래면 자러 감, 90이면 안 감", () => {
  const { w, u, h } = isle(); w.isNight = false; u.needs.energy = 15; u.state = "Idle"; u.timer = 0;
  let slept = false; for (let t = 0; t < 120 && !slept; t += 0.1) { u.full = 90; w.update(0.1); if (u.insideBuildingId === h.id && u.insideAct === "sleep") slept = true; }
  assert.ok(slept, "낮에도 지치면 잠");
  for (const [night, e, want] of [[false, 19.5, "sleep"], [false, 25, "rest"], [true, 19.5, "sleep"], [true, 25, "sleep"], [true, 80, "sleep"], [true, 90, "no"]]) {   // 19.5: 고르기 전 숨 고르기 한 틱에도 20을 안 넘게
    const g = isle(6); g.w.isNight = night; g.u.needs.energy = e; g.u.state = "Idle"; g.u.timer = 0; g.u.activity = null; let sleepy = false, rest = false;
    for (let t = 0; t < 3; t += 0.1) { g.u.full = 90; g.w.update(0.1); if (g.u.sleepy || asleep(g.u)) sleepy = true; if (g.u.activity === "rest") rest = true; }
    const tag = `${night ? "밤" : "낮"} 기력 ${e}`;
    if (want === "sleep") assert.ok(sleepy, `${tag}: 자러 감`); else if (want === "rest") assert.ok(rest && !sleepy, `${tag}: 숨 돌림(잠은 20 이하)`); else assert.ok(!sleepy, `${tag}: 안 잠`);
  }
});

test("첫 갈매미(아침형) 혼자인 섬: 밤에 기력이 가득하면 조금 일하다 85 아래로 내려가면 자러 감", () => {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.instantBuild = true; w.isNight = true;
  const u = w.units[0]; u.needs.energy = 100; let work = 0, sleep = 0;
  for (let t = 0; t < 300; t += 0.1) { u.full = 90; w.update(0.1); if (["Chop", "Mine", "Build", "Farm", "Trade", "Fish", "Improve", "GoChop", "GoMine", "Forage"].includes(u.state)) work += 0.1; if (asleep(u)) sleep += 0.1; }
  assert.ok(work > 3, `밤에 처음엔 일함 ${work.toFixed(0)}초`); assert.ok(sleep > 150, `그 뒤 잠 ${sleep.toFixed(0)}초(절반 넘게)`);
});

test("저장 호환: 체질은 이름에서 나와 저장 칸이 늘지 않음(기력·상태는 원래 저장 안 함) · 불러온 뒤에도 체질 배율이 그대로", () => {
  const { w } = isle(); w.isNight = true;
  const save = JSON.parse(JSON.stringify(w.serialize()));
  for (const su of save.units) assert.ok(!Object.keys(su).some(k => /chrono|nocturnal|sleep/i.test(k)), "새 저장 칸 없음: " + Object.keys(su).join(","));
  const back = World.fromJSON(save); back.isNight = true;
  const bu = back.units.find(o => o.name === "기본"), bn = back.units.find(o => o.name === "그림자");
  assert.equal(CH.chronoLabel(bu), "🌅 아침형"); assert.equal(CH.chronoLabel(bn), "🌙 야행성");
  assert.equal(CH.fatigueMult(bu, back), CH.OFF_FATIGUE, "아침형의 밤"); assert.equal(CH.fatigueMult(bn, back), 1);
  for (const g of back.units) { g.full = 90; holdChop(g); g.needs.energy = 80; }
  for (let i = 0; i < 100; i++) { for (const g of back.units) g.full = 90; back.update(0.1); }
  assert.ok(Math.abs(80 - bu.needs.energy - 8.25) < 0.05 && Math.abs(80 - bn.needs.energy - 5.5) < 0.05, `불러온 뒤 일 10초: 기본 −${(80 - bu.needs.energy).toFixed(2)} · 그림자 −${(80 - bn.needs.energy).toFixed(2)}`);
});

test("카드 글: 체질 이름과 지금 피로 영향(어긋난 시간일 때만)", () => {
  assert.equal(CH.chronoLabel({ name: "기본" }), "🌅 아침형"); assert.equal(CH.chronoLabel({ name: "불씨" }), "🌙 야행성");
  assert.equal(CH.chronoNote({ name: "기본" }, { isNight: true }), "밤이라 더 빨리 지쳐요"); assert.equal(CH.chronoNote({ name: "기본" }, { isNight: false }), "");
  assert.equal(CH.chronoNote({ name: "그림자" }, { isNight: false }), "낮이라 더 빨리 지쳐요"); assert.equal(CH.chronoNote({ name: "그림자" }, { isNight: true }), "");
  assert.equal(CH.chronoNote({ name: "기본" }, {}), "", "밤낮을 모르면 없음");
});

test("자는 중엔 더 배고파야 깸: 문턱 SLEEP_HUNGRY 20(깨어 있을 땐 J.HUNGRY 35) · 12(일 멈추고 먹으러)보다 위 · 저장고 나눔(25) 아래", () => {
  assert.equal(CH.SLEEP_HUNGRY, 20); assert.ok(CH.SLEEP_HUNGRY < J.HUNGRY && CH.SLEEP_HUNGRY > 12 && CH.SLEEP_HUNGRY < E.RATION_FULL);
  // 밖에서 자는 갈매미(잘 곳 없음): 포만감 25(35 아래, 20 위)면 계속 잠 · 19면 다음 확인(8초 안)에 깸
  for (const [full, wake] of [[25, false], [19, true]]) {
    const g = isle(5); for (const b of g.w.buildings.values()) if (BUILDINGS[b.defId].house) b.owner = 999;
    g.w.isNight = true; g.u.state = "Sleep"; g.u.timer = 0; g.u.nap = false; g.u.needs.energy = 40; let woke = -1;
    for (let t = 0; t < 30 && woke < 0; t += 0.1) { g.u.full = full; g.u.needs.energy = Math.min(g.u.needs.energy, 40); g.w.update(0.1); if (g.u.state !== "Sleep") woke = t; }
    if (wake) assert.ok(woke >= 0 && woke < 9, `포만감 ${full}: 깸(${woke.toFixed(1)}초)`); else assert.equal(woke, -1, `포만감 ${full}: 30초 동안 계속 잠`);
  }
  // 빈 집 손님으로 자는 갈매미도 같음
  for (const [full, wake] of [[25, false], [19, true]]) {
    const { w, u, h } = isle(); w.isNight = true; u.needs.energy = 15; u.state = "Idle"; u.timer = 0;
    let slept = false; for (let t = 0; t < 120 && !slept; t += 0.1) { u.full = 90; u.needs.energy = Math.min(u.needs.energy, 15); w.update(0.1); slept = u.insideBuildingId === h.id && u.insideAct === "sleep"; }
    assert.ok(slept, "빈 집에서 잠듦"); u.timer = 0;   // 들어갈 때 잡힌 첫 타이머를 건너뛰고 바로 깸 조건을 봄
    let out = -1; for (let t = 0; t < 30 && out < 0; t += 0.1) { u.full = full; u.needs.energy = Math.min(u.needs.energy, 40); w.update(0.1); if (u.insideBuildingId !== h.id) out = t; }
    if (wake) assert.ok(out >= 0 && out < 9, `건물 안 포만감 ${full}: 나옴(${out.toFixed(1)}초)`); else assert.equal(out, -1, `건물 안 포만감 ${full}: 계속 잠`);
  }
});

test("자는 동안 배고픔 ×SLEEP_HUNGER 0.2(초당 0.25 → 0.05): 같은 갈매미를 깨어 있게·자게 해서 한 걸음 비교", () => {
  assert.equal(CH.SLEEP_HUNGER, 0.2);
  const { w, u } = isle(); w.isNight = true; w.update(0.01);
  const drop = st => { u.state = st; u.timer = 999; u.nap = false; u.once = null; u.bodyT = 40; u.full = 80; w.update(1); return 80 - u.full; };
  const awake = drop("Held"), sleep = drop("Sleep");
  assert.ok(awake > 0 && Math.abs(sleep / awake - CH.SLEEP_HUNGER) < 1e-6, `잠 ${sleep.toFixed(4)} / 깸 ${awake.toFixed(4)} = 0.2`);
  // 55에서 잠들어 20에서 깨기까지 (55 − 20) / (0.25 × 0.2) = 700초 > 침대에서 기력 30 → 99.5(69.5 / 0.16 ≈ 434초)
  assert.ok((55 - CH.SLEEP_HUNGRY) / (J.HUNGER_PER_SEC * CH.SLEEP_HUNGER) > (CH.WAKE_AT - 30) / M.SLEEP_GAIN.bed);
});
