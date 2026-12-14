// 🌙 밤 불빛(순수 계산: three.js·화면을 모름). 할 일 #48 「밤에 갈매미가 빛 있는 곳으로 다니고, 어두우면 무서워함」과 설계 A-4 「밤 나들이」를 한 장치로.
//  · 빛 지도: 밤에 어느 칸이 밝은가. 원천은 LIGHT_SOURCES 표(전기 들어온 다 지은 가로등 · 불 달린 건물 · 집 창) + 🗝️ 3장에서 고친 등대.
//    반지름은 화면에 보이는 빛과 맞춤(아래 숫자 줄마다 까닭). 건물이 놓이거나 다 지어지거나 철거되거나(world.powerRev) 등대가 켜지거나 옮겨질 때만 다시 셈(power.js와 같은 캐시)
//  · 배움(u.lightLove 0~1): 어두운 데서 놀라거나 밤에 불빛 곁에서 편히 지내면 늘고, 늘 천천히 잊음. 클수록 산책·길이 불빛 쪽으로 기움(저장됨)
//  · 무서움 규칙 숫자와 밤 나들이 장소 표(NIGHT_SPOTS). 갈매미를 움직이는 쪽은 units/unitBrain.js
//  · 야행성 모습(불씨·그림자)과 반야행 기본(evolve.js halfNight) = chrono.js nightOwl은 어둠을 무서워하지 않고 배우지도 않음(설계 비평 8)
import { BUILDINGS } from "../data/catalog.js";
import { usesPower, powered, centerOf } from "./power.js";
import { storyLampLit } from "./story.js";
import { nightOwl, isNocturnal } from "../units/chrono.js";
import { HUNGRY } from "./jobs.js";
import { halfNight } from "./evolve.js";
import { HOURS } from "./hours.js";

// ---- 빛 반지름(칸 = 1 m, config.js CELL)
/** 가로등: 땅 빛 웅덩이 반지름(render/lampPool.js LAMP_POOL_R 4.2 m)과 같음. 웅덩이 발광은 (1 − d/R)²라 4.2 m에서 0이 되고, 그 안은 땅 색이 따뜻한 회색으로 바뀌어 보임.
 *  실제 빛(PointLight, 닿는 거리 8 m)은 그래픽 설정에 따라 0개일 수 있어 기준으로 안 씀. tests/nightlight.test.js가 lampPool.js 값과 같은지 봄 */
export const LAMP_LIT_R = 4.2;
/** 불 달린 건물·집: 문 칸 가운데에서 2칸. 땅 웅덩이가 없고, 집 창 불빛 스프라이트(발자국 × 0.85, 3칸 집이면 반지름 약 1.3 m)가 앞면(문 칸 가운데에서 0.45 m 안쪽)에,
 *  등불 빛 번짐은 0.7 m쯤이라 문 앞 한두 칸만 밝아 보임(render/views.js · daylight.js lantern) */
export const BUILD_LIT_R = 2;
/** 켜진 등대: 둘레 불빛(PointLight 세기 30 · 닿는 거리 26 · 감쇠 1.6, 유리 높이 5.5 × 0.835 ≈ 4.6 m, render/lampLook.js beacon · daylight.js)이 땅에 닿는 밝기
 *  30 / d^1.6 × (높이/d) × (1 − (d/26)⁴)²(d = 유리까지 거리)를 가로등 실제 빛(1.3, 감쇠 1, 높이 약 2.9 m)과 견줌:
 *  가로등 1 m 옆(약 0.38)만큼 밝은 곳이 땅 거리 약 8.3 m, 가로등 웅덩이 가장자리 4.2 m(약 0.10)만큼이 약 14 m. 웅덩이 셰이더가 가로등을 더 밝게 보이게 하므로 그 사이 10칸.
 *  스크린샷(밤 22시, PC 보통 화질)으로 확인: 등대 둘레 8·10·12·16칸 땅의 붉은 값이 먼 풀보다 약 +52 · +36 · +24 · +6, 가로등 웅덩이는 3.5 m에서 +27 · 4.2 m에서 +13.
 *  등대는 바닷가 끝이라 반쯤은 바다 칸 */
