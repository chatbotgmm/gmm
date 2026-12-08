// 마당 고르기가 걷는 길을 끊지 않음(#60): 문 높이로 고르면 이웃과 두 단 이상 벌어져 갈 수 있던 칸이 갇히는 마당 칸은 건너뜀
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as IM from "../src/world/improve.js";

const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

test("마당 고르기: 고르면 옆 칸이 절벽에 갇히는 마당 칸은 그대로 두고, 나머지 마당은 고름", () => {
  const w = World.create(7, seededRandom(6), { wild: true, firstGull: true }); w.instantBuild = true; w.addUnitByName("꽃");
  const c = w.center, sp = (d, x0, z0) => { for (let r = 0; r < 30; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); if (w.check(d, x, z, 0).ok) return [x, z]; } return null; };
  const q = sp("house", c.x + 12, c.z + 10), h = w.placeBuilding("house", q[0], q[1], 0).building, u = w.units.find(o => o.name === "꽃"); u.home = h.id; h.owner = u.unitId;
  const g = w.grid, { cells, target } = IM.yardCells(w, h), inYard = new Set(cells.map(([x, z]) => `${x},${z}`)), d = h.door;
  const free = (x, z) => g.inBounds(x, z) && !g.isWater(x, z) && w.canReshape(x, z) && !inYard.has(`${x},${z}`) && !(x === d.x && z === d.z);
  // 마당 칸 C 바깥의 칸 N: N의 다른 이웃은 절벽(+2)으로 막아 C로만 드나들게
  let pick = null;
  for (const [cx, cz] of cells) { for (const [dx, dz] of D4) { const nx = cx + dx, nz = cz + dz; if (!free(nx, nz)) continue;
    const others = D4.map(([ex, ez]) => [nx + ex, nz + ez]).filter(([x, z]) => !(x === cx && z === cz)); if (others.every(([x, z]) => free(x, z))) { pick = { C: [cx, cz], N: [nx, nz], others }; break; } } if (pick) break; }
  assert.ok(pick, "시험 자리");
  const { C, N, others } = pick;
  for (const [x, z] of others) w.applyHeight(x, z, target + 2);
  w.applyHeight(C[0], C[1], target + 0.25); w.applyHeight(N[0], N[1], target + 0.5);   // 문(target) → C(+0.25) → N(+0.5): 한 단씩이라 걸어 오름
  const other = cells.find(([x, z]) => Math.abs(x - C[0]) + Math.abs(z - C[1]) > 1 && D4.every(([ex, ez]) => !(x + ex === N[0] && z + ez === N[1])));
  w.applyHeight(other[0], other[1], target + 0.5);                                      // 고를 수 있는 다른 마당 칸
  const linked = () => w.comps().at(N[0], N[1]) >= 0 && w.comps().at(N[0], N[1]) === w.comps().at(d.x, d.z);
  assert.ok(linked(), "처음엔 문에서 N까지 걸어서 감");
  const plan = IM.planImprovement(w, u); assert.ok(plan && plan.kind === "yard", "마당 계획");
  assert.ok(!plan.cells.some(([x, z]) => x === C[0] && z === C[1]), "길을 끊을 마당 칸은 계획에서 뺌");
  let yard = false; w.on("improve", e => { if (e.u === u && e.kind === "yard") yard = true; });
  for (let t = 0; t < 400; t += 0.1) { u.full = 90; w.update(0.1); if (!linked()) break; }
  assert.ok(linked(), "마당을 골라도 N이 갇히지 않음");
  assert.ok(yard, "다른 마당 칸은 고름");
  assert.ok(Math.abs(g.get(other[0], other[1]).elevation - target) < 0.01, "고를 수 있는 칸은 문 높이가 됨");
  assert.ok(Math.abs(g.get(C[0], C[1]).elevation - (target + 0.25)) < 0.01, "C는 그대로");
});
