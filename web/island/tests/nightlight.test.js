// 🌙 밤 불빛(world/nightLight.js · units/unitBrain.js): 할 일 #48 「밤에 갈매미가 빛 있는 곳으로 다니고, 어두우면 무서워함」 + 설계 A-4 「밤 나들이」.
//  · 빛 지도: 전기 들어온 다 지은 가로등 4.2칸(땅 빛 웅덩이와 같음) · 불 달린 건물·집 문 2칸 · 켜진 등대 10칸. 건물·전기·등대가 바뀔 때만 다시 셈
//  · 밤 길: 배운 만큼 불빛 칸이 싼 길(포장도로처럼). 낮·밤 갈매미(야행성·반야행)는 예전 그대로
//  · 무서움: 노는 중 어두운 데 3초 → 말풍선·재미 조금 −·불빛/집으로 조금 빨리. 갈매미마다 60초, 마을 말풍선 20초에 하나
//  · 배움 u.lightLove: 놀라면·불빛 곁이면 늘고 늘 잊음, 0~1, 저장(옛 저장 0) · 밤 나들이 비중 6/3/1, 낮·배고픔·모르는 시각엔 0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as NL from "../src/world/nightLight.js";
import * as UB from "../src/units/unitBrain.js";
import { findPath } from "../src/world/pathfinding.js";
import { POWER_RANGE } from "../src/world/power.js";
import { UnitState as US } from "../src/data/types.js";
import * as J from "../src/world/jobs.js";
import { AUTO_CAP_DAY } from "../src/world/evolve.js";
import { gullDetailHtml } from "../src/ui/gullView.js";

/** 넓은 섬(은행 · 빈 집 b2 · 기본 갈매미 u1) + 풍차(94,98) — 모두 다 지은 채 */
function town({ mill = true } = {}) {
  const w = World.create(7, seededRandom(1), { wild: true, firstGull: true }); w.instantBuild = true;
  if (mill) put(w, "windmill", 94, 98);
  const u = w.units[0]; u.full = 90; u.needs.energy = 90; u.needs.fun = 80;
  return { w, u };
}
const put = (w, defId, x, z, hits = 1e9) => { const r = w.placeBuilding(defId, x, z, 0, null, hits); assert.ok(r.ok, `${defId} @${x},${z}: ${r.reason}`); return r.building; };
const lit = (w, x, z) => NL.litLevel(w, x, z) > 0;
const run = (w, secs, dt = 0.1, each = null) => { for (let i = 0, n = Math.round(secs / dt); i < n; i++) { w.update(dt); each?.(); } };
/** 갈매미를 (x, z) 칸에 세우고 그 자리에서 tx, tz로 산책 시작 */
const stroll = (w, u, x, z, tx, tz) => { UB.setIdle(u, null, w, 0); u.x = x + 0.5; u.z = z + 0.5; u.path = null; assert.ok(UB._startPathForTest(u, w, tx, tz)); u.state = US.Wander; u.activity = "wander"; };

