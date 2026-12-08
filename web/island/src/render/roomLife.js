// 방 안 갈매미 생활(순수 계산, three 없이 node로 시험): 방 화면이 열려 있는 동안 안에 있는 갈매미가 방을 걸어 다니며 산다.
//  · 사용자 말 "실내에서 너무 가만히 있음": 예전엔 쓰는 가구 하나나 빈 칸 하나에 서 있기만 했음(room.js syncGulls)
//  · 들를 곳: 의자·소파(올라앉기), 책장(읽기), 테이블, 창문, 계단 앞, 다른 방 문, 오븐·옷장·화분·스탠드, 빈 바닥(두리번·깡충·파닥파닥·기지개)
//  · 시뮬이 고른 가구(u.useFurni)가 첫 자리이자 자주 돌아오는 자리. 침대 쓰는 갈매미는 침대 그대로(room.js가 눕힘), 침대 없이 자거나 아픈 갈매미는 제자리
//  · 화면 연출일 뿐: u·world의 값을 바꾸지 않고 world.rnd도 안 씀. 난수는 갈매미(unitId)와 방문(처음 본 world.time)으로 씨앗을 만든 작은 PRNG라
//    시뮬·시험은 그대로이고, 같은 씨앗이면 같은 하루를 삶
//  · 좌표: 방 칸 단위(칸 (x, z)의 가운데 = x + 0.5). room.js가 방 가운데 기준(− w/2, − d/2)으로 옮김. yaw: 모델이 (sin yaw, cos yaw) 쪽을 봄(room.js 의자 yaw와 같음)
//  · 층: 갈매미는 자기 층(쓰는 가구의 층, 없으면 0층, 몸 녹이기는 오븐 층)에서만 삶. 층 사이를 오가지 않음 — 방문이 대개 10초 안팎이라
//    다른 층에 가 있으면 보는 층이 비어 버림. 대신 들어올 땐 그 층 입구(현관·계단·문)에서 걸어 들어오고, 나갈 땐 그리로 걸어 나가 사라짐
import { FURNITURE } from "../data/catalog.js";
import { size, landing, doorCell } from "../world/furniture.js";
import { ARR_FRONT, arrKind, arrFrontCells, arrSide } from "../world/arrange.js";

export const RLIFE = {
  OUT_ANIM: 2.2 * 1.6,      // 섬에서 쓰는 걷기 동작 배속(characters.js WALK_SCALE × World.js SPEED_BOOST): 이 배속으로 u.walkSpeed만큼 걸으면 발이 안 미끄러짐
  STEP: 0.3,                // 방 안 발소리 간격(칸): 섬 발자국(0.32 m × 몸 크기)과 비슷하게
  SPEED_K: 1.1,             // 방 안 걷기 = 섬 걷기(u.walkSpeed) × 이만큼(기본 갈매미 0.65칸/초). 0.78(0.46칸/초)로는 작은 집 현관에서 의자까지(5칸) 11초라
                            // 방문 대부분(가운데 9.5~10.5초)을 걷다 끝났음
  SPEED_MIN: 0.4, SPEED_MAX: 0.95,   // 칸/초. 미니(섬 0.18칸/초)는 받쳐 줌(대신 발이 조금 미끄러짐), 자이언트는 방이 좁아 위를 막음
  ANIM_MAX: 5,              // 걷기 동작 배속 상한(미니는 다리를 빨리 놀림. 더 빠르면 떨려 보임)
  TURN: 7, TURN_CALM: 4,    // 도는 빠르기(라디안/초)
  CALM_SPEED: 0.7, CALM_LONG: 1.6,   // 움직임 줄이기: 걷기 느리게, 멈춤 길게, 깡충·파닥파닥 없음
  SEAT_T: 0.6,              // 의자에 올라앉기·내려오기(초, 움직임 줄이기면 1.5배)
  WAIT_T: 0.7, WAIT_MAX: 3, // 앞 칸에 지나가는 갈매미가 있으면 기다렸다 길을 다시 찾고, 오래 막히면 다른 곳으로
  YIELD_T: 0.3,             // 막히면 이만큼 멈칫한 뒤: 서로 막았으면 한쪽이 비켜서고, 멈춰 선 갈매미에 막혔으면 둘레를 돌아감(기다려도 안 비키니까).
                            // 예전엔 둘 다 3초(WAIT_MAX)를 서 있다 포기해서 둘이면 걷는 시간의 22~26%가 제자리였음(m/standoff.mjs)
  ASIDE: 0.95,              // 비켜설 칸: 상대가 갈 길에서 이만큼 넘게 떨어진 칸(SPACE보다 넉넉히 — 지나가는 상대가 다시 막히지 않게)
  LEAVE_MAX: 8,             // 나가는 갈매미(시뮬에선 이미 밖)가 입구까지 걸어가는 최대 시간(초)
  CHAT_CD: [14, 24],        // 수다 뒤 쉬는 시간(초)
  LINGER_P: 0.2, LINGER_K: 1.7,      // 다섯 번에 한 번쯤 더 오래 머묾(늘 같은 길이면 로봇 같음)
  RADIUS: 0.22,             // 칸을 건너질러 곧게 걸을 때 가구·벽에서 떨어질 거리(칸)
  SPACE: 0.85,              // 걷다가 다른 갈매미와 이보다 가까워지는 쪽으로는 안 감(칸). 칸 차지만 보면 대각선으로 칸 모서리를 지날 때 둘이 한 칸에 들어갔음
};
/** 멈춰서 하는 시간(초, [최소, 최대]) */
export const RL_DUR = { mainSit: [7, 14], sit: [5, 10], mainRead: [6, 11], read: [4, 8], window: [4, 8], table: [3, 6], oven: [3, 6], wardrobe: [2.5, 4.5], plant: [2.5, 4.5], lamp: [2.5, 4.5],
  stairs: [2.5, 4.5], door: [2.5, 4.5], warm: [8, 15], look: [3, 5], hop: [1.6, 2.2], flap: [1.5, 2], stretch: [2.6, 3.4], rest: [2.5, 5], chat: [4.5, 6], aside: [1.2, 2.4] };
/** 가까운 곳을 더 자주: 무게 × 1 / (1 + 거리 / NEAR_K). 멀리만 오가면 걷는 시간이 10분 중 6분(60%)이라 바빠 보였음 */
export const RL_NEAR_K = 2.5;
/** 다음 자리 고르기 무게: 쓰는 가구(main)를 가장 자주, 빈 바닥과 창문을 그다음 */
export const RL_WEIGHT = { main: 3, sit: 0.8, read: 0.8, window: 1.3, table: 0.8, oven: 0.6, wardrobe: 0.4, plant: 0.5, lamp: 0.3, stairs: 0.5, door: 0.5, floor: 1.4, chat: 2.4 };
/** 빈 바닥에 멈췄는데 1.6칸 안에 멈춰 선 갈매미가 있으면 이만큼의 확률로 바로 수다(찾아가는 수다와 별개) */
export const RL_CHAT_NEAR = 0.6;
/** 빈 바닥에서 하는 것(무게): 움직임 줄이기면 깡충·파닥파닥을 빼고, 몸 녹이는 중이면 가만히 쉬기만 */
/** 오븐 앞에 머무는 몫: 몸 녹이기(warm) · 🍳 요리(cook, world/cooking.js) */
const ovenRole = r => r === "warm" || r === "cook";
const FLOOR_ACTS = ["look", "hop", "flap", "stretch", "rest"], FLOOR_W = [3, 1.2, 1, 1, 1.5], FLOOR_W_CALM = [3, 0, 0, 1, 2];
/** 하는 것마다 동작(room.js의 클립 이름)·배속·한 번만 재생(once)·보이는 말(「지금 안에」 줄) */
const ACT = {
  sit: { anim: "Sit", speed: 1, icon: "🪑" }, read: { anim: "Idle", speed: 0.6, icon: "📖" }, window: { anim: "Idle", speed: 0.7, icon: "🪟", label: "창밖 구경" },
  table: { anim: "Idle", speed: 0.8, icon: "☕" }, oven: { anim: "Idle", speed: 0.6, icon: "🔥" }, wardrobe: { anim: "Idle", speed: 0.8, icon: "🧥" }, plant: { anim: "Idle", speed: 0.8, icon: "🪴" },
  lamp: { anim: "Idle", speed: 0.6, icon: "💡" }, stairs: { anim: "Idle", speed: 0.8, icon: "🪜", label: "계단 앞에서 기웃기웃" }, door: { anim: "Idle", speed: 0.8, icon: "🚪" },
  look: { anim: "Idle", speed: 1, icon: "👀", label: "두리번두리번" }, hop: { anim: "Jump", speed: 1, once: true, icon: "🐾", label: "깡충" },
  flap: { anim: "Attack", speed: 1, once: true, icon: "🐦", label: "파닥파닥" }, stretch: { anim: "Attack", speed: 0.45, once: true, icon: "🙆", label: "기지개 켜기" },
  rest: { anim: "Idle", speed: 0.7, icon: "😌", label: "멍하니 쉬기" }, chat: { anim: "Idle", speed: 1, icon: "💬", label: "수다 떨기" },
  doze: { anim: "Sit", speed: 0.4, icon: "💤", label: "꾸벅꾸벅 졸기" }, sick: { anim: "Sit", speed: 0.5, icon: "🤒", label: "아파서 쉬기" },
};
/** 둘이 마주 보고 하는 수다(먼저 말, 대답). 누가 어디서 왔는지 몰라도 맞는 말만 */
export const RL_CHAT = [["오늘 바람 좋다", "그치?"], ["뭐 하고 있었어?", "그냥 쉬는 중"], ["있잖아", "응응"], ["여기 아늑하다", "그러게"], ["♪", "♪♪"], ["창밖 봤어?", "바다 예쁘더라"], ["😊", "😊"]];
/** 혼자 하는 말(그 자리에서 가끔): 보이는 것과 맞는 말만 */
const SOLO = { window: ["🌊", "☁️ 구름 예쁘다"], hop: ["♪"], stretch: ["🥱 으쌰"], look: ["🤔"] };

