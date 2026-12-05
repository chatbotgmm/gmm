// 길 무늬(돌길 돌·틈, 나무 데크 널빤지·이음매, 흙길 자갈): 바닥 청크 재질에 셰이더로 그림.
// 꼭짓점 색으로는 칸당 4조각(멀리선 1조각)보다 잔 무늬를 못 그려서(예전 데크 줄무늬는 꼭짓점 위치에서 늘 0이라 아예 안 보였음) 픽셀마다 계산.
// 세기는 꼭짓점 속성 aPath(종류 + 비율을 수 하나로, groundChunks.js packPath)로 정해 길 칸에만, 칸 선에 맞춰(격자 좌표) 그림.
// 줌에 맞게: 무늬 한 조각이 화면에서 몇 픽셀인지(fwidth)로, 너무 작아지면(약 3픽셀 밑) 잔 무늬는 옅어지고 굵은 무늬(칸 단위)만 남음 → 멀리서도 반짝이거나 물결무늬가 생기지 않음.
// 계절 셰이더(seasons.js)보다 먼저(같은 color_fragment 자리 바로 뒤) 들어가서 눈·가을빛은 무늬 위에 덮임. 툰·클레이 복사본은 toon.js가 onBeforeCompile을 그대로 옮김.
import { CELL, GRID_W, GRID_H } from "../config.js";
import { GroundType } from "../data/types.js";
import { snowClear } from "../world/groundLook.js";

const gpf = n => (Number.isInteger(n) ? n.toFixed(1) : String(n));
export const PATTERN = { deckRows: 4, stones: 3, stonesX: 2.5, pebbles: 7 };   // 칸당 널빤지 줄·돌 줄·한 줄의 돌 수·자갈 칸 수(시험용으로 내보냄)
export const PLAZA_MAX = 8;                                                     // 둥글게 까는 분수 수(보는 곳에서 가까운 것부터)
const PLAZA_FRAY = 3;                                                           // 둥근 줄 바깥 몇 줄을 돌마다 듬성듬성 끝낼지
export const COBBLE_FAR = [1.095, 1.014, 0.946];                                  // 돌길을 멀리서 볼 때 곱하는 색 = 가까이 무늬(gpStone)의 평균
// 길 테두리(돌길·흙길이 잔디 등과 맞닿는 곳) 그리는 법 — 사용자 의견 "테두리가 답답함"(칸 계단 모양 + 어두운 테두리 띠), "지그재그로 꺾이는 구간 보간"(→ 부드러운 곡선):
//  0 = 예전(칸 선에서 딱 끊고 테두리 꼭짓점을 어둡게) · 1 = 부드럽게(모서리를 둥글게 + 테두리를 살짝 구불구불하게, 잔디가 길 가장자리를 조금 덮은 듯) ·
//  2 = 연석(모서리를 둥글게 + 깔끔한 선 + 길 쪽 가장자리에 밝은 테두리 돌 한 줄) ·
//  3 = 곡선(계단을 매끈하게: 45° 계단 → 곧은 대각선, 계단진 원 → 둥근 줄. 아래 curveEdge)
export const EDGE_STYLE = 3;
export const EDGES = [null,
  { blend: 0.4, wob: 0.22, wob2: 0.12, soft: 0.05, curb: 0, saddle: 0.3 },
  { blend: 0.3, wob: 0, wob2: 0, soft: 0.0, curb: 0.11, saddle: 0.3 },
  { curve: true, core: 0.41, bridge: 0.41, gmin: 0.3, wob: 0.05, wob2: 0.025, soft: 0.03, curb: 0 }];
export const EDGE = EDGES[EDGE_STYLE];   // blend: 둥글게 하는 폭(칸) · wob: 구불구불(굵게·잘게, 칸) · soft: 경계 흐림 · curb: 테두리 돌 폭(칸) · saddle: 대각선 이음 · core/bridge/gmin: 곡선(3)의 한 칸 심·대각선 다리 반지름(칸)·기울기 하한
export const CORE_AA = 0.06;                    // 곡선(3): 심·다리의 흐림 폭 상한(칸) — 반지름 + 이 값 < 0.5라서 심·다리는 제 칸(다리는 맞닿은 네 칸) 밖으로 번지지 않음 → 칸 사이 이음매 없음

