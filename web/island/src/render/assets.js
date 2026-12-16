// Tripo3D 에셋 자리(지시서 2장). 카탈로그 def.asset에 .glb/.gltf/.fbx 경로가 있으면 불러와
// 바닥 정중앙 피벗으로 옮기고 차지 칸 크기에 맞춘다. 경로가 없거나 불러오기에 실패하면 임시 도형을 쓴다.
import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { CELL } from "../config.js";
import { loadGLB, loadProgress } from "./characters.js";

const cache = new Map();

// 경로 후보: 적힌 그대로, 그리고 앞의 village 폴더 부분을 뗀 것(아티팩트처럼 한 폴더에 모아 올린 경우). .glb는 .glb.json(base64)도 받는다.
/** 소품 모델 단계(그래픽 설정): 경로의 {T}를 텍스처 해상도 4k(최고·높음, 원본 4096px) · 2k(보통) · 1k(낮음·성능 우선)로 바꿈.
 *  사용자 제공 소품은 면 수를 줄이지 않고 텍스처만 단계별로 둔다(나무만 면 수도 7,080 → 4,034). 바뀐 뒤 새로 만들어지는 모델부터 */
export const PROP_LOD = { level: 0, aniso: 1 };   // aniso: 비스듬히 보이는 면(지붕·바닥 쪽)의 텍스처 선명도(이방성 필터). main이 기기 한도 안에서 정함(보통 이상 4, 낮음 2, 성능 우선 1)
// ---- 🎨 마을 색으로 칠하기: Kenney 장식 20종과 시장·큰 집(Kenney 교외 집)을 섬의 Tripo 건물 색(크림 벽 · 꿀빛 나무 · 금빛 · 남색 줄무늬)에 맞춤.
//  모델 파일은 그대로 두고, 불러온 뒤 한 번만(load의 캐시) 색표 텍스처의 픽셀과 재질 색을 바꿈 → 같은 모델 복사본·묶어 그리기(instances.js)가 모두 같은 재질을 씀.
//  모양(밝고 어두운 정도)은 그대로, 색상·채도만 옮김. 검정(색표의 빈 칸)과 흰색은 그대로. 실패하면 원래 색 그대로(그림만 바뀌고 시뮬과 상관없음)
//  mode: deco(장식) · building(집: 회색 벽 → 크림, 짙은 회색 창틀 → 나무색, 초록은 지붕 색 바꾸기 render/roofTint.js가 맡게 그대로)
//  red: 빨강을 어디로 — coral(부드러운 산호색, 「빨간 노점」·버섯처럼 이름이 빨강인 것) · navy(남색, 텐트)
const VILLAGE_PAINT = {
  "assets/suburban/building-type-b.glb": { mode: "building" },   // 시장
  "assets/suburban/building-type-n.glb": { mode: "building" },   // 큰 집
  "assets/deco/tent.glb": { mode: "deco", red: "navy" },          // 텐트의 빨간 천(재질 colorRed)은 남색 — 집 차양과 같은 색
};
const VP_MAT = { wood: "#c48a52", woodDark: "#8b5b37", woodBark: "#9b6a42", woodInner: "#f2d6ad", stone: "#ddd2bf", stoneDark: "#aa9b8b", colorRed: { coral: "#e07a6e", navy: "#3a5a8c" } };
function vpPaintFor(url) {
  const k = url.replace(/\.json$/, ""), hit = Object.keys(VILLAGE_PAINT).find(p => k.endsWith(p));
  if (hit) return VILLAGE_PAINT[hit];
  return /(^|\/)assets\/deco\//.test(k) ? { mode: "deco" } : null;
}
function vpHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
  return [h, Math.min(1, s), l];
}
function vpRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
const vpClamp = (v, a, b) => Math.min(b, Math.max(a, v)), vpSmooth = (a, b, x) => { const t = vpClamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 색상(hue°)마다 옮길 색상 · 채도 배율. 사이는 곧게 이음(그러데이션 안에서 색이 갑자기 끊기지 않게)
//  빨강 → 산호 · 주황·갈색 → 꿀빛 나무 · 노랑 → 금빛 · 초록 → 부드러운 풀빛 · 파랑 → 남색 · 보라·분홍은 채도만
const VP_HUE = [[0, 4, 0.82], [14, 24, 0.74], [28, 28, 0.75], [42, 36, 0.8], [52, 42, 0.85], [66, 84, 0.66], [100, 100, 0.6], [165, 126, 0.6], [195, 214, 0.6], [225, 220, 0.6], [262, 262, 0.65], [340, 340, 0.65], [360, 364, 0.82]];
function vpHue(h) {
  for (let i = 1; i < VP_HUE.length; i++) { const [h1, t1, s1] = VP_HUE[i]; if (h <= h1) { const [h0, t0, s0] = VP_HUE[i - 1], k = (h - h0) / (h1 - h0); return [((t0 + (t1 - t0) * k) % 360 + 360) % 360, s0 + (s1 - s0) * k]; } }
  return [4, 0.82];
}
/** 픽셀 하나(0~255) → 마을 색 [r, g, b]. 회색 쪽과 색 쪽을 채도로 부드럽게 섞음 */
function vpPixel(r, g, b, mode = "deco") {
  const [h, s, l] = vpHsl(r, g, b);
  if (l < 0.05) return [r, g, b];                                                                // 검정(색표의 빈 칸)
  const house = mode === "building";
  const grey = house ? (l < 0.3 ? vpRgb(26, 0.34, l + 0.1) : l < 0.36 ? (() => { const a = vpRgb(26, 0.34, l + 0.1), c = vpRgb(40, 0.5, 0.62 + l * 0.38), k = vpSmooth(0.3, 0.36, l); return a.map((v, i) => v + (c[i] - v) * k); })() : vpRgb(40, 0.5, Math.min(0.94, 0.62 + l * 0.38)))   // 집: 짙은 회색 → 나무색 창틀 · 회색 벽 → 크림
    : vpRgb(34, 0.14, Math.min(0.92, l * 0.95 + 0.06));                                         // 장식: 차가운 회색 → 따뜻한 회색
  const [th, sm] = vpHue(h), blue = vpSmooth(185, 205, h) * (1 - vpSmooth(245, 262, h)), lf = 1 - 0.2 * blue * (1 - vpSmooth(0.6, 0.85, l));   // 파랑은 짙게(옅은 하늘색·유리는 거의 그대로)
  const red = 1 - vpSmooth(10, 20, h) + vpSmooth(345, 355, h), col = vpRgb(th, s * sm, Math.min(0.8, l * lf + 0.06 * red));
  let out = grey.map((v, i) => v + (col[i] - v) * vpSmooth(0.16, 0.38, s));
  const white = vpSmooth(0.86, 0.95, l) * (1 - vpSmooth(0.25, 0.4, s)); if (white) out = out.map((v, i) => v + ([r, g, b][i] - v) * white);   // 흰색은 그대로
  if (house) { const green = vpSmooth(70, 85, h) * (1 - vpSmooth(160, 175, h)) * vpSmooth(0.2, 0.35, s); if (green) out = out.map((v, i) => v + ([r, g, b][i] - v) * green); }   // 집의 초록(지붕·덤불)은 지붕 색 바꾸기가 맡음
  return out.map(v => Math.round(vpClamp(v, 0, 255)));
}
/** 색표 텍스처 → 마을 색으로 바꾼 새 텍스처(원본은 그대로 · 설정은 복사). 그릴 수 없으면 원본 */
function vpTexture(tex, mode) {
  const img = tex?.image, w = img?.width, h = img?.height;
  if (!w || !h || w * h > 1 << 20 || typeof document === "undefined") return tex;
  try {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, w, h), p = d.data, memo = new Map();
    for (let i = 0; i < p.length; i += 4) { const key = (p[i] << 16) | (p[i + 1] << 8) | p[i + 2]; let o = memo.get(key); if (!o) memo.set(key, o = vpPixel(p[i], p[i + 1], p[i + 2], mode)); p[i] = o[0]; p[i + 1] = o[1]; p[i + 2] = o[2]; }
    x.putImageData(d, 0, 0);
    const t = tex.clone(); t.image = c; t.needsUpdate = true; return t;
  } catch (e) { console.warn("마을 색 칠하기를 건너뜀(원래 색 그대로)", e); return tex; }
}
/** 불러온 모델(캐시 원본)의 재질을 마을 색으로: 이름 있는 재질 색(Kenney 자연 묶음) + 색표 텍스처(해적·마을·교외 묶음) */
function villagePaint(root, paint) {
  const done = new Map(), seen = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material || [])) {
      if (!m || seen.has(m)) continue; seen.add(m);
      const want = VP_MAT[m.name], hex = typeof want === "string" ? want : want?.[paint.red || "coral"];
      if (hex && m.color && !m.map) m.color.set(hex);
      if (m.map) { if (!done.has(m.map)) done.set(m.map, vpTexture(m.map, paint.mode)); m.map = done.get(m.map); }
    }
  });
}

