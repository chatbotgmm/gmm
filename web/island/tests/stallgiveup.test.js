// 제자리걸음 포기: 길을 따라가다 앞으로 못 나가는 갈매미는 보통 포기 시간(giveUp) 안에 그만두고 다른 일을 고름.
//  처음 본 곳(넓은 섬 씨앗 2 · tools/stallrepro.mjs): 상인이 (77,112)에서 저장고로 가는데 다듬은 길의 첫 꺾임이 이웃이 아닌 (83,107)이고 (77,111)에 나무.
//  dt 0.5면 한 걸음(0.45칸)이 (78,112) 귀퉁이를 건너뛰어 (78,111)에 닿아 대각선 모서리 판정(옆 칸 (77,111)이 막힘)에 걸림 → 다시 찾은 길이 칸 가운데로
//  0.35칸 돌아갔다가 0.35칸 나아가 제자리. 멈춤 감지가 2.5초마다 startPath로 길을 다시 찾으며 포기 시계(moveT)를 0으로 돌려 40초에 끝내 닿지 못했음
//  (t=2085~2622 그 자리, 배고파 쓰러짐). 여기서는 같은 모양(막힌 칸이 출발 칸 바로 위 · 첫 꺾임이 +6,−5)을 작은 격자에 만듦.
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { Grid } from "../src/world/Grid.js";
import { seededRandom } from "../src/util.js";
import { _startPathForTest as startPath } from "../src/units/unitBrain.js";

const DT = 0.5;
/** 24×24 평지 · (2,11)이 막힘(나무, cliff면 1 m 턱: 나중에 풀 수 있게) · 갈매미 하나(배부르고 기운 참, 낮) */
function cornerWorld(cliff = false) {
  const g = new Grid(24, 24, 24);
  for (let z = 0; z < 24; z++) for (let x = 0; x < 24; x++) { g.get(x, z).groundType = "Grass"; g.get(x, z).elevation = 0; }
  if (cliff) g.get(2, 11).elevation = 1;
  const w = new World(g, cliff ? [] : [{ id: "t1", defId: "tree", cells: [[2, 11]] }], seededRandom(5)); w.isNight = false;
  w.addUnitByName("기본"); const u = w.units[0]; u.full = 95; if (u.needs) u.needs.energy = 100;
  return { w, g, u };
}
/** 처음 본 자리처럼 칸 (2,12) 안 (+0.27, −0.22)에 세우고 (13,2)로 걷기 시작(GoMarket, 살 것 없음 → 닿으면 그냥 쉼) */
function startTrip(w, u) {
  u.x = 2.77; u.z = 12.28; u.y = 0;
  assert.ok(startPath(u, w, 13, 2), "길이 있음");
  u.state = "GoMarket"; u.shop = {};
}

test("제자리걸음: 앞으로 못 나가는 갈매미는 giveUp(40초) 안에 포기하고 다른 일을 고름 · 다시 찾아도 포기 시계는 이어감", () => {
  const { w, g, u } = cornerWorld();
  assert.equal(g.isWalkable(2, 11), false, "받침: 출발 칸 바로 위가 막힘");
  startTrip(w, u);
  assert.deepEqual(u.path, [[2, 12], [8, 7], [13, 2]], "받침: 다듬은 길의 첫 꺾임이 이웃 칸이 아님(대각선 우회 via는 이웃 꺾임만 고침)");
  const x0 = u.x, z0 = u.z, limit = u.giveUp;
  assert.equal(limit, 40, "짧은 길의 보통 포기 시간");
  let far = 0, prevT = -1, quit = null, stalls = 0;
  for (let t = DT; t <= limit + 20; t += DT) {
    const st = u.stallT || 0;
    w.update(DT);
    if (u.state !== "GoMarket") { quit = t; break; }
    far = Math.max(far, Math.hypot(u.x - x0, u.z - z0));
    if (st > 2 - 1e-9 && (u.stallT || 0) === 0) stalls++;                   // 멈춤 감지가 길을 다시 찾은 프레임
    assert.ok(u.moveT >= prevT, `t=${t}: 다시 찾아도 포기 시계가 줄지 않음(${prevT} → ${u.moveT})`); prevT = u.moveT;
  }
  assert.ok(far < 0.5, `받침: 이 자리에서는 앞으로 못 나감(가장 멀리 ${far.toFixed(2)}칸). followPath가 이 모서리를 지나가게 바뀌었으면 다른 막힘으로 바꿀 것`);
  assert.ok(stalls >= 5, `받침: 멈춤 감지가 여러 번 길을 다시 찾음(${stalls}번)`);
  assert.ok(quit !== null, `giveUp ${limit}초 + 20초 안에 포기해야 함(예전: 멈춤 감지가 2.5초마다 시계를 0으로 돌려 영영 못 포기)`);
  assert.ok(quit > limit - 1 && quit <= limit + 2 * DT, `보통 포기 시간에 포기(${quit}초)`);
  assert.equal(u.state, "Idle", "포기하면 쉬었다가 다음 일을 고름(setIdle)");
  assert.equal(u.path, null); assert.equal(u.goal, null);
  const quitAt = w.time; let next = null;
  while (w.time < quitAt + 30 && !next) { w.update(DT); if (u.state !== "Idle") next = u.state; }
  assert.ok(next && next !== "GoMarket", `포기한 뒤 다른 일을 고름(${next})`);
});

test("멈춤 감지로 다시 찾아도 포기 시계는 걸음을 시작한 때부터 셈 · 길이 풀리면 이어 가서 닿음(포기하지 않음)", () => {
  const { w, g, u } = cornerWorld(true);
  startTrip(w, u);
  assert.deepEqual(u.path, [[2, 12], [8, 7], [13, 2]], "받침: 나무 대신 턱이어도 같은 길");
  let at = null;
  for (let t = DT; t <= 10 && at === null; t += DT) { const st = u.stallT || 0; w.update(DT); if (st > 2 - 1e-9 && (u.stallT || 0) === 0) at = t; }
  assert.ok(at !== null, "받침: 멈춤 감지가 길을 다시 찾음");
  assert.equal(u.state, "GoMarket");
  assert.equal(u.moveT, at, `다시 찾은 뒤에도 포기 시계 = 걸은 시간(예전: 0부터 다시)`);
  g.setElevation(2, 11, 0);                                                 // 막힌 칸이 풀림 → 이제 지나감
  let arrived = false, t = at;
  while (t < u.giveUp && !arrived) { w.update(DT); t += DT; if (u.state !== "GoMarket") arrived = Math.hypot(u.x - 13.5, u.z - 2.5) < 0.1; }
  assert.ok(arrived, `포기하지 않고 끝까지 감(${u.state} ${u.x.toFixed(2)},${u.z.toFixed(2)} ${t}초)`);
});