/** 곡선 테두리(EDGE_STYLE 3)의 셰이더 식을 그대로 옮긴 것(시험용·설명용): 칸 안 자리 (fx, fz)(0~1)에서 테두리까지 대략의 거리(칸, + = 길 쪽).
 *  self: 이 칸이 덮였는지(1/0), mask: 둘레 8칸 덮임 비트(groundLook.js edgeMask, EDGE_DIRS 순서). 흔들림(wob)은 뺀 값.
 *  ① 칸 가운데 3×3의 덮임(1/0)을 2차 B-스플라인으로 이은 값 F(가운데에서 1.5칸 밖은 무게 0 → 옆 칸에서 재도 같은 값, 칸 사이 이음매 없음)의
 *     0.5 선 = 테두리. 곧은 변은 칸 선 그대로, 한 칸 폭 길도 폭 1칸 그대로(B(0.5) = 0.5), 45° 계단은 거의 곧은 대각선(흔들림 ±0.04칸), 모서리는 둥글게.
 *     거리로 바꿀 때는 기울기로 나눔((F − 0.5) / |∇F|): 화면 한 픽셀 폭으로 매끈하게 흐리고, 아래 ②③과 같은 단위로 합침.
 *  ② 심: 곧은 이웃(상하좌우)이 하나 이하인 길 칸(외딴 한 칸·한 칸 길 끝·대각선 사슬)은 가운데 반지름 core 원을 꼭 칠함(F만으로는 작아지거나 사라짐).
 *  ③ 다리: 2×2 칸이 대각선으로만 맞닿으면(길 둘·아닌 둘) 두 길 칸 가운데를 잇는 반지름 bridge 띠 → 대각선 한 칸 사슬이 구슬이 아니라 고른 띠(폭 2×bridge). */
export function curveParts(self, mask, fx, fz, e = EDGES[3]) {
  const b = i => (mask >> i) & 1, ux = fx - 0.5, uz = fz - 0.5;
  const c = [[b(7), b(3), b(6)], [b(1), self, b(0)], [b(5), b(2), b(4)]];   // c[z+1][x+1]
  const w = u => [0.5 * (0.5 - u) ** 2, 0.75 - u * u, 0.5 * (0.5 + u) ** 2], dw = u => [u - 0.5, -2 * u, 0.5 + u];
  const wx = w(ux), wz = w(uz), dx = dw(ux), dz = dw(uz);
  let F = 0, gx = 0, gz = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (c[j][i]) { F += wx[i] * wz[j]; gx += dx[i] * wz[j]; gz += wx[i] * dz[j]; }
  let d = (F - 0.5) / Math.max(Math.hypot(gx, gz), e.gmin), k = -1;
  if (self && c[1][0] + c[1][2] + c[0][1] + c[2][1] <= 1) k = e.core - Math.hypot(ux, uz);
  const seg = (ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((ux - ax) * ex + (uz - az) * ez) / (ex * ex + ez * ez))); return Math.hypot(ux - ax - t * ex, uz - az - t * ez); };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const h = c[1][1 + sx], v = c[1 + sz][1], dd = c[1 + sz][1 + sx];
    if (self && dd && !h && !v) k = Math.max(k, e.bridge - seg(0, 0, sx, sz));
    else if (!self && !dd && h && v) k = Math.max(k, e.bridge - seg(sx, 0, 0, sz));
  }
  return [d, k];                                                                     // [B-스플라인 쪽, 심·다리 쪽]
}
export const curveEdge = (self, mask, fx, fz, e) => Math.max(...curveParts(self, mask, fx, fz, e));
/** 셰이더가 칠하는 길 쪽 비율(0~1): 두 쪽을 따로 흐림(심·다리는 CORE_AA 넘게 흐리지 않음). aa: 흐림 폭(칸, 셰이더 fw × 0.75 + soft) */
export function curveCover(self, mask, fx, fz, aa = 0.03, e = EDGES[3]) {
  const [d, k] = curveParts(self, mask, fx, fz, e), ss = (a, x) => { const t = Math.min(1, Math.max(0, (x + a) / (2 * a))); return t * t * (3 - 2 * t); }, ak = Math.min(aa, CORE_AA);
  return Math.max(ss(aa, d), ss(ak, k));
}

