// 🧳 손님 갈매미(배로 와서 바라는 것을 보고 떠남). 손님 만들기 · 바라는 것 고르기와 판정 · 숙소 정하기 · 숙박비 · 떠날 때 · 저장.
//  · 손님은 world.guests에만 있음(world.units 아님): 세금·품삯·축하금·평균 만족·인구 셈이 모두 units를 돌기 때문. 손님은 주머니가 없음.
//  · 손님 만들기 난수는 배 열쇠마다 따로(섬 씨앗 + 열쇠 해시): 다시 불러와도 같은 배에서 같은 손님. 월드 난수(rnd·wrnd·hrnd·skyRnd·sparkRnd)는 쓰지 않음.
//  · 종류마다 좋아하는 바람과 말버릇이 다름(data/guests.js GUEST_KINDS). 바라는 것은 묵는 손님 3개 · 당일 손님 2개.
//    ① 반가운 것 = 이미 마을에 있는 것(둘러보면 ✓) · ② 해 줄 수 있는 것 · ③ 꿈 ✨(조금 먼 것). ②③은 절반 넘게 「머무는 동안」 일(몇 번이고 다시 나옴 → 다 지은 섬에서도 바닥나지 않음)
//  · 숙소 = 주인 없는 다 지은 보통 집(자이언트 손님은 자이언트의 집). 침대 수 = 집 자리 − 보통 갈매미 수(주민이 먼저). 모자라면 당일 손님.
//  · 숙박비: 묵는 손님이 하룻밤(stayKey)마다 GUEST_FEE를 금고에 냄 = 섬 밖에서 들어오는 돈(장부 '손님 돈', 돈의 합 보존 규칙의 하나뿐인 예외 · 찍어내기와 따로 셈).
//  · 떠나기는 배 시간표와 떼어 냄: 켜 둔 시간으로 묵는 손님 STAY_BED초, 당일 손님 STAY_DAY초(묵는 손님이 다 이뤘으면 STAY_DAY초 · 다 이룬 첫 손님은 STAY_FIRST초)가 지나면 떠날 준비 →
//    부두로 걸어가 작은 배를 타고 떠남. 준비된 채 저장했으면 다음에 열 때 새 손님보다 먼저 떠남.
//  · 떠날 때 평판(① +1 · ② +1 · ③ +2 · 다 이루면 반했어요 +1)과 작은 선물 하나(이룬 것이 있으면, 내 주머니로). 못 이뤄도 벌은 없음.
//  · 반한 손님은 「여기 살고 싶대요」(settleCheck): 모습·이름 그대로 주민이 됨(World.guestSettle). 평판을 넉넉히 준 손님은 다음 날 이후 엽서(postcardOf → 다녀온 사이 편지).
//  · 도감: 손님으로 만난 모습은 fame.forms(「만남」), 주민이 된 모습은 world.formsSeen(「우리 마을」). 별 조건 「모습 N종」은 둘을 합쳐 셈(fame.js knownForms).
import { BUILDINGS, ITEMS, FISH } from "../data/catalog.js";
import { GUEST_KINDS, HOMETOWNS, WISH_TEXT, BUILD_TEXT, SPOT_TEXT, GUEST_TEXT, POSTCARDS, POSTCARD_HEAD, POSTCARD_BUNDLE } from "../data/guests.js";
import { seededRandom, josa } from "../util.js";
import { pickName } from "../data/gullNames.js";
import { formOf, BASE_FORM, FORMS, RARE_FORMS } from "./evolve.js";
import * as P from "./population.js";
import * as NB from "./neighbors.js";
import { allFurniture } from "./furniture.js";
import { storyLampLit } from "./story.js";
import { plazaCount, decoClusters, decoCount, PLAZA_DECO, knownForms, ISLAND_DEFAULT, STARS } from "./fame.js";
import { FIRST_SLOT, MAX_GUESTS, shiftKey, validKey } from "./boats.js";

export const GUEST_FEE = 4;                 // 묵는 손님 하룻밤 숙박비(🪙): 주민 숙박비(2)보다 조금 비쌈. 섬 밖 돈이라 금고만 채움
export const STAY_BED = 600, STAY_DAY = 300; // 떠날 준비까지 켜 둔 시간(초): 묵는 손님 마을 하루 · 당일 손님 반나절
export const STAY_FIRST = 210;              // 첫 손님(안내 끝에 오는 첫 배)이 다 이뤘으면 이만큼: 첫날 ★1이 5~7분(tools/famesim.mjs)
export const SEE_SECS = 12;                 // ① 반가운 것: 내리고 이만큼 둘러본 뒤 ✓
export const VISIT_SECS = 90;               // 들러야 하는 바람(카페·인사)을 길이 막혀 못 가도 이만큼 머물면 ✓
export const LEAVE_WAIT = 60;               // 떠날 준비가 된 뒤 부두에 못 닿아도 이만큼 지나면 떠남
export const DECO_R = 6;                    // 장식 둘레 바람: 이 칸 수 안의 장식
export const WISH_REP = { 1: 1, 2: 1, 3: 2 }, DELIGHT_REP = 1;
export const GUEST_STAY_PICK = 0.6;         // ②③을 고를 때 「머무는 동안」 일을 고를 확률(둘 다 있을 때)
export const KIND_BY_ID = Object.fromEntries(GUEST_KINDS.map(k => [k.id, k]));
export const FORM_PITY = 5;                 // ★4부터: 못 본 모습 손님이 이만큼 이어서 안 오면 다음 손님은 못 본 모습(운이 나빠도 도감이 끝나게)
export const POSTCARD_REP = 2, MAIL_MAX = 6; // 엽서: 평판을 이만큼 준 손님 · 밀린 엽서는 이만큼까지(오래된 것부터 버림)