export const LH_LIT_R = 10;
/** 별보기를 망치는 가로등 거리(설계 비평 8). 별보기 언덕은 아직 없음 — 언덕 자리를 고를 때 이 거리 안에 켜진 가로등이 없어야 함. 언덕 자체 난간 등은 세지 않음 */
export const STAR_DARK_R = 6;
/** 빛 세기(1 − d/R)가 이 값 이상이면 「불빛 한가운데」: 무서워 달아날 때 · 밤 나들이 광장에서 서는 칸 */
export const LIT_CORE = 0.35;

/** 빛 원천 표: 전기가 들어온 다 지은 건물 중 test가 맞는 첫 줄. at = "cell"(차지한 칸 가운데) | "door"(문 칸 가운데). 나중 밤 장소(모닥불 등)는 줄을 더함 */
export const LIGHT_SOURCES = [
  { id: "lamp", test: def => def.id === "streetlamp", r: LAMP_LIT_R, at: "cell" },
  { id: "building", test: def => !!def.lit || !!def.house, r: BUILD_LIT_R, at: "door" },
];

/** 켜진 등대 모듈(없으면 null): 🗝️ 3장 「등대 등불」을 고쳤을 때만(화면 storyFx.js가 daylight.lampLit에 넣는 것과 같은 storyLampLit) */
const litLighthouse = world => { if (!storyLampLit(world.story)) return null; const m = world.landmark?.("lighthouse"); return m?.cells?.length ? m : null; };
/** 등대 원천: 차지한 칸들의 가운데에서 LH_LIT_R */
function lighthouseSource(m) {
  let x = 0, z = 0; for (const [cx, cz] of m.cells) { x += cx + 0.5; z += cz + 0.5; }
  return { kind: "lighthouse", x: x / m.cells.length, z: z / m.cells.length, r: LH_LIT_R };
}
/** 원천 하나를 칠함: 칸 가운데까지 거리 d < r인 칸에 1 − d/r(겹치면 큰 쪽) */
function paint(grid, lit, s) {
  for (let z = Math.floor(s.z - s.r); z <= Math.floor(s.z + s.r); z++) for (let x = Math.floor(s.x - s.r); x <= Math.floor(s.x + s.r); x++) {
    const d = Math.hypot(x + 0.5 - s.x, z + 0.5 - s.z); if (d >= s.r || !grid.inBounds(x, z)) continue;
    const i = grid.index(x, z), v = 1 - d / s.r; if (v > (lit.get(i) || 0)) lit.set(i, v);
  }
}
/** 빛 지도 { rev, n, lh, grid, src: 원천 목록, lit: Map(칸 번호 → 세기 0~1), cells: [[x, z, 세기]], box: [x0, z0, x1, z1] | null }.
 *  건물·전기(world.powerRev, 건물 수)·등대(켜짐·첫 칸 자리)가 그대로면 지난 것을 그대로 돌려줌. 갈매미마다 매 프레임 불려서 맞춰 볼 때 새 객체·글을 안 만듦 */
