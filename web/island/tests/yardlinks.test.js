// 갈매미 마당 고르기·장식 주문이 길을 끊지 않는가. node --test tests/
// 왜: 마당 고르기(improve.js yard → unitBrain improveCell → World.reshape "flatten")가 비탈 길목 칸을 문 높이로 바꾸면
//     이웃과 턱이 한 단(MAX_STEP 0.25 m)을 넘어 그 너머 땅이 마을과 끊김 → 거기 있던 갈매미가 창고·시장에 못 가서 굶음.
//     (씨앗 11: 칸 0.72 → 0.9, 옆 칸 0.54 → 0.36 m 턱)
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { MAX_STEP } from "../src/config.js";
import * as IM from "../src/world/improve.js";

/** 문 아래(남쪽) 7×7칸이 문 높이와 같은 빈 땅인 집 자리를 찾아 집을 다 지어 놓음 */
function townWithHouse(seed) {
  const w = World.create(seed, seededRandom(5), { wild: true, firstGull: true }); w.instantBuild = true; w.addUnitByName("목수"); w.addUnitByName("불씨");
  const g = w.grid, c = w.center;
  const clear = (dx, dz, t) => { for (let z = dz; z <= dz + 6; z++) for (let x = dx - 3; x <= dx + 3; x++) { const k = g.get(x, z); if (!k || k.occupiedId || g.isWater(x, z) || w.isPlot(x, z) || (g.doorOwner(x, z) && !(x === dx && z === dz)) || Math.abs(k.elevation - t) > 1e-6) return false; } return true; };
  for (let r = 6; r < 40; r++) for (let k = 0; k < 64; k++) {
    const a = k / 64 * 6.283, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + Math.sin(a) * r), ck = w.check("house", x, z, 0);
    if (!ck.ok || !clear(ck.door.x, ck.door.z, ck.elevation)) continue;
    const h = w.placeBuilding("house", x, z, 0, null, 1e9).building, u = w.units.find(o => o.name === "불씨");
    u.home = h.id; h.owner = u.unitId; return { w, h, u };
  }
  throw new Error("집 자리 없음");
}
/** 문 앞 비탈 길목 Y(문 높이 + 한 단) 너머에 절벽으로 둘러싼 웅덩이 땅 P(문 높이 + 두 단). P는 Y로만 마을과 이어짐 */
function pocket(w, h, rampUp = true) {
  const { x: dx, z: dz } = h.door, t = w.grid.walkHeight(dx, dz), set = (x, z, e) => w.applyHeight(x, z, e);
  const Y = [dx, dz + 1], P = [];
  set(Y[0], Y[1], t + (rampUp ? MAX_STEP : 0));
  for (let z = dz + 2; z <= dz + 4; z++) for (let x = dx - 1; x <= dx + 1; x++) { set(x, z, t + 2 * MAX_STEP); P.push([x, z]); }
  set(dx - 1, dz + 1, t + 1.5); set(dx + 1, dz + 1, t + 1.5);                     // 마당 칸이지만 절벽(고르면 문 높이로 내려가도 P와는 0.5 m 턱)
  for (let z = dz + 1; z <= dz + 5; z++) { set(dx - 2, z, t + 1.5); set(dx + 2, z, t + 1.5); }
  for (let x = dx - 2; x <= dx + 2; x++) set(x, dz + 5, t + 1.5);
  return { Y, P, t };
}
const linked = (w, a, b) => { const cm = w.floodComps(), i = cm.at(a[0], a[1]); return i >= 0 && i === cm.at(b[0], b[1]); };

test("길 검사(World.heightKeepsLinks): 비탈 길목을 문 높이로 고르면 웅덩이 땅이 끊김 → false · 끊기지 않는 칸은 true", () => {
  const { w, h } = townWithHouse(7), bank = w.bankB(), B = [bank.door.x, bank.door.z], { Y, P, t } = pocket(w, h);
  assert.ok(linked(w, P[4], B), "처음엔 웅덩이 땅 → 은행 문이 걸어서 이어짐(Y 비탈로)");
  assert.equal(w.heightKeepsLinks(Y[0], Y[1], t), false, "Y를 문 높이로 고르면 끊김");
  assert.equal(w.heightKeepsLinks(Y[0], Y[1], t + MAX_STEP), true, "높이가 그대로면 괜찮음");
  assert.equal(w.heightKeepsLinks(h.door.x + 1, h.door.z + 1, t), true, "외딴 절벽 칸을 내리는 것은 길을 끊지 않음");
  // 검사 없이 고르면 정말 끊기는지(이 지형이 버그를 다시 만드는지) 확인하고 되돌림
  const g0 = w.grid.version; w.reshape(Y[0], Y[1], "flatten", t, 1);
  assert.ok(Math.abs(w.grid.walkHeight(...Y) - t) < 1e-6 && Math.abs(w.grid.walkHeight(...P[1]) - t) > MAX_STEP, "Y와 P 사이 턱이 한 단을 넘음");
  assert.equal(linked(w, P[4], B), false, "검사 없이 고르면 웅덩이 땅이 은행과 끊김(고치기 전 버그)");
  w.applyHeight(Y[0], Y[1], t + MAX_STEP); assert.ok(linked(w, P[4], B)); assert.notEqual(w.grid.version, g0);
  assert.equal(w.heightKeepsLinks(Y[0], Y[1], t), false, "칸을 바꾼 뒤에도 같은 답(캐시 아님)");
});

