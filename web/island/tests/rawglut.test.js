// 원자재 쌓임 막기 시험: 못 판 나무·돌·철이 가방에 가득(WB.SKILL_HAUL개 이상)하고 오늘 남은 매입 예산으로 하나도 못 사면 새로 캐러 가지 않음(unitBrain rawGlut)
//  + 돌·철 건물 비용 ×1.5(rank 1 이상 · 장식 아님, 나무는 그대로). node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { _pokeApi, rawGlut } from "../src/units/unitBrain.js";
import * as BT from "../src/units/batch.js";
import { BUILDINGS } from "../src/data/catalog.js";

/** 넓은 섬 + 나무꾼 한 마리. 중앙은행 켜짐(오늘 매입 예산 있음) */
function setup(job = "lumberjack") {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.isNight = false;
  const u = w.units[0]; u.job = job; u.immune = 1e9; u.full = 90; u.needs.energy = 100;
  return { w, u, rnd: seededRandom(5) };
}
const broke = w => { w.monLeft(); w.bank.mon.left = 0; };   // 오늘 매입 예산을 다 씀 → buyLeft 0

test("판정식: World.rawCanSell과 같은 기준(남은 예산으로 1개라도 살 수 있나) · 문턱 SKILL_HAUL = 9", () => {
  assert.equal(BT.SKILL_HAUL, 9);
  const { w, u } = setup();
  assert.ok(w.economy && w.monOn());
  u.inv.wood = 9; assert.equal(rawGlut(u, "chop", w), false, "예산이 있으면 팔 수 있음");
  assert.equal(w.rawCanSell(u), true);
  broke(w); assert.equal(rawGlut(u, "chop", w), true); assert.equal(w.rawCanSell(u), false);
  u.inv.wood = 8; assert.equal(rawGlut(u, "chop", w), false, "8개면 아직 캠");
  u.inv.wood = 0; u.inv.stone = 5; u.inv.iron = 4; assert.equal(rawGlut(u, "mine", w), true, "채광은 돌+철 합");
  assert.equal(rawGlut(u, "chop", w), false, "벌목은 나무만 셈");
});

test("가방 9개 이상 + 팔 수 없음 → 벌목 시작 안 함", () => {
  const { w, u, rnd } = setup(); broke(w); u.inv.wood = 9;
  assert.equal(_pokeApi.startActivity(u, "chop", w, rnd), false);
  assert.ok(!u.focus);
});

test("8개면 벌목 함", () => {
  const { w, u, rnd } = setup(); broke(w); u.inv.wood = 8;
  assert.equal(_pokeApi.startActivity(u, "chop", w, rnd), true);
});

test("팔 수 있으면(예산 남음) 9개 넘어도 벌목 함", () => {
  const { w, u, rnd } = setup(); u.inv.wood = 12;
  assert.ok(w.buyLeft() >= w.rawPrice("wood"));
  assert.equal(_pokeApi.startActivity(u, "chop", w, rnd), true);
});

test("맡은 공사(committed)가 있으면 막지 않음", () => {
  const { w, u, rnd } = setup(); broke(w); u.inv.wood = 9; u.committed = "b-test";
  assert.equal(_pokeApi.startActivity(u, "chop", w, rnd), true);
});

test("경제가 꺼진 섬(economy 꺼짐 · 중앙은행 없음)은 막지 않음", () => {
  { const { w, u, rnd } = setup(); broke(w); u.inv.wood = 9; Object.defineProperty(w, "economy", { value: false }); assert.equal(rawGlut(u, "chop", w), false); assert.equal(_pokeApi.startActivity(u, "chop", w, rnd), true); }
  { const { w, u, rnd } = setup(); u.inv.wood = 9; w.bank.mon = null; assert.equal(rawGlut(u, "chop", w), false); assert.equal(_pokeApi.startActivity(u, "chop", w, rnd), true); }
});

test("건물 비용: rank 1 이상 비장식 건물은 돌·철이 옛 값 ×1.5 반올림, 나무·rank0·장식은 그대로", () => {
  const exp = {   // id: [나무, 돌, 철] (옛 돌·철 → ×1.5 반올림)
    cafe: [2, 2, 0], shop: [2, 3, 0], post: [2, 3, 2], aquarium: [2, 3, 0], clinic: [2, 3, 0], hospital: [1, 2, 0], manor: [3, 3, 0],
    bakery: [2, 2, 0], stampShop: [2, 2, 0], guestHouse: [2, 2, 0], summonPlaza: [0, 5, 0], furnitureShop: [2, 3, 0], library: [2, 3, 0],
    bathhouse: [2, 3, 0], stage: [3, 2, 0], weatherStation: [2, 3, 2], townHall: [3, 5, 2], museum: [2, 5, 2], embassy: [2, 5, 2],
    tradePort: [3, 3, 2], airshipDock: [3, 3, 2],
  };
  for (const [id, [wd, st, ir]] of Object.entries(exp)) {
    const c = BUILDINGS[id].cost; assert.ok(BUILDINGS[id].rank >= 1 && !BUILDINGS[id].deco, id);
    assert.deepEqual([c.wood || 0, c.stone || 0, c.iron || 0], [wd, st, ir], id);
  }
  // 돌·철이 드는 rank1+ 비장식 건물은 모두 위 표에 있음(새 건물을 넣으면 표도 맞출 것)
  for (const d of Object.values(BUILDINGS)) if (!d.deco && d.cost && (d.rank || 0) >= 1 && (d.cost.stone || d.cost.iron)) assert.ok(exp[d.id], `${d.id}: 표에 없음`);
  // rank0 건물과 장식은 돌을 올리지 않음(예: 분수 돌 4 · 돌탑 돌 2)
  assert.equal(BUILDINGS.fountain.cost.stone, 4); assert.equal(BUILDINGS.obelisk.cost.stone, 2);
});
