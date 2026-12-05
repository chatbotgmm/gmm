// 발소리 규칙(audio/steps.js): 바닥 재질 고르기 · 크기(거리·확대·따라가기·밤) · 동시 발소리 고르기 · 파일·크기 순서(보상 종보다 작게). node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { STEP_FILES, STEP_SURFACES, STEP_LOOK, STEP_RULE, stepSurface, stepGain, stepPick } from "../src/audio/steps.js";
import { juFileGain, juVolGain } from "../src/audio/sfx.js";
import { SEA_LEVEL } from "../src/config.js";

/** 작은 가짜 섬: cells[z][x] = [groundType, elevation, occupiedId?] */
function fakeWorld(rows, { snow = 0, weather = "clear", occupants = {}, buildings = {}, } = {}) {
  const cell = (x, z) => { const r = rows[z]?.[x]; return r ? { groundType: r[0], elevation: r[1], occupiedId: r[2] ?? null } : null; };
  return {
    snow, weather: { kind: weather },
    grid: { get: cell, isWater: (x, z) => { const c = cell(x, z); return !c || c.elevation < SEA_LEVEL; }, occupants: new Map(Object.entries(occupants)) },
    buildings: new Map(Object.entries(buildings)),
  };
}
const G = (t, e = 0, id) => [t, e, id];

test("바닥 재질: 땅 종류마다", () => {
  const w = fakeWorld([
    [G("Grass"), G("Grass"), G("Grass"), G("Grass"), G("Grass")],
    [G("Grass"), G("Grass"), G("Sand"), G("Dirt"), G("Grass")],
    [G("Grass"), G("Cobble"), G("WoodDeck"), G("Rock"), G("Grass")],
    [G("Grass"), G("Grass"), G("Grass"), G("Grass"), G("Grass")],
  ]);
  assert.equal(stepSurface(w, 1.5, 1.5), "grass");
  assert.equal(stepSurface(w, 2.5, 1.5), "sand");
  assert.equal(stepSurface(w, 3.5, 1.5), "dirt");
  assert.equal(stepSurface(w, 1.5, 2.5), "cobble");
  assert.equal(stepSurface(w, 2.5, 2.5), "wood");
  assert.equal(stepSurface(w, 3.5, 2.5), "stone");
  assert.equal(stepSurface(w, 9, 9), "water", "섬 밖");
  assert.equal(stepSurface(w, 1.5, 1.5, { swimming: true }), "water", "헤엄");
});

test("바닥 재질: 물가 모래는 젖은 모래, 비 오면 모래·흙이 젖음, 눈은 포장 길을 빼고 덮음", () => {
  const rows = [
    [G("Sand", -0.5), G("Sand", -0.5), G("Sand", -0.5), G("Sand", -0.5)],
    [G("Sand"), G("Sand"), G("Sand"), G("Sand")],
    [G("Sand"), G("Sand"), G("Sand"), G("Sand")],
    [G("Sand"), G("Dirt"), G("Cobble"), G("WoodDeck")],
  ];
  const w = fakeWorld(rows);
  assert.equal(stepSurface(w, 1.5, 1.5), "wet", "바다 옆 모래");
  assert.equal(stepSurface(w, 1.5, 2.5), "sand", "물에서 두 칸");
  assert.equal(stepSurface(fakeWorld(rows, { weather: "rain" }), 1.5, 2.5), "wet");
  assert.equal(stepSurface(fakeWorld(rows, { weather: "storm" }), 1.5, 3.5), "wet", "비 오는 흙 = 진흙");
  const sn = fakeWorld(rows, { snow: 0.6 });
  assert.equal(stepSurface(sn, 1.5, 2.5), "snow");
  assert.equal(stepSurface(sn, 1.5, 3.5), "snow");
  assert.equal(stepSurface(sn, 2.5, 3.5), "cobble", "포장 길은 치운 것으로 봄(발자국도 안 찍힘)");
  assert.equal(stepSurface(sn, 3.5, 3.5), "wood");
  assert.equal(stepSurface(fakeWorld(rows, { snow: 0.2 }), 1.5, 2.5), "sand", "살짝 덮인 눈(0.25 이하)은 아직 모래");
});