// ---- 난수: 섬 씨앗 + 열쇠 문자열 해시(월드 난수와 따로)
export function guestHash(seed, key, salt = 0) {
  let h = (Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt | 0, 0xc2b2ae35)) >>> 0;
  for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2f) >>> 0; return (h ^ (h >>> 16)) >>> 0;
}
export const guestRng = (seed, key, salt = 0) => seededRandom(guestHash(seed, key, salt));
const guPick = (list, rnd) => list[Math.floor(rnd() * list.length) % list.length];
/** 무게 고르기: list = [{ ..., wt }] */
function guWeighted(list, rnd) {
  const sum = list.reduce((s, x) => s + (x.wt || 1), 0); if (!list.length || !(sum > 0)) return null;
  let r = rnd() * sum; for (const x of list) { r -= x.wt || 1; if (r < 0) return x; } return list[list.length - 1];
}

// ---- 마을 셈
const guDone = w => [...w.buildings.values()].filter(b => w.isDone(b));
const guMid = b => { const n = b.cells.length; return [b.cells.reduce((a, c) => a + c[0], 0) / n + 0.5, b.cells.reduce((a, c) => a + c[1], 0) / n + 0.5]; };
const guLit = (w, b) => (b.defId !== "streetlamp" && !BUILDINGS[b.defId]?.lamp) || !w.powered || w.powered(b);
/** 이 건물이 마을에 있나(가로등은 불이 켜져야) */
export const hasBuilt = (w, defId) => guDone(w).some(b => b.defId === defId && guLit(w, b));
const guDoor = (w, defId) => { const b = guDone(w).find(o => o.defId === defId && guLit(w, o)); return b ? { x: b.door.x, z: b.door.z } : null; };
/** (x, z) 둘레 R칸 안의 다 지은 장식 수 */
export const decoNear = (w, x, z, R = DECO_R) => guDone(w).filter(b => BUILDINGS[b.defId]?.deco).filter(b => { const [mx, mz] = guMid(b); return Math.hypot(mx - x, mz - z) <= R; }).length;
const guNonDeco = w => guDone(w).filter(b => !BUILDINGS[b.defId]?.deco).length;
const guCatches = w => Object.values(w.collection || {}).reduce((a, n) => a + n, 0);
const guSeasonCatches = w => FISH.filter(f => f.season && f.season === w.season).reduce((a, f) => a + (w.collection?.[f.id] || 0), 0);
const guFurniItems = w => Object.entries(w.items || {}).filter(([id, n]) => n > 0 && ITEMS.find(i => i.id === id)?.furniture).reduce((a, [, n]) => a + n, 0);
const guBedHouse = (w, g) => (g.bed && w.buildings.get(g.bed)) || null;
const guEvolved = w => [...new Set((w.units || []).map(formOf).filter(f => f !== BASE_FORM))];
/** 보러 오는 건물(① 반가운 것 · ③ 꿈) 차례 */
export const SEE_IDS = ["fountain", "cafe", "market", "aquarium", "windmill", "post", "shop", "hospital", "clinic", "field", "dock", "storehouse", "stairs", "flowerbed", "bench", "streetlamp", "manor", "cottage", "giantHouse"];
/** 새로 지어 주길 바라는 건물: 싼 것(②)과 큰 것(③) */
export const BUILD_CHEAP = ["bench", "flowerbed", "streetlamp", "stairs", "dock", "field"];
export const BUILD_BIG = ["fountain", "cafe", "market", "windmill", "aquarium", "post", "shop", "storehouse"];
const guUnlocked = (w, id) => (BUILDINGS[id]?.rank || 0) <= (w.rank || 0) && (id !== "streetlamp" || guDone(w).some(b => BUILDINGS[b.defId]?.power));