const GLSL = `
float gpH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// 화면에서 한 조각이 몇 픽셀인지 → 1(잘 보임) ~ 0(너무 작음)
float gpFade(float fwPerUnit) { return 1.0 - smoothstep(0.22, 0.4, fwPerUnit); }
// 나무 데크: 칸당 ${PATTERN.deckRows}줄 널빤지(x 방향으로 놓임), 줄마다 밝기 조금씩, 틈은 어둡게, 이음매는 줄마다 엇갈림
float gpDeck(vec2 p, float fw) {
  float rows = ${gpf(PATTERN.deckRows)}, q = p.y * rows, row = floor(q), fy = fract(q);
  float aa = fw * rows;                                       // 널빤지 한 줄 기준 한 픽셀
  float gapY = 1.0 - smoothstep(0.05, 0.05 + aa * 1.2, min(fy, 1.0 - fy));
  float qx = p.x * 0.5 + gpH(vec2(row, 3.7));                  // 널빤지 길이 2칸, 줄마다 이음매 자리 다르게
  float fx = fract(qx), gapX = 1.0 - smoothstep(0.012, 0.012 + fw * 0.5 * 1.2, min(fx, 1.0 - fx));
  float plank = gpH(vec2(row, floor(qx))) - 0.5;
  float fine = gpFade(aa);
  float coarseRow = floor(p.y * 2.0), coarse = (gpH(vec2(coarseRow, floor(p.x * 0.5) + 9.1)) - 0.5) * 0.10;   // 멀리서도 보이는 굵은 결(칸 반 폭)
  return 1.0 + fine * (plank * 0.16 - 0.30 * max(gapY, gapX)) + (1.0 - fine) * coarse;
}
// 돌길(사용자 시안: 둥글게 다듬은 따뜻한 회베이지 돌, 부드럽고 어두운 틈): 돌 하나 = 둥근 네모(모서리 반지름이 짧은 변의 절반 남짓).
//  · 돌 안쪽 거리(e, m)로 틈(어둡게, 가장자리 부드럽게)·둥근 어깨(가장자리 쪽만 해 쪽은 밝게, 반대쪽은 어둡게 — 볼록해 보임)·돌마다 밝기와 따뜻함/서늘함
//  · 줄 맞춤: 칸당 ${PATTERN.stones}줄(가로로 놓임, 칸당 ${PATTERN.stonesX}개), 줄마다 반 개씩 엇갈림
//  · 분수 둘레(uPlaza): 분수 가운데에서 반지름 방향으로 둥근 줄(폭 1/${PATTERN.stones} m)을 깔고, 줄마다 돌 수를 둘레에 맞춰(돌 길이 약 ${1 / PATTERN.stonesX} m) 엇갈림
uniform vec4 uPlaza[${PLAZA_MAX}];                              // 분수 가운데(격자 좌표 x, z) · 안쪽 반지름 · 바깥 반지름(0 = 빈 자리)
vec3 gpStone(vec2 f, vec2 hs, vec2 id, float fw) {            // f: 돌 가운데에서의 거리(m) · hs: 돌 반 크기(m)
  float rr = min(hs.x, hs.y) * 0.62; vec2 d = abs(f) - (hs - rr);
  float e = rr - length(max(d, 0.0)) - min(max(d.x, d.y), 0.0);   // 돌 테두리에서 안쪽으로 m(+ 안쪽)
  float aa = fw * 0.9;
  float stone = smoothstep(0.008 - aa, 0.02 + aa * 1.4, e);    // 0 틈 ~ 1 돌(틈 가장자리는 부드럽게, 시안처럼 가늘게: 돌 줄 폭의 약 10%)
  vec2 nd = f / hs; float shoulder = 1.0 - smoothstep(0.0, 0.07, e - 0.02);   // 돌 가장자리 쪽 둥근 어깨
  float lit = dot(nd, vec2(-0.85, 0.53)) * shoulder;           // 해(처음 해 방향 -x, +z) 쪽 어깨는 밝게, 반대쪽은 그늘
  float h1 = gpH(id + 0.37), h2 = gpH(id + 7.13);
  vec3 tone = mix(vec3(1.12, 1.01, 0.90), vec3(0.98, 0.97, 0.99), h2 * h2) * (0.9 + 0.2 * h1);   // 따뜻한 쪽이 더 많게(시안)   // 돌마다: 따뜻한 베이지 ↔ 서늘한 회색, 밝기 ±10%
  vec3 top = tone * (1.18 + 0.14 * lit - 0.06 * shoulder);  // 돌 윗면은 바탕보다 밝게, 틈은 어둡게 → 평균(COBBLE_FAR)이 바탕(꼭짓점 색 L*62, 시안의 밝은 분홍빛 베이지)과 거의 같게(밝기 구분 시험이 보는 색 = 실제로 보이는 색)
  return mix(vec3(0.50, 0.45, 0.42), top, stone);               // 틈: 따뜻한 짙은 회갈색
}
// 둥근 줄 바깥 ${PLAZA_FRAY}줄: 돌마다 있을지(바깥일수록 듬성듬성) — ring: 줄 번호, outer: 바깥에서 몇째 줄(1 = 맨 바깥), a: 각도(0~1)
float gpRingKeep(float ring, float outer, float a, float idx, vec4 pz, float w, float nx) {
  if (outer > ${gpf(PLAZA_FRAY)}) return 1.0; if (outer < 0.5) return 0.0;
  float seg = max(6.0, floor(6.2831853 * max(0.3, pz.z + (ring + 0.5) * w) * nx + 0.5));
  float i = idx < -0.5 ? mod(floor(a * seg + 0.5 * mod(ring, 2.0)), seg) : mod(idx, seg);
  return step(gpH(vec2(i, ring + 61.0) + 3.3), outer / ${gpf(PLAZA_FRAY + 1)});
}
vec3 gpCobble(vec2 p, float fw) {
  float n = ${gpf(PATTERN.stones)}, nx = ${gpf(PATTERN.stonesX)};
  vec4 pz = vec4(0.0); float pd = 1e9;
  for (int i = 0; i < ${PLAZA_MAX}; i++) { vec4 q = uPlaza[i]; float d = length(p - q.xy); if (q.w > 0.0 && d < q.w && d < pd) { pd = d; pz = q; } }
  vec2 f, hs, id; float ringed = 0.0, cut = 1e9;
  if (pd < 1e8) {                                               // 분수 둘레: 둥근 줄
    vec2 dv = p - pz.xy; float w = 1.0 / n, k = (pd - pz.z) / w, ring = floor(k);
    float rm = max(0.3, pz.z + (ring + 0.5) * w), seg = max(6.0, floor(6.2831853 * rm * nx + 0.5));
    float a = atan(dv.y, dv.x) / 6.2831853 + 0.5, u = a * seg + 0.5 * mod(ring, 2.0), arc = 6.2831853 * pd / seg;
    f = vec2((fract(u) - 0.5) * arc, (fract(k) - 0.5) * w); hs = vec2(0.5 * arc, 0.5 * w); id = vec2(mod(floor(u), seg), ring + 61.0);
    // 바깥 ${PLAZA_FRAY}줄은 돌마다 듬성듬성 끝남(둥근 줄이 딱 원으로 끊기지 않고 곧은 줄과 맞물리게). 빠진 자리는 곧은 줄 돌을 깔고, 남은 둥근 돌과 맞닿은 변에 틈을 그림(잘라 맞춘 돌처럼)
    float outer = floor((pz.w - pz.z) / w + 0.5) - ring;
    ringed = gpRingKeep(ring, outer, a, id.x, pz, w, nx);
    if (ringed < 0.5) {
      float c0 = fract(k) * w, c1 = (1.0 - fract(k)) * w, c2 = fract(u) * arc, c3 = (1.0 - fract(u)) * arc;
      if (gpRingKeep(ring - 1.0, outer + 1.0, a, -1.0, pz, w, nx) > 0.5) cut = min(cut, c0);
      if (gpRingKeep(ring + 1.0, outer - 1.0, a, -1.0, pz, w, nx) > 0.5) cut = min(cut, c1);
      if (gpRingKeep(ring, outer, a, id.x - 1.0, pz, w, nx) > 0.5) cut = min(cut, c2);
      if (gpRingKeep(ring, outer, a, id.x + 1.0, pz, w, nx) > 0.5) cut = min(cut, c3);
    }
  }
  if (ringed < 0.5) {                                           // 그 밖: 엇갈린 줄
    vec2 q = vec2(p.x * nx, p.y * n); float row = floor(q.y); q.x += 0.5 * mod(row, 2.0);
    id = floor(q); f = (fract(q) - 0.5) / vec2(nx, n); hs = 0.5 / vec2(nx, n);
  }
  float fine = gpFade(fw * n);
  vec2 cid = floor(p * 1.5); float coarse = (gpH(cid + 5.3) - 0.5) * 0.12;   // 멀리서: 칸 크기 얼룩
  // 멀리서 색 = 가까이 돌+틈의 평균(gpStone을 8칸에 걸쳐 수치로 평균 낸 값 — 돌 색·틈을 바꾸면 다시 잴 것) — 다르면 줌아웃할 때 돌길이 한 띠로 어두워짐
  vec3 st = mix(vec3(0.50, 0.45, 0.42), gpStone(f, hs, id, fw), smoothstep(0.008 - fw * 0.9, 0.02 + fw * 1.26, cut));   // 잘라 맞춘 변의 틈(gpStone 틈과 같은 폭·색)
  return mix(vec3(${COBBLE_FAR.map(gpf).join(", ")}) * (1.0 + coarse), st, fine);
}
${EDGE && !EDGE.curve ? `
// 길 테두리 둥글게(EDGE_STYLE ${EDGE_STYLE}): 칸 (둘레 8칸 덮임 비트 m, groundLook.js edgeMask)에서 이 점에 가까운 칸 가운데 네 개(제 칸·옆·위아래·대각선)의
//  덮임(1/0)을 이어(양선형, 이음 폭 ${EDGE.blend}칸) 0.5 선을 테두리로: 곧은 변은 칸 선 그대로, 바깥 모서리는 둥글게 깎이고 안쪽 모서리는 둥글게 채워짐.
//  어느 칸에서 재도 같은 값(위치만의 함수)이라 칸 사이 이음매 없음. 돌려주는 값: x = 길 쪽(0~1), y = 테두리에서 길 안쪽으로 얼마나(연석 띠용)
float gpVN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gpH(i), gpH(i + vec2(1.0, 0.0)), f.x), mix(gpH(i + vec2(0.0, 1.0)), gpH(i + vec2(1.0, 1.0)), f.x), f.y); }
float gpBit(float m, float b) { return mod(floor(m / exp2(b) + 0.001), 2.0); }
vec2 gpEdge(vec2 p, vec2 fr, float self, float m, float fw) {
  vec2 sg = step(0.5, fr);                       // 이 점이 칸의 +x·+z 쪽 절반이면 1
  float h = gpBit(m, 1.0 - sg.x), v = gpBit(m, 3.0 - sg.y), d = gpBit(m, 7.0 - sg.x - 2.0 * sg.y);
  vec2 w = clamp((abs(fr - 0.5) - 0.5) / ${gpf(2 * EDGE.blend)} + 0.5, 0.0, 1.0);
  float f = mix(mix(self, h, w.x), mix(v, d, w.x), w.y);
  f += ${gpf(EDGE.saddle)} * 4.0 * w.x * w.y * (self * d * (1.0 - h) * (1.0 - v) + h * v * (1.0 - self) * (1.0 - d));   // 대각선으로만 맞닿은 두 길 칸(계단처럼 칠한 비스듬한 길)은 모서리에서 이어지게(그냥 두면 0.5에 딱 걸려 구슬 꿰듯 끊김)
  ${EDGE.wob ? `f += ${gpf(EDGE.wob)} * (gpVN(p * 2.3 + 7.7) - 0.5) + ${gpf(EDGE.wob2)} * (gpVN(p * 7.1 - 3.1) - 0.5);   // 구불구불(위치만의 함수)` : ""}
  float aa = fw * ${gpf(+(0.75 * (1 / (2 * EDGE.blend) + EDGE.wob * 2.3 + EDGE.wob2 * 7.1)).toFixed(3))} + ${gpf(EDGE.soft)};   // 화면 한 픽셀 폭(fwidth(f)는 칸 경계에서 이웃 칸 비트로 튀어 줄이 생겨서 안 씀)
  return vec2(smoothstep(0.5 - aa, 0.5 + aa, f), (f - 0.5) * ${gpf(2 * EDGE.blend)});
}` : ""}${EDGE && EDGE.curve ? `
// 길 테두리 곡선(EDGE_STYLE 3, JS 거울 = curveEdge): 칸 가운데 3×3 덮임을 2차 B-스플라인으로 이은 F의 0.5 선(거리로: (F − 0.5)/|∇F|) ∪ 심(외딴 칸) ∪ 대각선 다리.
//  어느 칸에서 재도 같은 값(가운데에서 1.5칸 밖 무게 0, 심·다리는 맞닿은 칸 밖으로 안 번짐)이라 칸 사이 이음매 없음. 돌려주는 값: x = 길 쪽(0~1), y = 테두리까지 거리(칸, + 길 쪽)
float gpVN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gpH(i), gpH(i + vec2(1.0, 0.0)), f.x), mix(gpH(i + vec2(0.0, 1.0)), gpH(i + vec2(1.0, 1.0)), f.x), f.y); }
float gpBit(float m, float b) { return mod(floor(m / exp2(b) + 0.001), 2.0); }
float gpSeg(vec2 u, vec2 a, vec2 b) { vec2 e = b - a; float t = clamp(dot(u - a, e) / dot(e, e), 0.0, 1.0); return length(u - a - t * e); }
float gpBr(vec2 u, vec2 s, float a, float h, float v, float d) {   // 2×2(제 칸 a, 옆 h, 위아래 v, 대각선 d)이 대각선으로만 맞닿았으면 다리까지 거리
  if (a * d * (1.0 - h) * (1.0 - v) > 0.5) return ${gpf(EDGE.bridge)} - gpSeg(u, vec2(0.0), s);
  if (h * v * (1.0 - a) * (1.0 - d) > 0.5) return ${gpf(EDGE.bridge)} - gpSeg(u, vec2(s.x, 0.0), vec2(0.0, s.y));
  return -1.0;
}
vec2 gpEdge(vec2 p, vec2 fr, float self, float m, float fw) {
  vec2 u = fr - 0.5;
  vec3 r0 = vec3(gpBit(m, 7.0), gpBit(m, 3.0), gpBit(m, 6.0)), r1 = vec3(gpBit(m, 1.0), self, gpBit(m, 0.0)), r2 = vec3(gpBit(m, 5.0), gpBit(m, 2.0), gpBit(m, 4.0));   // −z·가운데·+z 줄(각 줄 −x, 0, +x)
  vec3 wx = vec3(0.5 * (0.5 - u.x) * (0.5 - u.x), 0.75 - u.x * u.x, 0.5 * (0.5 + u.x) * (0.5 + u.x)), dx = vec3(u.x - 0.5, -2.0 * u.x, 0.5 + u.x);
  vec3 wz = vec3(0.5 * (0.5 - u.y) * (0.5 - u.y), 0.75 - u.y * u.y, 0.5 * (0.5 + u.y) * (0.5 + u.y)), dz = vec3(u.y - 0.5, -2.0 * u.y, 0.5 + u.y);
  vec3 col = wz.x * r0 + wz.y * r1 + wz.z * r2, colD = dz.x * r0 + dz.y * r1 + dz.z * r2;
  float d = (dot(wx, col) - 0.5) / max(length(vec2(dot(dx, col), dot(wx, colD))), ${gpf(EDGE.gmin)});
  float k = self > 0.5 && r1.x + r1.z + r0.y + r2.y < 1.5 ? ${gpf(EDGE.core)} - length(u) : -1.0;   // 심
  k = max(max(k, gpBr(u, vec2(1.0, 1.0), self, r1.z, r2.y, r2.z)), gpBr(u, vec2(-1.0, 1.0), self, r1.x, r2.y, r2.x));
  k = max(max(k, gpBr(u, vec2(1.0, -1.0), self, r1.z, r0.y, r0.z)), gpBr(u, vec2(-1.0, -1.0), self, r1.x, r0.y, r0.x));
  ${EDGE.wob ? `d += ${gpf(EDGE.wob)} * (gpVN(p * 2.3 + 7.7) - 0.5) + ${gpf(EDGE.wob2)} * (gpVN(p * 7.1 - 3.1) - 0.5);   // 아주 살짝 구불구불(위치만의 함수, 심·다리에는 안 줌: 제 칸 밖으로 번지지 않게)` : ""}
  float aa = fw * 0.75 + ${gpf(EDGE.soft)}, ak = min(aa, ${gpf(CORE_AA)});
  return vec2(max(smoothstep(-aa, aa, d), smoothstep(-ak, ak, k)), max(d, k));
}` : ""}
// 흙길: 잔 자갈(어두운 점)·밝은 모래알, 멀리서는 굵은 얼룩
float gpDirt(vec2 p, float fw) {
  float n = ${gpf(PATTERN.pebbles)}; vec2 q = p * n, id = floor(q), f = fract(q) - 0.5;
  float h = gpH(id + 1.9), aa = fw * n;
  vec2 c = vec2(gpH(id + 4.1), gpH(id + 8.3)) * 0.5 - 0.25;   // 자갈 자리(칸 안에서 조금씩)
  float peb = h > 0.62 ? 1.0 - smoothstep(0.16, 0.16 + aa * 1.2, length(f - c)) : 0.0;
  float grain = h < 0.2 ? 0.06 : 0.0;
  float fine = gpFade(aa);
  float coarse = (gpH(floor(p * 1.5) + 2.2) - 0.5) * 0.12;
  return 1.0 + fine * (grain - 0.24 * peb) + (1.0 - fine) * coarse;
}`;