export function lightMap(world) {
  const m = litLighthouse(world), lh = m ? m.cells[0][0] * 65536 + m.cells[0][1] : -1, c = world._light;
  if (c && c.rev === world.powerRev && c.n === world.buildings.size && c.lh === lh && c.grid === world.grid) return c;
  const src = [];
  for (const b of world.buildings.values()) {
    const def = BUILDINGS[b.defId]; if (!usesPower(def)) continue;
    const s = LIGHT_SOURCES.find(r => r.test(def)); if (!s || !powered(world, b)) continue;
    const p = s.at === "door" && b.door ? { x: b.door.x + 0.5, z: b.door.z + 0.5 } : centerOf(b);
    src.push({ kind: s.id, x: p.x, z: p.z, r: s.r, id: b.id });
  }
  if (m) src.push(lighthouseSource(m));
  const g = world.grid, lit = new Map(); for (const s of src) paint(g, lit, s);
  const cells = []; let box = null;
  for (const [i, v] of lit) { const x = g.xOf(i), z = g.zOf(i); cells.push([x, z, v]);
    if (!box) box = [x, z, x, z]; else { if (x < box[0]) box[0] = x; if (z < box[1]) box[1] = z; if (x > box[2]) box[2] = x; if (z > box[3]) box[3] = z; } }
  return (world._light = { rev: world.powerRev, n: world.buildings.size, lh, grid: g, src, lit, cells, box });
}
/** 칸 (x, z)의 빛 세기 0~1(밤인지와 상관없이: 밤에 켜질 빛) */
export const litLevel = (world, x, z) => world.grid.inBounds(x, z) ? lightMap(world).lit.get(world.grid.index(x, z)) || 0 : 0;
/** (x, z)에서 r칸 안에 켜진 가로등이 있나(별보기 언덕 자리 고르기, STAR_DARK_R) */
export const lampNear = (world, x, z, r = STAR_DARK_R) => lightMap(world).src.some(s => s.kind === "lamp" && Math.hypot(s.x - x, s.z - z) <= r);

// ---- 배움(u.lightLove)
/** 타고난 몫: 배운 게 없어도 이만큼은 불빛 쪽으로 기움(효과 크기 = LIGHT_INNATE + (1 − LIGHT_INNATE) × 배움) */
export const LIGHT_INNATE = 0.2;
/** 무서운 일 한 번에 남은 몫(1 − 배움)의 이만큼이 늘어남 */
export const FEAR_LEARN = 0.2;
/** 밤에 밖에서 깨어 불빛 칸에 있으면 초당 남은 몫의 이만큼 늘어남(5분이면 1 − e^−0.6 ≈ 0.45) */
export const CALM_LEARN = 0.002;
/** 잊음: 늘 배움 × e^(−dt/LIGHT_FADE_TAU). 켜 둔 시간으로만(다녀온 사이엔 그대로). 반감 약 28분. 밤 내내 불빛 곁이면 평형 0.002 / (0.002 + 1/2400) ≈ 0.83 */
export const LIGHT_FADE_TAU = 2400;
/** 배움이 이 값을 처음 넘는 순간 말풍선 한 번(chatter 「lightLearn」) */
export const LEARN_SAY_AT = 0.5, LEARN_SAY = "💡 불빛 곁이 좋아";
const love01 = v => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
/** 지금 불빛 쪽으로 기우는 크기 0~1: 밤(world.isNight === true)이고 밤 갈매미(nightOwl)가 아닐 때만, 아니면 0 */
export const lightPref = (u, world) => world?.isNight === true && !nightOwl(u) ? LIGHT_INNATE + (1 - LIGHT_INNATE) * love01(u.lightLove) : 0;
/** 배움 한 걸음: calm = 밤에 밖에서 깨어 불빛 칸에 있음. LEARN_SAY_AT을 막 넘었으면 true(말풍선 차례) */
export function learnLight(u, dt, calm) {
  const was = love01(u.lightLove); let v = was;
  if (calm) v += CALM_LEARN * dt * (1 - v);
  v *= Math.exp(-dt / LIGHT_FADE_TAU);
  u.lightLove = v < 1e-4 ? 0 : love01(v);
  return was < LEARN_SAY_AT && u.lightLove >= LEARN_SAY_AT;
}
/** 무서운 일 한 번 배움 */
export function learnFear(u) { const v = love01(u.lightLove); u.lightLove = love01(v + FEAR_LEARN * (1 - v)); return u.lightLove; }