// ---- 작은 난수: 갈매미 + 방문마다 씨앗. world.rnd를 안 써서 시뮬 결정성에 영향 없음
export function rlSeed(unitId, salt = 0) { let h = 2166136261; const s = `${unitId}|${salt}`; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
export function rlRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const between = (rnd, [a, b]) => a + rnd() * (b - a);
const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const yawTo = (dx, dz) => Math.atan2(dx, dz);
/** 점 (px, pz)에서 선분 (x0, z0)-(x1, z1)까지 거리 */
const segDist = (px, pz, x0, z0, x1, z1) => { const vx = x1 - x0, vz = z1 - z0, L = vx * vx + vz * vz, t = L ? Math.max(0, Math.min(1, ((px - x0) * vx + (pz - z0) * vz) / L)) : 0; return Math.hypot(px - x0 - vx * t, pz - z0 - vz * t); };

// ---- 방 칸 지도
const okCell = (m, x, z) => x >= 0 && z >= 0 && x < m.w && z < m.d && m.walk[z * m.w + x] === 1;
/** 층 L의 칸 지도와 들를 곳. walk: 1 = 걸을 수 있음(방 안 · 계단·계단 구멍 아님 · 깔개 아닌 가구 아님). 문 앞·계단 앞은 늘 비어 있음(furniture.js fits) */
export function roomMap(L, levels = [L], li = 0) {
  const w = L.w, d = L.d, walk = new Uint8Array(w * d).fill(1), st = L.stairs;
  if (st) for (let z = st.z; z < st.z + st.d; z++) for (let x = st.x; x < st.x + st.w; x++) if (x >= 0 && z >= 0 && x < w && z < d) walk[z * w + x] = 0;
  for (const o of L.furniture) { const f = FURNITURE[o.id]; if (!f || f.layer === "floor") continue; const s = size(o.id, o.rot);
    for (let dz = 0; dz < s.d; dz++) for (let dx = 0; dx < s.w; dx++) { const x = o.x + dx, z = o.z + dz; if (x >= 0 && z >= 0 && x < w && z < d) walk[z * w + x] = 0; } }
  const m = { L, li, w, d, walk, keep: new Uint8Array(w * d), spots: [], byObj: new Map(), beds: new Map(), entry: null };
  const ok = (x, z) => okCell(m, x, z), add = sp => { sp.id = `${sp.kind}:${m.spots.length}`; m.spots.push(sp); if (sp.o && !m.byObj.has(sp.o)) m.byObj.set(sp.o, sp); return sp; };
  const at = (x, z, dir, k = 0.18) => [x + 0.5 - dir[0] * k, z + 0.5 - dir[1] * k];   // 칸 가운데에서 가구 쪽으로 조금(dir = 가구에서 이 칸 쪽)
  for (const o of L.furniture) {
    const f = FURNITURE[o.id]; if (!f || f.layer === "floor") continue;
    const k = arrKind(o.id), s = size(o.id, o.rot), cx = o.x + s.w / 2, cz = o.z + s.d / 2, fr = ARR_FRONT[o.rot];
    const sides = () => ARR_FRONT.flatMap(dir => arrSide(o, dir).filter(c => ok(...c)).map(c => [c, dir]));
    if (f.use === "sit") {                                                        // 앉을 것: 앞 칸(없으면 옆 칸)에서 올라앉음. 좌판 높이는 room.js가 쓰던 값
      const fc = arrFrontCells(o).filter(c => ok(...c)), a = fc[0] ? [fc[0], fr] : sides()[0]; if (!a) continue;
      add({ kind: "sit", x: a[0][0], z: a[0][1], px: a[0][0] + 0.5, pz: a[0][1] + 0.5, yaw: -o.rot * Math.PI / 2, o, label: f.useLabel,
        seat: { x: cx, z: cz, y: f.seatY ?? (k === "sofa" ? 0.36 : 0.42), yaw: -o.rot * Math.PI / 2 } });
    } else if (f.use === "read") {                                                // 책장: 앞에 서서 봄(앞 칸이 둘이면 그 사이)
      const fc = arrFrontCells(o).filter(c => ok(...c)); if (!fc.length) continue;
      const px = fc.reduce((a, c) => a + c[0] + 0.5, 0) / fc.length - fr[0] * 0.2, pz = fc.reduce((a, c) => a + c[1] + 0.5, 0) / fc.length - fr[1] * 0.2;
      add({ kind: "read", x: fc[0][0], z: fc[0][1], px, pz, yaw: yawTo(-fr[0], -fr[1]), o, label: f.useLabel });
    } else if (f.use === "sleep") {                                               // 침대: 들를 곳은 아님. 자러 들어온 갈매미가 걸어가 눕는 옆 칸
      const c = sides()[0]; if (c) m.beds.set(o, { kind: "bed", x: c[0][0], z: c[0][1], px: c[0][0] + 0.5, pz: c[0][1] + 0.5, yaw: yawTo(-c[1][0], -c[1][1]), o });
    } else if (k === "table") {                                                   // 테이블: 두 갈매미가 같이 설 수 있게 옆 두 군데
      const used = new Set(); for (const [c, dir] of sides()) { const key = dir.join(); if (used.has(key) || used.size >= 2) continue; used.add(key); const [px, pz] = at(c[0], c[1], dir);
        add({ kind: "table", x: c[0], z: c[1], px, pz, yaw: yawTo(-dir[0], -dir[1]), o, label: `${f.name} 앞에서 쉬기` }); }
    } else if (k === "oven" || k === "wardrobe") {
      const c = arrFrontCells(o).find(c => ok(...c)); if (!c) continue; const [px, pz] = at(c[0], c[1], fr);
      add({ kind: k, x: c[0], z: c[1], px, pz, yaw: yawTo(-fr[0], -fr[1]), o, warm: k === "oven", label: k === "oven" ? `${f.name} 구경` : `${f.name} 구경`, warmLabel: `${f.name} 앞에서 몸 녹이기` });
    } else if (k === "plant" || f.light) {
      const a = sides()[0]; if (!a) continue; const [c, dir] = a, [px, pz] = at(c[0], c[1], dir);
      add({ kind: f.light ? "lamp" : "plant", x: c[0], z: c[1], px, pz, yaw: yawTo(-dir[0], -dir[1]), o, warm: !!f.light, label: f.light ? `${f.name} 옆에서 쉬기` : `${f.name} 구경`, warmLabel: `${f.name} 옆에서 몸 녹이기` });
    }
  }
  // 창문: room.js와 같은 규칙(문 없는 뒤(N)·오른쪽(E) 벽 가운데)
  const doorsOn = side => (L.doors || []).some(dd => dd.wall === side);
  for (const side of ["N", "E"]) {
    if (doorsOn(side)) continue;
    const len = side === "N" ? w : d, mid = len / 2, cand = len % 2 ? [(len - 1) / 2] : [mid - 1, mid];
    const cells = cand.map(i => side === "N" ? [i, 0] : [w - 1, i]).filter(c => ok(...c)); if (!cells.length) continue;
    const along = cells.length === 2 ? mid : (side === "N" ? cells[0][0] : cells[0][1]) + 0.5;
    add(side === "N" ? { kind: "window", x: cells[0][0], z: 0, px: along, pz: 0.4, yaw: Math.PI } : { kind: "window", x: w - 1, z: cells[0][1], px: w - 0.4, pz: along, yaw: Math.PI / 2 });
  }
  // 계단 앞 · 다른 방 문 앞(기웃기웃) + 들어오고 나가는 입구
  const into = { W: Math.PI / 2, E: -Math.PI / 2, N: 0, S: Math.PI };            // 문에서 방 안쪽을 보는 yaw
  const wallDir = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] };
  let stairSpot = null;
  if (st) {
    const ld = landing(st);
    if (ld && ok(...ld)) { m.keep[ld[1] * w + ld[0]] = 1; stairSpot = add({ kind: "stairs", x: ld[0], z: ld[1], px: ld[0] + 0.5, pz: ld[1] + 0.35, yaw: Math.PI, into: 0, label: ACT.stairs.label }); }
    else if (st.dir !== "up") {                                                   // 위층: 계단 구멍 옆 칸(구멍을 내려다봄)
      let best = null; for (let x = st.x; x < st.x + st.w; x++) for (let z = st.z; z < st.z + st.d; z++) for (const dir of ARR_FRONT) { const n = [x + dir[0], z + dir[1]]; if (!best && ok(...n) && !(n[0] >= st.x && n[0] < st.x + st.w && n[1] >= st.z && n[1] < st.z + st.d)) best = [n, dir]; }
      if (best) { const [c, dir] = best; m.keep[c[1] * w + c[0]] = 1; stairSpot = add({ kind: "stairs", x: c[0], z: c[1], px: c[0] + 0.5 - dir[0] * 0.15, pz: c[1] + 0.5 - dir[1] * 0.15, yaw: yawTo(-dir[0], -dir[1]), into: yawTo(dir[0], dir[1]), label: ACT.stairs.label }); }
    }
  }
  const doorSpots = new Map();
  for (const dd of L.doors || []) {
    const c = doorCell(L, dd); if (!ok(...c)) continue; m.keep[c[1] * w + c[0]] = 1;
    if (dd.to === "exit") { m.entry = { x: c[0], z: c[1], px: c[0] + 0.5, pz: c[1] + 0.5, yaw: into[dd.wall] + Math.PI, into: into[dd.wall] }; continue; }
    const wd = wallDir[dd.wall];
    doorSpots.set(dd.to, add({ kind: "door", x: c[0], z: c[1], px: c[0] + 0.5 + wd[0] * 0.15, pz: c[1] + 0.5 + wd[1] * 0.15, yaw: into[dd.wall] + Math.PI, into: into[dd.wall], label: `${levels[dd.to]?.name ?? "옆방"} 쪽 기웃기웃` }));
  }
  if (!m.entry) {                                                                 // 현관이 없는 층: 현관이 있는 층으로 가는 첫 문·계단이 입구
    const hop = firstHop(levels, li), sp = hop == null ? null : st && st.to === hop && stairSpot ? stairSpot : doorSpots.get(hop) || stairSpot;
    if (sp) m.entry = { x: sp.x, z: sp.z, px: sp.x + 0.5, pz: sp.z + 0.5, yaw: sp.yaw, into: sp.into };
  }
  if (!m.entry) { const c = firstFree(m); if (c) m.entry = { x: c[0], z: c[1], px: c[0] + 0.5, pz: c[1] + 0.5, yaw: 0, into: 0 }; }
  return m;
}
/** 층 li에서 현관이 있는 층으로 가는 첫 이웃 층(문·계단 그래프 BFS) */
function firstHop(levels, li) {
  const nb = i => { const L = levels[i]; return [...(L?.doors || []).map(d => d.to), L?.stairs?.to].filter(t => typeof t === "number" && levels[t]); };
  const prev = new Map([[li, null]]), q = [li];
  while (q.length) { const i = q.shift(); if (i !== li && (levels[i].doors || []).some(d => d.to === "exit")) { let k = i; while (prev.get(k) !== li) k = prev.get(k); return k; }
    for (const n of nb(i)) if (!prev.has(n)) { prev.set(n, i); q.push(n); } }
  return null;
}
const firstFree = m => { for (let z = 0; z < m.d; z++) for (let x = 0; x < m.w; x++) if (okCell(m, x, z) && !m.keep[z * m.w + x]) return [x, z]; for (let i = 0; i < m.w * m.d; i++) if (m.walk[i]) return [i % m.w, Math.floor(i / m.w)]; return null; };

