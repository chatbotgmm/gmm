// 🌙 밤 불빛 × 일 몰아 하기(units/batch.js) 합친 뒤 시험: 어둠을 무서워하는 갈매미는 밤에 어두운 데서 한 번을 마치면 더 이어 하지 않음(unitBrain darkBatch).
//  일 자체는 밤에도 무서워하지 않음(FEAR_STATES는 노는 중만) — 몰아 하기가 같은 일을 새로 뽑지 않고 이어 가며 어둠 속에 붙잡아 두지 않게만 함.
//  낮·밤 갈매미(반야행 disp "night")는 예전처럼 이어 함. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { _pokeApi } from "../src/units/unitBrain.js";
import * as NL from "../src/world/nightLight.js";
import * as CH from "../src/units/chrono.js";

function setup({ night = true, disp = null } = {}) {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.isNight = night;
  const u = w.units[0]; u.job = "lumberjack"; u.immune = 1e9; u.full = 90; u.needs.energy = 100; u.needs.fun = 90;
  if (disp) u.disp = disp;
  return { w, u, rnd: seededRandom(5) };
}
function run(w, u, secs, cond, each = null) {
  for (let t = 0; t < secs; t += 0.1) { u.full = 90; u.needs.energy = 100; w.update(0.1); each?.(); if (cond()) return true; }
  return false;
}
/** 첫 그루를 마치고 다음 일을 고른 뒤까지 돌림: 그때의 몫·활동 */
function afterFirst(opts) {
  const { w, u, rnd } = setup(opts);
  assert.equal(_pokeApi.startActivity(u, "chop", w, rnd), true);
  const first = u.batch; assert.ok(first, "몫을 정함");
  assert.ok(run(w, u, 120, () => first.n === 1 && u.state === "Idle"), "첫 그루를 마침");
  const scary = NL.scaryAt(w, u, Math.floor(u.x), Math.floor(u.z));
  const said = new Set();
  assert.ok(run(w, u, 5, () => u.state !== "Idle", () => { if (u.emoteText) said.add(u.emoteText); }));
  if (u.emoteText) said.add(u.emoteText);
  return { w, u, first, scary, said };
}

test("밤에 어두운 데서 한 그루 마친 아침형 나무꾼: 이어 하지 않고(몫 끝) 새로 고름 · 「깜깜해」류 한마디", () => {
  const { u, first, scary, said } = afterFirst();
  assert.equal(CH.nightOwl(u), false); assert.equal(scary, true, "빛 없는 섬, 집 둘레 밖 숲 = 무서운 칸");
  assert.notEqual(u.batch, first, "몰아 하던 몫은 끝남(새로 고른 일이 벌목이어도 새 몫)");
  assert.ok(!(u.batch?.n > 0), "이어 한 횟수 없음");
  assert.ok([...said].some(s => /깜깜|어두워|불 있는/.test(s)), [...said].join(" | "));
});

test("같은 자리라도 낮이면, 또는 밤 갈매미(반야행)면 예전처럼 이어 함", () => {
  for (const opts of [{ night: false }, { night: true, disp: "night" }]) {
    const { u, first } = afterFirst(opts);
    assert.equal(u.batch, first, JSON.stringify(opts)); assert.equal(u.activity, "chop");
  }
});

test("저장: 정 돌보기(careAt·fadeN·taste)와 🌙 불빛 배움(nightLight)이 함께 저장되고 돌아옴", () => {
  const { w, u } = setup({ night: false });
  u.careAt = 1700000000000; u.fadeN = 2; u.taste = { shiny: 2 }; u.lightLove = 0.42;
  const j = JSON.parse(JSON.stringify(w.serialize(1700000001000)));
  const k = j.units.find(x => x.id === u.unitId);
  assert.deepEqual([k.careAt, k.fadeN, k.taste], [u.careAt, 2, { shiny: 2 }]); assert.ok(j.nightLight);
  const v = World.fromJSON(j, seededRandom(1)).units.find(x => x.unitId === u.unitId);
  assert.deepEqual([v.careAt, v.fadeN, v.taste], [u.careAt, 2, { shiny: 2 }]);
  assert.ok(Math.abs(v.lightLove - 0.42) < 0.01, String(v.lightLove));
});

// 🌙 밤 불빛 × ☀️ 은행 앞 첫 인사 모임(world/morningMeet.js, 갈매폰 쪽에서 들어옴)
import { UnitState } from "../src/data/types.js";
import { UNITS } from "../src/data/catalog.js";
const meetTown = () => {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.setSeason("autumn");
  for (const d of UNITS.slice(0, 10)) w.addUnitByName(d.name);
  for (const u of w.units) { u.state = UnitState.Idle; u.timer = 5; u.committed = null; u.full = 90; if (u.needs) u.needs.energy = 90; }
  return w;
};

test("밤에 연 첫 인사는 모임 없이 한 마리 인사만(밤 갈매미를 어두운 은행 앞에 세우지 않음)", () => {
  const w = meetTown(); w.hour = 21; w.isNight = true;
  const g = w.greetToday("2026-12-05"); assert.ok(g); assert.deepEqual(g.meet, []); assert.equal(w.meet, null);
});

test("저녁 모임 도중 밤이 되어도 모인 갈매미는 어둠을 무서워하지 않고 끝까지 섬, 모임이 끝나면 다시 무서워함", () => {
  const w = meetTown(); w.hour = 18;
  const g = w.greetToday("2026-12-05"); assert.ok(g.meet.length >= 2);
  w.isNight = true; for (const u of g.meet) u.activity = "rest";                 // 쉬며 서 있는 것 = 어둠에 머문 시간으로 셈
  const scared = g.meet.filter(u => NL.lightPref(u, w) > 0 && NL.scaryAt(w, u, Math.floor(u.x), Math.floor(u.z)));
  assert.ok(scared.length >= 2, "무서운 칸에 선 아침형이 있어야 시험이 뜻이 있음");
  const pos = scared.map(u => [u.x, u.z]);
  for (let t = 0; t < 15; t += 0.1) w.update(0.1);
  assert.ok(w.meet, "모임은 아직 이어짐");
  assert.ok(scared.every(u => u.fearAt == null), "모임 중엔 무서워하지 않음");
  assert.deepEqual(scared.map(u => [u.x, u.z]), pos, "자리에 그대로 섬");
  w.meet = null; for (const u of scared) { u.state = UnitState.Idle; u.activity = "rest"; u.timer = 30; }
  for (let t = 0; t < 10; t += 0.1) w.update(0.1);
  assert.ok(scared.some(u => u.fearAt != null), "모임이 끝난 뒤 어둠에선 다시 무서워함");
});
