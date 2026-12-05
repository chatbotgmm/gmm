// 길 무늬(돌길 돌·틈, 나무 데크 널빤지·이음매, 흙길 자갈): 바닥 청크 재질에 셰이더로 그림.
// 꼭짓점 색으로는 칸당 4조각(멀리선 1조각)보다 잔 무늬를 못 그려서(예전 데크 줄무늬는 꼭짓점 위치에서 늘 0이라 아예 안 보였음) 픽셀마다 계산.
// 세기는 꼭짓점 속성 aPath(종류 + 비율을 수 하나로, groundChunks.js packPath)로 정해 길 칸에만, 칸 선에 맞춰(격자 좌표) 그림.
// 줌에 맞게: 무늬 한 조각이 화면에서 몇 픽셀인지(fwidth)로, 너무 작아지면(약 3픽셀 밑) 잔 무늬는 옅어지고 굵은 무늬(칸 단위)만 남음 → 멀리서도 반짝이거나 물결무늬가 생기지 않음.
// 계절 셰이더(seasons.js)보다 먼저(같은 color_fragment 자리 바로 뒤) 들어가서 눈·가을빛은 무늬 위에 덮임. 툰·클레이 복사본은 toon.js가 onBeforeCompile을 그대로 옮김.
import { CELL, GRID_W, GRID_H } from "../config.js";

const gpf = n => (Number.isInteger(n) ? n.toFixed(1) : String(n));
export const PATTERN = { deckRows: 4, stones: 3, stonesX: 2.5, pebbles: 7 };   // 칸당 널빤지 줄·돌 줄·한 줄의 돌 수·자갈 칸 수(시험용으로 내보냄)
export const PLAZA_MAX = 8;                                                     // 둥글게 까는 분수 수(보는 곳에서 가까운 것부터)
export const COBBLE_FAR = [1.18, 1.1, 1.02];                                    // 돌길을 멀리서 볼 때 곱하는 색 = 가까이 무늬(gpStone)의 평균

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
  vec3 top = tone * (1.28 + 0.14 * lit - 0.06 * shoulder);  // 바탕(꼭짓점 색 L*54)보다 밝게(시안의 밝은 베이지 돌 쪽으로). 꼭짓점 색(밝기 구분 시험)은 그대로
  return mix(vec3(0.50, 0.45, 0.42), top, stone);               // 틈: 따뜻한 짙은 회갈색
}
vec3 gpCobble(vec2 p, float fw) {
  float n = ${gpf(PATTERN.stones)}, nx = ${gpf(PATTERN.stonesX)};
  vec4 pz = vec4(0.0); float pd = 1e9;
  for (int i = 0; i < ${PLAZA_MAX}; i++) { vec4 q = uPlaza[i]; float d = length(p - q.xy); if (q.w > 0.0 && d < q.w && d < pd) { pd = d; pz = q; } }
  vec2 f, hs, id;
  if (pd < 1e8) {                                               // 분수 둘레: 둥근 줄
    vec2 dv = p - pz.xy; float w = 1.0 / n, k = (pd - pz.z) / w, ring = floor(k);
    float rm = max(0.3, pz.z + (ring + 0.5) * w), seg = max(6.0, floor(6.2831853 * rm * nx + 0.5));
    float u = (atan(dv.y, dv.x) / 6.2831853 + 0.5) * seg + 0.5 * mod(ring, 2.0);
    f = vec2((fract(u) - 0.5) * 6.2831853 * pd / seg, (fract(k) - 0.5) * w); hs = vec2(3.14159265 * pd / seg, 0.5 * w); id = vec2(mod(floor(u), seg), ring + 61.0);
  } else {                                                      // 그 밖: 엇갈린 줄
    vec2 q = vec2(p.x * nx, p.y * n); float row = floor(q.y); q.x += 0.5 * mod(row, 2.0);
    id = floor(q); f = (fract(q) - 0.5) / vec2(nx, n); hs = 0.5 / vec2(nx, n);
  }
  float fine = gpFade(fw * n);
  vec2 cid = floor(p * 1.5); float coarse = (gpH(cid + 5.3) - 0.5) * 0.12;   // 멀리서: 칸 크기 얼룩
  // 멀리서 색 = 가까이 돌+틈의 평균(gpStone을 8칸에 걸쳐 수치로 평균 낸 값 — 돌 색·틈을 바꾸면 다시 잴 것) — 다르면 줌아웃할 때 돌길이 한 띠로 어두워짐
  return mix(vec3(${COBBLE_FAR.map(gpf).join(", ")}) * (1.0 + coarse), gpStone(f, hs, id, fw), fine);
}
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
 *  buildings: [{x, z, w, d}] (차지 칸 왼위 + 크기). 안쪽 반지름은 분수 모델 반지름(차지 칸의 0.475배: 2칸 → 0.95 m) */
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
    sh.vertexShader = "attribute float aPath; varying float vPath; varying vec2 vPatP;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>\n vPath = aPath; vPatP = (modelMatrix * vec4(transformed, 1.0)).xz / ${gpf(CELL)} + vec2(${gpf(GRID_W / 2)}, ${gpf(GRID_H / 2)});`);
    sh.fragmentShader = "varying float vPath; varying vec2 vPatP;\n" + GLSL + "\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      if (vPath > 0.5) {
        vec2 gpFw2 = fwidth(vPatP); float gpFw = max(max(gpFw2.x, gpFw2.y), 1e-5);
        float gpK = floor(vPath) - 1.0, gpW = clamp((fract(vPath) - 0.05) / 0.9, 0.0, 1.0);                  // 종류(0 돌길·1 데크·2 흙길)와 세기(groundChunks.js packPath)
        vec3 gpM = gpK < 0.5 ? gpCobble(vPatP, gpFw) : vec3(gpK < 1.5 ? gpDeck(vPatP, gpFw) : gpDirt(vPatP, gpFw));
        diffuseColor.rgb *= mix(vec3(1.0), gpM, gpW);
      }`);
  };
  mat.customProgramCacheKey = () => (prevKey ? prevKey() : "") + "-pattern";
  mat.needsUpdate = true;
  return mat;
}