/** 칸 길찾기(8방향, 대각선은 양옆 두 칸이 다 비어야 — 가구 모서리를 안 자름). blocked(x, z): 다른 갈매미가 있는 칸 등. 시작·도착 칸은 늘 됨.
 *  돌려주는 값: 지나는 칸 목록(시작 칸 빼고 도착 칸까지, [x, z]) 또는 못 가면 null */
export function rlPath(m, sx, sz, tx, tz, blocked = null) {
  const w = m.w, n = w * m.d; if (!okCell(m, tx, tz) && !(sx === tx && sz === tz)) return null;
  const free = (x, z) => (x === tx && z === tz) || (okCell(m, x, z) && !(blocked && blocked(x, z)));
  const dist = new Float32Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n), s = sz * w + sx, t = tz * w + tx;
  if (sx < 0 || sz < 0 || sx >= w || sz >= m.d) return null;
  dist[s] = 0;
  for (;;) {
    let c = -1, best = Infinity; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < best) { best = dist[i]; c = i; }
    if (c < 0 || c === t) break; done[c] = 1; const cx = c % w, cz = (c - cx) / w;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const x = cx + dx, z = cz + dz; if (!free(x, z)) continue;
      if (dx && dz && !(free(cx + dx, cz) && free(cx, cz + dz))) continue;
      const k = z * w + x, nd = best + (dx && dz ? Math.SQRT2 : 1); if (nd < dist[k] - 1e-6) { dist[k] = nd; prev[k] = c; }
    }
  }
  if (!Number.isFinite(dist[t])) return null;
  const out = []; for (let c = t; c !== s; c = prev[c]) out.push([c % w, Math.floor(c / w)]); return out.reverse();
}
/** 곧은 길이 가구·벽에서 RADIUS 넘게 떨어져 있나(칸을 건너질러 걸어도 되나). avoid(x, z): 지나면 안 되는 점(멈춰 선 갈매미 둘레 등) */
function clearLine(m, x0, z0, x1, z1, avoid = null) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(len / 0.1)), r = RLIFE.RADIUS;
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
    if (!okCell(m, Math.floor(x - r), Math.floor(z - r)) || !okCell(m, Math.floor(x + r), Math.floor(z - r)) || !okCell(m, Math.floor(x - r), Math.floor(z + r)) || !okCell(m, Math.floor(x + r), Math.floor(z + r))) return false;
    if (avoid && i > 0 && avoid(x, z)) return false; }
  return true;
}
/** 칸 목록 → 걸을 점들(평평한 배열 [x, z, ...]): 건너질러도 되는 칸 가운데는 건너뛰고, 끝은 그 자리의 설 점(px, pz). avoid: clearLine과 같음 */
export function rlWaypoints(m, x0, z0, cells, px, pz, avoid = null) {
  const pts = []; let ax = x0, az = z0, i = 0;
  while (i < cells.length) {
    let j = i; if (i > 0 || cells.length > 1) while (j + 1 < cells.length && clearLine(m, ax, az, cells[j + 1][0] + 0.5, cells[j + 1][1] + 0.5, avoid)) j++;
    ax = cells[j][0] + 0.5; az = cells[j][1] + 0.5; pts.push(ax, az); i = j + 1;
  }
  if (!pts.length || Math.hypot(pts[pts.length - 2] - px, pts[pts.length - 1] - pz) > 0.01) pts.push(px, pz);
  return pts;
}
/** 앉은 갈매미(o)의 등 뒤쪽 점인가: 앉은 갈매미는 돌아보지 못하니 그쪽에선 말을 걸지 않음(뒤통수에 대고 수다 떠는 것처럼 보였음) */
const behindSeat = (o, x, z) => { const s = o.seat; if (!s) return false; const dx = x - s.x, dz = z - s.z; return Math.sin(s.yaw) * dx + Math.cos(s.yaw) * dz < -0.1 * Math.hypot(dx, dz); };
/** 시뮬 말풍선이 지금 보이는 것과 맞나: 책 읽기 말(📖, 📚)은 책장 앞에 있을 때만(쓰는 가구가 책장이어도 창가에 있으면 숨김) */
export const bubbleFits = (text, G) => !(G && /^(📖|📚)/.test(text || "") && G.act !== "read");

