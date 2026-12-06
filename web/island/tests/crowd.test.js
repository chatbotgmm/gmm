// 🐦 갈매미끼리 비켜 가기(units/crowd.js, render/peekLife.js): 마주 오면 옆으로 비켜 가고, 좁은 곳은 한쪽이 기다리고, 서로 기다리다 멈춰 버리지 않음.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Grid } from "../src/world/Grid.js";
import { Crowd, CROWD, steer, bodyR, narrowAt } from "../src/units/crowd.js";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { PeekLife } from "../src/render/peekLife.js";
import { interiorOf } from "../src/world/interiors.js";

/** 작은 땅(모두 걸을 수 있음) + 막을 칸(물) */
function field(w, h, water = []) { const g = new Grid(w, h, w); for (const [x, z] of water) g.get(x, z).elevation = -5; return { grid: g, buildings: new Map(), units: [], guests: [], crowd: new Crowd(), time: 0 }; }
/** 몸들을 각자 목표점으로 곧게 걷게(걸음마다 steer) → 가장 가까웠던 거리 · 도착했나 · 걸린 시간 */
function walk(world, bodies, secs = 30, dt = 0.05, speed = 1) {
  world.units = bodies; let minD = Infinity, t = 0;
  for (; t < secs; t += dt) {
    world.crowd.rebuild(world); world.time = t;
    let all = true;
    for (const b of bodies) {
      const [gx, gz] = b.to, dx = gx - b.x, dz = gz - b.z, d = Math.hypot(dx, dz); if (d < 0.05) continue; all = false;
      const s = Math.min(d, speed * dt), ex = b.x + dx / d * s, ez = b.z + dz / d * s;
      b.path = [[Math.floor(gx), Math.floor(gz)]]; b.pathIndex = 0;
      const av = steer(world, b, ex, ez, dt, { last: true, goal: b.to });
      if (av?.arrive) { b.to = [b.x, b.z]; continue; }
      if (av) { if (Math.hypot(av.x - b.x, av.z - b.z) > 1e-6) b.heading = Math.atan2(av.x - b.x, av.z - b.z); b.x = av.x; b.z = av.z; }
      world.crowd.move(b);
    }
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) minD = Math.min(minD, Math.hypot(bodies[i].x - bodies[j].x, bodies[i].z - bodies[j].z) / (bodyR(bodies[i]) + bodyR(bodies[j])));
    if (all) break;
  }
  return { minD, t, done: bodies.every(b => Math.hypot(b.to[0] - b.x, b.to[1] - b.z) < 0.05) };
}
const gull = (id, x, z, to, scale = 1) => ({ unitId: id, x, z, y: 0, to, scale, state: "Wander", heading: Math.atan2(to[0] - x, to[1] - z) });