// ---- 부두(손님이 내리고 떠나는 곳): 부두 지형지물 → 지은 선착장 → 마을 가운데에서 가장 가까운 바닷가(넓은 섬엔 부두가 없음)
const GU_N4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
/** 이 물 칸이 넓은 바다로 이어지나(작은 연못이 아님): 물 칸 너비 우선으로 SEA_CELLS칸까지 */
function guOpenSea(grid, x, z, need = 300) {
  const seen = new Set([grid.index(x, z)]), q = [[x, z]];
  for (let i = 0; i < q.length && seen.size < need; i++) { const [cx, cz] = q[i];
    for (const [dx, dz] of GU_N4) { const nx = cx + dx, nz = cz + dz; if (!grid.inBounds(nx, nz) || !grid.isWater(nx, nz) || grid.get(nx, nz)?.occupiedId) continue; const k = grid.index(nx, nz); if (seen.has(k)) continue; seen.add(k); q.push([nx, nz]); } }
  return seen.size >= need;
}
/** 부두 자리 { x, z(손님이 서는 땅 칸), bx, bz(배를 대는 물 칸), dx, dz(바다 쪽) } · 없으면 null. 격자가 그대로면 지난 답 */
export function findHarbor(w) {
  const grid = w.grid, ver = grid.version ?? 0, c = w.center, cx = Math.floor(c.x), cz = Math.floor(c.z);
  if (w.harborAt && w.harborAt.ver === ver) return w.harborAt.at;
  const pier = w.landmark?.("pier"), built = guDone(w).some(b => BUILDINGS[b.defId]?.pier), src = pier?.cells?.length ? "pier" : built ? "built" : "shore";
  { const m = w.harborAt, a = m?.at;                                            // 격자가 바뀌어도(나무 베기·짓기) 같은 갈래의 지난 자리가 아직 쓸 만하면 그대로(다시 찾기는 수 ms → 자주 하지 않음 · 부두가 이리저리 옮겨 다니지 않게)
    if (a && m.src === src && grid.isWalkable(a.x, a.z) && (src !== "shore" || !grid.isWater(a.x, a.z)) && (src !== "pier" || pier.cells.some(([x, z]) => x === a.x && z === a.z)) && grid.isWater(a.bx, a.bz) && !grid.get(a.bx, a.bz)?.occupiedId) { m.ver = ver; return a; } }
  let at = null;
  if (pier?.cells?.length) {                                                    // 부두 지형지물: 가운데에서 가장 먼 판자 칸에 서고 그 너머 물에 배를 댐
    const far = pier.cells.slice().sort((a, b) => Math.hypot(b[0] - cx, b[1] - cz) - Math.hypot(a[0] - cx, a[1] - cz))[0];
    const near = pier.cells.slice().sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz))[0];
    const len = Math.hypot(far[0] - near[0], far[1] - near[1]) || 1, dx = Math.round((far[0] - near[0]) / len) || 0, dz = Math.round((far[1] - near[1]) / len) || 0;
    if (grid.isWalkable(far[0], far[1])) at = { x: far[0], z: far[1], bx: far[0] + dx, bz: far[1] + dz, dx, dz };
  }
  if (!at) for (const b of guDone(w)) {                                        // 지은 선착장(배를 대는 물 칸 = berth)
    if (!BUILDINGS[b.defId]?.pier) continue; const p = w.berth(b), dx = Math.sign(p.x - b.door.x), dz = Math.sign(p.z - b.door.z);
    if (grid.isWalkable(b.door.x, b.door.z)) { at = { x: b.door.x, z: b.door.z, bx: p.x, bz: p.z, dx, dz }; break; }
  }
  if (!at) {                                                                    // 바닷가: 가운데에서 고리처럼 넓혀 가며 바다에 닿은 걸을 수 있는 칸
    const R = Math.max(grid.w || 192, grid.h || 192);
    for (let r = 2; r < R && !at; r++) {
      const ring = [];
      for (let k = -r; k <= r; k++) ring.push([cx + k, cz - r], [cx + k, cz + r], [cx - r, cz + k], [cx + r, cz + k]);
      ring.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz) || a[1] - b[1] || a[0] - b[0]);
      for (const [x, z] of ring) {
        if (!grid.inBounds(x, z) || grid.isWater(x, z) || !grid.isWalkable(x, z) || grid.get(x, z)?.occupiedId) continue;
        const wtr = GU_N4.find(([dx, dz]) => grid.inBounds(x + dx, z + dz) && grid.isWater(x + dx, z + dz) && !grid.get(x + dx, z + dz)?.occupiedId && guOpenSea(grid, x + dx, z + dz));
        if (wtr) { at = { x, z, bx: x + wtr[0], bz: z + wtr[1], dx: wtr[0], dz: wtr[1] }; break; }
      }
    }
  }
  w.harborAt = { ver, at, src }; return at;
}

/** 부두 모양(별마다 부두 꾸밈 render/pierDress.js가 씀): { gate: 들머리 땅 칸, cells: 판자 칸(마을 쪽 → 바다 쪽), dir: 바다 쪽, perp: 옆, berth: 배 대는 물 칸 } · 부두가 없으면 null */
export function pierShape(world) {
  const h = world.harbor?.(); if (!h) return null;
  const dir = [h.dx || 0, h.dz || 0], perp = [-dir[1], dir[0]], c = world.center, pier = world.landmark?.("pier");
  let cells = [[h.x, h.z]];
  if (pier?.cells?.some(([x, z]) => x === h.x && z === h.z)) cells = pier.cells.slice().sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.z) - Math.hypot(b[0] - c.x, b[1] - c.z));
  const near = cells[0], gate = cells.length > 1 ? [near[0] - dir[0], near[1] - dir[1]] : near;
  return { gate, cells, dir, perp, berth: [h.bx, h.bz], key: `${h.x},${h.z},${h.bx},${h.bz},${cells.length}` };
}

// ---- 손님 모습·종류·이름
/** 별에 따라 모습 나누기: ★0~1 기본 55% · 마을이 아는 모습 45%(아는 게 기본뿐이면 모두 기본) · ★2부터 아직 모르는 보통 모습 25% · ★3부터 자이언트·미니 각 4%
 *  아는 모습 = 우리 마을에 산 모습 + 손님으로 만난 모습(known, 없으면 knownForms) */
export function guestForm(w, rnd, known = knownForms(w)) {
  const s = w.fame?.stars || 0, r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd();
  if (s >= 3 && r1 < 0.08) return r1 < 0.04 ? "자이언트" : "미니";
  const seen = FORMS.filter(f => known.has(f) && f !== BASE_FORM && !RARE_FORMS.has(f));
  const unseen = FORMS.filter(f => f !== BASE_FORM && !RARE_FORMS.has(f) && !known.has(f));
  if (s >= 2 && unseen.length && r2 < 0.25 * NB.formMulOf(w.nb)) return guPick(unseen, () => r4);
  if (seen.length && r3 >= 0.55) return guPick(seen, () => r4);
  return BASE_FORM;
}
/** 지금 별에서 배에 섞이는 종류 · 아직 못 만난 종류는 두 배로 */
export function guestKind(w, rnd) {
  const s = w.fame?.stars || 0, met = w.fame?.kinds || {};
  return guWeighted(GUEST_KINDS.filter(k => k.from <= s).map(k => ({ k, wt: met[k.id] ? 1 : 2 })), rnd)?.k || GUEST_KINDS[0];
}
const guTaken = w => [...(w.units || []).map(u => u.name), ...(w.guests || []).map(g => g.name)];