/** 갈매미 몫: 시뮬 값으로 정하는 역할 · 층 · 쓰는 가구 */
export function roleOf(u, levels) {
  const o = u.useFurni, li0 = o ? levels.findIndex(L => L.furniture.includes(o)) : -1, f = o && FURNITURE[o.id];
  const role = f?.use === "sleep" && li0 >= 0 ? "bed" : u.insideAct === "sleep" ? "sleep" : u.insideAct === "sick" || u.sick ? "sick" : u.insideAct === "warm" ? "warm" : u.insideAct === "cook" ? "cook" : "free";
  const ovenLi = ovenRole(role) && li0 < 0 ? levels.findIndex(L => L.furniture.some(x => arrKind(x.id) === "oven")) : -1;
  return { role, li: li0 >= 0 ? li0 : Math.max(0, ovenLi), main: li0 >= 0 ? o : null, sick: u.insideAct === "sick" || !!u.sick };
}
const levelSig = levels => levels.map(L => `${L.w}x${L.d}:` + L.furniture.map(o => `${o.id}${o.x},${o.z},${o.rot}`).join(";")).join("|");

/** 방 화면의 갈매미 생활 전체. room.js: open → clear(), 1초마다 sync(), 매 프레임 step(), 그리기는 get(unitId) */
export class RoomLife {
  constructor() { this.g = new Map(); this.list = []; this.maps = null; this.sig = ""; this.calm = false; this.fresh = true; this.dirty = false; this.cand = []; this.aside = []; this.labelSeq = 0; }   // labelSeq: 보이는 하기가 바뀔 때마다 +1(room.js가 「지금 안에」 줄을 바로 고침)
  clear() { this.g.clear(); this.list.length = 0; this.maps = null; this.sig = ""; this.fresh = true; }
  relist() { this.list.length = 0; for (const G of this.g.values()) this.list.push(G); }
  get(id) { return this.g.get(id); }
  /** 층 지도를 다시 만듦(가구를 놓거나 옮김·정리·층 구조). 앉아 있던 갈매미는 그 가구의 새 자리로, 막힌 칸에 선 갈매미는 가까운 빈 칸으로 */
  setLevels(levels) {
    this.levels = levels; this.maps = levels.map((L, i) => roomMap(L, levels, i)); this.sig = levelSig(levels);
    for (const G of this.g.values()) this.refit(G);
  }
  /** 가구가 바뀌었으면 지도를 다시(room.js build마다 부름 — 층만 바꿨으면 그대로라 걷던 갈매미가 멈추지 않음) */
  fit(levels) { if (!this.maps || levelSig(levels) !== this.sig) this.setLevels(levels); }
  /** 1초마다: 안에 있는 갈매미(units)로 생활을 맞춤. time = world.time(방문 씨앗), shown = 보이는 층 */
  sync(units, levels, time = 0, shown = 0) {
    this.fit(levels);
    const here = new Set();
    for (const u of units) {
      here.add(u.unitId); const want = roleOf(u, levels); let G = this.g.get(u.unitId);
      if (G && (G.gone || G.leaving || G.li !== want.li)) { this.g.delete(u.unitId); this.relist(); G = null; }   // 다시 들어왔거나 층이 바뀜(자다가 침대를 새로 고름 등) → 새 방문
      if (!G) { G = this.spawn(u, want, time, !this.fresh); this.g.set(u.unitId, G); this.relist(); continue; }
      G.walkSpeed = u.walkSpeed; G.sick = want.sick;
      if (G.role !== want.role || G.main !== want.main) this.retarget(G, want);
    }
    for (const [id, G] of this.g) if (!here.has(id) && !G.leaving) { if (G.gone || G.li !== shown) G.gone = true; else this.leave(G); }   // 나감: 보는 층이면 입구까지 걸어가 사라짐(다른 층이면 바로)
    for (const [id, G] of this.g) if (G.gone) this.g.delete(id);
    this.relist(); this.fresh = false;
  }
  spawn(u, want, time, enter) {
    const m = this.maps[want.li] || this.maps[0];
    const G = { id: u.unitId, li: m.li, role: want.role, main: want.main, sick: want.sick, rnd: rlRng(rlSeed(u.unitId, Math.floor(time))), walkSpeed: u.walkSpeed,
      x: 0, z: 0, y: 0, yaw: 0, cx: -1, cz: -1, ax: -1, az: -1, mode: "stop", t: 0, path: null, pi: 0, spot: null, seat: null, act: "rest", anim: "Idle", animSpeed: 1, animSeq: 0,
      label: "", icon: "", say: "", sayT: 0, sayA: false, chatCD: between(rlRng(rlSeed(u.unitId, "chat")), [3, 8]), partner: null, replyT: 0, waitT: 0, blockT: 0, lookT: 0, yawGoal: 0,
      leaving: false, leaveT: 0, gone: false, lastId: null, visits: 0, seatK: 0, after: null };
    const e = m.entry;
    if (enter && e) { G.x = e.px; G.z = e.pz; G.yaw = e.into; G.cx = e.x; G.cz = e.z; G.entering = true; this.choose(G); }
    else this.placeAtFirst(G);
    return G;
  }
  /** 방을 열 때 이미 안에 있던 갈매미: 첫 자리(쓰는 가구 → 없으면 빈 바닥)에 바로 */
  placeAtFirst(G) {
    const m = this.maps[G.li], main = G.main && (m.byObj.get(G.main) || m.beds.get(G.main));
    if (G.role === "bed") { if (main) { this.setPos(G, main.px, main.pz); G.yaw = main.yaw; } G.spot = main || null; G.mode = "bed"; this.labelFor(G); return; }
    if (main && main.kind !== "bed" && !this.taken(G, main)) {
      G.lastId = main.id;                                                         // 이번 멈춤이 끝나면 다른 곳부터(안 그러면 셋에 하나꼴로 의자에서 내려오자마자 같은 의자에 다시 올라앉았음)
      if (main.seat) { this.sitNow(G, main); } else { this.setPos(G, main.px, main.pz); G.yaw = main.yaw; G.spot = main; }
      return this.beginStop(G, main, true);
    }
    const c = this.freeFloor(G, null) || firstFree(m); if (c) this.setPos(G, c[0] + 0.5, c[1] + 0.5);
    G.yaw = between(G.rnd, [-Math.PI, Math.PI]);
    if (G.role === "sleep" || G.role === "sick") return this.hold(G);
    this.beginFloor(G, "rest");
  }
  setPos(G, x, z) { G.x = x; G.z = z; G.y = 0; G.cx = G.ax = Math.floor(x); G.cz = G.az = Math.floor(z); G.seat = null; }
  sitNow(G, sp) { G.spot = sp; G.seat = sp.seat; G.x = sp.seat.x; G.z = sp.seat.z; G.y = sp.seat.y; G.yaw = sp.seat.yaw; G.cx = G.cz = G.ax = G.az = -1; }
  /** 시뮬 쪽이 바뀜(잠듦·아픔·몸 녹이기·쓰는 가구가 바뀜): 하던 것을 마치고 새 몫대로 */
  retarget(G, want) {
    G.role = want.role; G.main = want.main; G.lastId = null; G.visits = 0;
    if (G.mode === "bed" && G.role !== "bed") { const s = G.spot; if (s) this.setPos(G, s.px, s.pz); G.mode = "stop"; G.t = 0; return; }
    if (G.mode === "stop" || G.mode === "hold") { G.mode = "stop"; G.t = Math.min(G.t, 0.3); }
  }
  /** 시뮬에선 나감: 앉아 있으면 내려와서 입구로 걸어가 사라짐(나간 갈매미를 화면에 조금 더 — 짧은 방문도 드나드는 모습이 보이게) */
  leave(G) {
    G.leaving = true; G.leaveT = RLIFE.LEAVE_MAX; G.partner = null; this.setLabel(G, "", "");
    if (G.mode === "bed") { const s = G.spot; if (s) this.setPos(G, s.px, s.pz); else G.gone = true; G.mode = "stop"; }
    if (G.seat) return this.seatOut(G);
    this.goLeave(G);
  }
  goLeave(G) {
    const e = this.maps[G.li]?.entry; if (!e || !this.walkTo(G, { kind: "exit", x: e.x, z: e.z, px: e.px, pz: e.pz, yaw: e.yaw }, false)) G.gone = true;
  }
  /** 가구가 바뀐 뒤 제자리 다시 잡기 */
  refit(G) {
    const m = this.maps[G.li] || (G.li = 0, this.maps[0]); if (!m) return;
    const o = G.spot?.o, again = o && (m.byObj.get(o) || m.beds.get(o));
    if (G.mode === "bed") { if (again) { G.spot = again; this.setPos(G, again.px, again.pz); } return; }
    if (G.seat) { if (again?.seat) { this.sitNow(G, again); return; } const c = this.nearFree(G, Math.floor(G.x), Math.floor(G.z)); if (c) this.setPos(G, c[0] + 0.5, c[1] + 0.5); }
    else if (!okCell(m, G.cx, G.cz)) { const c = this.nearFree(G, G.cx, G.cz); if (c) this.setPos(G, c[0] + 0.5, c[1] + 0.5); }
    if (G.leaving) return this.goLeave(G);
    if (G.mode === "hold") { if (again && !again.seat) { this.setPos(G, again.px, again.pz); G.spot = again; } return; }
    G.spot = again || null; G.mode = "stop"; G.t = 0; G.path = null;               // 하던 길은 버리고 바로 다음 자리를 고름
  }
  nearFree(G, x, z) {
    const m = this.maps[G.li]; let best = null, bd = Infinity;
    for (let zz = 0; zz < m.d; zz++) for (let xx = 0; xx < m.w; xx++) { if (!okCell(m, xx, zz) || this.claimed(G, xx, zz)) continue; const dd = Math.hypot(xx - x, zz - z); if (dd < bd) { bd = dd; best = [xx, zz]; } }
    return best;
  }
  // ---- 다른 갈매미와 겹치지 않기: 자리 고르기·길찾기는 갈매미마다 선 칸(cx, cz)·다음에 갈 칸(ax, az)·가려는 자리를 피하고(앉은 갈매미는 가구 위라 칸을 안 차지),
  //      걷는 동안은 가는 쪽 SPACE 안에 다른 갈매미가 있으면 멈춤(blocked)
  near(G, o) { return o !== G && !o.gone && o.li === G.li && o.mode !== "bed"; }
  claimed(G, x, z) { for (let i = 0; i < this.list.length; i++) { const o = this.list[i]; if (this.near(G, o) && ((o.cx === x && o.cz === z) || (o.ax === x && o.az === z) || (o.spot && o.spot.x === x && o.spot.z === z && !o.seat && o.mode !== "stop"))) return true; } return false; }
  /** 그 자리를 다른 갈매미가 쓰거나 가는 중인가(좌석은 하나에 하나, 설 칸도 하나에 하나) */
  taken(G, sp) { for (let i = 0; i < this.list.length; i++) { const o = this.list[i]; if (this.near(G, o) && (o.spot === sp || (o.spot && o.spot.x === sp.x && o.spot.z === sp.z && !o.seat) || (o.cx === sp.x && o.cz === sp.z) || (sp.seat && o.seat === sp.seat))) return true; } return false; }
  /** 다음 자리 고르기: 쓰는 가구(첫 자리, 그 뒤로도 가장 자주) · 들를 곳 · 빈 바닥 · 수다. 길이 없으면 다른 것을 다시 뽑음 */
  choose(G) {
    if (G.leaving) return this.goLeave(G);
    const m = this.maps[G.li], C = this.cand; C.length = 0;
    if (G.role === "bed") { const b = G.main && m.beds.get(G.main); if (b && this.walkTo(G, b)) return; G.mode = "bed"; G.spot = b || null; this.dirty = true; return; }
    const main = G.main && m.byObj.get(G.main), warm = ovenRole(G.role), still = G.role === "sleep" || G.role === "sick";
    if (still) { if (main && !this.taken(G, main) && this.walkTo(G, main)) return; const c = this.freeFloor(G, null); if (c && this.walkTo(G, this.floorSpot(c, G))) return; return this.hold(G); }
    const nearK = s => 1 / (1 + Math.hypot(s.px - G.x, s.pz - G.z) / RL_NEAR_K);
    if (main && !this.taken(G, main) && G.lastId !== main.id) C.push([main, G.visits === 0 ? 100 : RL_WEIGHT.main * (warm ? 1.5 : 1)]);   // 쓰는 가구는 멀어도 그대로
    for (const s of m.spots) {
      if (s === main || s.id === G.lastId || this.taken(G, s)) continue;
      let wgt = RL_WEIGHT[s.kind] ?? 0.5; if (warm) wgt = s.warm ? 4 : s.kind === "sit" ? 1 : 0; else if (G.main == null && s.kind === "sit") wgt *= 0.6;   // 몸 녹이기: 따뜻한 곳(오븐, 없으면 스탠드)과 앉을 곳만 · 손님은 덜 앉음
      wgt *= nearK(s); if (wgt > 0) C.push([s, wgt]);
    }
    C.push(["floor", warm ? (C.length ? 0.3 : 1) : RL_WEIGHT.floor]);
    const mate = !warm && G.chatCD <= 0 ? this.chatMate(G) : null; if (mate) C.push(["chat", RL_WEIGHT.chat]);
    for (let tries = 0; tries < 6 && C.length; tries++) {
      let sum = 0; for (const c of C) sum += c[1]; let r = G.rnd() * sum, i = 0; for (; i < C.length - 1; i++) if ((r -= C[i][1]) <= 0) break;
      const pick = C.splice(i, 1)[0][0];
      if (pick === "floor") { const c = this.freeFloor(G, null); if (c && this.walkTo(G, this.floorSpot(c, G))) return; continue; }
      if (pick === "chat") { const c = this.freeFloor(G, mate, 1.1) || this.freeFloor(G, mate); if (c && this.walkTo(G, { ...this.floorSpot(c, G), kind: "chat", mate })) { mate.chatBy = G; mate.t = Math.max(mate.t, this.pathLen(G) / this.speed(G) + 3.5); return; } continue; }
      if (this.walkTo(G, pick)) return;
    }
    this.setStill(G); this.beginFloor(G, "rest");                                // 갈 곳이 없으면 그 자리에서 잠깐 쉼
  }
  /** 다른 갈매미가 수다하러 오는 중인가(오던 갈매미가 다른 데로 갔거나 나갔으면 아님) */
  wooed(o) { const c = o.chatBy; if (c && !c.gone && !c.leaving && c.spot?.kind === "chat" && c.spot.mate === o) return true; o.chatBy = null; return false; }
  /** (x, z) 둘레 SPACE 안에 다른 갈매미(앉은 갈매미 빼고)가 있나 */
  crowded(G, x, z) { for (let i = 0; i < this.list.length; i++) { const o = this.list[i]; if (this.near(G, o) && !(o.seat && o.mode === "stop") && Math.hypot(o.x - x, o.z - z) < RLIFE.SPACE) return true; } return false; }
  pathLen(G) { const P = G.path; let L = 0, x = G.x, z = G.z; for (let i = 0; i < P.length; i += 2) { L += Math.hypot(P[i] - x, P[i + 1] - z); x = P[i]; z = P[i + 1]; } return L; }
  setStill(G) { G.spot = null; G.path = null; G.ax = G.cx; G.az = G.cz; }
  /** 빈 바닥 칸: 드나드는 칸(문 앞·계단 앞)은 빼고, 다른 갈매미가 없는 칸. near = 수다 상대(그 둘레 reach칸 안), 없으면 지금 자리에서 1~3칸 */
  freeFloor(G, near, reach = 1.6) {
    const m = this.maps[G.li], out = [], px = near ? (near.seat ? near.seat.x : near.x) : G.x, pz = near ? (near.seat ? near.seat.z : near.z) : G.z;
    for (let z = 0; z < m.d; z++) for (let x = 0; x < m.w; x++) {
      if (!okCell(m, x, z) || m.keep[z * m.w + x] || this.claimed(G, x, z) || (near && behindSeat(near, x + 0.5, z + 0.5))) continue;
      const dd = Math.max(Math.abs(x + 0.5 - px), Math.abs(z + 0.5 - pz));
      if (near ? dd > reach : (dd < 0.9 || dd > 3.2)) continue; out.push([x, z]);
    }
    return out.length ? out[Math.floor(G.rnd() * out.length)] : null;
  }
  floorSpot(c, G) { return { kind: "floor", x: c[0], z: c[1], px: c[0] + 0.5 + (G.rnd() - 0.5) * 0.3, pz: c[1] + 0.5 + (G.rnd() - 0.5) * 0.3, yaw: null }; }
  /** 수다 상대: 같은 층에서 멈춰 있는(앉았거나 서 있는) 갈매미, 둘 다 쉬는 시간이 지났고 나가는 중이 아님 */
  chatMate(G, within = Infinity) { for (const o of this.list) if (this.near(G, o) && !o.leaving && o.mode === "stop" && !["chat", "hop", "flap", "stretch"].includes(o.act) && o.chatCD <= 0 && !this.wooed(o)
    && Math.hypot((o.seat ? o.seat.x : o.x) - G.x, (o.seat ? o.seat.z : o.z) - G.z) <= within) return o; return null; }
  /** 그 자리로 갈 길을 찾아 걷기 시작(못 가면 false). 다른 갈매미가 선 칸은 피하고, 그래서 못 가면 피하지 않고(가다가 기다림) */
  walkTo(G, sp, avoid = true) { const P = this.plan(G, sp, avoid, false); if (!P) return false; this.commit(G, sp, P); return true; }
  /** 길만 짬(걷기 시작은 안 함): 걸을 점들 또는 null. wide: 칸 차지뿐 아니라 멈춰 선 갈매미 둘레(SPACE)도 피함 — 그 갈매미를 돌아갈 때 */
  plan(G, sp, avoid, wide) {
    const m = this.maps[G.li], sx = G.cx >= 0 ? G.cx : Math.floor(G.x), sz = G.cz >= 0 ? G.cz : Math.floor(G.z);
    let cells = rlPath(m, sx, sz, sp.x, sp.z, avoid ? (x, z) => this.claimed(G, x, z) || (wide && this.crowded(G, x + 0.5, z + 0.5)) : null);
    if (!cells && avoid && !wide) cells = rlPath(m, sx, sz, sp.x, sp.z);
    return cells ? rlWaypoints(m, G.x, G.z, cells, sp.px, sp.pz, wide ? (x, z) => this.crowded(G, x, z) : null) : null;
  }
  commit(G, sp, P) {
    G.path = P; G.pi = 0; G.spot = sp; G.mode = "walk"; G.waitT = 0; G.blockT = 0; G.stuck = false; this.setLabel(G, "", ""); G.act = "walk";
    if (sp.kind !== "exit") G.lastId = sp.id ?? null;
  }
  // ---- 매 프레임(할당 없음)
  step(dt) {
    for (let i = 0; i < this.list.length; i++) { const G = this.list[i];
      if (G.gone) continue;
      if (G.talk) { if (G.talkYaw != null) G.yaw = G.talkYaw; if (G.mode === "walk") G.anim = "Idle"; continue; }   // 💬 이야기 중(개편 R11): 제자리에서 카메라를 봄, 끝나면 하던 것을 이어 감
      if (G.sayT > 0) G.sayT -= dt; if (G.chatCD > 0) G.chatCD -= dt;
      if (G.replyT > 0 && (G.replyT -= dt) <= 0) this.reply(G);
      if (G.leaving && (G.leaveT -= dt) <= 0) G.gone = true;
      else switch (G.mode) {
        case "walk": this.walkStep(G, dt); break;
        case "turn": if (this.turn(G, G.yawGoal, dt)) { const a = G.after; G.after = null; if (a === "seat") this.seatIn(G); else this.beginStop(G, G.spot, false); } break;
        case "seatIn": case "seatOut": this.seatStep(G, dt); break;
        case "stop": this.stopStep(G, dt); break;
        case "hold": case "bed": break;
      }
      if (G.gone) this.dirty = true;                                               // 입구에 닿아 사라짐: room.js가 바로 모델을 뗌(1초마다 맞출 때까지 기다리면 문 앞에서 제자리걸음을 했음)
    }
  }
  turnRate() { return this.calm ? RLIFE.TURN_CALM : RLIFE.TURN; }
  /** goal 쪽으로 돎. 다 돌았으면 true */
  turn(G, goal, dt) { const d = wrapPi(goal - G.yaw), s = this.turnRate() * dt; if (Math.abs(d) <= s) { G.yaw = goal; return true; } G.yaw = wrapPi(G.yaw + Math.sign(d) * s); return false; }
  speed(G) {
    const out = G.walkSpeed > 0 ? G.walkSpeed : 0.168 * RLIFE.OUT_ANIM;              // 모델 정보가 없으면(시험) 기본 갈매미
    const v = Math.min(RLIFE.SPEED_MAX, Math.max(RLIFE.SPEED_MIN, out * RLIFE.SPEED_K)) * (this.calm ? RLIFE.CALM_SPEED : 1);
    G.walkAnim = Math.min(RLIFE.ANIM_MAX, RLIFE.OUT_ANIM * v / out); return v;
  }
  walkStep(G, dt) {
    const P = G.path; if (!P || G.pi >= P.length) return this.arrive(G);
    const tx = P[G.pi], tz = P[G.pi + 1], dx = tx - G.x, dz = tz - G.z, dist = Math.hypot(dx, dz);
    if (dist < 0.01) { G.pi += 2; if (G.pi >= P.length) this.arrive(G); return; }
    const ux = dx / dist, uz = dz / dist;
    G.cx = Math.floor(G.x); G.cz = Math.floor(G.z); G.ax = Math.floor(tx); G.az = Math.floor(tz);
    const o = this.blocker(G, ux, uz);
    if (o) { this.onBlocked(G, o, dt); return; }
    G.waitT = 0; G.stuck = false;
    const d = wrapPi(yawTo(ux, uz) - G.yaw); this.turn(G, yawTo(ux, uz), dt);
    const v = this.speed(G) * (G.leaving ? 1.15 : 1), k = Math.abs(d) > 1.2 ? 0 : Math.abs(d) > 0.5 ? 0.4 : 1, s = Math.min(dist, v * k * dt);   // 많이 돌아야 하면 먼저 돌고(뒷걸음 없게) 걸음
    G.x += ux * s; G.z += uz * s; this.anim(G, "Walk", G.walkAnim);
    if ((G.stepAcc = (G.stepAcc || 0) + s) > RLIFE.STEP) { G.stepAcc = 0; this.onStep?.(G); }   // 발소리(room.js → 방 바닥 소리): 걸은 거리마다
  }
  /** 걷는 쪽(ux, uz)으로 SPACE 안에 있는 다른 갈매미(좌판에 앉은 갈매미는 가구 위라 빼고) 또는 null */
  blocker(G, ux, uz) {
    for (let i = 0; i < this.list.length; i++) { const o = this.list[i]; if (!this.near(G, o) || (o.seat && o.mode !== "seatIn" && o.mode !== "seatOut")) continue;
      const dx = o.x - G.x, dz = o.z - G.z, d = Math.hypot(dx, dz); if (d < RLIFE.SPACE && ux * dx + uz * dz > 0.2 * d) return o; }
    return null;
  }
  blocked(G, ux, uz) { return !!this.blocker(G, ux, uz); }
  /** 걷다가 o에 막힘: 멈칫(YIELD_T) → 지나가는 중이면 기다림 · 서로 막았으면 한쪽이 비켜섬 · 멈춰 선 갈매미면 둘레를 돌아감 → 안 되면 다른 곳 */
  onBlocked(G, o, dt) {
    G.ax = G.cx; G.az = G.cz; G.stuck = true; G.waitT += dt; G.blockT += dt; if (G.blockT > 0.25) this.anim(G, "Idle", 1);
    if (G.spot?.kind === "chat" && G.spot.mate === o) { G.path = null; return this.arrive(G); }   // 수다 상대 바로 앞까지 왔음: 거기서 말을 걺
    if (G.blockT > RLIFE.WAIT_MAX || (G.leaving && G.blockT > 3)) { if (G.leaving) { G.gone = true; return; } G.blockT = 0; G.mode = "stop"; G.t = 0; G.act = "rest"; return; }
    if (G.waitT < RLIFE.YIELD_T) return;
    const moving = o.mode === "walk" || o.mode === "turn" || o.mode === "seatIn" || o.mode === "seatOut";
    if (moving && !(o.mode === "walk" && o.stuck)) {                                 // 지나가는 중: 기다렸다 길을 다시
      if (G.waitT > RLIFE.WAIT_T) { const sp = G.spot, bt = G.blockT; if (sp && this.walkTo(G, sp)) G.blockT = bt; else { G.mode = "stop"; G.t = 0; } }
      return;
    }
    if (moving) {                                                                    // 서로 막음: 나가는 갈매미가 먼저, 아니면 id가 앞인 쪽이 먼저 가고 다른 쪽이 비켜섬
      const first = G.leaving !== o.leaving ? G.leaving : G.id < o.id;
      if (first || this.stepAside(G, o)) return;
    }
    const sp = G.spot, bt = G.blockT;                                                 // 멈춰 선 갈매미(또는 비켜설 데가 없음): 둘레를 돌아가는 길
    if (sp && (G.leaving || sp.kind === "chat" || !this.crowded(G, sp.px, sp.pz))) { const P = this.plan(G, sp, true, true); if (P && !this.heads(G, P, o)) { this.commit(G, sp, P); G.blockT = bt; return; } }
    if (G.leaving) return;                                                            // 나가는 갈매미는 기다림(입구 앞을 막고 서 있으면 3초 뒤 사라짐)
    G.waitT = 0; G.blockT = 0; G.path = null; G.ax = G.cx; G.az = G.cz;
    if (!G.rechose) { G.rechose = true; this.choose(G); return; }                     // 다른 곳으로(한 번만 — 또 막히면 두리번거리다 다시 고름)
    this.beginFloor(G, ovenRole(G.role) ? "rest" : "look");
  }
  /** 서로 막혔을 때 비켜서기: 상대(o)가 갈 길에서 ASIDE 넘게 떨어진 가까운 칸으로 비켜서서 상대를 봄. 비킬 칸이 없으면 false */
  stepAside(G, o) {
    const m = this.maps[G.li], C = this.aside; C.length = 0;
    for (let z = G.cz - 2; z <= G.cz + 2; z++) for (let x = G.cx - 2; x <= G.cx + 2; x++) {
      if (!okCell(m, x, z) || (x === G.cx && z === G.cz) || m.keep[z * m.w + x] || this.claimed(G, x, z)) continue;
      if (this.clearOf(o, x + 0.5, z + 0.5) < RLIFE.ASIDE) continue; C.push([Math.hypot(x + 0.5 - G.x, z + 0.5 - G.z), x, z]);
    }
    C.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < C.length && i < 6; i++) {
      const x = C[i][1], z = C[i][2], px = x + 0.5, pz = z + 0.5, sp = { kind: "aside", x, z, px, pz, yaw: yawTo(o.x - px, o.z - pz) };
      const P = this.plan(G, sp, true, false); if (!P || this.heads(G, P, o)) continue;
      const bt = G.blockT; this.commit(G, sp, P); G.blockT = bt; return true;
    }
    return false;
  }
  /** (px, pz)가 o의 남은 길(지금 자리부터)에서 얼마나 떨어졌나 */
  clearOf(o, px, pz) {
    let x0 = o.x, z0 = o.z, best = Math.hypot(px - x0, pz - z0); const P = o.mode === "walk" ? o.path : null;
    if (P) for (let i = o.pi; i < P.length; i += 2) { best = Math.min(best, segDist(px, pz, x0, z0, P[i], P[i + 1])); x0 = P[i]; z0 = P[i + 1]; }
    return best;
  }
  /** 새 길의 첫 걸음이 o 쪽(막히는 쪽)인가 */
  heads(G, P, o) { const dx = o.x - G.x, dz = o.z - G.z, d = Math.hypot(dx, dz); if (d >= RLIFE.SPACE) return false;
    const ex = P[0] - G.x, ez = P[1] - G.z, e = Math.hypot(ex, ez) || 1; return (ex * dx + ez * dz) / e > 0.2 * d; }
  arrive(G) {
    const sp = G.spot; G.path = null; G.cx = G.ax = Math.floor(G.x); G.cz = G.az = Math.floor(G.z);
    if (G.leaving) { G.gone = true; return; }
    if (G.entering) G.entering = false; G.rechose = false; G.stuck = false;
    if (!sp) return this.beginFloor(G, "rest");
    if (sp.kind === "bed") { G.mode = "bed"; this.labelFor(G); this.dirty = true; return; }
    if (sp.seat) { G.mode = "turn"; G.yawGoal = sp.seat.yaw; G.after = "seat"; this.anim(G, "Idle", 1); return; }
    const goal = sp.kind === "chat" && sp.mate ? yawTo(sp.mate.x - G.x, sp.mate.z - G.z) : sp.yaw;
    if (goal == null) return this.beginStop(G, sp, false);
    G.mode = "turn"; G.yawGoal = goal; G.after = "stop"; this.anim(G, "Idle", 1);
  }
  // ---- 앉기: 앞 칸 가운데 → 좌판으로 살짝 뛰어올라 앉음(내려올 땐 거꾸로)
  seatIn(G) { const s = G.spot; G.seat = s.seat; G.mode = "seatIn"; G.seatK = 0; G.cx = G.ax = s.x; G.cz = G.az = s.z; this.anim(G, "Idle", 1); }
  seatOut(G) { const s = G.spot; if (!s?.seat) { G.seat = null; return G.leaving ? this.goLeave(G) : this.choose(G); }
    if (this.claimed(G, s.x, s.z) || this.crowded(G, s.px, s.pz)) { G.mode = "stop"; G.t = 1; return; }   // 내려설 칸에 누가 있으면 좀 더 앉아 있음
    G.mode = "seatOut"; G.seatK = 0; G.cx = G.ax = s.x; G.cz = G.az = s.z; this.anim(G, "Idle", 1); }
  seatStep(G, dt) {
    const s = G.spot, k = G.seatK = Math.min(1, G.seatK + dt / (RLIFE.SEAT_T * (this.calm ? 1.5 : 1))), up = G.mode === "seatIn", e = k * k * (3 - 2 * k), a = up ? e : 1 - e;
    G.x = s.px + (s.seat.x - s.px) * a; G.z = s.pz + (s.seat.z - s.pz) * a; G.y = s.seat.y * a + Math.sin(Math.PI * k) * 0.12;
    if (k < 1) return;
    if (up) { this.sitNow(G, s); this.beginStop(G, s, false); return; }
    G.seat = null; G.y = 0; G.x = s.px; G.z = s.pz; G.cx = G.ax = s.x; G.cz = G.az = s.z;
    if (G.leaving) return this.goLeave(G);
    this.choose(G);
  }
  // ---- 멈춰서 하기
  dur(G, range) { let t = between(G.rnd, range); if (G.rnd() < RLIFE.LINGER_P) t *= RLIFE.LINGER_K; return t * (this.calm ? RLIFE.CALM_LONG : 1); }
  beginStop(G, sp, first) {
    G.mode = "stop"; G.path = null; const main = G.main && sp?.o === G.main; G.visits++;
    if (G.role === "sleep" || G.role === "sick") { G.spot = sp; return this.hold(G); }
    if (!sp || sp.kind === "floor") return this.beginFloor(G, null);
    if (sp.kind === "chat") return this.beginChat(G, sp.mate);
    if (sp.kind === "exit") return this.beginFloor(G, "rest");
    if (sp.kind === "aside") { this.beginFloor(G, ovenRole(G.role) ? "rest" : "look"); G.t = this.dur(G, RL_DUR.aside); return; }   // 비켜서서 지나가는 갈매미를 봄(짧게)
    const k = sp.kind, warm = ovenRole(G.role) && sp.warm;
    G.act = warm ? "warm" : k; G.t = this.dur(G, warm ? RL_DUR.warm : main && k === "sit" ? RL_DUR.mainSit : main && k === "read" ? RL_DUR.mainRead : RL_DUR[k] || RL_DUR.rest);
    if (first) G.t *= 0.4 + 0.6 * G.rnd();                                       // 방을 열었을 때 이미 하던 중: 남은 시간은 제각각
    const A = ACT[k] || ACT.rest; this.anim(G, A.anim, A.speed); G.yawGoal = sp.seat ? sp.seat.yaw : sp.yaw ?? G.yaw;
    this.labelFor(G); if (SOLO[k] && G.rnd() < 0.35) this.speak(G, SOLO[k][Math.floor(G.rnd() * SOLO[k].length)], 2.2);
  }
  beginFloor(G, act) {
    G.mode = "stop"; G.spot = G.spot?.kind === "floor" ? G.spot : null; G.cx = G.ax = Math.floor(G.x); G.cz = G.az = Math.floor(G.z);
    if (!act && !ovenRole(G.role) && G.chatCD <= 0) { const o = this.chatMate(G, 1.6); if (o && G.rnd() < RL_CHAT_NEAR) return this.beginChat(G, o); }
    if (!act) { const W = ovenRole(G.role) ? [0, 0, 0, 0, 1] : this.calm ? FLOOR_W_CALM : FLOOR_W; let r = G.rnd() * W.reduce((a, b) => a + b, 0), i = 0; for (; i < W.length - 1; i++) if ((r -= W[i]) <= 0) break; act = FLOOR_ACTS[i]; }
    G.act = act; G.t = this.dur(G, RL_DUR[act]); const A = ACT[act]; G.animSeq++; this.anim(G, A.anim, A.speed);
    G.onceT = A.once ? (act === "hop" ? 1.33 : 1.17) / A.speed : 0;                 // 한 번만 하는 동작(깡충 1.33초, 날개 1.17초 — 모델 클립 길이) 뒤엔 Idle
    G.yawGoal = G.yaw; G.lookT = act === "look" ? 0.4 : 0; this.labelFor(G);
    if (SOLO[act] && G.rnd() < 0.35) this.speak(G, SOLO[act][Math.floor(G.rnd() * SOLO[act].length)], 2);
  }
  /** 침대 없이 자는(졺) · 아픈 갈매미: 그 자리에서 앉아 쉼(움직이지 않음) */
  hold(G) { G.mode = "hold"; G.path = null; G.act = G.role === "sick" ? "sick" : "doze"; const A = ACT[G.act]; if (!G.seat) G.y = 0; this.anim(G, A.anim, A.speed); this.labelFor(G); G.cx = G.ax = G.seat ? -1 : Math.floor(G.x); G.cz = G.az = G.seat ? -1 : Math.floor(G.z); }
  stopStep(G, dt) {
    if (G.onceT > 0 && (G.onceT -= dt) <= 0) this.anim(G, "Idle", 1);
    if (G.act === "look" && (G.lookT -= dt) <= 0) { G.lookT = 0.9 + G.rnd() * 0.7; G.yawGoal = wrapPi(G.yaw + (G.rnd() < 0.5 ? -1 : 1) * (0.5 + G.rnd() * 0.7)); }
    if (!G.seat) this.turn(G, G.yawGoal, dt);
    const w = G.act === "chat" && G.chatWith; if (w && (w.gone || w.leaving || w.mode !== "stop") && G.t > 0.6) G.t = 0.6;   // 상대가 가 버리면 수다도 곧 끝
    if ((G.t -= dt) > 0) return;
    if (G.seat) return this.seatOut(G);
    this.choose(G);
  }
  // ---- 수다: 상대 옆 칸에서 마주 보고 말풍선(먼저 말 → 2.2초 뒤 대답). 서 있는 상대는 이쪽으로 돌아봄
  beginChat(G, mate) {
    G.act = "chat"; G.t = this.dur(G, RL_DUR.chat); this.anim(G, "Idle", 1); this.labelFor(G);
    if (mate) mate.chatBy = null;
    G.chatWith = null;
    if (!mate || mate.gone || mate.leaving || mate.mode !== "stop" || mate.li !== G.li || behindSeat(mate, G.x, G.z) || Math.hypot((mate.seat ? mate.seat.x : mate.x) - G.x, (mate.seat ? mate.seat.z : mate.z) - G.z) > 2.2) return;   // 그사이 상대가 떠났거나 걷는 중이면 혼자 쉼
    const line = RL_CHAT[Math.floor(G.rnd() * RL_CHAT.length)]; G.partner = mate; G.chatWith = mate; G.chatLine = line; this.speak(G, line[0], 2.4, true); G.replyT = 2.2;   // 대답은 첫 말이 거의 사라질 때(예전 1.4초: 가까이 선 둘의 말풍선이 1초 동안 겹쳐 읽기 어려웠음)
    G.yawGoal = yawTo(mate.x - G.x, mate.z - G.z); if (!mate.seat) mate.yawGoal = yawTo(G.x - mate.x, G.z - mate.z);
    G.chatCD = between(G.rnd, RLIFE.CHAT_CD); mate.chatCD = Math.max(mate.chatCD, G.chatCD); mate.t = Math.max(mate.t, G.t + 0.4);   // 상대도 수다가 끝날 때까지 그 자리에(예전 3초: 상대가 먼저 걸어가 혼자 수다 떨었음)
  }
  reply(G) { const m = G.partner; G.partner = null; if (!m || m.gone || m.leaving || !G.chatLine) return; this.speak(m, G.chatLine[1], 2.4, true); }
  /** 말하기. chat: 수다 말(room.js가 시뮬 말풍선보다 먼저 보여 줌 — 시뮬의 😌 같은 말에 가려 수다로 안 보였음) */
  speak(G, text, t, chat = false) { G.say = text; G.sayT = t; G.sayChat = chat; G.saySeq = (G.saySeq || 0) + 1; }
  anim(G, key, speed) { G.anim = key; G.animSpeed = speed; }
  /** 「지금 안에」 줄에 쓸 말: 지금 보이는 하기. 걷는 중엔 비움(이름만) */
  labelFor(G) {
    const sp = G.spot, A = ACT[G.act];
    if (G.mode === "bed") { const f = G.main && FURNITURE[G.main.id]; return this.setLabel(G, G.sick ? "🤒" : "💤", G.sick ? "아파서 쉬기" : f?.useLabel || "자는 중"); }
    if (G.act === "warm") return G.role === "cook" ? this.setLabel(G, "🍳", "요리하는 중") : this.setLabel(G, "🔥", sp?.warmLabel || "몸 녹이기");
    this.setLabel(G, A?.icon || "", A?.label || sp?.label || "");
  }
  setLabel(G, icon, label) { if (G.label !== label || G.icon !== icon) { G.icon = icon; G.label = label; this.labelSeq++; } }
}