test("빛 반지름은 화면의 빛과 맞춤: 가로등 = 땅 빛 웅덩이 반지름(lampPool.js) · 건물 문 2칸 · 등대 10칸 · 별보기 어둠 6칸", () => {
  const pool = readFileSync(new URL("../src/render/lampPool.js", import.meta.url), "utf8").match(/LAMP_POOL_R = ([\d.]+)/);
  assert.ok(pool, "lampPool.js에 LAMP_POOL_R가 있음"); assert.equal(NL.LAMP_LIT_R, +pool[1], "가로등 빛 칸 = 땅 빛 웅덩이 반지름(m, 칸 = 1 m)");
  assert.equal(NL.BUILD_LIT_R, 2); assert.equal(NL.LH_LIT_R, 10); assert.equal(NL.STAR_DARK_R, 6);
  const { w } = town(), lamp = put(w, "streetlamp", 96, 106);
  const m = NL.lightMap(w), s = m.src.find(o => o.id === lamp.id);
  assert.deepEqual([s.kind, s.x, s.z, s.r], ["lamp", 96.5, 106.5, 4.2], "가로등: 칸 가운데(셰이더 발밑 자리)에서 4.2칸");
  assert.equal(NL.litLevel(w, 96, 106), 1, "가로등 칸 = 가장 밝음");
  assert.ok(Math.abs(NL.litLevel(w, 100, 106) - (1 - 4 / 4.2)) < 1e-9, "4칸 옆은 아주 옅게 밝음(1 − d/R)");
  assert.ok(!lit(w, 101, 106) && !lit(w, 99, 109) && lit(w, 99, 108), "5칸 옆·(3,3) 대각(4.24)은 어둠 · (3,2) 대각(3.61)은 밝음");
  const house = [...w.buildings.values()].find(b => b.defId === "house"), hs = m.src.find(o => o.id === house.id);
  assert.deepEqual([hs.kind, hs.x, hs.z, hs.r], ["building", house.door.x + 0.5, house.door.z + 0.5, 2], "전기 들어온 집: 문 칸 가운데에서 2칸(창가 불빛)");
  assert.ok(lit(w, house.door.x + 1, house.door.z + 1) && !lit(w, house.door.x + 2, house.door.z + 1), "문 대각선 옆(1.41)까지 · 2.24는 어둠");
  assert.ok(!m.src.some(o => w.buildings.get(o.id)?.defId === "bank"), "불 없는 건물(은행)은 빛 원천이 아님");
  assert.equal(NL.lampNear(w, 96.5, 112.5), true, "가로등 6칸 안 = 별보기 어둠 아님"); assert.equal(NL.lampNear(w, 96.5, 113), false);
});

test("빛 지도: 전기 들어온 다 지은 것만 · 캐시는 건물·전기·등대가 바뀔 때만 다시 셈", () => {
  const { w } = town({ mill: false });
  const far = put(w, "streetlamp", 96, 106);
  assert.equal(NL.lightMap(w).cells.length, 0, "풍차가 없으면 가로등·집 모두 꺼짐 → 빛 칸 0");
  const m0 = NL.lightMap(w); assert.equal(NL.lightMap(w), m0, "바뀐 게 없으면 같은 지도(다시 안 셈)");
  w.time += 50; w.isNight = true; assert.equal(NL.lightMap(w), m0, "시간·밤낮만 바뀌면 그대로");
  put(w, "windmill", 94, 98);
  const m1 = NL.lightMap(w); assert.notEqual(m1, m0, "풍차가 서면(powerRev) 다시 셈"); assert.ok(m1.src.some(s => s.id === far.id));
  const site = put(w, "streetlamp", 88, 106, 0); assert.ok(!w.isDone(site));
  assert.ok(!NL.lightMap(w).src.some(s => s.id === site.id), "짓는 중 가로등은 안 켜짐");
  site.hits = site.need; w.completed(site);
  assert.ok(NL.lightMap(w).src.some(s => s.id === site.id), "다 지으면 켜짐");
  const mill = [...w.buildings.values()].find(b => b.defId === "windmill"), c = { x: mill.cells[0][0], z: mill.cells[0][1] };
  for (let dx = Math.ceil(POWER_RANGE) + 4; dx < POWER_RANGE + 30; dx++) { const r = w.placeBuilding("streetlamp", c.x + dx, c.z, 0, null, 1e9); if (r.ok) { assert.ok(!NL.lightMap(w).src.some(s => s.id === r.building.id), "풍차 범위 밖 가로등은 꺼진 채"); break; } }
  // 등대: 🗝️ 3장 등불을 고쳐야 켜짐
  assert.ok(w.landmark("lighthouse"), "넓은 섬엔 등대가 있음");
  const before = NL.lightMap(w); assert.ok(!before.src.some(s => s.kind === "lighthouse"), "고치기 전 잠든 등대는 빛 원천이 아님");
  w.story.restored.lamp = 1;
  const after = NL.lightMap(w), lh = after.src.find(s => s.kind === "lighthouse");
  assert.notEqual(after, before, "등대가 켜지면 다시 셈"); assert.equal(lh.r, NL.LH_LIT_R);
  assert.ok(lit(w, Math.floor(lh.x) + 6, Math.floor(lh.z)) || lit(w, Math.floor(lh.x) - 6, Math.floor(lh.z)), "등대 둘레 6칸이 밝음(바다 칸 포함)");
});

