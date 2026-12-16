// 가구 모양. 원점 = 가구가 차지하는 칸들의 가운데 바닥, 앞쪽 = +z.
// FURNITURE[id].asset(경로의 {T}·{T2}는 그래픽 단계, assets.js load)이 있으면: furnitureModel은 상자로 만든 임시 모양을 바로(동기) 돌려주고, 모델을 받으면 같은 Group 안의 임시 메시를 모델로 바꿈.
//  그래서 부르는 쪽(room.js)은 그대로 동기. peek.js는 상자 메시를 바로 복사해 합치므로 { asset: false }로 상자만 받음. 바뀐 뒤 할 일(툰 재질·고른 표시·미리보기 색)은 group.userData.ready(Promise<Group>)에 걸면 됨.
//  새 가구 모델은 catalog.js FURNITURE에 asset 한 줄(앞이 +z가 아니면 modelYaw도)만 붙이면 됨 — 크기는 footprint(칸 0.95배)·height(모델만 따로면 modelH) 안에 비율 그대로 맞춤.
//  asset은 그 id에만 씀: shape만 빌린 변형(driftChair 등)은 색이 달라 상자 그대로.
import * as THREE from "three";
import { FURNITURE } from "../data/catalog.js";
import { rawModel, PROP_LOD } from "./assets.js";

const fitCache = new Map();
/** 가구 모델 원본(크기·방향을 맞춘 것) 하나를 받아 둠: modelYaw로 돌린 뒤 가로 footprint.w·세로 footprint.d(×0.95)·높이 height 안에 비율 그대로, 바닥 정중앙 피벗 */
function fittedFurniture(f) {
  const key = `${f.id}|${PROP_LOD.level}`;
  if (!fitCache.has(key)) {
    const p = rawModel(f.asset).then(o => {
      const turn = new THREE.Group(); o.rotation.y = f.modelYaw ?? 0; turn.add(o); turn.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(turn), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      o.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
      const wrap = new THREE.Group(); wrap.add(turn);
      wrap.scale.setScalar(Math.min(f.footprint.w * 0.95 / Math.max(size.x, 1e-6), f.footprint.d * 0.95 / Math.max(size.z, 1e-6), (f.modelH || f.height || 1) / Math.max(size.y, 1e-6)));
      return wrap;
    });
    p.catch(() => {});                                                            // 못 받으면 상자 그대로. assets.js load가 실패한 Promise도 캐시하므로 다시 받지 않음
    fitCache.set(key, p);
  }
  return fitCache.get(key);
}
/** 임시 메시를 모델로 바꿈(상자 기하만 버림 — 재질은 같이 쓰는 캐시) */
function swapIn(g, model) {
  for (const c of g.children.slice()) { g.remove(c); c.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); }
  const m = model.clone(true); m.userData.furnitureAsset = true; g.add(m); g.userData.hasModel = true; return g;
}

const matCache = new Map();
const fmat = (c, emissive = 0) => { const k = `${c}|${emissive}`; if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, emissive: emissive ? c : 0x000000, emissiveIntensity: emissive })); return matCache.get(k); };
function fbox(g, w, h, d, x, y, z, c, e = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fmat(c, e)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
function fcyl(g, r1, r2, h, x, y, z, c, seg = 12, e = 0) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), fmat(c, e)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
const flegs = (g, w, d, h, c, r = 0.035) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) fcyl(g, r, r, h, sx * (w / 2 - 0.06), h / 2, sz * (d / 2 - 0.06), c, 8); };
const BOOK = [0xd9574b, 0x3d8fb5, 0xf2c14e, 0x5aa845, 0x8e6bbf, 0xf2a49a];

