// 벽 등불: 사용자 랜턴 모델(assets/props/wall_lantern.glb, tools/wall_lantern.py)을 건물 문 옆 벽에 작게 붙여 밤에 빛나는 등으로 씀.
// 랜턴은 따로 짓는 건물이 아님(예전에 지은 lantern2는 저장을 지키려고 정의만 남기고 건설 목록에서 뺐음, catalog.js).
// 자리는 건물 모델 좌표(문 = +z, 바닥 가운데가 원점, 건물이 돌면 같이 돎 — views.js의 holder 좌표)로 건물마다 적음:
//  · at: [x, y, z] = 랜턴 유리 가운데 높이(y)와 벽 위의 가로 자리(x), z = 그 자리 벽 앞면(앞에서 -z로 쏜 광선이 처음 닿는 곳, 둘레 4 cm 중 가장 앞)
//    z는 손으로 정하지 않고 모델에서 잼(scratchpad 측정 페이지, 2026-12-05). 랜턴 고리판이 이 면에 닿게 놓임(render/wallLanterns.js)
//  · s: 랜턴 높이(m). 문 높이의 3분의 1쯤(작은 집 문 0.6~0.7 m → 0.22~0.24, 큰 건물 문 1 m 안팎 → 0.3)
// 빼는 건물(표에 없음): 모델에 이미 문 옆 등불이 있는 건물(작은 집·카페·잡화점·우체국·수족관·종합병원 — 발광 마스크 lanternGlow, 자이언트의 집은 등불 모양이 모델에 있음),
// 불이 없는 건물(저장고·시장·은행·풍차·일반병원). def.wallLanterns === false면 표에 있어도 뺌(정의에서 끄기)
// 그림과 상관없는 순수 데이터(테스트·world 쪽 셈에서도 씀)

export const WALL_LANTERN_ASSET = "assets/props/wall_lantern.glb";
/** 랜턴 모델(원본 좌표, 높이 1 m) 안의 자리: 고리판(벽에 닿는 면)이 원본 -x 끝, 유리 가운데가 (0.04, -0.15, 0). 원본 +x가 앞이 되게 -90° 돌려 붙임 */
export const LANTERN_MODEL = { back: -0.317, glass: [0.04, -0.15, 0], height: 1, yaw: -Math.PI / 2 };

export const WALL_LANTERNS = {
  cottage:        { s: 0.24, at: [[-0.33, 0.62, 1.16], [0.33, 0.62, 1.16]] },
  manor:          { s: 0.28, at: [[0.3, 0.8, 0.89], [1.08, 0.8, 0.83]] },
  bakery:         { s: 0.22, at: [[-0.3, 0.52, 1.19], [0.3, 0.52, 1.19]] },
  stampShop:      { s: 0.22, at: [[-0.32, 0.52, 1.12], [0.32, 0.52, 1.12]] },
  guestHouse:     { s: 0.22, at: [[-0.3, 0.52, 0.9], [0.3, 0.52, 0.92]] },
  summonPlaza:    { s: 0.28, at: [[-0.78, 1.15, 0.06], [0.78, 1.15, 0.06]] },
  furnitureShop:  { s: 0.22, at: [[-0.22, 0.6, 1.17], [0.45, 0.6, 1.17]] },
  library:        { s: 0.24, at: [[-0.45, 0.62, 1.17], [0.22, 0.62, 1.15]] },
  bathhouse:      { s: 0.24, at: [[-0.45, 0.8, 1.49], [0.45, 0.8, 1.51]] },
  stage:          { s: 0.28, at: [[-1.2, 0.95, 0.47], [1.2, 0.95, 0.46]] },
  weatherStation: { s: 0.24, at: [[0.3, 0.7, 1.09], [1.0, 0.7, 0.9]] },
  townHall:       { s: 0.28, at: [[-0.68, 0.9, 1.53], [0.68, 0.9, 1.56]] },
  museum:         { s: 0.28, at: [[-0.68, 0.9, 1.07], [0.68, 0.9, 1.19]] },
  embassy:        { s: 0.28, at: [[-0.43, 0.85, 1.84], [0.56, 0.85, 1.8]] },
  tradePort:      { s: 0.24, at: [[0.3, 0.7, 1.1], [1.0, 0.7, 1.09]] },
  airshipDock:    { s: 0.26, at: [[-0.6, 0.85, 1.97], [0.12, 0.85, 1.8]] },
};

/** 이 건물 종류에 붙는 벽 등불 자리들([{ x, y, z, s }], 없으면 빈 배열). def.wallLanterns === false면 뺌 */
export function wallLanternsOf(def) {
  const e = def && def.wallLanterns !== false ? WALL_LANTERNS[def.id] : null;
  return e ? e.at.map(([x, y, z]) => ({ x, y, z, s: e.s })) : [];
}
export const LANTERN_GAP = 0.004;                                                // 고리판과 벽 사이(겹쳐 깜빡이지 않게)
/** 랜턴 한 개의 자리(건물 holder 좌표): pos = 모델 원점, yaw = 돌림(원본 +x 앞 → +z), scale, glass = 유리 가운데(빛 번짐 자리).
 *  유리 가운데 높이가 spot.y, 고리판(원본 -x 끝)이 벽 앞면 spot.z에 닿음. three.js 없이 셈(테스트) */
export function lanternPose(spot) {
  const L = LANTERN_MODEL, s = spot.s / L.height, c = Math.cos(L.yaw), n = Math.sin(L.yaw);
  const rot = ([x, y, z]) => [x * c + z * n, y, -x * n + z * c];                 // y축 돌림(three.js와 같은 방향)
  const pos = [spot.x, spot.y - L.glass[1] * s, spot.z - rot([L.back, 0, 0])[2] * s + LANTERN_GAP];
  const g = rot(L.glass);
  return { pos, yaw: L.yaw, scale: s, glass: [pos[0] + g[0] * s, pos[1] + g[1] * s, pos[2] + g[2] * s], back: pos[2] + rot([L.back, 0, 0])[2] * s };
}
/** 벽 등불 수(건물 한 채) */
export const wallLanternCount = def => wallLanternsOf(def).length;