function load(url) {
  url = url.replace("{T}", ["4k", "2k", "1k", "1k"][PROP_LOD.level] ?? "4k");
  url = url.replace("{T2}", ["2k", "2k", "1k", "1k"][PROP_LOD.level] ?? "2k");   // 원본 텍스처가 2048px라 4k 파일이 2k와 똑같은 모델(Tripo 방 가구): 최고에서도 2k를 받음 → 아티팩트에 4k 사본을 안 올려도 됨
  if (!cache.has(url)) {
    const fbx = /\.fbx$/i.test(url), tries = [url, url.replace(/^\.\.\/village\//, "")].filter((u, i, a) => a.indexOf(u) === i);
    cache.set(url, (async () => {
      let err;
      for (const [i, u] of tries.entries()) {
        try { const r = fbx ? await new FBXLoader().loadAsync(u) : (await loadGLB(u)).scene; loadProgress.failed -= i;
          const paint = vpPaintFor(url); if (paint) villagePaint(r, paint);             // 🎨 장식 20종·시장·큰 집: 마을 색으로(한 번만, 캐시 원본에)
          if (PROP_LOD.aniso > 1) r.traverse(o => { for (const m of [].concat(o.material || [])) if (m.map) m.map.anisotropy = PROP_LOD.aniso; });   // GPU에 올리기 전에 정함(올린 뒤 바꾸면 통째로 다시 올림)
          return r; } catch (e) { err = e; }   // 다른 경로로 받았으면 앞의 실패는 셈에서 뺌
      }
      throw err;
    })());
  }
  return cache.get(url);
}

/** 모델을 바닥 정중앙에 두고 가로·세로가 (w, d) m 안에 들어가게 맞춘 그룹. */
export function normalize(obj, w, d) {
  obj.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true;
    for (const m of [].concat(o.material)) if ("metalness" in m) m.metalness = 0; } });   // glTF 기본 metal=1은 환경맵 없이 검게 보임
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  obj.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
  const wrap = new THREE.Group(); wrap.add(obj);
  const s = Math.min(w / Math.max(size.x, 1e-6), d / Math.max(size.z, 1e-6)); wrap.scale.setScalar(s);
  return wrap;
}