test("밤 길: 배운 갈매미는 불빛 칸으로 돌아감 · 낮·배운 게 없는 갈매미·밤 갈매미는 거의 그대로 · lit 없이 부르면 예전과 같은 길", () => {
  const { w, u } = town(); put(w, "streetlamp", 96, 106);
  const g = w.grid, onLit = p => p.filter(([x, z]) => lit(w, x, z)).length;
  const day = findPath(g, 88, 102, 104, 102, 30000, null), same = findPath(g, 88, 102, 104, 102, 30000, null, null);
  assert.deepEqual(same, day, "lit을 안 넘기면 똑같음");
  w.isNight = false; u.lightLove = 1; assert.equal(NL.pathLight(w, u), null, "낮엔 빛 길 없음");
  w.isNight = true; u.lightLove = 0; const k0 = NL.pathLight(w, u); assert.ok(Math.abs(k0.mult - (1 - NL.LIT_PATH_MAX * NL.LIGHT_INNATE)) < 1e-9, "배운 게 없어도 타고난 만큼(0.92)");
  u.lightLove = 1; const k1 = NL.pathLight(w, u); assert.ok(Math.abs(k1.mult - 0.6) < 1e-9, "다 배우면 0.6(포장도로와 같은 크기)");
  const night = findPath(g, 88, 102, 104, 102, 30000, null, k1);
  assert.ok(onLit(night) > onLit(day), `밤엔 불빛 칸을 더 지남: 낮 ${onLit(day)} → 밤 ${onLit(night)}`);
  assert.ok(night.length <= day.length + 3, "많이 돌아가진 않음");
  // 갈매미 길(다듬은 길)도: 0.25칸마다 재어 불빛 위를 걷는 몫
  const share = (sx, sz) => { let n = 0, on = 0, ax = sx + 0.5, az = sz + 0.5; for (const [x, z] of u.path) { const bx = x + 0.5, bz = z + 0.5, k = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25); for (let i = 1; i <= k; i++) { n++; if (lit(w, Math.floor(ax + (bx - ax) * i / k), Math.floor(az + (bz - az) * i / k))) on++; } ax = bx; az = bz; } return on / n; };
  const walk = (night, love, form = "기본") => { w.isNight = night; u.lightLove = love; u.form = form; u.x = 88.5; u.z = 102.5; assert.ok(UB._startPathForTest(u, w, 104, 102)); return share(88, 102); };
  const d = walk(false, 1), n = walk(true, 1), owl = walk(true, 1, "그림자"); u.form = null;
  assert.ok(n > d + 0.05, `밤엔 불빛 위를 더 걸음(낮 ${d.toFixed(2)} → 밤 ${n.toFixed(2)})`);
  assert.equal(owl, d, "야행성(그림자)은 밤에도 낮과 같은 길");
});

test("밤 갈매미는 그대로: 야행성 모습(불씨·그림자)·반야행 기본은 어둠을 무서워하지 않고 배우지도 않음", () => {
  const { w, u } = town({ mill: false }); w.isNight = true; w.hour = 22;
  const owl = w.addGullOfForm("그림자"), half = w.addGullOfForm("기본", { disp: "night" });
  for (const o of [owl, half]) { o.full = 90; o.needs.energy = 90; assert.equal(NL.lightPref(o, w), 0); assert.equal(NL.pathLight(w, o), null); }
  assert.ok(NL.lightPref(u, w) > 0, "아침형 기본은 밤에 불빛 쪽으로 기움");
  for (const [o, z] of [[owl, 118], [half, 122]]) stroll(w, o, 80, z, 100, z);
  let fear = 0; run(w, 20, 0.1, () => { for (const o of [owl, half]) if (o.fearAt != null || o.state === US.Flee) fear++; });
  assert.equal(fear, 0, "20초 어둠 속 산책에도 무서워하지 않음"); assert.ok(!(owl.lightLove > 0) && !(half.lightLove > 0), "배움도 0");
});

