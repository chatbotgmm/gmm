// 제자리걸음 · 모서리 곁 걸음 · 다시 찾을 때의 포기 시간. 처음 본 곳(넓은 섬 씨앗 2 · tools/stallrepro.mjs): 상인이 (77,112)에서 저장고로 가는데
//  다듬은 길의 첫 꺾임이 이웃이 아닌 (83,107)이고 (77,111)에 나무. dt 0.5면 한 걸음(0.45칸)이 (78,112) 귀퉁이를 건너뛰어 (78,111)에 닿았고,
//  걸음 판정이 출발 칸·도착 칸만 견줘 대각선으로 보고 옆 칸 (77,111)(나무)에 막힘 → 다시 찾은 길이 칸 가운데로 0.35칸 돌아갔다가 0.35칸 나아가 제자리.
//  멈춤 감지가 2.5초마다 길을 다시 찾으며 포기 시계(moveT)를 0으로 돌려 40초에 끝내 닿지 못했음(t=2085~2622 그 자리, 배고파 쓰러짐).
//  고친 것: ① 한 걸음이 칸 경계를 하나씩만 넘음(followPath, 기준 브랜치의 고침 — 여기서는 그 걸음이 이 모서리를 지나는지만 봄)
//  ② 다시 찾아도 포기 시계를 이어 감(멈춤 감지 쪽은 0으로 돌렸었음) ③ 다시 찾아도 포기 시간(giveUp)을 줄이지 않음(unitBrain repath).
//  ①로 그 모서리는 이제 지나가므로, ②·③의 제자리걸음은 시험이 직접 만듦(jitter: 예전 버그와 같은 걸음 모양).
//  ④ 길 다듬기(lineClear)의 점이 칸 꼭짓점에 정확히 떨어지면 한쪽 옆 칸만 보아 막힌 칸 꼭짓점을 바로 지나는 직선을 받아들였음(방향이 (−3,+1)처럼
//  x·z 부호가 다르고 꼭짓점을 지나는 직선) → 걸음 판정(꼭짓점에선 두 옆 칸)과 어긋나 다시 찾기. 이제 길 다듬기도 꼭짓점에서는 두 옆 칸을 봄.
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { Grid } from "../src/world/Grid.js";
import { seededRandom } from "../src/util.js";
import { findPath } from "../src/world/pathfinding.js";
import { smoothPath, _startPathForTest as startPath, _followPathForTest as followPath } from "../src/units/unitBrain.js";

const DT = 0.5;
/** w×h 평지 · blocked 칸마다 나무(cliff면 나무 대신 1 m 턱: 걸을 수는 있지만 한 단 0.25를 넘어 못 오름) · 갈매미 하나(배부르고 기운 참, 낮) */
function flatWorld(w = 24, h = 24, blocked = [], cliff = false) {
  const g = new Grid(w, h, 24);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { g.get(x, z).groundType = "Grass"; g.get(x, z).elevation = 0; }
  if (cliff) for (const [x, z] of blocked) g.get(x, z).elevation = 1;
  const world = new World(g, cliff ? [] : blocked.map(([x, z], i) => ({ id: `t${i}`, defId: "tree", cells: [[x, z]] })), seededRandom(5)); world.isNight = false;
  world.addUnitByName("기본"); const u = world.units[0]; u.full = 95; if (u.needs) u.needs.energy = 100;
  return { w: world, g, u };
}
/** (x,z)에 세우고 (gx,gz)로 걷기 시작(GoMarket, 살 것 없음 → 닿으면 그냥 쉼) */
function startTrip(w, u, x, z, gx, gz, run = null) {
  u.x = x; u.z = z; u.y = 0;
  assert.ok(startPath(u, w, gx, gz, run), "길이 있음");
  u.state = "GoMarket"; u.shop = {};
}
/** 처음 본 모서리: (2,11)이 나무(또는 턱), 칸 (2,12) 안 (+0.27, −0.22)에서 (13,2)로 → 다듬은 길의 첫 꺾임이 이웃 아닌 (8,7) */
function cornerTrip(cliff = false) {
  const s = flatWorld(24, 24, [[2, 11]], cliff);
  startTrip(s.w, s.u, 2.77, 12.28, 13, 2);
  assert.equal(s.g.canStep(2, 12, 2, 11), false, "받침: 출발 칸 바로 위로는 못 감");
  assert.deepEqual(s.u.path, [[2, 12], [8, 7], [13, 2]], "받침: 다듬은 길의 첫 꺾임이 이웃 칸이 아님(대각선 우회 via는 이웃 꺾임만 고침)");
  return s;
}
/** 판정기(시험용, 따로 셈): 선분이 실제로 지나는 칸을 경계를 넘는 차례대로 보고 넘어갈 때마다 canStep. 꼭짓점을 바로 지나면 대각선 + 두 옆 칸.
 *  어기면 그 넘어감을 글로, 아니면 null */
