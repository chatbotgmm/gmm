// 🧳 손님 머리(가벼움): 내리기 → 바라는 것 자리 들르기 → 둘러보기 → 묵는 집에서 쉬기 → 부두로 가서 떠나기.
//  · 섬을 떠나는 주민의 작별 걸음(World.leavers, g.leaver)도 이 머리로 부두까지 걸음(떠날 준비 ready = true, 바람 없음)
//  · 욕구·직업·돈·병·옷이 없음. 생각은 GUEST_THINK초마다, 길 찾기는 pathfinding(findPath)과 같은 것 · 포장도로를 고르는 것도 주민과 같음(world.roads.net).
//  · 난수는 손님마다 따로(섬 씨앗 + 손님 번호 해시, 저장 안 함): 월드 난수(rnd·wrnd·hrnd)를 쓰지 않아 갈매미들의 일 순서를 바꾸지 않음.
//  · 위치·상태는 저장하지 않음: 불러오면 묵는 집 문 앞이나 부두에서 다시 시작.
//  · 상태(g.state): boat(배 안, 안 그림) · idle(서서 구경) · walk(길 따라 감) · inside(묵는 집 안, 안 그림)
import { findPath, nearestWalkable } from "../world/pathfinding.js";
import { smoothPath } from "./unitBrain.js";
import { steer } from "./crowd.js";
import { findHarbor, GUEST_WISHES, kindLine, guestRng } from "../world/guests.js";
import { GUEST_TEXT } from "../data/guests.js";

export const GUEST_THINK = 0.25;            // 생각 간격(초)
export const GUEST_SPEED = 1.6;             // 걷는 빠르기(칸/초) · 모델 정보가 있으면 그 갈매미 모습의 걸음
export const GUEST_PATH_NODES = 6000;       // 길 찾기 한 번에 볼 칸 수 상한
export const SAY_SECS = 2.6;

/** 손님 몸: 모습마다 크기·키·걸음(월드가 받은 갈매미 모델 정보, 없으면 기본) */
export function guestBody(w, form) {
  const p = w.profiles, c = p?.chars?.find(o => o.name === form);
  if (!c) return { scale: form === "자이언트" ? 1.35 : form === "미니" ? 0.6 : 1, height: 0.8, speed: GUEST_SPEED };
  return { scale: c.scale, height: c.height * c.scale, speed: c.walk * (p.walkScale || 1) * c.scale * 1.6 };
}
/** 말풍선(반말) */
export function guestSay(g, text, secs = SAY_SECS) { if (!text) return; g.say = String(text); g.sayT = secs; }
const gbCell = g => [Math.floor(g.x), Math.floor(g.z)];
const gbPlace = (g, w, x, z) => { const s = nearestWalkable(w.grid, x, z, 6) || [x, z]; g.x = s[0] + 0.5; g.z = s[1] + 0.5; g.y = w.standHeight(g.x, g.z); };

/** 처음 한 번(새로 왔거나 불러온 뒤): 자리 · 몸 · 난수 */
export function initGuest(w, g) {
  g.rng = guestRng(w.seed ?? 7, g.gid, 0x6e57);
  const body = guestBody(w, g.form); g.scale = body.scale; g.height = body.height; g.speed = body.speed;
  g.been = g.been || {}; g.met = g.met || {}; g.went = g.went || {}; g.heading = g.heading ?? 0; g.path = null; g.pi = 0; g.t = 0.4; g.think = 0;
  const h = findHarbor(w), b = g.bed && w.buildings.get(g.bed), c = w.center;
  if (g.onBoat) { g.state = "boat"; if (h) gbPlace(g, w, h.x, h.z); else gbPlace(g, w, Math.floor(c.x), Math.floor(c.z)); return; }
  g.state = "idle";
  if (g.stayed > 0 && b) gbPlace(g, w, b.door.x, b.door.z);
  else if (h) gbPlace(g, w, h.x, h.z);
  else gbPlace(g, w, Math.floor(c.x), Math.floor(c.z) + 4);
  if (!g.stayed) gbArriveLine(g);
}
function gbArriveLine(g) { guestSay(g, g.bed ? kindLine(g, "arrive", g.rng) : GUEST_TEXT.dayGuest, 3.2); }