test("어둠 무서움: 노는 중 어두운 데 3초 → 😨 말풍선·재미 −6·배움 +0.2·가까운 불빛으로 조금 빨리 → 닿으면 편해짐. 60초 동안은 다시 안 놀람", () => {
  const { w, u } = town(); put(w, "streetlamp", 96, 106); w.isNight = true; w.hour = 21;
  stroll(w, u, 80, 118, 100, 118);
  let t0 = null; run(w, 2.8, 0.1); assert.equal(u.fearAt, undefined, "3초 전엔 아직");
  run(w, 0.5, 0.1, () => { if (u.fearAt != null && t0 == null) t0 = { emote: u.emoteText, state: u.state, hurry: u.hurry, fun: u.needs.fun, love: u.lightLove, goal: u.goal }; });
  assert.ok(t0, "3초 넘게 어두우면 무서워함");
  assert.match(t0.emote, /^😨/); assert.equal(t0.state, US.Flee); assert.equal(t0.hurry, NL.FEAR_HURRY);
  assert.ok(Math.abs(t0.fun - 74) < 0.5, `재미 80 → 약 74(${t0.fun.toFixed(1)})`); assert.ok(Math.abs(t0.love - 0.2) < 0.01, "배움 0 → 0.2");
  assert.ok(NL.litLevel(w, t0.goal.x, t0.goal.z) >= NL.LIT_CORE, "가는 곳 = 불빛 한가운데 칸");
  const first = u.fearAt; let arrived = false;
  run(w, 30, 0.1, () => { if (!arrived && u.state !== US.Flee) { arrived = true; assert.ok(lit(w, Math.floor(u.x), Math.floor(u.z)), "불빛에 닿음"); assert.equal(u.hurry, 0, "닿으면 걸음도 보통으로"); } });
  assert.ok(arrived);
  stroll(w, u, 80, 122, 100, 122); run(w, 8, 0.1);
  assert.equal(u.fearAt, first, "60초 안엔 어둠 속에서도 다시 안 놀람(쿨다운)");
  assert.equal(NL.fearFun(80), 74); assert.equal(NL.fearFun(22), 20, "재미는 20 아래로 안 내려감"); assert.equal(NL.fearFun(10), 10, "이미 낮으면 그대로");
});

test("무서움 말풍선은 마을 전체 20초에 하나(깜깜한 섬에서 쏟아지지 않게) · 한글 말은 하루 3번, 그 뒤엔 😨만", () => {
  const { w, u } = town({ mill: false }); w.isNight = true; w.hour = 21;
  const v = w.addGullOfForm("기본", { disp: "easy" }); v.full = 90; v.needs.energy = 90; v.needs.fun = 80;
  stroll(w, u, 80, 118, 100, 118); stroll(w, v, 80, 122, 100, 122);
  const said = new Set(); run(w, 4, 0.1, () => { for (const o of [u, v]) if (o.fearAt != null && /😨/.test(o.emoteText || "")) said.add(o.unitId); });
  assert.ok(u.fearAt != null && v.fearAt != null, "둘 다 무서워함"); assert.equal(said.size, 1, "말풍선은 하나만(다른 하나는 말없이 달아남)");
  // 쿨다운·마을 간격을 넘겨 한 갈매미를 여러 번 놀라게 함: 한글 말은 하루(마을 600초) 3번까지
  w.units.splice(w.units.indexOf(v), 1);                                          // 둘째 갈매미는 보냄(인사하러 와서 노는 상태를 바꾸지 않게)
  const lines = []; for (let k = 0; k < 5; k++) { u.fearAt = -1e9; w.fearSayAt = -1e9; u.darkT = 0; stroll(w, u, 80, 118 + (k % 2) * 4, 100, 118 + (k % 2) * 4); u.emoteText = ""; run(w, 3.3, 0.1); lines.push(u.emoteText); }
  assert.ok(lines.every(t => t.startsWith("😨")), lines.join(" | "));
  const ko = lines.filter(t => /[가-힣]/.test(t)).length + (said.has(u.unitId) ? 1 : 0);
  assert.equal(ko, 3, `한글 무서움 말은 하루 3번(${lines.join(" | ")})`);
});