function crossing(g, px, pz, qx, qz) {
  let cx = Math.floor(px), cz = Math.floor(pz); const ex = Math.floor(qx), ez = Math.floor(qz), dx = qx - px, dz = qz - pz, sx = Math.sign(dx), sz = Math.sign(dz);
  for (let k = 0; (cx !== ex || cz !== ez) && k < 64; k++) {
    const tX = sx ? ((sx > 0 ? cx + 1 : cx) - px) / dx : Infinity, tZ = sz ? ((sz > 0 ? cz + 1 : cz) - pz) / dz : Infinity;
    if (Math.abs(tX - tZ) < 1e-9) { const nx = cx + sx, nz = cz + sz; if (!(g.canStep(cx, cz, nx, nz) && g.canStep(cx, cz, nx, cz) && g.canStep(cx, cz, cx, nz))) return `꼭짓점 (${cx},${cz})→(${nx},${nz})`; cx = nx; cz = nz; }
    else if (tX < tZ) { if (!g.canStep(cx, cz, cx + sx, cz)) return `(${cx},${cz})→(${cx + sx},${cz})`; cx += sx; }
    else { if (!g.canStep(cx, cz, cx, cz + sz)) return `(${cx},${cz})→(${cx},${cz + sz})`; cz += sz; }
  }
  return null;
}
/** 다듬은 길(칸 가운데를 잇는 직선들)이 판정기를 다 지나는가 */
const planOk = (g, sx, sz, path) => { let a = [sx + 0.5, sz + 0.5]; for (const [x, z] of path) { if (crossing(g, ...a, x + 0.5, z + 0.5)) return false; a = [x + 0.5, z + 0.5]; } return true; };
/** 길찾기 없이 followPath만으로 걸음(배고픔·밤 등 다른 일 없이). 프레임마다 실제로 간 선(지난 꺾임 포함)을 판정기로 봄 */
function walk(w, u, dt, maxT = 60) {
  let t = 0, repaths = 0, arrived = false; const bad = [], cells = new Set();
  while (t < maxT) {
    const x0 = u.x, z0 = u.z, p0 = u.path, i0 = u.pathIndex;
    arrived = followPath(u, dt, w, w.rnd); t += dt; cells.add(`${Math.floor(u.x)},${Math.floor(u.z)}`);
    if (u.path === p0 && u.path) {
      const pts = [[x0, z0]]; for (let k = i0; k < u.pathIndex; k++) pts.push([p0[k][0] + 0.5, p0[k][1] + 0.5]); pts.push([u.x, u.z]);
      for (let k = 0; k + 1 < pts.length; k++) { const v = crossing(w.grid, ...pts[k], ...pts[k + 1]); if (v) bad.push(v); }
    } else if (u.path) repaths++;
    if (arrived || !u.path) break;
  }
  return { arrived, t, repaths, bad, cells };
}
/** 앞에 제 칸 가운데를 끼워 넣어 '칸 가운데로 돌아갔다가 남은 걸음만큼 다시 나아감'을 만듦(예전 모서리 버그에서 다시 찾은 길이 하던 것).
 *  칸 가운데를 지난 자리(앞쪽으로 0.35칸쯤)면 한 프레임에 거의 제자리 → 멈춤 감지가 2.5초마다 길을 다시 찾음 */
function jitter(u) {
  const c = [Math.floor(u.x), Math.floor(u.z)], cur = u.path?.[u.pathIndex];
  if (cur && (cur[0] !== c[0] || cur[1] !== c[1]) && Math.hypot(u.x - c[0] - 0.5, u.z - c[1] - 0.5) > 1e-6) u.path.splice(u.pathIndex, 0, c);
}
const stalled = (st, u) => st > 2 - 1e-9 && (u.stallT || 0) === 0;      // 이 프레임에 멈춤 감지가 길을 다시 찾음(앞 프레임 stallT가 2를 넘을 참이었고 0이 됨)

