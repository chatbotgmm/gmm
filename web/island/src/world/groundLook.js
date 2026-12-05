// 바닥 그림 규칙(three.js 없이 시험할 수 있는 부분). groundChunks.js가 씀.
//  · 칠한 곳이 멀리서도 보이게: 바닥 색은 꼭짓점에만 들어가서, 칸당 조각이 1이면 한 칸짜리 칠하기·한 칸 폭 길이
//    이웃 색과 섞여(모서리 꼭짓점이 네 칸을 1/4씩 섞음) 거의 사라졌다. 그래서 좁은 칠하기(가로·세로 3칸 이하 띠)와 그 둘레만
//    상세도와 상관없이 EDGE_SUB 조각으로 그린다. 길 종류는 넓게 칠해도 테두리 칸을 촘촘히(테두리가 번지지 않고 또렷하게). 넓은 땅과 넓은 땅끼리의 경계는 그대로 거리별 상세도(넓은 섬에서 땅 칸의 약 10%만 촘촘해짐).
//  · 겨울 눈: 길(돌길·나무 데크·흙길)은 갈매미가 다니며 쓸어서 눈이 덜 쌓인다(SNOW_CLEAR만큼 덜). 잔디·모래·바위는 자연 땅이라 그대로.
//  · 또렷한 경계(hardPair): 길과 다른 종류가 맞닿은 곳은 색을 섞지 않고 칸 선에서 딱 끊는다(사람이 깐 길이라 흐리면 칠한 곳이 안 보임).
//    자연 땅끼리(잔디·모래·바위)는 예전처럼 구불구불 부드럽게 섞음.
import { GroundType } from "../data/types.js";

export const EDGE_SUB = 4;
/** 바닥 종류별로 눈을 얼마나 덜 쌓이게 할지(0 = 그대로, 1 = 안 쌓임) */
export const SNOW_CLEAR = { [GroundType.Cobble]: 0.93, [GroundType.WoodDeck]: 0.93, [GroundType.Dirt]: 0.8 };   // 포장(돌·나무)은 거의 다 쓸고, 흙길도 대부분(눈 덮인 겨울에도 길이 보이게)
export const snowClear = type => SNOW_CLEAR[type] || 0;

const kind = (grid, x, z) => { const c = grid.get(x, z); return !c || grid.isWater(x, z) ? null : c.groundType; };   // 물·밖은 null(경계로 안 봄)
/** (x, z)에서 (dx, dz) 방향으로 같은 종류가 몇 칸 이어지는지(양쪽, 자기 포함, 한쪽 최대 k칸까지만 셈). 물·밖은 이어진 것으로 봄 */
function runLen(grid, x, z, dx, dz, t, k) {
  let n = 1;
  for (const s of [1, -1]) for (let i = 1; i <= k; i++) { const u = kind(grid, x + s * dx * i, z + s * dz * i); if (u === t || u === null) n++; else break; }
  return n;
}
/** 좁은 칠하기: 가로나 세로로 THIN칸 이하인 띠(한 칸 붓·한 칸 폭 길·3×3까지). 넓은 자연 땅의 경계(해안 모래 등)는 해당 안 됨 */
export const THIN = 3;
export function isThin(grid, x, z) {
  const t = kind(grid, x, z); if (!t) return false;
  return runLen(grid, x, z, 1, 0, t, THIN) <= THIN || runLen(grid, x, z, 0, 1, t, THIN) <= THIN;
}
/** 좁은 칠하기 칸이나 그 둘레 8칸이면 true(둘레도 촘촘해야 칠한 곳 바깥 꼭짓점이 칠한 색을 끌고 나가지 않음) */
export function nearThin(grid, x, z) {
  if (!kind(grid, x, z)) return false;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (isThin(grid, x + dx, z + dz)) return true;
  return false;
}
/** 길(돌길·나무 데크·흙길)과 다른 종류가 맞닿은 칸: 길은 사람이 깐 것이라 넓어도 테두리가 또렷해야 함(자연 섬에는 길 칸이 거의 없음) */
const LOOK_PATHS = new Set([GroundType.Cobble, GroundType.WoodDeck, GroundType.Dirt]);   // autotile.js PATH_TYPES와 같음(그 파일은 한 파일 빌드에 안 들어가서 따로 둠)
/** 두 바닥 종류 사이 경계를 섞지 않고 또렷하게 끊을지: 서로 다르고 한쪽이라도 길이면. 물·밖(null)은 늘 부드럽게 */
export const hardPair = (a, b) => a !== b && a != null && b != null && (LOOK_PATHS.has(a) || LOOK_PATHS.has(b));
/** 이 칸 둘레 8칸 중에 또렷하게 끊을 이웃이 있는지(있으면 이 칸 꼭짓점은 경계 비틀기 없이 칸 선에서 끊음) */
export function hardCell(grid, x, z) {
  const t = kind(grid, x, z); if (!t) return false;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && hardPair(t, kind(grid, x + dx, z + dz))) return true;
  return false;
}
export const isPathType = t => LOOK_PATHS.has(t);
/** 칸 범위 [x0..x1]×[z0..z1] 안에 길 칸(물 아닌)이 있는지. 바닥 색에서 꼭짓점마다 '길 가까이(비틀기 없이 또렷하게)'를 위치만으로 정할 때 씀 */
export function pathIn(grid, x0, x1, z0, z1) {
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (LOOK_PATHS.has(kind(grid, x, z))) return true;
  return false;
}
export function pathEdge(grid, x, z) {
  const t = kind(grid, x, z); if (!t) return false;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const u = kind(grid, x + dx, z + dz); if (u && u !== t && (LOOK_PATHS.has(u) || LOOK_PATHS.has(t))) return true; }
  return false;
}
/** 이 칸을 몇 조각으로 그릴지: 거리별 상세도(sub)에, 좁은 칠하기 둘레나 길 테두리면 최소 EDGE_SUB */
export const cellSub = (grid, x, z, sub) => (sub < EDGE_SUB && (nearThin(grid, x, z) || pathEdge(grid, x, z)) ? EDGE_SUB : sub);