/** 길 나서기. 못 가면 false(그 자리는 한동안 안 고름) */
export function guestGo(g, w, x, z, mode = "look", key = null) {
  const grid = w.grid, [sx, sz] = gbCell(g), t = grid.isWalkable(x, z) ? [x, z] : nearestWalkable(grid, x, z, 3); if (!t) return false;
  if (t[0] === sx && t[1] === sz) { g.path = []; g.pi = 0; g.mode = mode; g.key = key; g.state = "walk"; return true; }
  const paved = w.roads?.net;                                                    // 주민과 같은 길 고르기: 포장도로가 있으면 조금 돌아가더라도 길로(pathfinding.js ROAD_COST), 다듬을 때도 길 위로(unitBrain.js smoothPath)
  const raw = findPath(grid, sx, sz, t[0], t[1], GUEST_PATH_NODES, paved);
  if (!raw) { if (key) g.went[key] = (g.went[key] || 0) + 3; return false; }
  g.path = smoothPath(grid, sx, sz, raw, paved); g.pi = 0; g.mode = mode; g.key = key; g.goal = { x: t[0], z: t[1] }; g.state = "walk"; g.walkT = 0; return true;
}
/** 부두에 닿음(또는 못 감): 손님은 떠남(World.guestDepart), 섬을 떠나는 주민의 작별 걸음(g.leaver, leaving.js)은 쪽배를 탐(World.leaverGone) */
const gbGone = (g, w) => (g.leaver ? w.leaverGone?.(g) : w.guestDepart?.(g));
function gbArrive(g, w) {
  g.path = null; g.state = "idle"; const r = g.rng, k = g.key;
  if (g.mode === "leave") { gbGone(g, w); return; }
  if (g.mode === "rest") { const b = g.bed && w.buildings.get(g.bed); if (b) { g.state = "inside"; g.t = 20 + r() * 25; return; } }
  if (k === "cocoa") g.been.cafe = true;
  if (g.mode === "greet" && g.unit) { const u = (w.units || []).find(o => o.unitId === g.unit); if (u && Math.hypot(u.x - g.x, u.z - g.z) < 3) { g.met[g.unit] = true; } }
  g.t = 3 + r() * 4;
}
/** 길 따라 한 프레임. 앞 칸이 막히면 같은 곳으로 다시 찾고, 또 막히면 그만둠 */
function gbWalk(g, dt, w) {
  const grid = w.grid; let move = (g.speed || GUEST_SPEED) * dt, guard = 0; g.walkT = (g.walkT || 0) + dt;
  while (move > 0 && g.path && g.pi < g.path.length && guard++ < 20) {
    const [nx, nz] = g.path[g.pi], tx = nx + 0.5, tz = nz + 0.5, dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz);
    if (!grid.isWalkable(nx, nz)) { const goal = g.goal, mode = g.mode, key = g.key; g.path = null; if (!goal || !guestGo(g, w, goal.x, goal.z, mode, key)) { g.state = "idle"; g.t = 1; } return; }
    const step = Math.min(d, move);
    if (w.crowd && d > 1e-6) {                                                     // 🐦 갈매미·다른 손님 자리로 들어가면 기다리거나 비켜 감(units/crowd.js)
      const av = steer(w, g, g.x + dx / d * step, g.z + dz / d * step, dt, { last: g.pi === g.path.length - 1, goal: [tx, tz] });
      if (av?.arrive) { g.pi = g.path.length; break; }
      if (!av) break;
      if (av.side) { g.heading = Math.atan2(av.x - g.x, av.z - g.z); g.x = av.x; g.z = av.z; move -= step; continue; }
    }
    if (d > 1e-6) { g.heading = Math.atan2(dx, dz); g.x += dx / d * step; g.z += dz / d * step; }
    move -= step; if (step >= d - 1e-9) { g.x = tx; g.z = tz; g.pi++; }
  }
  g.y = w.standHeight(g.x, g.z);
  if (!g.path || g.pi >= g.path.length) { gbArrive(g, w); return; }
  if (g.walkT > 90) { g.path = null; g.state = "idle"; g.t = 1; }                 // 너무 오래 걸리면 그만(다시 생각)
}
/** 다음에 갈 곳: 떠날 준비 → 부두 · 안 이룬 바람 자리 · 밤이면 묵는 집 · 아니면 둘러보기 */
function gbThink(g, w) {
  const r = g.rng, h = findHarbor(w);
  if (g.ready) { if (!h || !guestGo(g, w, h.x, h.z, "leave", "leave")) gbGone(g, w); return; }
  for (const x of g.wishes) {
    if (x.done) continue; const d = GUEST_WISHES[x.id], t = d?.target?.(w, g, x); if (!t) continue;
    const key = `${x.id}:${x.arg ?? ""}`; if ((g.went[key] || 0) >= 2) continue;
    g.went[key] = (g.went[key] || 0) + 1; g.unit = t.unit || null;
    if (guestGo(g, w, t.x, t.z, t.unit ? "greet" : "look", x.id === "cocoa" ? "cocoa" : key)) return;
  }
  const b = g.bed && w.buildings.get(g.bed);
  if (b && (w.isNight ? r() < 0.55 : r() < 0.12) && guestGo(g, w, b.door.x, b.door.z, "rest", "rest")) return;
  const c = w.center, spots = [[Math.floor(c.x) + Math.floor(r() * 9) - 4, Math.floor(c.z) + Math.floor(r() * 9) - 4]];
  if (h) spots.push([h.x, h.z]);
  if (b) spots.push([b.door.x, b.door.z]);
  const bs = [...w.buildings.values()].filter(o => o.door && w.isDone(o)); if (bs.length) { const o = bs[Math.floor(r() * bs.length) % bs.length]; spots.push([o.door.x, o.door.z]); }
  const [sx, sz] = spots[Math.floor(r() * spots.length) % spots.length];
  if (!guestGo(g, w, sx, sz, "look", null)) { g.state = "idle"; g.t = 2 + r() * 3; }
}