test("모서리 곁 직선: 칸 가운데를 벗어난 자리에서도 다듬은 길을 그대로 걸어 감 — 길을 다시 찾지 않고, 막힌 칸·턱을 지나지 않음(예전: dt 0.5에서 제자리걸음)", () => {
  for (const cliff of [false, true]) for (const dt of [0.5, 0.25, 0.1, 1 / 60]) {
    const { w, u } = cornerTrip(cliff), [x0, z0] = [u.x, u.z], k = `${cliff ? "턱" : "나무"} dt ${dt}`;
    const len = Math.hypot(2.5 - x0, 12.5 - z0) + Math.hypot(6, 5) + Math.hypot(5, 5);   // 칸 가운데 → (8,7) → (13,2)
    const r = walk(w, u, dt);
    assert.ok(r.arrived && Math.hypot(u.x - 13.5, u.z - 2.5) < 0.1, `${k}: (13,2)에 닿음(${u.x.toFixed(2)},${u.z.toFixed(2)} ${r.t.toFixed(2)}초)`);
    assert.equal(r.repaths, 0, `${k}: 길을 다시 찾지 않음(앞이 막히지도 멈추지도 않음)`);
    assert.deepEqual(r.bad, [], `${k}: 실제로 지난 칸마다 넘어갈 수 있음`);
    assert.ok(r.t <= len / 1.4 + 2 * dt, `${k}: 쉬지 않고 걸은 시간 안(${r.t.toFixed(2)}초 ≤ ${(len / 1.4).toFixed(2)}초 + 두 프레임)`);   // 시험 갈매미는 모델 정보가 없어 기본 속도 1.4칸/초
  }
});

test("길 다듬기: 칸 꼭짓점을 바로 지나는 직선은 두 옆 칸을 다 지날 수 있을 때만 받아들임(대각선 걸음과 같은 규칙) — 걸음 판정과 어긋나지 않음", () => {
  // (5,3)→(2,4)처럼 x·z 부호가 다른 방향의 직선은 칸 꼭짓점 (4,4)를 정확히 지남. 그 꼭짓점에 붙은 (3,3)이 나무면
  // 예전 lineClear는 꼭짓점에 떨어진 점을 (4,4) 칸으로 보아 (3,3)을 보지 않고 [[2,4]] 한 줄로 다듬었음(걸음 판정은 막아 다시 찾기)
  const trips = [[5, 3, 2, 4], [2, 4, 5, 3], [3, 5, 4, 2], [4, 2, 3, 5]];
  for (const tree of [true, false]) {
    const { w, g, u } = flatWorld(10, 10, tree ? [[3, 3]] : []);
    for (const [sx, sz, gx, gz] of trips) {
      const k = `${tree ? "나무 (3,3)" : "빈 땅"} (${sx},${sz})→(${gx},${gz})`, sm = smoothPath(g, sx, sz, findPath(g, sx, sz, gx, gz));
      assert.ok(planOk(g, sx, sz, sm), `${k}: 다듬은 길 ${JSON.stringify(sm)}이 막힌 칸 꼭짓점을 스치지 않음`);
      if (!tree) assert.deepEqual(sm, [[gx, gz]], `${k}: 막힌 칸이 없으면 예전처럼 한 줄`);
      else assert.equal(sm.length, 2, `${k}: 꺾임 하나를 더 둠(${JSON.stringify(sm)})`);
      u.x = sx + 0.5; u.z = sz + 0.5; u.stallT = 0; u.repaths = 0; assert.ok(startPath(u, w, gx, gz));
      const r = walk(w, u, DT);
      assert.ok(r.arrived, `${k}: 닿음`); assert.equal(r.repaths, 0, `${k}: 걸음 판정과 어긋나지 않아 다시 찾지 않음`); assert.deepEqual(r.bad, [], k);
    }
  }
});