// ---- 바라는 것: 판정(done) · 고르기(ok · init) · 진행도(prog)
//  stay: 「머무는 동안」 일(몇 번이고 다시 나옴) · slots: 이 바람이 들어갈 수 있는 칸 · bed: 묵는 손님만
const guAge = g => g.stayed || 0;
export const GUEST_WISHES = {
  see: { slots: [1], args: w => SEE_IDS.filter(id => hasBuilt(w, id)), done: (w, g, x) => guAge(g) >= SEE_SECS && hasBuilt(w, x.arg), target: (w, g, x) => guDoor(w, x.arg) },
  seeGull: { slots: [1], args: w => guEvolved(w), done: (w, g, x) => guAge(g) >= SEE_SECS && (w.units || []).some(u => formOf(u) === x.arg),
    target: (w, g, x) => { const u = (w.units || []).find(o => formOf(o) === x.arg && !o.insideBuildingId); return u ? { x: Math.floor(u.x), z: Math.floor(u.z) } : null; } },
  seeSea: { slots: [1], ok: () => true, done: (w, g) => guAge(g) >= SEE_SECS, target: w => { const h = findHarbor(w); return h ? { x: h.x, z: h.z } : null; } },
  seeLight: { slots: [1], ok: w => storyLampLit(w.story), done: (w, g) => guAge(g) >= SEE_SECS },
  newDeco: { slots: [2], stay: true, ok: () => true, init: (w, x) => { x.base = decoCount(w); }, done: (w, g, x) => decoCount(w) > (x.base ?? Infinity), prog: (w, g, x) => [Math.min(1, Math.max(0, decoCount(w) - (x.base ?? 0))), 1] },
  decoNear: { slots: [2, 3], stay: true, ok: () => true,
    init: (w, x, g, rnd) => { x.need = x.slot === 3 ? PLAZA_DECO : 2; const spots = guDecoSpots(w, g).filter(s => decoNear(w, s.x, s.z) < x.need); const s = spots.length ? guPick(spots, rnd) : null; if (!s) return false; x.spot = s; },
    done: (w, g, x) => !!x.spot && decoNear(w, x.spot.x, x.spot.z) >= (x.need || 2), prog: (w, g, x) => [Math.min(x.need || 2, x.spot ? decoNear(w, x.spot.x, x.spot.z) : 0), x.need || 2],
    target: (w, g, x) => x.spot ? { x: x.spot.x, z: x.spot.z } : null },
  harvest: { slots: [2, 3], stay: true, ok: w => hasBuilt(w, "field") && (w.plots || []).length > 0 && !(w.plots || []).some(p => p.stage === "ripe"),
    done: w => (w.plots || []).some(p => p.stage === "ripe"), target: w => guDoor(w, "field") },
  fishCatch: { slots: [2], stay: true, ok: w => (w.units || []).some(u => u.job === "fisher") && ((w.spots || []).length > 0 || hasBuilt(w, "dock")),
    init: (w, x) => { x.base = guCatches(w); }, done: (w, g, x) => guCatches(w) > (x.base ?? Infinity), target: w => guDoor(w, "dock") },
  seasonFish: { slots: [3], stay: true, ok: w => !!w.season && FISH.some(f => f.season === w.season) && (w.units || []).some(u => u.job === "fisher") && ((w.spots || []).length > 0 || hasBuilt(w, "dock")),
    init: (w, x) => { x.base = guSeasonCatches(w); }, done: (w, g, x) => guSeasonCatches(w) > (x.base ?? Infinity), target: w => guDoor(w, "dock") },
  greet: { slots: [2], stay: true, ok: w => (w.units || []).length > 0,
    init: (w, x, g, rnd) => { const us = w.units || []; if (!us.length) return false; const close = us.filter(u => (u.bond || 0) > 0); x.arg = guPick(close.length ? close : us, rnd).unitId; },
    done: (w, g, x) => { const u = (w.units || []).find(o => o.unitId === x.arg); return !u || !!g.met?.[x.arg] || guAge(g) >= VISIT_SECS; },
    target: (w, g, x) => { const u = (w.units || []).find(o => o.unitId === x.arg && !o.insideBuildingId); return u ? { x: Math.floor(u.x), z: Math.floor(u.z), unit: x.arg } : null; } },
  cocoa: { slots: [2], stay: true, ok: w => hasBuilt(w, "cafe"), done: (w, g) => hasBuilt(w, "cafe") && (!!g.been?.cafe || guAge(g) >= VISIT_SECS), target: w => guDoor(w, "cafe") },
  bedFurni: { slots: [2, 3], stay: true, bed: true,   // 게스트하우스(inn)에 묵는 손님은 빼냄: 방 꾸미기가 없음
    ok: (w, g, slot) => guFurniItems(w) >= (slot === 3 ? 2 : 1),
    init: (w, x, g) => { const b = guBedHouse(w, g); if (!b || guInn(b)) return false; x.need = x.slot === 3 ? 2 : 1; x.house = b.id; x.base = allFurniture(b).length; },
    done: (w, g, x) => { const b = w.buildings.get(x.house); return !!b && allFurniture(b).length >= (x.base ?? 0) + (x.need || 1); },
    prog: (w, g, x) => { const b = w.buildings.get(x.house); return [Math.min(x.need || 1, Math.max(0, (b ? allFurniture(b).length : 0) - (x.base ?? 0))), x.need || 1]; } },
  newBuild: { slots: [2, 3], stay: true, ok: () => true, init: (w, x) => { x.base = guNonDeco(w); }, done: (w, g, x) => guNonDeco(w) > (x.base ?? Infinity) },
  night: { slots: [3], stay: true, bed: true, ok: w => !!w.isNight || (w.hour ?? 12) >= 16, done: w => !!w.isNight, target: w => { const h = findHarbor(w); return h ? { x: h.x, z: h.z } : null; } },
  build: { slots: [2, 3], args: (w, slot) => (slot === 3 ? BUILD_BIG : BUILD_CHEAP).filter(id => guUnlocked(w, id) && !hasBuilt(w, id) && BUILDINGS[id]?.menu !== false),
    done: (w, g, x) => hasBuilt(w, x.arg), target: (w, g, x) => guDoor(w, x.arg) },
  plaza: { slots: [3], ok: w => plazaCount(w) < 1, done: w => plazaCount(w) >= 1, prog: w => [Math.min(PLAZA_DECO, decoClusters(w)[0] || 0), PLAZA_DECO] },
};
/** 장식 둘레 바람의 자리 후보: 묵는 집 문 앞 · 부두 · 광장 · 다 지은 건물 문 앞 */
function guDecoSpots(w, g) {
  const out = [], b = guBedHouse(w, g), h = findHarbor(w), c = w.center;
  if (b) out.push({ x: b.door.x, z: b.door.z, k: "bed" });
  if (h) out.push({ x: h.x, z: h.z, k: "harbor" });
  out.push({ x: Math.floor(c.x), z: Math.floor(c.z), k: "center" });
  for (const o of guDone(w)) { const d = BUILDINGS[o.defId]; if (d && !d.deco && !d.bank && !d.house && o.door) out.push({ x: o.door.x, z: o.door.z, k: o.defId }); }
  return out;
}
/** 이 칸에 넣을 수 있는 바람 후보 [{ id, arg, stay, key }] · taken: 이미 고른 바람 id */
export function wishCandidates(w, g, slot, taken = []) {
  const out = [], bed = !!g.bed;
  for (const [id, d] of Object.entries(GUEST_WISHES)) {
    if (!d.slots.includes(slot) || taken.includes(id) || (d.bed && !bed)) continue;
    if (d.args) { for (const arg of d.args(w, slot)) out.push({ id, arg, stay: !!d.stay, key: `${id}:${arg}` }); continue; }
    if (d.ok && d.ok(w, g, slot)) out.push({ id, arg: null, stay: !!d.stay, key: id });
  }
  return out;
}
/** 바람 하나 만들기(init이 false면 못 씀 → null) */
function guMakeWish(w, g, c, slot, rnd) {
  const x = { id: c.id, arg: c.arg ?? null, slot, done: false }, d = GUEST_WISHES[c.id];
  if (d.init && d.init(w, x, g, rnd) === false) return null;
  return x;
}
/** 바라는 것 고르기: 묵는 손님 ①②③ · 당일 손님 ①② · 첫 손님의 ②는 늘 「새 장식 구경」(1분 안에 됨). 종류가 좋아하는 바람은 무게 3 */
export function pickWishes(w, g, rnd, { first = false } = {}) {
  const likes = new Set(KIND_BY_ID[g.kind]?.likes || []), wt = c => (likes.has(c.key) || likes.has(c.id) ? 3 : 1), out = [];
  const take = (slot, list) => { for (let k = 0; k < 4 && list.length; k++) { const c = guWeighted(list.map(x => ({ ...x, wt: wt(x) })), rnd); const x = c && guMakeWish(w, g, c, slot, rnd); if (x) { out.push(x); return x; } list = list.filter(o => o.key !== c?.key); } return null; };
  // ① 반가운 것(없으면 바다 구경)
  if (!take(1, wishCandidates(w, g, 1))) out.push({ id: "seeSea", arg: null, slot: 1, done: false });
  // ②: 첫 손님은 새 장식 · 그 밖은 「머무는 동안」 일을 GUEST_STAY_PICK만큼 먼저
  const half = (slot) => { const c = wishCandidates(w, g, slot, out.map(x => x.id)), st = c.filter(x => x.stay), ot = c.filter(x => !x.stay);
    const r = rnd(); return (st.length && (!ot.length || r < GUEST_STAY_PICK) ? take(slot, st) : null) || take(slot, ot) || take(slot, st); };
  if (first) { const x = guMakeWish(w, g, { id: "newDeco" }, 2, rnd); if (x) out.push(x); } else half(2);
  if (g.bed && !first) half(3);
  return out;
}
/** 바람 글(카드·목표 줄) { icon, label, say } */
export function wishLabel(w, g, x) {
  const t = WISH_TEXT[x.id] || { icon: "✨", label: x.id, say: "" }; let name = "";
  if (x.id === "see" || x.id === "build") name = BUILDINGS[x.arg]?.name ?? "";
  else if (x.id === "seeGull") name = x.arg || "";
  else if (x.id === "greet") name = (w.units || []).find(u => u.unitId === x.arg)?.name ?? "친구";
  else if (x.id === "decoNear") name = x.spot ? SPOT_TEXT[x.spot.k] ?? BUILDINGS[x.spot.k]?.name ?? "" : "";
  let label = x.id === "build" ? BUILD_TEXT[x.arg] || `${name} 구경` : t.label;
  if (x.id === "greet") label = `${josa(name, "과", "와")} 인사하기`;
  return { icon: t.icon, label: label.replace("{name}", name), say: (t.say || "").replace("{name}", name) };
}
/** 진행도 [가진 것, 필요한 것] · 없으면 null */
export const wishProg = (w, g, x) => GUEST_WISHES[x.id]?.prog?.(w, g, x) ?? null;
/** 손님 한 명의 평판(떠날 때 더함) */
export const guestRep = g => g.wishes.reduce((s, x) => s + (x.done ? WISH_REP[x.slot] || 0 : 0), 0) + (g.delight ? DELIGHT_REP : 0);
/** 손님 한 명의 바람 판정(1초마다): 새로 이룬 바람 목록 */
export function checkWishes(w, g) {
  const now = [];
  for (const x of g.wishes) { if (x.done) continue; const d = GUEST_WISHES[x.id]; if (d && d.done(w, g, x)) { x.done = true; now.push(x); } }
  return now;
}