test("무서움은 노는 중일 때만: 일·자는 중·건물 안·낮·밤낮 모름은 안 무서워함", () => {
  for (const setup of [
    (w, u) => { u.state = US.Chop; u.once = { key: "Attack", t: 0, len: 1e9, hit: 1e9, onHit: null, then: null }; },
    (w, u) => { u.state = US.Sleep; u.timer = 999; u.nap = false; u.needs.energy = 30; },
    (w, u) => { w.isNight = false; stroll(w, u, 80, 118, 100, 118); },
    (w, u) => { w.isNight = undefined; stroll(w, u, 80, 118, 100, 118); },
  ]) {
    const { w, u } = town({ mill: false }); w.isNight = true; u.x = 80.5; u.z = 118.5; setup(w, u);
    run(w, 6, 0.1); assert.equal(u.fearAt, undefined, `${u.state} ${w.isNight}`);
  }
  const { w, u } = town({ mill: false }); w.isNight = true; const h = [...w.buildings.values()].find(b => b.defId === "house");
  u.home = h.id; h.owner = u.unitId; UB.enterBuilding(u, h, seededRandom(3), w); u.timer = 99;
  run(w, 6, 0.1); assert.equal(u.fearAt, undefined, "건물 안은 안 무서움");
});

test("빛이 하나도 없는 첫 밤: 무서우면 집으로 · 집 둘레 3칸은 안 무서움 · 산책도 집 쪽으로 끌림 · 놀라는 건 60초에 한 번까지(계속 겁먹지 않음)", () => {
  const { w, u } = town({ mill: false }); w.isNight = true; w.hour = 21;
  const h = [...w.buildings.values()].find(b => b.defId === "house"); u.home = h.id; h.owner = u.unitId;
  assert.equal(NL.lightMap(w).cells.length, 0);
  assert.equal(NL.scaryAt(w, u, h.door.x + 2, h.door.z + 2), false, "집 문 둘레(2.8칸)는 안 무서움"); assert.equal(NL.scaryAt(w, u, h.door.x + 3, h.door.z + 3), true);
  stroll(w, u, 80, 118, 100, 118);
  run(w, 3.5, 0.1); assert.ok(u.fearAt != null, "무서워함"); assert.match(u.emoteText, /집/, "집에 가자는 말");
  assert.deepEqual([u.goal.x, u.goal.z], [h.door.x, h.door.z], "갈 곳 = 내 집 문");
  let fears = 1, last = u.fearAt, flee = 0, n = 0;
  // 밤에 기력이 85 아래면 자러 감(chrono.js BED_BELOW) — 이 테스트는 겁·배움만 보므로 기력을 90으로 유지
  run(w, 240, 0.1, () => { u.needs.energy = 90; n++; if (u.fearAt !== last) { fears++; last = u.fearAt; } if (u.state === US.Flee) flee++; });
  assert.ok(fears <= Math.ceil(243.5 / NL.FEAR_COOL) + 1, `놀람 ${fears}번(60초에 한 번까지)`);
  assert.ok(flee / n < 0.25, `달아나는 시간은 짧음(${(flee / n * 100).toFixed(0)}%)`);
  assert.ok(u.lightLove > 0.2, `놀랄수록 배움(${u.lightLove.toFixed(2)})`);
  // 다 배운 갈매미의 산책 목적지: 빛이 없으면 대부분 집 둘레(끌 확률 0.9)
  const r = seededRandom(11); u.lightLove = 1; let home = 0, tries = 0;
  for (let i = 0; i < 80; i++) { w.time += 0.37; UB.setIdle(u, r, w, 0); u.x = 90.5; u.z = 116.5; if (!UB._pokeApi.startActivity(u, "wander", w, r)) continue; tries++; if (Math.hypot(u.goal.x - h.door.x, u.goal.z - h.door.z) <= NL.HOME_SAFE_R) home++; }
  assert.ok(tries > 60 && home / tries > 0.75, `집 둘레로 간 산책 ${home}/${tries}`);
  u.lightLove = 0; w.isNight = false; home = 0; tries = 0;
  for (let i = 0; i < 80; i++) { w.time += 0.37; UB.setIdle(u, r, w, 0); u.x = 90.5; u.z = 116.5; if (!UB._pokeApi.startActivity(u, "wander", w, r)) continue; tries++; if (Math.hypot(u.goal.x - h.door.x, u.goal.z - h.door.z) <= NL.HOME_SAFE_R) home++; }
  assert.ok(home / tries < 0.1, `낮엔 끌리지 않음 ${home}/${tries}`);
});