test("계단: 앞뒤로만 오르내림 — 계단 옆·모서리로는 드나들지 않고, 다듬은 길 그대로 다시 찾지 않고 닿음", () => {
  // 16×16 · z ≤ 5는 1 m 대지(그냥은 못 오름) · (8,6)이 계단(남쪽 (8,7)에서 올라 북쪽 (8,5)로 나감. 다 지은 계단과 같은 차지 정보)
  const { w, g, u } = flatWorld(16, 16);
  for (let z = 0; z <= 5; z++) for (let x = 0; x < 16; x++) g.get(x, z).elevation = 1;
  g.occupy([[8, 6]], "stairs", { kind: "building", walkable: true, surface: 0, ramp: { dx: 0, dz: -1, bx: 8, bz: 5, h0: 0, h1: 1 } });
  assert.ok(g.canStep(8, 7, 8, 6) && g.canStep(8, 6, 8, 5), "받침: 앞에서 올라 뒤로 나감");
  assert.ok(!g.canStep(7, 6, 8, 6) && !g.canStep(9, 6, 8, 6) && !g.canStep(8, 6, 7, 6), "받침: 옆으로는 못 드나듦");
  const trips = [[2.3, 12.8, 13, 1], [13.7, 13.2, 2, 2], [8.2, 14.6, 8, 0], [3.5, 1.5, 12, 14], [12.6, 2.4, 1, 13], [5.77, 8.28, 11, 2]];
  for (const dt of [DT, 1 / 60]) for (const [sx, sz, gx, gz] of trips) {
    const k = `dt ${dt.toFixed(3)} (${sx},${sz})→(${gx},${gz})`;
    u.x = sx; u.z = sz; u.stallT = 0; u.repaths = 0; assert.ok(startPath(u, w, gx, gz), `${k}: 길이 있음`);
    const r = walk(w, u, dt);
    assert.ok(r.arrived && Math.hypot(u.x - gx - 0.5, u.z - gz - 0.5) < 0.1, `${k}: 닿음`);
    assert.ok(r.cells.has("8,6"), `${k}: 계단을 지남`);
    assert.deepEqual(r.bad, [], `${k}: 실제로 지난 칸마다 넘어갈 수 있음(계단 옆·모서리로 드나들지 않음)`);
    assert.equal(r.repaths, 0, `${k}: 다시 찾지 않음`);
  }
});

test("모서리 가로지르기는 그대로 막힘: 두 옆 칸이 다 막힌 대각선 틈은 꼭짓점 바로 곁에서도 빠져나가지 못하고 돌아서 감", () => {
  // 칸 (2,12) → (3,11) 대각선 틈. 두 옆 칸 (3,12)·(2,11)이 나무. 꼭짓점 (3,12)에서 0.03~0.05칸 떨어진 세 자리(꼭짓점을 바로 지남 · x 경계 먼저 · z 경계 먼저)
  for (const [x, z] of [[2.97, 12.03], [2.95, 12.03], [2.97, 12.05]]) {
    const { w, g, u } = flatWorld(24, 24, [[3, 12], [2, 11]]);
    startTrip(w, u, x, z, 3, 11);
    u.path = [[3, 11]]; u.pathIndex = 0;                                       // 틈으로 곧장 가는 길을 억지로 줌(길찾기·길 다듬기는 이 길을 내지 않음)
    let prev = [2, 12], t = 0, squeezed = false;
    while (u.state === "GoMarket" && t < 30) {
      w.update(0.05); t += 0.05;
      const c = [Math.floor(u.x), Math.floor(u.z)];
      if (Math.abs(c[0] - prev[0]) === 1 && Math.abs(c[1] - prev[1]) === 1 && !(g.canStep(prev[0], prev[1], c[0], prev[1]) && g.canStep(prev[0], prev[1], prev[0], c[1]))) squeezed = true;
      prev = c;
    }
    assert.ok(!squeezed, `(${x},${z}): 두 옆 칸이 막힌 대각선으로 넘어가지 않음`);
    assert.ok(Math.hypot(u.x - 3.5, u.z - 11.5) < 0.1, `(${x},${z}): 돌아서 (3,11)에 닿음(${u.state} ${u.x.toFixed(2)},${u.z.toFixed(2)} ${t.toFixed(2)}초)`);
    assert.ok(t > 2, `(${x},${z}): 돌아가는 길이라 곧장(0.7칸)보다 오래 걸림(${t.toFixed(2)}초)`);
  }
});

test("새 건물이 길을 막아 다시 찾아도 포기 시간은 처음 길 기준으로 남음 · 포기 시계는 이어 감(예전: giveUp이 남은 길로 줄어 9칸 앞에서 포기)", () => {
  const { w, g, u } = flatWorld(80, 24);
  startTrip(w, u, 2.5, 12.5, 75, 12, false);                                 // 73칸 걷기
  const limit = u.giveUp;
  assert.ok(Math.abs(limit - (73 / 1.4 * 1.6 + 5)) < 1e-9, `받침: 먼 길의 포기 시간(${limit})`);
  let walled = null, p1 = null, prevT = -1;
  while (u.state === "GoMarket" && w.time < 200) {
    if (!walled && u.moveT >= 45) {                                          // 40초를 넘게 걸은 뒤 바로 앞에 벽(새 건물)
      walled = Math.floor(u.x) + 2; p1 = u.path;
      g.occupy([10, 11, 12, 13, 14].map(z => [walled, z]), "wall", { walkable: false });
    }
    w.update(DT);
    if (u.state === "GoMarket") {
      assert.ok(u.moveT >= prevT, `다시 찾아도 포기 시계가 줄지 않음(${prevT} → ${u.moveT})`); prevT = u.moveT;
      assert.equal(u.giveUp, limit, "다시 찾아도 포기 시간이 줄지 않음(예전: 남은 길로 재어 40)");
    }
  }
  assert.ok(walled !== null && u.path !== p1, "받침: 벽에 막혀 길을 다시 찾음");
  assert.ok(Math.hypot(u.x - 75.5, u.z - 12.5) < 0.1, `포기하지 않고 끝까지 감(${u.state} ${u.x.toFixed(2)},${u.z.toFixed(2)})`);
});