// ---- 손님 만들기
/** 배 한 척 손님 n명(같은 섬 씨앗·열쇠 → 같은 이름·모습·종류·고향). 바라는 것은 숙소를 정한 뒤에(pickWishes)
 *  ★4부터 못 본 모습이 FORM_PITY명 이어서 안 나오면 다음 손님은 못 본 모습(fame.dry · 손님 난수 안에서) */
export function makeGuests(w, slot, n) {
  const seed = w.seed ?? 7, rnd = guestRng(seed, slot, 0x5107), out = [], taken = guTaken(w), first = slot === FIRST_SLOT, known = knownForms(w), f = w.fame;
  for (let i = 0; i < n; i++) {
    const kind = first ? GUEST_KINDS[0] : guestKind(w, rnd);
    let form = first ? BASE_FORM : guestForm(w, rnd, known);
    if (!first && (f.stars || 0) >= 4) { const unseen = FORMS.filter(o => !known.has(o));
      if (unseen.length) { if ((f.dry || 0) >= FORM_PITY && known.has(form)) form = guPick(unseen, rnd); f.dry = known.has(form) ? (f.dry || 0) + 1 : 0; } }
    known.add(form);
    const name = pickName(guestHash(seed, slot, i + 1), taken); taken.push(name);
    const gid = `g${(f.nextGuest = (f.nextGuest || 0) + 1)}`;
    out.push({ gid, name, home: guPick(HOMETOWNS, rnd), kind: kind.id, form, slot, arrived: w.time || 0, stayed: 0, bed: null, paid: null, ready: false, delight: false, wishes: [], first });
  }
  return out;
}
/** 손님 바람 고르기 난수(손님마다 따로, 배 열쇠 + 손님 번호) */
export const wishRng = (w, g) => guestRng(w.seed ?? 7, `${g.slot}:${g.name}`, 0x3a11);

