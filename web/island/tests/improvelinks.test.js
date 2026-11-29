// 갈매미 동네 고치기가 걸어 다니는 길을 끊지 않음(improve.js 길 지키기) · 갇힌 갈매미는 날아 내려옴(unitBrain 갇힘 구조)
// 받침: 넓은 섬 평지(높이 0)에 언덕(0.5 m, 5×5)을 만들고, 집 문 바로 옆(동쪽) 한 칸만 0.25 m 비탈 → 언덕을 오르내리는 길은 이 비탈 하나뿐.
//   비탈을 문 높이로 고르면(0.25 → 0.5) 비탈과 발치(0)가 0.5 m 차이(MAX_STEP 0.25 넘음)라 절벽이 되고,
//   비탈 발치(문에서 2칸)에 장식을 놓으면 비탈에서 내려설 칸이 없어 언덕이 끊김.
//
//        ox   +1   +2   +3   +4   +5
//   oz   0.5  0.5  0.5  0.5  0.5   0      ← 언덕 위 T = (ox+1, oz)
//   +1   집   집   집   0.5  0.5   0
//   +2   집   집   집   문   R    E      ← R = 비탈 0.25(마당 칸), E = 비탈 발치 0(문에서 2칸)
//   +3   집   집   집   0.5  0.5   0
//   +4   0.5  0.5  0.5  0.5  0.5   0
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { findPath } from "../src/world/pathfinding.js";
import { footprint } from "../src/world/placement.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { UnitState as US } from "../src/data/types.js";
import * as IM from "../src/world/improve.js";
import { TRAP_SECS, TRAP_R, setIdle } from "../src/units/unitBrain.js";

/** 받침 섬: 둘레 (−3…+7)칸까지 비어 있는 평지(높이 0, 건물·지형지물·문·밭 없음)에 언덕·비탈·집을 만듦. 갈매미 한 마리(건축가)는 은행 앞 */
function plateau(seed = 3) {
  const w = World.create(7, seededRandom(seed), { wild: true }); w.summon();
  const g = w.grid, c = w.center, clear = (ox, oz) => {
    for (let z = oz - 3; z <= oz + 7; z++) for (let x = ox - 3; x <= ox + 7; x++) { const cell = g.get(x, z); if (!cell || g.isWater(x, z) || cell.elevation !== 0 || cell.occupiedId || g.doorOwner(x, z) || w.isPlot(x, z)) return false; }
    return true;
  };
  let o = null; for (let r = 14; r < 40 && !o; r++) for (let k = 0; k < 32 && !o; k++) { const a = k / 32 * 6.283, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + Math.sin(a) * r); if (clear(x, z)) o = [x, z]; }
  assert.ok(o, "받침 자리");
  const [ox, oz] = o, R = { x: ox + 4, z: oz + 2 }, E = { x: ox + 5, z: oz + 2 }, door = { x: ox + 3, z: oz + 2 }, T = { x: ox + 1, z: oz };
  for (let z = oz; z <= oz + 4; z++) for (let x = ox; x <= ox + 4; x++) g.setElevation(x, z, 0.5);
  g.setElevation(R.x, R.z, 0.25);
  const want = new Set([0, 1, 2].flatMap(dx => [1, 2, 3].map(dz => `${ox + dx},${oz + dz}`)));   // 집 3×3 = (ox…ox+2, oz+1…oz+3), 문 = 동쪽
  let house = null;
  for (let rot = 0; rot < 4 && !house; rot++) for (let az = oz - 3; az <= oz + 4 && !house; az++) for (let ax = ox - 3; ax <= ox + 4 && !house; ax++) {
    const fp = footprint(BUILDINGS.house, ax, az, rot);
    if (fp.door.x === door.x && fp.door.z === door.z && fp.cells.every(([x, z]) => want.has(`${x},${z}`))) house = w.placeBuilding("house", ax, az, rot, null, 1e9).building;
  }
  assert.ok(house && w.isDone(house), "언덕 위 집");
  const u = w.units[0]; u.home = house.id; house.owner = u.unitId;
  return { w, g, ox, oz, R, E, T, door, house, u };
}
const bankDoor = w => w.bankB().door;
/** 언덕 위 T에서 은행 문까지 걸어갈 수 있나(길찾기와 땅 덩어리 둘 다) */
const linked = (w, p) => !!findPath(w.grid, p.x, p.z, bankDoor(w).x, bankDoor(w).z, 200000) && w.compAt(p.x, p.z) === w.compAt(bankDoor(w).x, bankDoor(w).z);