test("배움: 놀라면 남은 몫의 20% · 불빛 곁이면 천천히 · 늘 천천히 잊음 · 0~1 · 반을 넘으면 💡 말풍선 한 번", () => {
  const u = { lightLove: 0 };
  const seq = []; for (let i = 0; i < 40; i++) seq.push(NL.learnFear(u));
  assert.ok(seq.every((v, i) => v <= 1 && (i === 0 || v >= seq[i - 1])), "늘기만 하고 1을 넘지 않음"); assert.ok(Math.abs(seq[0] - 0.2) < 1e-12 && Math.abs(seq[1] - 0.36) < 1e-12);
  const c = { lightLove: 0 }; for (let t = 0; t < 300; t++) NL.learnLight(c, 1, true);
  assert.ok(c.lightLove > 0.35 && c.lightLove < 0.45, `불빛 곁 5분 → ${c.lightLove.toFixed(3)}(잊음 포함)`);
  for (let t = 0; t < 20000; t++) NL.learnLight(c, 1, true);
  const eq = NL.CALM_LEARN / (NL.CALM_LEARN + 1 / NL.LIGHT_FADE_TAU); assert.ok(Math.abs(c.lightLove - eq) < 0.01, `밤 내내 불빛 곁이면 평형 ${eq.toFixed(2)}`);
  const f = { lightLove: 0.8 }; for (let t = 0; t < Math.round(NL.LIGHT_FADE_TAU * Math.LN2); t++) NL.learnLight(f, 1, false);
  assert.ok(Math.abs(f.lightLove - 0.4) < 0.01, `반감 약 ${Math.round(NL.LIGHT_FADE_TAU * Math.LN2 / 60)}분 → ${f.lightLove.toFixed(3)}`);
  const z = { lightLove: 0.00009 }; NL.learnLight(z, 1, false); assert.equal(z.lightLove, 0, "아주 작아지면 0");
  for (const bad of [NaN, -3, 7, "x", undefined]) { const b = { lightLove: bad }; NL.learnLight(b, 1, false); assert.ok(b.lightLove >= 0 && b.lightLove <= 1, String(bad)); }
  const s = { lightLove: 0.49 }; let says = 0; for (let t = 0; t < 600; t++) if (NL.learnLight(s, 1, true)) says++;
  assert.equal(says, 1, "0.5를 넘는 순간 한 번");
  // 갈매미가 실제로 불빛 곁에서 지내면 늘어남(밤·밖·깨어 있음)
  const { w, u: g } = town(); put(w, "streetlamp", 96, 106); w.isNight = true; g.x = 96.5; g.z = 104.5; g.state = US.Idle; g.timer = 999;
  run(w, 30, 0.1); assert.ok(g.lightLove > 0.04, `30초 불빛 곁 → ${g.lightLove.toFixed(3)}`); assert.equal(g.fearAt, undefined);
  w.isNight = false; const v0 = g.lightLove; run(w, 30, 0.1); assert.ok(g.lightLove < v0, "낮엔 잊기만");
});

test("배움 저장: 0.01 단위로 저장 · 불러오면 그대로 · 옛 저장(없음)·이상한 값은 0~1", () => {
  const { w, u } = town(); const v = w.addGullOfForm("기본", { disp: "easy" });
  u.lightLove = 0.4237; v.lightLove = 0;
  const j = JSON.parse(JSON.stringify(w.serialize(Date.now())));
  assert.deepEqual(j.nightLight, { [u.unitId]: 0.42 }, "0은 안 적음");
  const back = World.fromJSON(JSON.parse(JSON.stringify(j)), seededRandom(2));
  assert.equal(back.units.find(o => o.unitId === u.unitId).lightLove, 0.42); assert.equal(back.units.find(o => o.unitId === v.unitId).lightLove, 0);
  const old = JSON.parse(JSON.stringify(j)); delete old.nightLight;
  assert.ok(World.fromJSON(old, seededRandom(2)).units.every(o => o.lightLove === 0), "옛 저장 → 0");
  const bad = JSON.parse(JSON.stringify(j)); bad.nightLight = { [u.unitId]: 7, [v.unitId]: "x" };
  const b2 = World.fromJSON(bad, seededRandom(2)); assert.equal(b2.units.find(o => o.unitId === u.unitId).lightLove, 1); assert.equal(b2.units.find(o => o.unitId === v.unitId).lightLove, 0);
  assert.deepEqual(NL.loveToSave([{ unitId: "u9", lightLove: 0.004 }]), {}, "0.005 아래는 안 적음");
});