/** 크기를 바꾸지 않은 모델 복사본(그림자 켬, 금속도 0). 계단·밭 틀·작물처럼 직접 맞출 때 */
export async function rawModel(url) {
  const o = (await load(url)).clone(true);
  o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; for (const mt of [].concat(m.material)) if ("metalness" in mt) mt.metalness = 0; } });
  return o;
}
/** def.asset이 있으면 그 모델, 없으면 makePlaceholder(). 항상 Promise<Object3D>. */
export async function modelFor(def, makePlaceholder, asset = def.asset) {
  if (!asset) return makePlaceholder();
  try {
    const src = await load(asset), fp = def.fit || def.footprint || { w: 1, d: 1 };   // fit: 칸보다 작게 보일 것(가로등 등)
    const quarter = Math.abs(Math.sin(def.modelYaw ?? 0)) > 0.5;                  // 모델을 ±90° 돌려 놓으면(views.js) 원본 x가 칸의 d, 원본 z가 칸의 w 쪽이 됨
    const obj = src.clone(true);
    obj.traverse(o => { if (o.isMesh && (o.material.name === "lanternGlow" || o.material.name === "lampBody")) o.material = o.material.clone(); });   // 등불·가로등 발광(glb의 발광 마스크)은 건물마다 따로 켜고 끄게 재질을 복사(텍스처는 같이 씀) — 세기는 daylight.js
    return normalize(obj, (quarter ? fp.d : fp.w) * CELL * 0.95, (quarter ? fp.w : fp.d) * CELL * 0.95);
  } catch (e) {
    console.warn(`에셋을 못 불러와 임시 도형을 씁니다: ${asset}`, e);
    return makePlaceholder();
  }
}