// ---- 길 테두리 둥글게(셰이더 render/groundPattern.js gpEdge가 씀): 칸 계단 모양 대신 바깥 모서리는 둥글게 깎고, 안쪽(오목한) 모서리는 둥글게 채움.
//  칸마다 둘레 8칸이 '돌길·흙길로 덮였는지'(1/0)를 8비트로 넘기면 셰이더가 칸 가운데 네 개 사이를 이어(양선형) 0.5 선을 테두리로 그림 →
//  어느 칸에서 재도 같은 값이라 칸 사이 이음매가 없음. 나무 데크는 각진 게 자연스러워 깎지 않음(데크와 맞닿은 곳도 그대로).
export const ROUND_TYPES = new Set([GroundType.Cobble, GroundType.Dirt]);
/** 둘레 8칸 비트 순서: +x, −x, +z, −z, (+x,+z), (−x,+z), (+x,−z), (−x,−z) — groundPattern.js gpEdge와 같아야 함 */
export const EDGE_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
/** 칸 (x, z)의 테두리 정보: { self(1 덮임·0 아님), mask(둘레 8비트), other(테두리 너머 바닥 종류: 덮인 칸이면 둘레의 잔디 등, 아니면 둘레 길 종류), types(방향마다 너머 종류 또는 null) } 또는 null(둥글게 할 것 없음).
 *  물·밖·높이가 다른 이웃(절벽)·(덮인 칸에게) 나무 데크는 제 칸과 같은 것으로 봄 → 그쪽으로는 깎거나 채우지 않음 */
export function edgeMask(grid, x, z) {
  const c = grid.get(x, z); if (!c || grid.isWater(x, z)) return null;
  const t = c.groundType; if (t === GroundType.WoodDeck) return null;
  const self = ROUND_TYPES.has(t) ? 1 : 0, cnt = new Map(), types = new Array(8).fill(null);
  let mask = 0;
  EDGE_DIRS.forEach(([dx, dz], i) => {
    const n = grid.get(x + dx, z + dz);
    let o = self;
    if (n && !grid.isWater(x + dx, z + dz) && Math.abs(n.elevation - c.elevation) < 0.05) {
      const u = n.groundType;
      o = ROUND_TYPES.has(u) ? 1 : u === GroundType.WoodDeck ? self : 0;
      if (o !== self) { cnt.set(u, (cnt.get(u) || 0) + (i < 4 ? 2 : 1)); types[i] = u; }   // 곧은 이웃을 더 쳐서 대표 종류 고름
    }
    if (o) mask |= 1 << i;
  });
  if (!cnt.size) return null;                                                          // 둘레가 다 같은 쪽: 둥글게 할 것 없음
  let other = null, best = -1; for (const [u, k] of cnt) if (k > best) { best = k; other = u; }
  // 길 아닌 칸은 한 가지 무늬로만 채우므로(셰이더), 대표 종류가 아닌 길(돌길 옆 흙길 등)은 덮이지 않은 것으로 → 흙빛이 돌길 테두리에 묻는 일 없음
  if (!self) types.forEach((u, i) => { if (u !== null && u !== other) { mask &= ~(1 << i); types[i] = null; } });
  return { self, mask, other, types };
}