// ---- 길·산책
/** 길 값: 불빛 칸 걸음 값 × (1 − LIT_PATH_MAX × 기우는 크기). 크기 1이면 0.6(포장도로 ROAD_COST와 같은 크기) */
export const LIT_PATH_MAX = 0.4;
/** 산책·친구 찾기가 불빛 쪽으로 기울 확률 = LIT_WANDER_MAX × 기우는 크기(배운 게 없으면 0.18, 다 배우면 0.9). 기울면 산책은 불빛 칸(없으면 집 둘레)으로,
 *  친구 찾기는 무서운 어둠에 있지 않은 친구만. 끌 때 고르는 칸: 갈매미에서 WANDER_LIT_R칸 안, 세기 LIT_WANDER_MIN 이상 */
export const LIT_WANDER_MAX = 0.9, WANDER_LIT_R = 20, LIT_WANDER_MIN = 0.2;
/** 밤에 「집 구경(enter, 내 집·카페에 들어가 쉼)」 비중 × (1 + NIGHT_HOME_PULL × 기우는 크기): 어둠을 무서워할수록 밤엔 집에 들어가 있음 */
export const NIGHT_HOME_PULL = 2;
/** findPath에 넘길 빛 길(없으면 null): { has(칸 번호), size, mult, box } */
export function pathLight(world, u) {
  const k = lightPref(u, world); if (!(k > 0)) return null;
  const m = lightMap(world); if (!m.cells.length) return null;
  return { has: i => m.lit.has(i), size: m.cells.length, mult: 1 - LIT_PATH_MAX * k, box: m.box };
}
/** 포장 칸 모음 + 빛 길을 합친 모음(smoothPath: 길로 돌아온 길을 지름길로 다시 펴지 않게 — 불빛으로 돌아온 길도 같게) */
export const withLit = (paved, lit) => !lit ? paved : { has: i => !!paved?.has(i) || lit.has(i), size: (paved?.size || 0) + lit.size };
/** (cx, cz)에서 r칸 안, 세기 min 이상이고 ok(x, z)인 불빛 칸들 [[x, z, 세기]] */
export function litCellsNear(world, cx, cz, r, min = 0, ok = null) {
  const out = []; for (const c of lightMap(world).cells) if (c[2] >= min && Math.abs(c[0] - cx) <= r && Math.abs(c[1] - cz) <= r && Math.hypot(c[0] - cx, c[1] - cz) <= r && (!ok || ok(c[0], c[1]))) out.push(c);
  return out;
}
/** 목록에서 (ax, az)에 가장 가까운 칸 */
export function nearestOf(cells, ax, az) {
  let best = null, bd = Infinity; for (const c of cells) { const d = Math.hypot(c[0] - ax, c[1] - az); if (d < bd) { bd = d; best = c; } }
  return best;
}