// 분수 둘레 둥근 돌길: [가운데 x, z(격자), 안쪽 반지름, 바깥 반지름] × PLAZA_MAX. 모든 땅 재질(툰·클레이 복사본도)이 같은 값을 봄
export const PLAZA_RING = 1 / PATTERN.stones, PLAZA_RINGS = 15;                // 둥근 줄 폭(돌 줄과 같음) · 줄 수(바깥 반지름 = 안쪽 + 15줄 ≈ 6 m)
const PLAZA_U = { value: new Float32Array(PLAZA_MAX * 4) };
/** 분수 건물들 → 셰이더 자리(보는 곳 focus{x,z}(격자)에서 가까운 PLAZA_MAX개). three.js 없이 시험할 수 있게 숫자 배열만 다룸.
 *  buildings: [{x, z, w, d}] (차지 칸 왼위 + 크기). 안쪽 반지름은 분수 모델 반지름(차지 칸의 0.475배: 3칸 → 1.425 m, 2×2로 남은 예전 분수 2칸 → 0.95 m). 3×3이면 가운데 = 가운데 칸 한가운데 */
export function plazaSlots(buildings, focus = null, max = PLAZA_MAX) {
  const s = buildings.map(b => { const x = b.x + b.w / 2, z = b.z + b.d / 2, r0 = Math.min(b.w, b.d) * 0.475; return [x, z, r0, r0 + PLAZA_RING * PLAZA_RINGS, focus ? Math.hypot(x - focus.x, z - focus.z) : 0]; });
  if (focus) s.sort((a, b) => a[4] - b[4]);
  return s.slice(0, max).map(a => a.slice(0, 4));
}
/** 셰이더 값 바꾸기(바뀌었으면 true) */
export function setPlazas(slots) {
  const v = PLAZA_U.value, n = new Float32Array(v.length);
  slots.forEach((a, i) => n.set(a, i * 4));
  let same = true; for (let i = 0; i < v.length; i++) if (v[i] !== n[i]) { same = false; break; }
  if (!same) v.set(n); return !same;
}