test("바닥 재질: 다리·선착장·낚시터·나무 부두는 나무, 계단은 돌, 밭은 흙", () => {
  const rows = [[G("Grass", -0.5, "b1"), G("Grass", -0.5, "b2"), G("Grass", 0, "b3"), G("Grass", 0, "b4"), G("Grass", 0, "m1"), G("Grass", -0.5, "b5")]];
  const w = fakeWorld(rows, {
    occupants: { b1: { kind: "building", walkable: true }, b2: { kind: "building", walkable: true }, b3: { kind: "building", walkable: true, ramp: { dx: 1, dz: 0 } }, b4: { kind: "building", walkable: true }, m1: { kind: "module", walkable: true }, b5: { kind: "building", walkable: true } },
    buildings: { b1: { defId: "bridge" }, b2: { defId: "pier" }, b3: { defId: "stairs" }, b4: { defId: "field" }, b5: { defId: "dock" } },
  });
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(x => stepSurface(w, x + 0.5, 0.5)), ["wood", "wood", "stone", "dirt", "wood", "wood"]);
});

test("파일: 재질마다 3~4개, 모두 있음, 작음", () => {
  let bytes = 0;
  for (const s of STEP_SURFACES) {
    const f = STEP_FILES[s]; assert.ok(f.length >= 3 && f.length <= 4, s); assert.ok(STEP_LOOK[s], s);
    for (const n of f) { const p = new URL(`../assets/sfx/${n}.mp3`, import.meta.url); assert.ok(existsSync(p), n); const b = statSync(p).size; assert.ok(b < 6000, `${n} ${b} B`); if (n.startsWith("steps/")) bytes += b; }
  }
  assert.ok(bytes < 100000, `새 발소리 파일 합계 ${bytes} B`);
});

test("크기: 따라가는 갈매미는 멀리 봐도 들리고, 둘레 갈매미는 가까이 볼 때 화면 중심 가까운 것만", () => {
  assert.equal(stepGain({ d: 0.4, len: 9, followed: true }), 1);
  assert.equal(stepGain({ d: 0.4, len: 72, followed: true }), STEP_RULE.followMin, "섬 전체를 볼 때도 따라가는 갈매미는 들림");
  assert.equal(stepGain({ d: 1, len: 72 }), 0, "섬 전체 보기: 둘레 갈매미 발소리 없음");
  assert.equal(stepGain({ d: 1, len: 40 }), 0);
  const near = [0, 1, 2, 3, 4, 5, 6].map(d => stepGain({ d, len: 10 }));
  for (let i = 1; i < near.length; i++) assert.ok(near[i] <= near[i - 1], "멀수록 작게");
  assert.ok(near[0] > 0.7 && near[0] < 1, "같은 자리면 따라가는 갈매미보다 조금 작게");
  assert.equal(stepGain({ d: 7, len: 10 }), 0, "반경(4 + 0.25 × 10 = 6.5 m) 밖");
  assert.ok(stepGain({ d: 2, len: 25 }) < stepGain({ d: 2, len: 12 }), "멀리 볼수록 작게");
  assert.ok(stepGain({ d: 0, len: 10, followed: true, night: true }) < stepGain({ d: 0, len: 10, followed: true }), "밤엔 조금 작게");
});

test("동시 발소리: 자리가 있으면 그냥, 꽉 차면 가장 작은(먼) 것을 큰(가까운) 새 소리로 바꿈, 새 소리가 가장 작으면 안 냄", () => {
  assert.equal(stepPick([{ g: 0.2, t0: 0 }], 3, 0.1), -2);
  const live = [{ g: 0.5, t0: 0 }, { g: 0.2, t0: 1 }, { g: 0.2, t0: 0.5 }];
  assert.equal(stepPick(live, 3, 0.9), 2, "가장 작은 것 중 오래된 것");
  assert.equal(stepPick(live, 3, 0.1), -1);
  assert.equal(stepPick(live, 3, 0.2), -1, "같은 크기는 바꾸지 않음(번갈아 끊기지 않게)");
  // 20마리가 한꺼번에 디뎌도 동시에 상한(3)개만, 남는 것은 가장 큰 것들
  const steps = Array.from({ length: 20 }, (_, i) => stepGain({ d: i * 0.3, len: 10 })).filter(g => g > 0).sort(() => Math.random() - 0.5);
  const on = []; for (const g of steps) { const k = stepPick(on, STEP_RULE.cap, g); if (k === -1) continue; if (k >= 0) on.splice(k, 1); on.push({ g, t0: on.length }); }
  assert.equal(on.length, STEP_RULE.cap);
  const top = [...steps].sort((a, b) => b - a).slice(0, STEP_RULE.cap);
  assert.deepEqual(on.map(v => v.g).sort((a, b) => b - a), top);
});