// ---- 어둠 무서움
/** 어두운 칸에 이만큼(초) 넘게 있으면 무서워함 */
export const FEAR_AFTER = 3;
/** 한 번 무서워한 뒤 이 시간(초) 동안은 다시 안 무서워함(계속 놀라지 않게, 갈매미마다 한 시간에 많아야 60번) */
export const FEAR_COOL = 60;
/** 마을 전체에서 무서움 말풍선은 이 간격(초)에 하나까지(깜깜한 섬에서 말풍선이 쏟아지지 않게, 1분에 많아야 3개). 넘치면 말없이 달아남 */
export const FEAR_SAY_GAP = 20;
/** 무서우면 재미 −FEAR_FUN, 다만 FEAR_FUN_FLOOR 아래로는 안 내림(이미 아래면 그대로) */
export const FEAR_FUN = 6, FEAR_FUN_FLOOR = 20;
/** 달아나는 걸음 배율(달리기 아님, 조금 빨리) */
export const FEAR_HURRY = 1.3;
/** 달아날 불빛을 찾는 거리(칸). 없으면 내 집 문으로 */
export const FLEE_LIT_R = 24;
/** 내 집 문에서 이 거리(칸) 안은 어두워도 안 무서움(익숙한 곳). 빛이 하나도 없는 첫 밤에 집 둘레에 머무는 까닭 */
export const HOME_SAFE_R = 3;
export const fearFun = fun => fun > FEAR_FUN_FLOOR ? Math.max(FEAR_FUN_FLOOR, fun - FEAR_FUN) : fun;
/** 내 집(다 지은) 문 */
const homeDoor = (world, u) => { const h = u.home && world.buildings.get(u.home); return h && world.isDone(h) ? h.door : null; };
/** 이 갈매미에게 (x, z) 칸이 무서운 어둠인가: 빛 0이고 내 집 문에서 HOME_SAFE_R칸 밖 */
export function scaryAt(world, u, x, z) {
  if (litLevel(world, x, z) > 0) return false;
  const d = homeDoor(world, u); return !(d && Math.hypot(d.x - x, d.z - z) <= HOME_SAFE_R);
}
/** 달아날 곳 { x, z, kind: "light" | "home" } 또는 null: FLEE_LIT_R칸 안 가장 가까운 불빛 한가운데 칸 → 내 집 문 */
export function fleeTarget(world, u, ok = null) {
  const x = Math.floor(u.x), z = Math.floor(u.z), c = nearestOf(litCellsNear(world, x, z, FLEE_LIT_R, LIT_CORE, ok), u.x - 0.5, u.z - 0.5);
  if (c) return { x: c[0], z: c[1], kind: "light" };
  const d = homeDoor(world, u); return d ? { x: d.x, z: d.z, kind: "home" } : null;
}
/** 무서울 때 말(반말 혼잣말). 어두운 곳에서 갈 곳에 따라 */
export const FEAR_SAY = { light: ["😨 깜깜해…", "😨 무서워…", "😨 불빛 어디 있지"], home: ["😨 깜깜해… 집에 갈래", "😨 무서워… 집에 가자"], none: ["😨 깜깜해…", "😨 무서워…"] };
export const CALM_SAY = ["😌 휴, 밝다", "😌 여기는 환하네"];

// ---- 밤 나들이(A-4)
/** 비중(설계 A-4): 야행성 6 · 반야행 기본 3 · 아침형 1. 밤이고 시각을 알고(world.hour, 모르면 시험 받침 → 없음) 배고프지 않을 때만, 아니면 0 */
export const NIGHT_OUT_W = { nocturnal: 6, half: 3, morning: 1 };
export const nightOutWeight = (u, world) => world?.isNight !== true || world.hour == null || (u.full ?? 80) < HUNGRY ? 0
  : isNocturnal(u) ? NIGHT_OUT_W.nocturnal : halfNight(u) ? NIGHT_OUT_W.half : NIGHT_OUT_W.morning;
/** 밤 장소 표(defId →): how = inside(들어가 머묾 · GoToBuilding/Inside) | sit(앉음 · 벤치) | plaza(불빛 한가운데 칸에 섬) ·
 *  need = power(전기가 들어와야) | lit(문 칸이 밝아야) · hours = [여는 시, 닫는 시)(world.hour) · w = 고를 때 가까움 배율 · grow = 닿으면 오르는 성장 키(World.growthOf)
 *  카페 안 재미 +2·친구 +1.5/초는 unitBrain의 카페 줄이 그대로 줌. 나중 모닥불·별보기 언덕·야시장은 여기에 줄 하나 */