/** 땅 재질에 길 무늬를 붙임(먼저 붙은 onBeforeCompile은 먼저 부르고 이어서) */
export function groundPattern(mat) {
  if (mat.userData.groundPattern) return mat; mat.userData.groundPattern = true;
  const prev = Object.prototype.hasOwnProperty.call(mat, "onBeforeCompile") ? mat.onBeforeCompile : null, prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uPlaza = PLAZA_U;
    sh.vertexShader = "attribute float aPath; attribute vec4 aEdge; attribute vec2 aCellUV; varying float vPath; varying vec4 vEdge; varying vec2 vCellUV; varying vec2 vPatP;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>\n vPath = aPath; vEdge = aEdge; vCellUV = aCellUV; vPatP = (modelMatrix * vec4(transformed, 1.0)).xz / ${gpf(CELL)} + vec2(${gpf(GRID_W / 2)}, ${gpf(GRID_H / 2)});`);
    const snowK = EDGE && sh.fragmentShader.includes("(1.0 - vSnowClear)");   // 눈 덜 쌓임(seasons.js)도 둥근 테두리를 따라가게: 깎인 모서리엔 잔디처럼 눈, 채운 모서리는 길처럼 쓸림
    if (snowK) sh.fragmentShader = sh.fragmentShader.replace("(1.0 - vSnowClear)", "(1.0 - gpSnowC)");
    sh.fragmentShader = "varying float vPath; varying vec4 vEdge; varying vec2 vCellUV; varying vec2 vPatP;\n" + GLSL + "\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      ${snowK ? "float gpSnowC = vSnowClear;" : ""}
      if (vPath > 0.5${EDGE ? " || vPath < -0.5" : ""}) {
        vec2 gpFw2 = fwidth(vPatP); float gpFw = max(max(gpFw2.x, gpFw2.y), 1e-5);
        float gpSelf = vPath > 0.5 ? 1.0 : 0.0, gpIn = gpSelf, gpCurb = 0.0, gpEy = 1.0;
        float gpK = gpSelf > 0.5 ? floor(vPath) - 1.0 : floor(-vPath + 0.5) - 1.0;                             // 종류(0 돌길·1 데크·2 흙길). 길 아닌 칸(음수)은 채울 때 그릴 종류
        float gpW = gpSelf > 0.5 ? clamp((fract(vPath) - 0.05) / 0.9, 0.0, 1.0) : 1.0;                          // 세기(groundChunks.js packPath)${EDGE ? `
        if (dot(vEdge, vec4(1.0)) > 0.002) {                                                                    // 테두리 칸: 둥글게(너머 색 vEdge.rgb와 바꿔 칠함)
          vec2 gpE = gpEdge(vPatP, clamp(vCellUV / 16.0, 0.0, 1.0), gpSelf, floor(vEdge.a * 255.0 + 0.5), gpFw); gpIn = gpE.x; gpEy = gpE.y;
          diffuseColor.rgb = gpSelf > 0.5 ? mix(vEdge.rgb, diffuseColor.rgb, gpIn) : mix(diffuseColor.rgb, vEdge.rgb, gpIn);
          ${snowK ? `gpSnowC = gpSelf > 0.5 ? vSnowClear * gpIn : mix(vSnowClear, gpK < 1.5 ? ${gpf(snowClear(GroundType.Cobble))} : ${gpf(snowClear(GroundType.Dirt))}, gpIn);` : ""}
          ${EDGE.curb ? `gpCurb = gpIn * (1.0 - smoothstep(${gpf(EDGE.curb)} - gpFw * 0.75, ${gpf(EDGE.curb)} + gpFw * 0.75, gpE.y));   // 연석: 테두리 안쪽 한 줄` : ""}
        }` : ""}
        if (gpIn > 0.001) {
          vec3 gpM = gpK < 0.5 ? gpCobble(vPatP, gpFw) : vec3(gpK < 1.5 ? gpDeck(vPatP, gpFw) : gpDirt(vPatP, gpFw));${EDGE && EDGE.curb ? `
          vec3 gpCurbC = gpK < 0.5 ? vec3(${COBBLE_FAR.map(v => gpf(+(v * 1.1).toFixed(3))).join(", ")}) : vec3(1.1);                            // 연석 돌: 길보다 조금 밝게, 틈 없이 매끈
          float gpJ = 1.0 - 0.22 * gpIn * (1.0 - smoothstep(0.0, gpFw * 1.5 + 0.012, abs(gpEy - ${gpf(EDGE?.curb || 0)})));   // 연석과 길 사이 가는 틈
          gpM = mix(gpM, gpCurbC, gpCurb) * gpJ;` : ""}
          diffuseColor.rgb *= mix(vec3(1.0), gpM, gpW * gpIn);
        }
      }`);
  };
  mat.customProgramCacheKey = () => (prevKey ? prevKey() : "") + "-pattern";
  mat.needsUpdate = true;
  return mat;
}