test("넓은 곳에서 마주 오면 서로 옆으로 비켜 지나감(겹치지 않고 둘 다 도착)", () => {
  const w = field(20, 20), a = gull("a", 2.5, 10.5, [17.5, 10.5]), b = gull("b", 17.5, 10.5, [2.5, 10.5]);
  const r = walk(w, [a, b]);
  assert.ok(r.done, "둘 다 도착"); assert.ok(r.minD >= 0.95, `가장 가까울 때 ${r.minD.toFixed(2)} × 반지름 합`);
  assert.ok(r.t < 15 * 1.25, `너무 오래 걸림 ${r.t.toFixed(1)}초(곧게 15초)`);
});
test("자이언트와 미니도 몸 크기만큼 떨어져 지나감", () => {
  const w = field(20, 20), a = gull("a", 2.5, 10.5, [17.5, 10.5], 1.88), b = gull("b", 17.5, 10.6, [2.5, 10.6], 0.29);
  const r = walk(w, [a, b]); assert.ok(r.done); assert.ok(r.minD >= 0.95, `${r.minD.toFixed(2)}`);
});
test("엇갈려 지나가기(십자로)", () => {
  const w = field(20, 20), a = gull("a", 2.5, 10.5, [17.5, 10.5]), b = gull("b", 10.5, 3.5, [10.5, 17.5]);
  const r = walk(w, [a, b]); assert.ok(r.done); assert.ok(r.minD >= 0.9, `${r.minD.toFixed(2)}`);
});
test("서 있는 갈매미는 돌아서 지나감", () => {
  const w = field(20, 20), a = gull("a", 2.5, 10.5, [17.5, 10.5]), s = gull("s", 10.5, 10.5, [10.5, 10.5]); s.state = "Fish";
  const r = walk(w, [a, s]); assert.ok(r.done); assert.ok(r.minD >= 0.95, `${r.minD.toFixed(2)}`);
  assert.equal(s.x, 10.5, "일하는 갈매미는 안 밀림");
});
test("한 칸 다리에서 마주침: 한쪽이 기다리고(서로 기다려 멈추지 않음) 둘 다 건넘", () => {
  const water = []; for (let x = 6; x <= 13; x++) for (let z = 0; z < 20; z++) if (z !== 10) water.push([x, z]);   // 6~13칸은 z=10 한 줄만 땅
  const w = field(20, 20, water); assert.ok(narrowAt(w, 9.5, 10.5)); assert.ok(!narrowAt(w, 3.5, 10.5));
  const a = gull("a", 3.5, 10.5, [16.5, 10.5]), b = gull("b", 16.5, 10.5, [3.5, 10.5]);
  const r = walk(w, [a, b], 60); assert.ok(r.done, "둘 다 건넘"); assert.ok(r.t < 40, `${r.t.toFixed(1)}초`);
});
test("같은 쪽으로 가면 앞 갈매미를 뒤따름(앞지르며 파고들지 않음)", () => {
  const w = field(20, 20), a = gull("a", 3.0, 10.5, [17.5, 10.5]), b = gull("b", 3.8, 10.5, [17.5, 10.5]);
  const r = walk(w, [a, b], 40, 0.05, 1); assert.ok(r.minD >= 0.9, `${r.minD.toFixed(2)}`);
});
test("결정적: 같은 출발이면 같은 자리(난수 없음)", () => {
  const run = () => { const w = field(20, 20), a = gull("a", 2.5, 10.5, [17.5, 10.5]), b = gull("b", 17.5, 10.7, [2.5, 10.4]); walk(w, [a, b], 6); return [a.x, a.z, b.x, b.z]; };
  assert.deepEqual(run(), run());
});
test("월드: 같은 씨앗이면 같은 하루(비켜 가기가 들어가도 결정적) · 칸 묶음이 저장에 안 들어감", () => {
  const go = () => { const w = World.create(5, seededRandom(5), { wild: true, firstGull: true }); for (let i = 0; i < 3; i++) w.summon?.(); for (let i = 0; i < 1200; i++) w.update(0.05); return w; };
  const a = go(), b = go();
  assert.deepEqual(a.units.map(u => [u.unitId, +u.x.toFixed(4), +u.z.toFixed(4), u.state]), b.units.map(u => [u.unitId, +u.x.toFixed(4), +u.z.toFixed(4), u.state]));
  assert.ok(!("crowd" in a.serialize(Date.now())));
});
test("들여다보기: 줄 선 손님들이 서로 겹쳐 서지 않음(자리가 모자라면 빈 바닥)", () => {
  const L = interiorOf("cafe"), life = new PeekLife(L, "cafe"); life.max = 12; const us = Array.from({ length: 10 }, (_, i) => ({ unitId: `g${i}`, name: "꽃", scale: 1 }));
  life.sync([], { kind: "cafe", bar: null, queue: [] }, []);                     // 처음 연 뒤 들어옴(문에서 걸어 들어옴)
  for (let t = 0; t < 40; t += 0.05) { if (Math.floor(t) !== Math.floor(t - 0.05)) life.sync(us.slice(0, Math.min(us.length, 1 + Math.floor(t / 2))), { kind: "cafe", bar: null, queue: [] }, []); life.step(0.05); }
  const G = [...life.g.values()]; let bad = 0;
  for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) if (Math.hypot(G[i].x - G[j].x, G[i].z - G[j].z) < 0.48 * 0.8) bad++;
  assert.equal(G.length, 10); assert.equal(bad, 0, "다 자리 잡은 뒤 겹친 둘");
});
test("값: 개인 공간은 몸 반지름 합 이상 · 기다림 상한이 있음", () => {
  assert.ok(CROWD.SPACE >= 1 && CROWD.SPACE < 1.4); assert.ok(CROWD.WAIT_MAX > 0.5 && CROWD.WAIT_MAX < 4);
  assert.equal(bodyR({ scale: 1 }), 0.24);
});