export const NIGHT_SPOTS = {
  cafe:       { how: "inside", need: "power", hours: HOURS.cafe, w: 3, grow: ["social", "night"] },
  bench:      { how: "sit",    need: "lit", w: 2, grow: ["night"] },
  fountain:   { how: "plaza",  need: "lit", w: 2, grow: ["social", "night"] },
  streetlamp: { how: "plaza",  need: "power", w: 1, grow: ["night"] },
};
/** 밤 나들이 장소에 닿으면 표의 키마다 이만큼(noteGrowth "free" → 하루 상한 evolve.js AUTO_CAP_DAY 그대로) */
export const NIGHT_OUT_GROW = 1;
/** 카페에 들어가면 머무는 시간에 더함(초) · 광장에서 서 있는 시간(초) · 찾는 거리(칸) */
export const NIGHT_IN_SECS = 20, PLAZA_SECS = 15, NIGHT_OUT_R = 40;
export const NIGHT_SAY = { inside: "☕ 밤 카페 가자", sit: "🌙 불빛 아래서 쉬자", plaza: "🌙 불빛 아래 마실" };
/** 지금 열린 밤 장소들 [{ b, spot, d }](가까움 ÷ w 순). plaza는 { x, z }(서는 칸)도. 갈 수 있는지는 부르는 쪽이 길로 봄 */
export function openNightSpots(world, u, ok = null) {
  const out = [], h = world.hour;
  for (const b of world.buildings.values()) {
    const spot = NIGHT_SPOTS[b.defId]; if (!spot || !world.isDone(b) || !b.door) continue;
    if (spot.hours && !(h >= spot.hours[0] && h < spot.hours[1])) continue;
    if (spot.need === "power" && !powered(world, b)) continue;
    if (spot.need === "lit" && !(litLevel(world, b.door.x, b.door.z) > 0)) continue;
    // 앉는 자리(벤치 칸)도 밝아야 함: 문 칸만 빛 가장자리에 걸리면 어둠 속에 앉았다가 3초 뒤 놀라 달아남(검토에서 찾음)
    if (spot.how === "sit" && spot.need === "lit" && !b.cells.every(([x, z]) => litLevel(world, x, z) > 0)) continue;
    if (spot.how === "inside" && world.canEnter && !world.canEnter(u, b)) continue;
    if (spot.how === "sit" && (b.sitter || (u.scale || 1) > 1.5)) continue;
    const d = Math.hypot(b.door.x + 0.5 - u.x, b.door.z + 0.5 - u.z); if (d > NIGHT_OUT_R) continue;
    const it = { b, spot, d: d / spot.w };
    if (spot.how === "plaza") { const c = nearestOf(litCellsNear(world, b.door.x, b.door.z, 3, LIT_CORE, ok), b.door.x, b.door.z); if (!c) continue; it.x = c[0]; it.z = c[1]; }
    out.push(it);
  }
  return out.sort((a, c) => a.d - c.d);
}

// ---- 카드 한 줄 · 저장
/** 「🌙 밤길」 한 줄(갈매폰 상세). 야행성 모습은 어둠이 괜찮음. 그 밖은 배운 만큼만 — 배운 게 적으면 빈 글(줄 없음: 반야행 기본을 드러내지 않게) */
export function lightLineOf(u) {
  if (isNocturnal(u)) return "어두워도 괜찮아요";
  const v = love01(u.lightLove);
  return v >= 0.5 ? "밤엔 불빛 곁을 따라 다녀요" : v >= 0.15 ? "어두운 데서 놀란 뒤로 불빛 쪽으로 다녀요" : "";
}
/** 저장: { 갈매미 id: 배움 }(0.01 단위, 0은 안 적음) */
export function loveToSave(units) {
  const o = {}; for (const u of units || []) { const v = Math.round(love01(u.lightLove) * 100) / 100; if (v > 0) o[u.unitId] = v; }
  return o;
}
/** 불러오기: 마을에 있는 id만, 0~1로 자름. 옛 저장(없음)은 모두 0 */
export function loveFromSave(units, saved) {
  for (const u of units || []) u.lightLove = love01(+(saved && typeof saved === "object" ? saved[u.unitId] : 0));
}