test("받침: 언덕에서 내려가는 길은 문 옆 한 칸짜리 비탈뿐(비탈을 문 높이로 고르거나 발치를 막으면 끊김)", () => {
  const { w, g, R, E, T } = plateau();
  assert.equal(linked(w, T), true, "처음엔 이어짐");
  g.setElevation(R.x, R.z, 0.5); assert.equal(linked(w, T), false, "비탈을 0.5로 고르면 끊김"); g.setElevation(R.x, R.z, 0.25);
  assert.equal(w.keepsLinks([[E.x, E.z]]), false, "발치를 막으면 끊김(길 검사)");
  assert.equal(w.check("flowerbed", E.x, E.z, 0).ok, true, "자리 규칙(check·checkPlacement)만으로는 발치에 화단을 놓을 수 있음");
  assert.equal(linked(w, T), true);
});

test("마당 고르기: 고르면 언덕이 끊기는 비탈 칸은 계획에서 빠지고 바꾸지도 않음 · 길이 안 끊기는 마당 칸은 그대로 고름", () => {
  const { w, g, ox, oz, R, T, house, u } = plateau();
  const { cells, target } = IM.yardCells(w, house);
  assert.equal(target, 0.5); assert.ok(cells.some(([x, z]) => x === R.x && z === R.z), "비탈이 마당 칸");
  assert.equal(IM.yardFlat(w, house), false, "비탈 때문에 마당이 평평하지 않음");
  assert.equal(IM.yardCellSafe(w, R.x, R.z, target, house), false);
  const plan = IM.planImprovement(w, u);
  assert.ok(!plan || plan.kind !== "yard", `비탈만 남은 마당은 고칠 일이 아님(${JSON.stringify(plan)})`);
  assert.equal(IM.levelYardCell(w, R.x, R.z, target, house), false);
  assert.equal(g.get(R.x, R.z).elevation, 0.25, "비탈 그대로"); assert.equal(linked(w, T), true);
  // 문 옆 언덕 칸 Q를 0.4로 낮춰 두면: 계획에는 Q만 들고, 고르면 0.5로 돌아옴(검사가 모든 칸을 막는 것은 아님)
  const Q = [ox + 3, oz + 1]; g.setElevation(Q[0], Q[1], 0.4);
  const p2 = IM.planImprovement(w, u); assert.equal(p2?.kind, "yard"); assert.deepEqual(p2.cells, [Q]);
  assert.equal(IM.levelYardCell(w, Q[0], Q[1], target, house), true); assert.equal(g.get(Q[0], Q[1]).elevation, 0.5);
  assert.equal(linked(w, T), true);
});

test("마당 고르기(갈매미가 실제로 할 때): 계획한 뒤 다른 길이 막혀 비탈이 하나뿐이 되면, 괭이질 바로 전에 다시 보고 그 칸은 그대로 둠", () => {
  const { w, g, ox, oz, R, T, door, house, u } = plateau();
  g.setElevation(ox, oz, 0.25);                                                    // 언덕 북서쪽 모서리에 두 번째 비탈 → 지금은 R을 골라도 안 끊김
  assert.equal(IM.yardCellSafe(w, R.x, R.z, 0.5, house), true);
  const plan = IM.planImprovement(w, u); assert.equal(plan?.kind, "yard"); assert.deepEqual(plan.cells, [[R.x, R.z]]);
  u.x = door.x + 0.5; u.z = door.z + 0.5; u.y = w.standHeight(u.x, u.z); setIdle(u, w.rnd, w, 0);
  u.improve = { ...plan, i: 0 }; (w.improveClaims ||= new Set()).add(`${R.x},${R.z}`); u.state = US.Improve;
  g.setElevation(ox, oz, 0.5);                                                     // 그사이 두 번째 비탈이 막힘(플레이어가 높인 것처럼)
  const seen = []; w.on("improve", e => { if (e.u === u) seen.push([e.x, e.z]); });
  for (let t = 0; t < 10 && u.improve; t += 0.1) { u.full = 90; u.needs.energy = 100; w.update(0.1); }
  assert.deepEqual(seen, [[R.x, R.z]], "괭이질은 함(improveCell까지 감)");
  assert.equal(u.improve, null, "마당 일은 끝남");
  assert.equal(g.get(R.x, R.z).elevation, 0.25, "비탈은 그대로"); assert.equal(linked(w, T), true);
});