/** 모양을 빌린 특별 가구의 덧붙임(새 모델 없이 몇 개 메시만): 하늘 택배 가구 3 · 이웃 섬 특산 가구 3 · 무역선 수입 가구 3 */
function furnExtra(g, id) {
  const ball = (r, x, y, z, c, e = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), fmat(c, e)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  switch (id) {
    case "balloonLamp": ball(0.2, 0, 1.78, 0, 0xd9573e); fbox(g, 0.14, 0.1, 0.14, 0, 1.56, 0, 0x8a5a3a); break;                 // 등 위에 작은 열기구
    case "propChair": { fcyl(g, 0.03, 0.03, 0.12, 0, 1.02, -0.22, 0x555555, 8);
      for (const a of [0, Math.PI / 2]) { const b = fbox(g, 0.5, 0.03, 0.07, 0, 1.09, -0.22, 0xe8c25a); b.rotation.y = a; } break; }     // 등받이 위 프로펠러
    case "skyMapRug": for (const [x, z] of [[-0.45, -0.3], [0.35, 0.4], [0.5, -0.45]]) fbox(g, 0.18, 0.035, 0.18, x, 0.02, z, 0x3d6fa8); break;   // 지도 위 섬 점
    case "pinePot": { const c = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 8), fmat(0x2f7a4a)); c.position.y = 1.02; c.castShadow = true; g.add(c); break; }   // 뾰족 솔
    case "pebbleTable": for (let i = 0; i < 3; i++) { const p = ball(0.07 + i * 0.01, -0.22 + i * 0.22, 0.69, 0.12 * (i % 2 ? 1 : -1), [0x7d7d78, 0xb9b8ae, 0x5f6064][i]); p.scale.y = 0.55; } break;   // 상 위 몽돌
    case "anchorLamp": { fbox(g, 0.05, 0.4, 0.05, 0, 0.62, 0.05, 0xc9a24a); fbox(g, 0.26, 0.05, 0.05, 0, 0.44, 0.05, 0xc9a24a); fbox(g, 0.18, 0.05, 0.05, 0, 0.8, 0.05, 0xc9a24a); for (const sx of [-1, 1]) fbox(g, 0.05, 0.1, 0.05, sx * 0.13, 0.48, 0.05, 0xc9a24a); break; }   // 기둥 앞 금빛 닻
    case "captainChair": { const w = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 16), fmat(0xc9a24a)); w.position.set(0, 0.74, -0.18); g.add(w);
      for (let i = 0; i < 4; i++) { const sp = fbox(g, 0.4, 0.02, 0.02, 0, 0.74, -0.18, 0xc9a24a); sp.rotation.z = i * Math.PI / 4; } break; }   // 등받이에 타륜
    case "shipWheelRug": { const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 4, 24), fmat(0xc9a24a)); w.rotation.x = Math.PI / 2; w.position.y = 0.035; g.add(w);
      for (let i = 0; i < 4; i++) { const sp = fbox(g, 1.1, 0.03, 0.05, 0, 0.035, 0, 0xc9a24a); sp.rotation.y = i * Math.PI / 4; } break; }   // 깔개 위 타륜 무늬
    case "coralSofa": for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) fcyl(g, 0.03, 0.05, 0.26 - i * 0.08, sx * (0.82 - i * 0.06), 0.76 + i * 0.02, -0.3 + i * 0.07, 0xff6f61, 6); break;   // 팔걸이 산호 가지
  }
}
const warned = new Set();   // 못 받은 모델 경고는 경로마다 한 번(배치 미리보기는 마우스를 움직일 때마다 다시 만듦)
/** 가구 Group. opts.asset=false면 모델을 받지 않고 상자 모양만(들여다보기처럼 메시를 바로 복사해 쓰는 곳) */
export function furnitureModel(id, { asset = true } = {}) {
  const f = FURNITURE[id], g = new THREE.Group(), [c0, c1 = 0xffffff, c2 = c1] = f.colors, shape = f.shape || id;
  switch (shape) {
    case "bed":
      fbox(g, 0.9, 0.25, 1.9, 0, 0.13, 0, c0); fbox(g, 0.84, 0.16, 1.78, 0, 0.33, 0.03, c1); fbox(g, 0.56, 0.1, 0.28, 0, 0.46, -0.68, 0xffffff);
      fbox(g, 0.88, 0.07, 1.05, 0, 0.44, 0.38, c2); fbox(g, 0.92, 0.6, 0.08, 0, 0.42, -0.93, c0); break;
    case "chair":
      flegs(g, 0.48, 0.48, 0.42, c0); fbox(g, 0.5, 0.07, 0.5, 0, 0.45, 0, c0); fbox(g, 0.5, 0.48, 0.06, 0, 0.72, -0.22, c0); break;
    case "table":
      flegs(g, 0.8, 0.8, 0.58, c0, 0.045); fbox(g, 0.86, 0.07, 0.86, 0, 0.62, 0, c0);
      if (id === "coralTable") for (let i = 0; i < 3; i++) fcyl(g, 0.05, 0.08, 0.18, -0.2 + i * 0.2, 0.74, 0.1 * (i - 1), 0xff6f61, 8); break;
    case "sofa":
      fbox(g, 1.8, 0.32, 0.8, 0, 0.2, 0.02, c0); fbox(g, 1.8, 0.5, 0.2, 0, 0.55, -0.3, c0);
      for (const sx of [-1, 1]) fbox(g, 0.18, 0.3, 0.8, sx * 0.81, 0.48, 0.02, c0);
      for (const sx of [-1, 1]) fbox(g, 0.72, 0.1, 0.56, sx * 0.37, 0.41, 0.08, c1); break;
    case "bookshelf": {
      fbox(g, 1.8, 1.5, 0.05, 0, 0.75, -0.2, c0); for (const sx of [-1, 1]) fbox(g, 0.05, 1.5, 0.42, sx * 0.875, 0.75, 0, c0);
      for (let k = 0; k < 4; k++) fbox(g, 1.75, 0.04, 0.4, 0, 0.04 + k * 0.48, 0, c0);
      let n = 0; for (let k = 0; k < 3; k++) for (let x = -0.8; x < 0.78; x += 0.11) { const h = 0.26 + ((n * 37) % 11) / 60; fbox(g, 0.08, h, 0.26, x + 0.04, 0.06 + k * 0.48 + h / 2, 0.02, BOOK[n++ % BOOK.length]); }
      break; }
    case "wardrobe":
      fbox(g, 0.86, 1.7, 0.6, 0, 0.85, 0, c0); fbox(g, 0.01, 1.5, 0.01, 0, 0.88, 0.305, 0x8a7a64);
      for (const sx of [-1, 1]) fcyl(g, 0.025, 0.025, 0.03, sx * 0.06, 0.95, 0.31, 0x6b5a46, 8).rotation.x = Math.PI / 2; break;
    case "rug":
      fbox(g, 1.85, 0.02, 1.85, 0, 0.01, 0, c0); fbox(g, 1.4, 0.025, 1.4, 0, 0.013, 0, c1); fbox(g, 0.9, 0.03, 0.9, 0, 0.015, 0, c0); break;
    case "plant":
      fcyl(g, 0.17, 0.13, 0.3, 0, 0.15, 0, c0); fcyl(g, 0.02, 0.02, 0.25, 0, 0.42, 0, 0x6b8f3a, 6);
      { const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), fmat(c1)); leaf.position.y = 0.66; leaf.castShadow = true; g.add(leaf); } break;
    case "floorLamp":
      fcyl(g, 0.18, 0.2, 0.04, 0, 0.02, 0, c0); fcyl(g, 0.025, 0.025, 1.3, 0, 0.67, 0, c0, 8);
      fcyl(g, 0.14, 0.26, 0.28, 0, 1.38, 0, c1, 16, 0.6).userData.lampShade = true; break;
    case "oven":
      fbox(g, 0.86, 0.9, 0.7, 0, 0.45, 0, c0); fbox(g, 0.6, 0.35, 0.02, 0, 0.42, 0.355, 0x2b2f33);
      for (let i = 0; i < 3; i++) fcyl(g, 0.03, 0.03, 0.03, -0.2 + i * 0.2, 0.78, 0.36, 0x333333, 8).rotation.x = Math.PI / 2; break;
    default: fbox(g, 0.8, f.height, 0.8, 0, f.height / 2, 0, c0);
  }
  furnExtra(g, id);   // 🎈🕊️ 하늘 택배·이웃 섬 가구: 같은 모양에 작은 특징(#104)
  g.userData.furniture = id;
  if (f.asset && asset) g.userData.ready = fittedFurniture(f).then(m => swapIn(g, m), e => { if (!warned.has(f.asset)) { warned.add(f.asset); console.warn(`가구 모델을 못 불러와 상자 모양을 씁니다: ${f.asset}`, e); } return g; });
  return g;
}
