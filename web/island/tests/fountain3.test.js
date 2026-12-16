// 분수 3×3(2026-12-05): 크기·비용 · 돌길 둥근 줄 가운데 · 예전 저장의 2×2 분수 넓히기(넓힐 수 있으면 3×3, 아니면 2×2 그대로) · 겹침 없음 · 옮기기·되돌리기. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { plazaSlots } from "../src/render/groundPattern.js";
import { growSpots, FOUNT_SAVE } from "../src/world/fountainSize.js";
import { defOf } from "../src/world/sizedDef.js";

function town() {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.instantBuild = true;
  for (const n of ["목수", "미니"]) w.addUnitByName(n);
  w.bank.vault = 1e6; w.rank = 3;
  return w;
}
/** 가운데에서 가까운 순으로 ok(x, z)가 참인 칸 */
function near(w, ok, from = w.center, R = 60) {
  for (let r = 4; r < R; r++) for (let k = 0; k < 8 * r; k++) { const a = k / (8 * r) * 6.283, x = Math.floor(from.x + Math.cos(a) * r), z = Math.floor(from.z + Math.sin(a) * r); if (ok(x, z)) return [x, z]; }
  return null;
}
/** (x, z)를 왼위로 하는 R칸 둘레가 모두 평평한 빈 땅(갈매미·문·밭·물 없음) */
const clearAround = (w, x, z, R = 4) => {
  const g = w.grid, e = g.get(x, z)?.elevation; if (e === undefined) return false;
  for (let dz = -R; dz <= R + 1; dz++) for (let dx = -R; dx <= R + 1; dx++) { const cx = x + dx, cz = z + dz, c = g.get(cx, cz);
    if (!c || g.isWater(cx, cz) || c.occupiedId || g.doorOwner(cx, cz) || w.isPlot(cx, cz) || Math.abs(c.elevation - e) > 1e-6 || w.unitOn([[cx, cz]])) return false; }
  return true;
};
/** 예전 저장 흉내: 지금 마을 저장에서 fount 표시를 빼고 2×2 분수(왼위 x, z)를 넣음 */
function legacySave(w, x, z) {
  const j = JSON.parse(JSON.stringify(w.serialize()));
  delete j.fount;
  j.buildings.push({ id: "bOldF", defId: "fountain", x, z, rot: 0, hits: 1e9, interior: { w: 1, d: 1, floor: "WoodDeck", wallpaper: "cream", furniture: [] }, owner: null, fee: 0, order: null });
  return j;
}
const noOverlap = w => { const seen = new Map(); for (const b of w.buildings.values()) for (const [x, z] of b.cells) { const k = `${x},${z}`; if (seen.has(k)) return `${k}: ${seen.get(k)} · ${b.id}`; seen.set(k, b.id); assert.equal(w.grid.get(x, z).occupiedId, b.id, `${k} 격자 차지`); } return ""; };

test("분수는 3×3 · 돌 4 · 공사 5, 새로 지으면 9칸", () => {
  const def = BUILDINGS.fountain;
  assert.deepEqual(def.footprint, { w: 3, d: 3 }); assert.deepEqual(def.cost, { stone: 4 }); assert.equal(def.work, 5);
  const w = town(), s = near(w, (x, z) => clearAround(w, x, z) && w.check("fountain", x, z, 0).ok); assert.ok(s, "자리");
  const r = w.placeBuilding("fountain", s[0], s[1], 0); assert.ok(r.ok, r.reason);
  const b = r.building; assert.equal(b.cells.length, 9); assert.ok(!b.small); assert.equal(defOf(b), def);
  assert.deepEqual(b.door, { x: s[0] + 1, z: s[1] + 3 }, "문 앞 = 앞쪽 가운데 칸");
  assert.equal(noOverlap(w), "");
  const j = w.serialize(); assert.equal(j.fount, FOUNT_SAVE); assert.ok(!("small" in j.buildings.find(o => o.id === b.id)));
  const w2 = World.fromJSON(JSON.parse(JSON.stringify(j)), seededRandom(5)), b2 = w2.buildings.get(b.id);
  assert.equal(b2.cells.length, 9, "새 저장의 3×3은 그대로"); assert.deepEqual([b2.x, b2.z], s);
});

test("돌길 둥근 줄: 3×3은 가운데 칸 한가운데(왼위 + 1.5), 안쪽 반지름 = 모델 반지름 1.425 m · 2×2는 예전 그대로", () => {
  const [a] = plazaSlots([{ x: 10, z: 20, w: 3, d: 3 }]);
  assert.equal(a[0], 11.5); assert.equal(a[1], 21.5); assert.ok(Math.abs(a[2] - 1.425) < 1e-9);
  const [s] = plazaSlots([{ x: 10, z: 20, w: 2, d: 2 }]); assert.equal(s[0], 11); assert.ok(Math.abs(s[2] - 0.95) < 1e-9);
  assert.ok(a[3] - a[2] > 4.9 && Math.abs((a[3] - a[2]) - (s[3] - s[2])) < 1e-9, "둘레 돌길 폭은 같음(15줄 = 5 m)");
});