test("제자리걸음(까닭이 무엇이든): 멈춤 감지가 길을 다시 찾아도 포기 시계는 이어 가 giveUp(40초)에 포기하고 다른 일을 고름", () => {
  const { w, u } = flatWorld(24, 24);
  startTrip(w, u, 2.77, 12.28, 13, 2);                                       // 칸 가운데에서 앞쪽으로 0.35칸: 매 프레임 0.35 돌아갔다가 0.35 나아감
  const x0 = u.x, z0 = u.z, limit = u.giveUp;
  assert.equal(limit, 40, "짧은 길의 보통 포기 시간");
  let far = 0, prevT = -1, quit = null, stalls = 0;
  for (let t = DT; t <= limit + 20; t += DT) {
    jitter(u); const st = u.stallT || 0;
    w.update(DT);
    if (u.state !== "GoMarket") { quit = t; break; }
    far = Math.max(far, Math.hypot(u.x - x0, u.z - z0));
    if (stalled(st, u)) stalls++;
    assert.ok(u.moveT >= prevT, `t=${t}: 다시 찾아도 포기 시계가 줄지 않음(${prevT} → ${u.moveT})`); prevT = u.moveT;
  }
  assert.ok(far < 0.5, `받침: 앞으로 못 나감(가장 멀리 ${far.toFixed(2)}칸)`);
  assert.ok(stalls >= 5, `받침: 멈춤 감지가 여러 번 길을 다시 찾음(${stalls}번)`);
  assert.ok(quit !== null, `giveUp ${limit}초 + 20초 안에 포기해야 함(예전: 멈춤 감지가 2.5초마다 시계를 0으로 돌려 영영 못 포기)`);
  assert.ok(quit > limit - 1 && quit <= limit + 2 * DT, `보통 포기 시간에 포기(${quit}초)`);
  assert.equal(u.state, "Idle", "포기하면 쉬었다가 다음 일을 고름(setIdle)");
  assert.equal(u.path, null); assert.equal(u.goal, null);
  const quitAt = w.time; let next = null;
  while (w.time < quitAt + 30 && !next) { w.update(DT); if (u.state !== "Idle") next = u.state; }
  assert.ok(next && next !== "GoMarket", `포기한 뒤 다른 일을 고름(${next})`);
});

test("멈춤 감지로 다시 찾아도 포기 시간을 줄이지 않고 시계는 걸음을 시작한 때부터 셈 · 제자리걸음이 풀리면 이어 가서 닿음", () => {
  const { w, u } = flatWorld(80, 24);
  startTrip(w, u, 2.5, 12.5, 75, 12, false);
  const limit = u.giveUp; let t = 0;
  // 40초를 넘게 걸은 뒤 칸 가운데를 앞쪽으로 0.28~0.42칸 지난 자리(jitter로 한 프레임에 0.14칸 = 걸음의 20% 못 감)에서 제자리걸음 시작
  while (!(u.moveT >= 45 && u.x - Math.floor(u.x) - 0.5 > 0.28 && u.x - Math.floor(u.x) - 0.5 < 0.42)) { w.update(DT); t += DT; assert.ok(t < 60, "받침: 그런 자리를 지남"); }
  let at = null;
  while (at === null && t < 60) { jitter(u); const st = u.stallT || 0; w.update(DT); t += DT; if (stalled(st, u)) at = t; }
  assert.ok(at !== null, "받침: 멈춤 감지가 길을 다시 찾음");
  assert.equal(u.state, "GoMarket");
  assert.equal(u.moveT, at, "다시 찾은 뒤에도 포기 시계 = 걸은 시간(예전: 0부터 다시)");
  assert.equal(u.giveUp, limit, `포기 시간이 남은 길로 줄지 않음(예전: 40 → 이미 ${at}초라 곧바로 포기)`);
  while (u.state === "GoMarket" && t < limit) { w.update(DT); t += DT; }
  assert.ok(Math.hypot(u.x - 75.5, u.z - 12.5) < 0.1, `포기하지 않고 끝까지 감(${u.state} ${u.x.toFixed(2)},${u.z.toFixed(2)} ${t}초)`);
});