// ---- 숙소 정하기
const guHouseFor = (g) => (g.form === "자이언트" ? d => d.forUnit === "자이언트" : d => !d.forUnit);
/** 숙소 다시 정하기: 침대 수 = 집 자리 − 보통 갈매미 수(주민이 먼저), 온 차례대로 지금 숙소를 지키고 남은 집을 나눔. 바뀐 손님 목록 */
//  게스트하우스(def.inn = 침대 수): 손님만 묵는 집. 갈매미 집 자리(room)를 쓰지 않고 침대 수만큼 함께 묵음. 새 손님은 게스트하우스부터(빈 집은 갈매미 몫으로 남게).
//  자이언트 손님은 그대로 자이언트의 집만
const guInn = b => BUILDINGS[b.defId]?.inn || 0;
export function assignBeds(w) {
  const done = guDone(w), byId = (a, b) => String(a.id).localeCompare(String(b.id), "en", { numeric: true });
  const free = [...done.filter(b => guInn(b)).sort(byId), ...done.filter(b => BUILDINGS[b.defId]?.house && !b.owner).sort(byId)];
  for (const b of done) if (b.guest && !free.includes(b)) b.guest = null;
  let room = w.economy ? Math.max(0, P.houseSlots(done) - P.ordinaryGulls(w.units || [], done)) : free.filter(b => !guInn(b)).length;
  const used = new Map(), changed = [];
  const fits = (g, b) => guInn(b) ? g.form !== "자이언트" : guHouseFor(g)(BUILDINGS[b.defId]);
  const full = b => (used.get(b.id) || 0) >= (guInn(b) || 1);
  const quota = (g, b) => guInn(b) || BUILDINGS[b.defId].forUnit ? true : room > 0;
  const take = (g, b) => { used.set(b.id, (used.get(b.id) || 0) + 1); if (!guInn(b) && !BUILDINGS[b.defId].forUnit) room--; };
  const want = new Map();
  for (const g of w.guests) { const b = g.bed && free.find(o => o.id === g.bed); if (b && fits(g, b) && !full(b) && quota(g, b)) { take(g, b); want.set(g, b); } }
  for (const g of w.guests) { if (want.has(g)) continue; const b = free.find(o => !full(o) && fits(g, o) && quota(g, o)); if (b) { take(g, b); want.set(g, b); } }
  for (const b of free) b.guest = null;
  for (const g of w.guests) { const b = want.get(g) || null, id = b ? b.id : null; if (b && !guInn(b)) b.guest = g.gid; if ((g.bed || null) !== id) { g.bed = id; changed.push(g); } }
  return changed;
}
/** 지금 손님이 더 묵을 수 있는 침대 수(부두 카드) */
export function bedsFree(w) {
  const done = guDone(w), free = done.filter(b => BUILDINGS[b.defId]?.house && !BUILDINGS[b.defId].forUnit && !b.owner && !b.guest);
  const inHouse = g => { const d = BUILDINGS[w.buildings.get(g.bed)?.defId]; return !!d && !d.forUnit && !d.inn; };
  const room = w.economy ? Math.max(0, P.houseSlots(done) - P.ordinaryGulls(w.units || [], done) - (w.guests || []).filter(g => g.bed && inHouse(g)).length) : free.length;
  return Math.min(free.length, room) + innFree(w);
}
/** 게스트하우스에 남은 손님 침대 수 */
export function innFree(w) {
  const inns = guDone(w).filter(b => guInn(b)); if (!inns.length) return 0;
  return inns.reduce((s, b) => s + Math.max(0, guInn(b) - (w.guests || []).filter(g => g.bed === b.id).length), 0);
}
/** 떠날 준비까지 남은 켜 둔 시간(초) · 다 이룬 묵는 손님은 당일 손님만큼만 */
export const stayNeed = g => { const all = g.wishes.every(x => x.done); return g.first && all ? STAY_FIRST : g.bed && !all ? STAY_BED : STAY_DAY; };