test("장식 주문: 집 문에서 2칸인 비탈 발치에는 놓지 않고 다른 빈 칸에 놓음 · 난수 40가지 모두 언덕 길이 남음", () => {
  const { w, E, T, house } = plateau();
  const b = IM.orderDeco(w, house, () => 0);                                       // 난수 0: 첫 후보가 문 동쪽 2칸 = 비탈 발치(고치기 전에는 여기 놓았음)
  assert.ok(b, "다른 칸에 놓음"); assert.equal(b.defId, "flowerbed");
  assert.notDeepEqual(b.cells, [[E.x, E.z]]); assert.equal(linked(w, T), true);
  w.removeBuilding(b.id); w.decoOrder.delete(house.id);
  for (let s = 1; s <= 40; s++) {
    const d = IM.orderDeco(w, house, seededRandom(s)); assert.ok(d, `씨앗 ${s}: 놓을 곳이 있음`);
    assert.equal(linked(w, T), true, `씨앗 ${s}: ${d.defId} ${JSON.stringify(d.cells)}`);
    w.removeBuilding(d.id); w.decoOrder.delete(house.id);
  }
});

test("갇힌 갈매미: 비탈이 막힌 언덕에서 배고프면 TRAP_SECS초 뒤 은행과 이어진 가까운 땅으로 날아 내려옴(그 전에는 기다림)", () => {
  const { w, g, R, T } = plateau(), u = w.units[0];
  g.setElevation(R.x, R.z, 0.5); assert.equal(linked(w, T), false, "언덕이 끊김");
  u.home = null; u.x = T.x + 0.5; u.z = T.z + 0.5; u.y = w.standHeight(u.x, u.z); setIdle(u, w.rnd, w, 0);
  u.inv.food = 0; u.inv.fish = 0; u.full = 30; u.coins = 0;
  const hops = []; w.on("trapHop", e => hops.push({ t: w.time, from: e.from, to: e.to }));
  const bankComp = w.compAt(bankDoor(w).x, bankDoor(w).z), here = () => w.compAt(Math.floor(u.x), Math.floor(u.z));
  for (let t = 0; t < TRAP_SECS - 5; t += 0.1) { u.needs.energy = 100; w.update(0.1); }
  assert.equal(hops.length, 0, "잠깐 끊긴 것에는 움직이지 않음"); assert.notEqual(here(), bankComp);
  for (let t = 0; t < 15 && !hops.length; t += 0.1) { u.needs.energy = 100; w.update(0.1); }
  assert.equal(hops.length, 1, "날아 내려옴");
  assert.equal(here(), bankComp, "은행과 이어진 땅");
  const [fx, fz] = hops[0].from, [tx, tz] = hops[0].to; assert.ok(Math.max(Math.abs(tx - fx), Math.abs(tz - fz)) <= TRAP_R);
  assert.equal(g.get(tx, tz).elevation, 0, "언덕 아래 평지");
});

test("갇힌 갈매미: 언덕 둘레가 물로 둘러싸여 은행 쪽 땅까지 물을 건너야 하면 날지 않음(섬은 배·다리에 맡김)", () => {
  const { w, g, ox, oz, R, T } = plateau(), u = w.units[0];
  g.setElevation(R.x, R.z, 0.5);
  for (let z = oz - 2; z <= oz + 6; z++) for (let x = ox - 2; x <= ox + 6; x++) if (Math.max(Math.abs(x - (ox + 2)), Math.abs(z - (oz + 2))) === 4) g.setElevation(x, z, -1);   // 언덕 둘레 한 칸 평지 너머 물 고리
  u.home = null; u.x = T.x + 0.5; u.z = T.z + 0.5; u.y = w.standHeight(u.x, u.z); setIdle(u, w.rnd, w, 0);
  u.inv.food = 0; u.inv.fish = 0; u.full = 30; u.coins = 0;
  const hops = []; w.on("trapHop", e => hops.push(e));
  for (let t = 0; t < TRAP_SECS + 15; t += 0.1) { u.needs.energy = 100; w.update(0.1); }
  assert.equal(hops.length, 0, "물 건너로는 안 날아감");
  assert.equal(g.get(Math.floor(u.x), Math.floor(u.z)).elevation, 0.5, "언덕 위 그대로");
});