test("크기 순서: 가장 큰 발소리도 보상 종·손 동작보다 작음(소리 크기 0.7, 50 ms 최대 RMS)", () => {
  // 발소리 파일은 −22 dBFS(tools/make_footsteps.py) · 돌길(Kenney)은 이득 보정 뒤 −18.6 dBFS. 쿵 착지(vol 1.5)는 손 동작으로 셈
  const master = juVolGain(0.7), lvl = (file, fileDb, look, extra = 1) => fileDb + 20 * Math.log10(juFileGain(file) * STEP_RULE.base * look * extra * 1.1 * master);   // 1.1 = 크기 흔들림 위 끝
  const loudest = Math.max(...STEP_SURFACES.map(s => STEP_FILES[s].filter(f => f.startsWith("steps/")).map(f => lvl(f, -22, STEP_LOOK[s].vol))).flat(), lvl("footstep00", -18.3, STEP_LOOK.cobble.vol));
  // 실제 그래프(리미터·클리퍼 포함)를 OfflineAudioContext로 그려 잰 값(2026-12-05, 1초 예열 뒤): 팡파르 −16.5 · 완공 종 −18.2 · 알림 종 −20.1 · 놓기 thud −14.9.
  //  보상 종 가운데 가장 작은 알림 종(−20.1)보다 6 dB 넘게 작게
  assert.ok(loudest < -26, `가장 큰 발소리 ${loudest.toFixed(1)} dB`);
  assert.ok(loudest > -32, `따라가는 갈매미 발소리가 너무 작지 않게(${loudest.toFixed(1)} dB)`);
  const land = lvl("steps/grass1", -22, 1, 1.5);
  assert.ok(land < -20.1 && land > -26, `쿵 착지 발소리 ${land.toFixed(1)} dB(보상 종보다 작게)`);
});

test("방 안 발소리: 걷는 갈매미는 걸은 거리(RLIFE.STEP 칸)마다 onStep — 걸음 수가 걸은 거리와 맞음", async () => {
  const { RoomLife, RLIFE } = await import("../src/render/roomLife.js");
  const F = await import("../src/world/furniture.js");
  const b = { defId: "cottage", interior: {} }; F.room(b); for (const id of ["rug", "table", "chair", "sofa", "bookshelf", "bed"]) F.autoPlace(null, b, id);
  const life = new RoomLife(), ls = F.levels(b), steps = []; life.onStep = G => steps.push({ id: G.id, x: G.x, z: G.z });
  const u = { unitId: "u1", insideAct: "enter", useFurni: null, walkSpeed: 0.168 * RLIFE.OUT_ANIM };
  life.sync([u], ls, 100, 0); let walked = 0, px = null, pz = null;
  for (let i = 1; i <= 30 * 20; i++) { life.step(1 / 30); const G = life.get("u1"); if (G && px != null && G.mode === "walk") walked += Math.hypot(G.x - px, G.z - pz); if (G) { px = G.x; pz = G.z; } if (i % 30 === 0) life.sync([u], ls, 100 + i / 30, 0); }
  assert.ok(walked > 1, `걸은 거리 ${walked.toFixed(2)}칸`);
  const want = walked / RLIFE.STEP;
  assert.ok(steps.length >= Math.floor(want * 0.8) && steps.length <= Math.ceil(want) + 1, `발소리 ${steps.length}번 · 걸은 거리로 ${want.toFixed(1)}번`);
});

test("방 안 발소리도 둘레 갈매미처럼 간격·초당 상한(6마리가 걸어도 다다닥 하지 않게), 따라가는 갈매미는 그대로", async () => {
  const { Sfx } = await import("../src/audio/sfx.js");
  const mk = () => { const s = new Sfx(); s.ctx = { state: "running", currentTime: 0 }; s.on = true; s.bornAt = 0; for (const f of Object.values(STEP_FILES).flat()) s.buf.set(f, { duration: 0.05 }); s.playFile = () => ({ gain: {} }); return s; };
  const s = mk(); let n = 0;
  for (let i = 0; i < 100; i++) { s.ctx.currentTime = i * 0.05; if (s.step("room", null)) n++; }   // 5초 동안 초당 20번 디딤(방 안 여러 마리)
  assert.ok(n <= 5 * STEP_RULE.rate + STEP_RULE.rate, `방 안 5초에 ${n}번`);
  assert.ok(n >= 5 * STEP_RULE.rate - 1, `방 안 발소리가 너무 적게 걸러짐(${n})`);
  const f = mk(); let m = 0;
  for (let i = 0; i < 100; i++) { f.ctx.currentTime = i * 0.05; if (f.step("grass", { x: 0, z: 0 }, { followed: true })) m++; }
  assert.equal(m, 100, "따라가는 갈매미는 간격·상한 없음");
});