test("밤 나들이 비중: 야행성 6 · 반야행 3 · 아침형 1 — 낮·시각 모름·배고픔이면 0", () => {
  const { w, u } = town(); const owl = w.addGullOfForm("불씨"), half = w.addGullOfForm("기본", { disp: "night" });
  for (const o of [owl, half]) o.full = 90;
  w.isNight = true; w.hour = 21;
  assert.deepEqual([owl, half, u].map(o => NL.nightOutWeight(o, w)), [6, 3, 1]);
  w.hour = undefined; assert.deepEqual([owl, half, u].map(o => NL.nightOutWeight(o, w)), [0, 0, 0], "시각을 모르면(시험 받침) 없음");
  w.hour = 21; w.isNight = false; assert.deepEqual([owl, half, u].map(o => NL.nightOutWeight(o, w)), [0, 0, 0], "낮엔 없음");
  w.isNight = true; u.full = J.HUNGRY - 1; assert.equal(NL.nightOutWeight(u, w), 0, "배고프면 없음(먹기가 먼저)");
});

test("밤 나들이: 전기 들어온 카페(7~24시)·불 켜진 벤치·불빛 광장으로 감 · 닿으면 social·night 성장(하루 상한 그대로) · 낮·배고픔·잠엔 안 감", () => {
  const { w, u } = town(); u.disp = "easy"; u.evo = null;
  const cafe = put(w, "cafe", 86, 104), lamp = put(w, "streetlamp", 96, 106), bench = put(w, "bench", 97, 104);
  assert.ok(lit(w, bench.door.x, bench.door.z), "벤치 문 칸이 가로등 불빛 안");
  w.isNight = true; w.hour = 21;
  const open = NL.openNightSpots(w, u).map(s => s.b.defId).sort(); assert.deepEqual(open, ["bench", "cafe", "streetlamp"]);
  w.hour = 1; assert.ok(!NL.openNightSpots(w, u).some(s => s.b.defId === "cafe"), "새벽 1시엔 카페 닫힘");
  w.hour = 21;
  const arrivals = []; w.on("nightOut", e => arrivals.push([e.spot, e.u.timer]));
  // 카페 차례: 가장 가까운 곳(거리 ÷ 배율)이 카페가 되게 카페 문 앞에 둠
  u.x = cafe.door.x + 0.5; u.z = cafe.door.z + 1.5; u.state = US.Idle; u.timer = 0;
  const rnd = seededRandom(5); let went = false;
  for (let i = 0; i < 40 && !went; i++) { UB.setIdle(u, rnd, w, 0); assert.ok(UB._pokeApi.startActivity(u, "nightOut", w, rnd)); went = u.state === US.GoToBuilding && u.targetBuildingId === cafe.id; }
  assert.ok(went, "카페로 감");
  const g0 = { ...(u.growth || {}) }; run(w, 8, 0.1);
  assert.equal(u.insideBuildingId, cafe.id); assert.equal(u.insideAct, "nightOut");
  assert.equal(arrivals.length, 1); assert.equal(arrivals[0][0], "cafe"); assert.ok(arrivals[0][1] >= 6 + NL.NIGHT_IN_SECS, `들어가면 ${NL.NIGHT_IN_SECS}초 더 머묾(${arrivals[0][1].toFixed(1)}초)`); assert.ok((u.growth.social || 0) > (g0.social || 0) && (u.growth.night || 0) > (g0.night || 0), "social·night 성장");
  for (let k = 0; k < 20; k++) w.emit("nightOut", { u, spot: "cafe" });
  assert.ok(u.growthDay.auto.social <= AUTO_CAP_DAY + 1e-9, "하루 상한(AUTO_CAP_DAY) 그대로");
  // 비중을 chooseNext가 실제로 쓰는지: 밤엔 고르고, 낮·배고픔엔 한 번도 안 고름
  const pick = (night, full) => { const t = town(); const o = t.u; t.w.isNight = night; t.w.hour = 21; put(t.w, "cafe", 86, 104); let n = 0; t.w.on("nightOut", () => n++);
    const r = seededRandom(9); for (let i = 0; i < 300; i++) { o.full = full; o.needs.energy = 90; UB.setIdle(o, r, t.w, 0); UB.updateUnit(o, 0.01, t.w, r); if (o.activity === "nightOut" || o.nightSpot) n++; } return n; };
  assert.ok(pick(true, 90) > 0, "밤엔 가끔 밤 나들이를 고름");
  assert.equal(pick(false, 90), 0, "낮엔 안 고름"); assert.equal(pick(true, J.HUNGRY - 5), 0, "배고프면 안 고름");
  const s = town(); s.w.isNight = true; s.w.hour = 21; put(s.w, "cafe", 86, 104); s.u.state = US.Sleep; s.u.timer = 999; s.u.nap = false; s.u.needs.energy = 30;
  run(s.w, 20, 0.1); assert.notEqual(s.u.activity, "nightOut", "자는 갈매미는 안 감");
});