/** 한 프레임(World.stepGuests가 부름) */
export function stepGuest(g, dt, w) {
  if (!g.rng) initGuest(w, g);
  if (g.sayT > 0) g.sayT -= dt;
  if (g.state === "boat") {                                                      // 배가 닿으면 내림
    if (!w.boat || w.boat.slot !== g.slot || w.boat.t <= 0) { g.onBoat = false; g.state = "idle"; g.t = 1.2; const h = findHarbor(w); if (h) gbPlace(g, w, h.x, h.z); gbArriveLine(g); }
    return;
  }
  if (g.state === "inside") {                                                    // 묵는 집 안(안 그림): 시간이 다 됐거나 떠날 준비면 나옴
    g.t -= dt; const b = g.bed && w.buildings.get(g.bed);
    if (g.t <= 0 || g.ready || !b) { g.state = "idle"; g.t = 0.5; if (b) gbPlace(g, w, b.door.x, b.door.z); }
    return;
  }
  if (g.state === "walk" && g.ready && g.mode !== "leave") { g.path = null; g.state = "idle"; g.t = 0; }   // 떠날 준비가 되면 가던 길을 접고 부두로
  if (g.state === "walk") { gbWalk(g, dt, w); return; }
  g.y = w.standHeight(g.x, g.z);
  if ((g.think += dt) < GUEST_THINK) return; const step = g.think; g.think = 0;
  if ((g.t -= step) > 0 && !(g.ready && g.mode !== "leave")) return;
  gbThink(g, w);
}