test("마당 고르기 계획: 길을 끊는 칸은 빼고 다른 마당 칸만 고름 · 그런 칸만 남으면 마당 고르기를 계획하지 않음", () => {
  const { w, h, u } = townWithHouse(7), { Y, t } = pocket(w, h);
  const plan = IM.planImprovement(w, u);
  assert.ok(plan && plan.kind === "yard", `마당 고르기 계획 ${plan?.kind}`);
  assert.ok(!plan.cells.some(([x, z]) => x === Y[0] && z === Y[1]), "길목 Y는 계획에 없음");
  assert.ok(plan.cells.length > 0 && plan.cells.every(([x, z]) => w.heightKeepsLinks(x, z, t)));
  for (const [x, z] of IM.yardCells(w, h).cells) if (!(x === Y[0] && z === Y[1])) w.applyHeight(x, z, t);   // 다른 마당 칸은 다 고름
  assert.equal(IM.yardFlat(w, h), false, "Y가 남아 마당은 덜 고름");
  const p2 = IM.planImprovement(w, u); assert.ok(!p2 || p2.kind !== "yard", "할 수 있는 마당 칸이 없으면 마당 고르기를 고르지 않음(가서 못 하고 돌아오기 되풀이 없음)");
});

test("갈매미 마당 고르기(시뮬레이션): 계획한 뒤 길목이 생겨도 괭이질 전에 다시 보고 그 칸은 그대로 둠 → 웅덩이 땅의 갈매미가 은행과 이어진 채", () => {
  const { w, h, u } = townWithHouse(7), bank = w.bankB(), B = [bank.door.x, bank.door.z];
  const { x: dx, z: dz } = h.door, t = w.grid.walkHeight(dx, dz);
  for (let x = dx - 1; x <= dx + 1; x++) w.applyHeight(x, dz + 1, t + MAX_STEP);   // 처음엔 문 앞 한 줄만 한 단 높음 → 고르기 안전(계획에 Y가 들어감)
  for (const o of w.units) o.full = 90;
  let planned = null, built = null, yardHits = [];
  w.on("improve", e => { if (e.u === u && e.kind === "yard") yardHits.push([e.x, e.z]); });
  for (let t1 = 0; t1 < 900 && !built; t1 += 0.1) {
    u.full = 90; w.update(0.1);
    if (u.improve?.kind === "yard" && !planned) {
      planned = u.improve.cells.map(c => c.join(","));
      assert.ok(planned.includes(`${dx},${dz + 1}`), "계획할 때는 Y가 안전해서 들어감");
      built = pocket(w, h);                                                       // 걸어오는 동안 지형이 바뀜(플레이어가 땅을 높임) → Y가 길목이 됨
      const o = w.units.find(v => v !== u); o.x = built.P[4][0] + 0.5; o.z = built.P[4][1] + 0.5; o.full = 90;   // 웅덩이 땅에 다른 갈매미
    }
  }
  assert.ok(built, "마당 고르기를 계획함");
  for (let t1 = 0; t1 < 120 && u.improve; t1 += 0.1) { u.full = 90; w.update(0.1); }
  assert.equal(u.improve, null, "마당 일을 끝냄");
  const { Y, P } = built;
  assert.ok(Math.abs(w.grid.walkHeight(...Y) - (t + MAX_STEP)) < 1e-6, `길목 Y 높이 그대로(${w.grid.walkHeight(...Y)})`);
  assert.ok(linked(w, P[4], B), "웅덩이 땅 → 은행 문이 여전히 이어짐");
  assert.ok(yardHits.length > 0, "다른 마당 칸은 고름");
});

test("장식 주문(orderDeco): 놓으면 길이 끊기는 자리(집 문으로 가는 한 칸 폭 길목)는 건너뜀", () => {
  const { w, h } = townWithHouse(7), g = w.grid, { x: dx, z: dz } = h.door, t = g.walkHeight(dx, dz), B = [dx, dz + 10];   // B: 물 상자 밖 바깥 땅(은행은 상자 안에 들 수 있어 기준으로 안 씀)
  // 집 둘레(문에서 7칸 안)를 물로 만들고 문 → 남쪽으로 한 칸 폭 길목(8칸)만 남김 → 문에서 2~5칸 안 빈 땅은 길목뿐이라 어디에 놓아도 집 문이 끊김
  const lane = []; for (let z = dz - 7; z <= dz + 7; z++) for (let x = dx - 7; x <= dx + 7; x++) {
    const k = g.get(x, z); if (!k || k.occupiedId || g.doorOwner(x, z)) continue;
    if (x === dx && z > dz) { w.applyHeight(x, z, t); lane.push([x, z]); } else w.applyHeight(x, z, -0.5);
  }
  for (let z = dz + 8; z <= dz + 9; z++) w.applyHeight(dx, z, t);                // 길목 끝은 바깥 땅으로 이어짐
  assert.ok(linked(w, [dx, dz], B), "처음엔 집 문 → 바깥 땅이 길목으로 이어짐");
  const blockers = lane.filter(([x, z]) => Math.abs(z - dz) >= 2 && Math.abs(z - dz) <= 5 && [0, 1, 2, 3].some(rot => { const ck = w.check("bench", x, z, rot, { free: true }); return ck.ok && !w.keepsLinks(ck.cells); }));
  assert.ok(blockers.length > 0, "world.check는 통과하지만 길을 끊는 자리가 있음(검사 없이는 여기 놓였음)");
  const n0 = w.buildings.size; let placed = null;
  for (let s = 0; s < 20 && !placed; s++) placed = IM.orderDeco(w, h, seededRandom(s));
  assert.equal(placed, null, `길목을 막는 자리에는 놓지 않음(${placed?.cells})`); assert.equal(w.buildings.size, n0);
  assert.ok(linked(w, [dx, dz], B), "집 문 → 바깥 땅이 여전히 이어짐");
});