test("밤 나들이 벤치: 문 칸만 빛 가장자리에 걸리고 앉는 칸이 어두우면 고르지 않음(어둠 속에 앉았다가 놀라지 않게)", () => {
  const { w, u } = town(); put(w, "streetlamp", 96, 106); w.isNight = true; w.hour = 21;
  const r = w.placeBuilding("bench", 101, 106, 3, null, 1e9); assert.ok(r.ok, r.reason); const b = r.building;   // 돌려 놓아 문 칸(100,106)이 가로등 쪽
  assert.ok(NL.litLevel(w, b.door.x, b.door.z) > 0, "문 칸은 빛 가장자리(4칸)"); assert.equal(NL.litLevel(w, b.cells[0][0], b.cells[0][1]), 0, "앉는 칸(4.5칸)은 어둠");
  assert.ok(!NL.openNightSpots(w, u).some(s => s.b.id === b.id), "앉는 칸이 어두운 벤치는 밤 나들이 장소가 아님");
  const near = put(w, "bench", 98, 106);
  assert.ok(NL.openNightSpots(w, u).some(s => s.b.id === near.id), "앉는 칸이 밝은 벤치는 그대로");
});

test("갈매폰 「🌙 밤길」 한 줄: 배운 만큼만 · 야행성은 괜찮다고 · 배운 게 적으면 줄 없음 · 괄호·가운뎃점 없음", () => {
  assert.equal(NL.lightLineOf({ name: "기본", lightLove: 0.05 }), "", "배운 게 적으면 줄 없음(반야행 기본을 드러내지 않음)");
  assert.equal(NL.lightLineOf({ name: "기본", disp: "night", lightLove: 0 }), "");
  assert.match(NL.lightLineOf({ name: "기본", lightLove: 0.3 }), /불빛 쪽으로/);
  assert.match(NL.lightLineOf({ name: "기본", lightLove: 0.7 }), /불빛 곁/);
  assert.equal(NL.lightLineOf({ name: "그림자", form: "그림자" }), "어두워도 괜찮아요");
  const all = [...Object.values(NL.FEAR_SAY).flat(), ...NL.CALM_SAY, NL.LEARN_SAY, ...Object.values(NL.NIGHT_SAY), NL.lightLineOf({ lightLove: 0.3 }), NL.lightLineOf({ lightLove: 0.9 }), NL.lightLineOf({ form: "불씨" })];
  for (const t of all) assert.ok(!/[()\[\]（）·]/.test(t), t);
  const { w, u } = town(); u.lightLove = 0.7;
  assert.match(gullDetailHtml(u, w), /🌙 밤길<\/td><td>밤엔 불빛 곁을 따라 다녀요/);
  u.lightLove = 0; assert.ok(!/🌙 밤길/.test(gullDetailHtml(u, w)), "배운 게 없으면 줄이 없음");
});

test("코드가 주석에 묻히지 않음(nightLight.js · pathfinding.js)", () => {
  const swallowed = /[^ ]\s+[a-zA-Z_$][\w$.\[\]]*(\.\w+\(.*\)|\s=\s[^=].*);\s*(\/\/|$)/;
  for (const f of ["world/nightLight.js", "world/pathfinding.js"]) {
    const lines = readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").split("\n");
    lines.forEach((l, i) => { const at = l.search(/\s\/\/\s/); if (at < 0) return; assert.ok(!swallowed.test(l.slice(at)), `${f}:${i + 1} 주석 안의 코드: ${l.slice(at, at + 120)}`); });
  }
});