// ---- 선물
/** 떠날 때 두고 가는 선물(이룬 바람이 하나라도 있으면): 종류의 선물 목록에서, 손님마다 같은 답 */
export function guestGift(w, g) {
  if (!g.wishes.some(x => x.done)) return null;
  const ids = (KIND_BY_ID[g.kind]?.gifts || []).filter(id => ITEMS.some(i => i.id === id)); if (!ids.length) return null;
  return ITEMS.find(i => i.id === guPick(ids, guestRng(w.seed ?? 7, g.gid, 0x61f7))) || null;
}

// ---- 말풍선(반말)
export const kindLine = (g, k, rnd = Math.random) => { const list = KIND_BY_ID[g.kind]?.[k] || []; return list.length ? guPick(list, rnd).replace("{home}", g.home || "") : ""; };
/** 반했어요 말풍선: 💗 + 종류마다 다른 기쁜 말(happy). 없으면 GUEST_TEXT.delight */
export const delightSay = (g = null, rnd = g?.rng) => { const t = g && rnd ? kindLine(g, "happy", rnd) : ""; return t ? `💗 ${t}` : GUEST_TEXT.delight; };
/** 손님 카드 둘째 줄: 「조개섬에서 온 미식가」 */
export const guestHomeText = g => GUEST_TEXT.homeOf.replace("{home}", g.home || "").replace("{kind}", KIND_BY_ID[g.kind]?.name || "손님");

// ---- 주민 되기(반했어요 → 「여기 살고 싶대요」 → [좋아요]는 World.guestSettle)
/** 「오늘」 열쇠: 실제 기기 날짜(배 시계). 시계가 없으면(시험) 마을 날 */
export const settleDayKey = w => (validKey(w.boatClock?.key) ? w.boatClock.key : `v${Math.floor(Math.max(0, w.time || 0) / 600) + 1}`);
/** 손님이 주민이 될 때만 갈매미 상한(summonInfo().cap: 화질 상한 maxGulls · 예전 섬 9)을 이만큼까지 넘을 수 있음(사용자 결정 「정착만 상한 넘기」: 기본 20 → 22, 낮은 화질 14 → 16).
 *  까닭: 상한에 닿은 섬은 반한 손님이 「꽉 찼어요」로만 남아 ★4 조건(손님이 주민으로 2명)을 영영 못 채웠음. 그래서 별 조건에 주민이 된 손님이 아직 모자랄 때만(settleWanted) 넘김.
 *  🥚 소환은 그대로 상한까지(summonInfoFor는 모름 → 넘긴 섬은 room 0이라 소환이 막힘) */
export const SETTLE_OVER_CAP = 2;
/** 아직 못 딴 별의 조건에 「손님이 주민으로」(settled)가 남았나: 그 조건이 있는 별을 다 땄거나 수를 채웠으면 false */
export function settleWanted(w) {
  const have = w.fame?.settled || 0, got = w.fame?.stars || 0;
  return STARS.some(s => s.n > got && s.reqs.some(r => r.kind === "settled" && have < r.need));
}
/** 주민이 될 수 있나: { ok, why } · why = gone(떠남·배 안) | notYet(아직 안 반함) | today(오늘 이미 한 명) | full(갈매미 상한) | giant(빈 자이언트의 집 없음) | room(보통 집 자리 없음)
 *  보통 집 자리 = 집 자리 − 보통 갈매미 수(묵던 침대도 그 자리라 그대로 셈 · 소환과 같은 셈)
 *  상한: 별 조건에 주민이 된 손님이 모자라면 상한 + SETTLE_OVER_CAP마리까지(집 자리는 그대로 있어야 함) */
export function settleCheck(w, g) {
  if (!g || !w.guests.includes(g) || g.state === "boat" || g.onBoat) return { ok: false, why: "gone" };
  if (!g.delight) return { ok: false, why: "notYet" };
  if (w.fame?.settleDay === settleDayKey(w)) return { ok: false, why: "today" };
  const info = w.summonInfo(), over = !(info.left > 0) && settleWanted(w) && w.units.length < info.cap + SETTLE_OVER_CAP;
  if (!(info.left > 0) && !over) return { ok: false, why: "full" };
  if (P.SPECIAL_HOME[g.form]) { if (!guDone(w).some(b => b.defId === P.SPECIAL_HOME[g.form] && !b.owner)) return { ok: false, why: "giant" }; }
  else if (info.gated ? !(info.free > 0) : !(info.count > 0 || over)) return { ok: false, why: "room" };   // 예전 섬(집 수 규칙 없음)은 count = 상한까지 남은 수라 넘길 때는 상한만 봄
  return { ok: true, why: "" };
}