test("예전 저장의 2×2 분수: 둘레가 비어 있으면 3×3으로 넓어지고(원래 칸을 모두 덮음, 문 앞 칸 그대로), 다시 저장하면 3×3", () => {
  const w = town(), s = near(w, (x, z) => clearAround(w, x, z)); assert.ok(s, "빈 자리");
  const j = legacySave(w, s[0], s[1]), w2 = World.fromJSON(j, seededRandom(5)), b = w2.buildings.get("bOldF");
  assert.ok(b, "분수가 남아 있음"); assert.ok(!b.small, "넓어짐"); assert.equal(b.cells.length, 9);
  for (const [x, z] of [[s[0], s[1]], [s[0] + 1, s[1]], [s[0], s[1] + 1], [s[0] + 1, s[1] + 1]]) assert.ok(b.cells.some(c => c[0] === x && c[1] === z), `원래 칸 ${x},${z}`);
  assert.deepEqual(b.door, { x: s[0] + 1, z: s[1] + 2 }, "문 앞 칸이 그대로인 자리를 고름(뒤로 한 칸 넓힘)");
  assert.equal(noOverlap(w2), "");
  assert.ok(w2.isDone(b), "다 지은 채");
  const j2 = w2.serialize(); assert.equal(j2.fount, FOUNT_SAVE); assert.ok(!j2.buildings.find(o => o.id === "bOldF").small);
  const w3 = World.fromJSON(JSON.parse(JSON.stringify(j2)), seededRandom(9)); assert.deepEqual(w3.buildings.get("bOldF").cells, b.cells, "다시 불러와도 같은 3×3");
});

test("예전 저장의 2×2 분수: 넓힐 네 자리가 모두 막혀 있으면 2×2 그대로(small) · 아무것도 겹치거나 사라지지 않음 · 저장·불러오기에도 2×2", () => {
  const w = town(), s = near(w, (x, z) => clearAround(w, x, z)); assert.ok(s, "빈 자리");
  const [x, z] = s;
  // 3×3 자리 넷은 모두 원래 줄(z)의 왼쪽 칸(x−1) 또는 오른쪽 칸(x+2)을 씀 → 둘 다 가로등으로 막음
  for (const [lx, rot] of [[x - 1, 3], [x + 2, 1]]) { const r = w.placeBuilding("streetlamp", lx, z, rot, null, 1e9); assert.ok(r.ok, r.reason); }
  const lamps = [...w.buildings.values()].filter(b => b.defId === "streetlamp").map(b => ({ id: b.id, cells: JSON.stringify(b.cells) }));
  const j = legacySave(w, x, z), w2 = World.fromJSON(j, seededRandom(5)), b = w2.buildings.get("bOldF");
  assert.ok(b, "분수가 남아 있음"); assert.ok(b.small, "2×2로 남음"); assert.equal(b.cells.length, 4);
  assert.deepEqual(defOf(b).footprint, { w: 2, d: 2 }, "그리기도 2×2 크기");
  assert.deepEqual([b.x, b.z], [x, z]); assert.deepEqual(b.door, { x: x + 1, z: z + 2 });
  for (const l of lamps) assert.equal(JSON.stringify(w2.buildings.get(l.id).cells), l.cells, "가로등 그대로");
  assert.equal(noOverlap(w2), "");
  const j2 = w2.serialize(); assert.equal(j2.buildings.find(o => o.id === "bOldF").small, 1);
  const w3 = World.fromJSON(JSON.parse(JSON.stringify(j2)), seededRandom(9)), b3 = w3.buildings.get("bOldF");
  assert.ok(b3.small); assert.equal(b3.cells.length, 4, "다시 불러와도 2×2(새 저장이라 넓혀 보지 않음)");
});

test("넓힐 때 놓은 꽃·덤불이 있는 칸은 덮지 않고 다른 자리를 고름(잃는 것 없음)", () => {
  const w = town(), s = near(w, (x, z) => clearAround(w, x, z)); assert.ok(s);
  const [x, z] = s;
  const r2 = w.placeDecor("flower", x, z - 1, { free: true }); assert.ok(r2.ok, r2.reason);   // 뒤쪽 줄(z−1)의 x 칸: 뒤로 넓히는 두 자리(문 앞 그대로인 자리 포함)를 모두 막음 → 앞으로 넓혀야 함
  const j = legacySave(w, x, z);
  const w2 = World.fromJSON(j, seededRandom(5)), b = w2.buildings.get("bOldF");
  assert.equal(w2.decor.add.has(`${x},${z - 1}`), true, "꽃 그대로");
  assert.ok(!b.cells.some(([cx, cz]) => cx === x && cz === z - 1));
  assert.ok(!b.small && b.cells.length === 9, "남은 자리로 넓힘"); assert.equal(b.door.z, z + 3, "앞으로 넓혀 문 앞도 한 칸 앞으로");
  assert.equal(noOverlap(w2), "");
});

test("2×2로 남은 분수를 옮기면 3×3이 되고, ↶ 되돌리면 2×2로 제자리", () => {
  const w = town(), s = near(w, (x, z) => clearAround(w, x, z)); assert.ok(s);
  const [x, z] = s;
  for (const [lx, rot] of [[x - 1, 3], [x + 2, 1]]) assert.ok(w.placeBuilding("streetlamp", lx, z, rot, null, 1e9).ok);
  const w2 = World.fromJSON(legacySave(w, x, z), seededRandom(5)), b = w2.buildings.get("bOldF"); assert.ok(b.small);
  assert.equal(growSpots(w2, b).length, 0, "넓힐 자리 없음");
  const to = near(w2, (ax, az) => Math.hypot(ax - x, az - z) > 8 && w2.moveBuilding(b.id, ax, az, 0, { dry: true }).ok, { x, z }); assert.ok(to, "옮길 자리");
  const r = w2.moveBuilding(b.id, to[0], to[1], 0); assert.ok(r.ok, r.reason);
  assert.ok(!b.small); assert.equal(b.cells.length, 9); assert.equal(noOverlap(w2), "");
  const u = w2.undoMove(r.undo); assert.ok(u.ok, u.reason);
  assert.ok(b.small); assert.equal(b.cells.length, 4); assert.deepEqual([b.x, b.z], [x, z]); assert.equal(noOverlap(w2), "");
});