// ---- 엽서(다녀온 사이 편지에 한 장씩)
/** 떠난 손님의 엽서(평판을 POSTCARD_REP 넘게 줬으면): { gid, name, home, kind, line, after(이 날짜부터 편지에), delight } · 아니면 null. 글은 손님마다 같은 답 */
export function postcardOf(w, g, rep) {
  if (!g || !(rep >= POSTCARD_REP)) return null;
  const list = POSTCARDS[g.kind] || POSTCARDS.traveler; if (!list?.length) return null;
  const line = guPick(list, guestRng(w.seed ?? 7, g.gid, 0x9c0d)), key = w.boatClock?.key;
  return { gid: g.gid, name: g.name, home: g.home, kind: g.kind, line, after: validKey(key) ? shiftKey(key, 1) : "", ...(g.delight ? { delight: 1 } : {}) };
}
/** 엽서 넣기(MAIL_MAX장까지, 넘치면 오래된 것부터 · ★5 축하 묶음은 버리지 않음: 손님이 편지보다 자주 떠나 엽서가 늘 밀리는 섬에서도 꼭 받게) */
export function queueMail(f, card) {
  if (!f || !card) return; const list = (f.mail ||= []); list.push(card);
  while (list.length > MAIL_MAX) { const i = list.findIndex(m => !m.bundle); list.splice(i < 0 ? 0 : i, 1); }
}
/** 오늘(today = 기기 날짜) 받을 수 있는 엽서 한 장을 꺼냄(★5 축하 묶음이 받을 때가 됐으면 그것부터) · 없으면 null. 날짜를 모르면 아무거나 첫 장 */
export function takeMail(f, today) {
  const list = f?.mail || [], due = m => !m.after || !validKey(today) || m.after <= today;
  let i = list.findIndex(m => m.bundle && due(m)); if (i < 0) i = list.findIndex(due); if (i < 0) return null;
  return list.splice(i, 1)[0];
}
/** 엽서 → 편지 줄 */
export function postcardLine(m, islandName = null) {
  if (!m) return "";
  const line = String(m.line || "").replace(/\{island\}/g, islandName || ISLAND_DEFAULT);
  if (m.bundle) return `${POSTCARD_BUNDLE.head} "${line || POSTCARD_BUNDLE.line}"`;
  return `${POSTCARD_HEAD.replace("{name}", josa(m.name || "손님", "이", "가")).replace("{home}", m.home || "먼 섬")} "${line}"`;
}
/** ★5 축하 엽서 묶음(그동안 다녀간 손님들, 다음 날 이후 편지에) */
export const bundleMail = w => ({ gid: "all", name: "손님들", home: "", kind: "traveler", line: POSTCARD_BUNDLE.line, after: validKey(w.boatClock?.key) ? shiftKey(w.boatClock.key, 1) : "", bundle: 1 });
/** ★5 동상의 주인공: 마을에 가장 먼저 온 갈매미(온 날 · 번호 차례) { name, form } */
export function statueOf(w) {
  const no = u => +String(u.unitId).slice(1) || 0, u = (w.units || []).slice().sort((a, b) => (a.bornDay ?? 0) - (b.bornDay ?? 0) || no(a) - no(b))[0];
  return u ? { name: u.name, form: formOf(u) } : { name: "갈매미", form: BASE_FORM };
}

// ---- 다녀온 사이 편지 줄
/** came: 꺼 둔 동안 지나간 배로 온 손님 · left: 떠날 준비가 된 채 기다리다 떠난 손님 [{ g, item }] · mail: 이번 편지에 넣을 엽서 한 장 → 편지 줄 */
export function awayGuestLines(came = [], left = [], mail = null, islandName = null) {
  const out = [];
  for (const { g, item } of left) out.push(`👋 ${josa(g.name, "이", "가")} 떠나며 소문을 내 주기로 했어요.${item ? ` 선물로 ${josa(item.name, "을", "를")} 두고 갔어요.` : ""}`);
  if (came.length) out.push(`⛵ 배가 다녀갔어요. ${came.map(g => g.name).join(", ")}${josa(came[came.length - 1].name, "이", "가").slice(came[came.length - 1].name.length)} 부두에서 기다려요.`);
  if (mail) out.push(postcardLine(mail, islandName));
  return out;
}

// ---- 저장
const GU_WISH_IDS = new Set(Object.keys(GUEST_WISHES));
const guNum = v => (Number.isFinite(+v) ? +v : 0);
export function guestToSave(g) {
  return { gid: g.gid, name: g.name, home: g.home, kind: g.kind, form: g.form, slot: g.slot, arrived: Math.round(guNum(g.arrived)), stayed: Math.round(guNum(g.stayed) * 10) / 10,
    bed: g.bed || null, paid: g.paid || null, ready: !!g.ready, delight: !!g.delight, ...(g.first ? { first: 1 } : {}),
    wishes: g.wishes.map(x => ({ id: x.id, arg: x.arg ?? null, slot: x.slot, done: !!x.done, ...(x.base != null ? { base: x.base } : {}), ...(x.need ? { need: x.need } : {}), ...(x.house ? { house: x.house } : {}), ...(x.spot ? { spot: { x: x.spot.x, z: x.spot.z, k: x.spot.k } } : {}) })) };
}
/** 저장에서 읽은 손님(예전 저장엔 없음 → 빈 목록). 모양이 맞는 것만, MAX_GUESTS명까지 */
export function guestsFromSave(list) {
  return (Array.isArray(list) ? list : []).filter(g => g && typeof g.gid === "string" && typeof g.name === "string" && KIND_BY_ID[g.kind] && FORMS.includes(g.form)).slice(0, MAX_GUESTS).map(g => ({
    gid: g.gid, name: g.name.slice(0, 12), home: typeof g.home === "string" ? g.home : HOMETOWNS[0], kind: g.kind, form: g.form, slot: typeof g.slot === "string" ? g.slot : "", arrived: guNum(g.arrived), stayed: Math.max(0, guNum(g.stayed)),
    bed: g.bed ?? null, paid: typeof g.paid === "string" ? g.paid : null, ready: !!g.ready, delight: !!g.delight, first: !!g.first,
    wishes: (Array.isArray(g.wishes) ? g.wishes : []).filter(x => x && GU_WISH_IDS.has(x.id) && [1, 2, 3].includes(x.slot)).slice(0, 3).map(x => ({ id: x.id, arg: x.arg ?? null, slot: x.slot, done: !!x.done,
      ...(Number.isFinite(x.base) ? { base: x.base } : {}), ...(x.need > 0 ? { need: x.need | 0 } : {}), ...(x.house != null ? { house: x.house } : {}),
      ...(x.spot && Number.isFinite(x.spot.x) && Number.isFinite(x.spot.z) ? { spot: { x: x.spot.x | 0, z: x.spot.z | 0, k: String(x.spot.k || "center") } } : {}) })),
  }));
}
