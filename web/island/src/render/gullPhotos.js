// 📸 끼룩 사진 찍기: world/kiruk.js의 사진 쪽지(모습·자세·도구·배경 건물·땅·소품·때·날씨·씨앗)대로 작은 장면을 꾸며 찍음.
//  · 건물 사진(render/thumbs.js)과 같은 방법: 섬을 그리기 바로 전에 같은 캔버스 구석에 그려 2D 캔버스로 옮기고, 이어서 그리는 섬이 덮음(WebGL 컨텍스트를 더 만들지 않음)
//  · 갈매미는 섬과 같은 모델을 SkeletonUtils.clone(지오메트리·재질은 같이 씀)해 그 자세 한 프레임 → 찍고 바로 뗌. 건물은 views.js buildingModel(모습·계절마다 한 번 받아 둠)
//  · 같은 쪽지는 같은 그림(씨앗으로 소품 자리·자세 시각을 정함). 그림은 메모리에만 GP_CACHE장(저장 안 함 → 다시 열면 다시 찍음). 한 프레임에 한 장
import { toWorldX, toWorldZ } from "../config.js";
import { BUILDINGS } from "../data/catalog.js";
import { withFountainDay } from "./fountain.js";
import { Toon } from "./toon.js";
import { buildingModel } from "./views.js";
import { BASE_FORM } from "../world/evolve.js";
import * as THREE from "three";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const GP_CACHE = 90, GP_SUPER = 2, GP_WAIT_MS = 20_000;
const GP_SKY = { dawn: ["#f6c3b4", "#fde6cf"], day: ["#86c9ef", "#e2f4fb"], dusk: ["#f0906f", "#f8d3a0"], night: ["#141d45", "#3a4c86"] };
const GP_LIGHT = { dawn: { sun: 0xffdcc0, k: 2.1, sky: 0xffeef0, gnd: 0xc9b8a8, hemi: 1.15 }, day: { sun: 0xfff3dd, k: 2.5, sky: 0xffffff, gnd: 0xb9c79a, hemi: 1.25 },
  dusk: { sun: 0xffb486, k: 2.0, sky: 0xffd6c0, gnd: 0xa88f98, hemi: 1.1 }, night: { sun: 0xa9bcff, k: 1.25, sky: 0x9fb4ff, gnd: 0x3e4a74, hemi: 1.0 } };
const GP_GRASS = { spring: 0x9dcd7d, summer: 0x83c46a, autumn: 0xc8b46c, winter: 0xb8c4a2 };
const GP_GROUND = { sand: 0xf1dea4, water: 0x67c0de, dirt: 0xb07d4c, snow: 0xf1f5fa, floor: 0xd8b78e };
const GP_LEAF = { spring: 0x6fb35f, summer: 0x4f9a4a, autumn: 0xdb8b3a, winter: 0x5f8f6c };   // 섬을 못 쓸 때만 쓰는 대신 나무(겨울엔 늘푸른 색)
// 섬 장면에서 찍을 때 장면마다 [바라볼 높이(키 배율), 거리(키 배율), 내려다보는 각(도)]
const GP_REAL = { full: [0.55, 1.15, 14], wide: [0.7, 2.9, 22], face: [0.72, 0.42, 8], duo: [0.55, 1.25, 12], jump: [0.6, 1.25, -2], self: [0.72, 0.55, 12] };

/** 씨앗 → 0~1 난수(같은 씨앗은 같은 차례) */
function gpRand(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class GullPhotos {
  /** renderer: 섬 렌더러 · pool: 갈매미 모델(GullPool, get(모습) → 원본) */
  constructor(renderer, pool) { this.renderer = renderer; this.pool = pool; this.cache = new Map(); this.jobs = []; this.waits = new Map(); this.blds = new Map(); this.styleOf = null; }
  /** 이미 찍은 그림(data URL) 또는 null */
  peek(key) { const v = this.cache.get(key); if (v) { this.cache.delete(key); this.cache.set(key, v); } return v || null; }
  /** 찍어 달라고 맡김 → Promise<data URL | null>. size: 정사각 한 변(px) */
  request(key, ph, size = 360) {
    const hit = this.peek(key); if (hit) return Promise.resolve(hit);
    if (this.waits.has(key)) return this.waits.get(key);
    const p = new Promise(done => this.jobs.push({ key, ph, size, done, t0: performance.now() }));
    this.waits.set(key, p); if (this.jobs.length > 40) { const old = this.jobs.splice(0, this.jobs.length - 40); for (const j of old) { this.waits.delete(j.key); j.done(null); } }
    return p;
  }
  /** 섬(또는 방)을 그리기 바로 전에 매 프레임: 앞 사진의 건물 모델을 준비하고, 갈매미 모델까지 있으면 한 장 찍음 */
  pump() {
    const job = this.jobs[0]; if (!job) return;
    for (const j of this.jobs.slice(0, 2)) if (!j.prep) { j.prep = true; this.prepare(j); }
    const late = performance.now() - job.t0 > GP_WAIT_MS;
    if (!job.ready && !late) return;
    if (!this.pool?.get?.(job.ph.f) && !late && this.pool?.state !== "failed") return;   // 갈매미 모델을 아직 받는 중
    this.jobs.shift(); this.waits.delete(job.key);
    let url = null; try { url = this.shoot(job); } catch (e) { console.warn("끼룩 사진을 찍지 못했어요:", e); }
    if (url) { this.cache.set(job.key, url); while (this.cache.size > GP_CACHE) this.cache.delete(this.cache.keys().next().value); }
    job.done(url);
  }
  prepare(j) {
    const id = j.ph.b, def = id && BUILDINGS[id]; if (!def) { j.ready = true; return; }
    const k = `${id}|${j.ph.s}`;
    if (!this.blds.has(k)) {
      if (this.blds.size > 16) this.blds.delete(this.blds.keys().next().value);
      this.blds.set(k, buildingModel(def, { ramp: { h0: 0, h1: 0.6 }, season: j.ph.s }).then(m => { const g = new THREE.Group(); g.add(m); return g; }, () => null));   // 모델의 정문 돌림(modelYaw)은 그대로 두고 바깥 묶음만 옮김
    }
    this.blds.get(k).then(m => { j.bld = m; j.ready = true; });
  }
  stage() {
    if (this.scene) return;
    const s = this.scene = new THREE.Scene();
    this.bgCv = document.createElement("canvas"); this.bgCv.width = this.bgCv.height = 256;
    this.bgTex = new THREE.CanvasTexture(this.bgCv); this.bgTex.colorSpace = THREE.SRGBColorSpace; s.background = this.bgTex;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xb9c79a, 1.25); s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.4); this.sun.position.set(-3, 6, 5); s.add(this.sun);
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0x9dcd7d, roughness: 1 })); this.ground.rotation.x = -Math.PI / 2; this.ground.scale.setScalar(16); s.add(this.ground);
    this.holder = new THREE.Group(); s.add(this.holder);
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.05, 300);
    this.toon = new Toon(s, { snow: false });
    this.out = document.createElement("canvas");
    const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
    this.parts = {
      trunk: [new THREE.CylinderGeometry(0.07, 0.09, 0.5, 7), M(0x8a5a2b)], leaf: new THREE.ConeGeometry(0.42, 1.0, 8), leafMat: {},
      rock: [new THREE.DodecahedronGeometry(0.28, 0), M(0x9a9ca1)], sprout: [new THREE.ConeGeometry(0.05, 0.18, 5), M(0x5fb34f)], row: [new THREE.BoxGeometry(1.4, 0.05, 0.22), M(0x8c5d35)],
      stem: [new THREE.CylinderGeometry(0.012, 0.012, 0.22, 4), M(0x4f9a4a)], bloom: new THREE.SphereGeometry(0.055, 8, 6), bloomMat: [0xf28fb1, 0xf2c94c, 0xffffff, 0xb58ee8].map(M),
      fish: [new THREE.SphereGeometry(0.1, 10, 8).scale(1.9, 0.7, 0.8), M(0x7fb3d5)], tail: [new THREE.ConeGeometry(0.07, 0.12, 4), M(0x6a9fc4)],
      cup: [new THREE.CylinderGeometry(0.07, 0.055, 0.13, 12), M(0xf6efe2)], cocoa: [new THREE.CylinderGeometry(0.062, 0.062, 0.01, 12), M(0x7a4a2a)],
      plate: [new THREE.CylinderGeometry(0.17, 0.15, 0.03, 16), M(0xffffff)], food: [new THREE.SphereGeometry(0.08, 10, 8), M(0xe0892f)],
      shell: [new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(0xf7c6c0)], dock: [new THREE.BoxGeometry(1.6, 0.12, 1.2), M(0xa87648)],
      seat: [new THREE.BoxGeometry(0.9, 0.06, 0.3), M(0xa87648)], leg: [new THREE.BoxGeometry(0.06, 0.24, 0.26), M(0x6d4a2c)],
    };
  }
  mesh([g, m]) { const o = new THREE.Mesh(g, m); this.holder.add(o); return o; }
  /** 하늘 바탕: 때 색 + 날씨·밤·무지개·유성우·축제를 그림 */
  sky(ph, R) {
    const c = this.bgCv, g = c.getContext("2d"), W = c.width, H = c.height, [top, bot] = GP_SKY[ph.tod] || GP_SKY.day;
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (ph.w === "cloudy" || ph.w === "rain" || ph.w === "storm" || ph.w === "snow") { g.fillStyle = ph.w === "storm" ? "rgba(70,78,96,.5)" : ph.w === "rain" ? "rgba(110,120,138,.4)" : "rgba(220,226,234,.35)"; g.fillRect(0, 0, W, H); }
    if (ph.tod === "night") { g.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i < 40; i++) { const r = R() < 0.15 ? 1.6 : 0.9; g.beginPath(); g.arc(R() * W, R() * H * 0.6, r, 0, 7); g.fill(); } }
    if (ph.tod === "night" || ph.tod === "dusk") { g.fillStyle = ph.tod === "night" ? "#fff6d8" : "#fff2c8"; g.beginPath(); g.arc(W * (0.7 + R() * 0.15), H * 0.16, ph.tod === "night" ? 13 : 18, 0, 7); g.fill(); }
    else if (ph.w === "clear") { g.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 3; i++) { const x = R() * W, y = 20 + R() * H * 0.3; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 13, y + (k % 2) * 4, 12 + R() * 6, 0, 7); g.fill(); } } }
    if (ph.sky === "rainbow") { g.lineWidth = 7; ["#e74c3c", "#f39c12", "#f1c40f", "#2ecc71", "#3498db", "#8e44ad"].forEach((col, i) => { g.strokeStyle = col; g.globalAlpha = 0.55; g.beginPath(); g.arc(W * 0.5, H * 0.75, W * 0.62 - i * 7, Math.PI, 2 * Math.PI); g.stroke(); }); g.globalAlpha = 1; }
    if (ph.sky === "meteor") { g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const x = R() * W, y = R() * H * 0.45, l = 20 + R() * 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l, y + l * 0.6); g.stroke(); } }
    if (ph.w === "rain" || ph.w === "storm") { g.strokeStyle = "rgba(230,240,255,.55)"; g.lineWidth = 1.2; for (let i = 0; i < 60; i++) { const x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y + 12); g.stroke(); } }
    if (ph.w === "snow") { g.fillStyle = "rgba(255,255,255,.95)"; for (let i = 0; i < 70; i++) { g.beginPath(); g.arc(R() * W, R() * H, 1 + R() * 1.8, 0, 7); g.fill(); } }
    if (ph.fest) { g.strokeStyle = "rgba(120,80,40,.7)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 18); g.quadraticCurveTo(W / 2, 46, W, 18); g.stroke();
      const cols = ["#f28fb1", "#f2c94c", "#6fb7e9", "#8fd16a", "#b58ee8"]; for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12, x = t * W, y = 18 + 4 * 28 * t * (1 - t); g.fillStyle = cols[i % cols.length]; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.lineTo(x, y + 16); g.closePath(); g.fill(); } }
    this.bgTex.needsUpdate = true;
  }
  /** 갈매미 하나: 원본을 복제해 그 자세 한 프레임, 그 도구만 보임 */
  gull(form, pose, tool, R, wr = null) {
    const proto = this.pool?.get?.(form) || this.pool?.get?.(BASE_FORM); if (!proto?.root) return null;
    const root = SkeletonUtils.clone(proto.root), map = new Map();
    (function walk(a, b) { map.set(a, b); (a.children || []).forEach((c, i) => { const d = b.children?.[i]; if (d) walk(c, d); }); })(proto.root, root);
    for (const [k, t] of Object.entries(proto.inHand || {})) { const c = map.get(t); if (c) c.visible = k === tool; }
    for (const [k, t] of Object.entries(proto.wear || {})) { const c = map.get(t); if (c) c.visible = !!wr?.includes(k); }   // 쪽지에 적힌 입은 옷만
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0);
    const act = proto.acts?.[pose] || proto.acts?.Idle, clip = act?.getClip?.();
    let mixer = null; if (clip) { mixer = new THREE.AnimationMixer(root); mixer.clipAction(clip).play(); mixer.update(clip.duration * (0.2 + 0.55 * R())); }
    root.traverse(o => { if (o.isMesh || o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = false; } });
    root.userData.gpMixer = mixer; return root;
  }
  /** 소품 하나를 (x, z)에 */
  prop(k, x, z, ph, R) {
    const P = this.parts, g = new THREE.Group(); this.holder.add(g); g.position.set(x, 0, z); g.rotation.y = R() * Math.PI * 2;
    const put = (part, px, py, pz) => { const o = new THREE.Mesh(part[0], part[1]); o.position.set(px, py, pz); g.add(o); return o; };
    if (k === "tree") { put(P.trunk, 0, 0.25, 0); const lm = P.leafMat[ph.s] ||= new THREE.MeshStandardMaterial({ color: GP_LEAF[ph.s] || GP_LEAF.spring, roughness: 0.9 });
      const s = 0.8 + R() * 0.6; const l = put([P.leaf, lm], 0, 0.5 + 0.5 * s, 0); l.scale.setScalar(s); }
    else if (k === "rock") { const o = put(P.rock, 0, 0.12, 0); o.scale.set(1 + R() * 0.5, 0.7 + R() * 0.4, 1 + R() * 0.4); }
    else if (k === "sprout") { g.rotation.y = 0; for (let r = 0; r < 3; r++) { put(P.row, 0, 0.02, r * 0.4 - 0.4); for (let i = 0; i < 5; i++) put(P.sprout, i * 0.3 - 0.6, 0.12, r * 0.4 - 0.4); } }
    else if (k === "flower") { for (let i = 0; i < 7; i++) { const fx = (R() - 0.5) * 0.9, fz = (R() - 0.5) * 0.6; put(P.stem, fx, 0.11, fz); put([P.bloom, P.bloomMat[Math.floor(R() * 4)]], fx, 0.23, fz); } }
    else if (k === "fish") { put(P.fish, 0, 0.07, 0); const t = put(P.tail, -0.22, 0.07, 0); t.rotation.z = Math.PI / 2; }
    else if (k === "cup") { put(P.cup, 0, 0.065, 0); put(P.cocoa, 0, 0.125, 0); }
    else if (k === "food") { put(P.plate, 0, 0.015, 0); put(P.food, 0, 0.09, 0); put(P.food, 0.07, 0.07, 0.04).scale.setScalar(0.7); }
    else if (k === "shell") { for (let i = 0; i < 3; i++) put(P.shell, (R() - 0.5) * 0.4, 0, (R() - 0.5) * 0.3); }
    else if (k === "bench") { g.rotation.y = 0; put(P.seat, 0, 0.27, 0); put(P.leg, -0.38, 0.12, 0); put(P.leg, 0.38, 0.12, 0); }
    return g;
  }
  /** 섬에서 찍기: 그 자리에 갈매미 복제를 세우고(섬의 그 갈매미는 잠깐 숨김) 앞쪽에서 찍음. 건물·나무·땅·물·빛·날씨는 지금 섬 그대로 */
  shootReal(job) {
    this.stage(); const ph = job.ph, env = this.env, R = gpRand(ph.sd), r = this.renderer, cv = r.domElement, size = job.size, [ax, az, ay, hd] = ph.at;
    const cam = this.realCam ||= new THREE.PerspectiveCamera(40, 1, 0.05, 400), made = [], grp = new THREE.Group();
    const me = this.gull(ph.f, ph.p, ph.t, R, ph.wr); if (!me) return null; made.push(me); grp.add(me);
    let box = new THREE.Box3().setFromObject(me); const H = Math.max(0.3, box.max.y - box.min.y), Wd = Math.max(0.3, box.max.x - box.min.x);
    if (ph.sh === "jump") me.position.y = 0.32 * H;
    let pal = null;
    if (ph.sh === "duo" && ph.fr) { pal = this.gull(ph.fr, "Idle", null, R); if (pal) { made.push(pal); grp.add(pal); const gap = Wd * 0.85; me.position.x = gap; pal.position.x = -gap; me.rotation.y = -0.35; pal.rotation.y = 0.35; } }   // 갈매미 앞(+z)에서 봄: 오른쪽 = −x
    for (const [i, k] of (ph.x || []).filter(k => k === "fish" || k === "cup" || k === "food" || k === "shell").entries()) { const o = this.prop(k, (i % 2 ? 1 : -1) * (Wd * 0.7 + 0.12), 0.22, ph, R); grp.add(o); }   // 손 소품만(나무·밭·선착장은 섬에 있는 그대로)
    grp.position.set(toWorldX(ax), ay, toWorldZ(az)); grp.rotation.y = hd; grp.updateMatrixWorld(true);
    const S = GP_REAL[ph.sh] || GP_REAL.full, span = pal ? Math.max(H, Wd * 2.6) : H, fov = ph.sh === "self" ? 55 : ph.sh === "wide" ? 46 : 40, tanV = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const look = new THREE.Vector3(toWorldX(ax), ay + (me.position.y || 0) + span * S[0], toWorldZ(az)), dist = (span * S[1]) / tanV + 0.25, pitch = THREE.MathUtils.degToRad(S[2]);
    const yaw0 = (R() - 0.5) * 0.35, tries = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.2, -2.2, Math.PI];   // 사진기 자리: 갈매미 앞쪽부터, 건물·높은 땅에 막히면 옆으로 돌려 봄
    let yaw = hd + yaw0;
    for (const t of tries) { const a = hd + yaw0 + t; if (this.clearLine(look, a, dist, pitch)) { yaw = a; break; } }
    cam.fov = fov; cam.aspect = 1; cam.near = 0.05; cam.far = Math.max(120, dist * 40);
    cam.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    const hidden = env.hide?.([ph.ui, ph.fi].filter(Boolean)) || null;
    env.scene.add(grp); env.toon?.sweep?.(grp);
    const pr = r.getPixelRatio(), q = Math.max(0.25, Math.min(GP_SUPER, cv.width / size, cv.height / size)), pw = Math.floor(size * q);
    const vp = r.getViewport(new THREE.Vector4()), sc = r.getScissor(new THREE.Vector4()), stt = r.getScissorTest();
    r.setViewport(0, 0, pw / pr, pw / pr); r.setScissor(0, 0, pw / pr, pw / pr); r.setScissorTest(true);
    const o = this.out ||= document.createElement("canvas"); o.width = o.height = size;
    try {
      withFountainDay(pw, () => r.render(env.scene, cam));
      const g = o.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(cv, 0, cv.height - pw, pw, pw, 0, 0, size, size);
      const vg = g.createRadialGradient(size / 2, size / 2, size * 0.42, size / 2, size / 2, size * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(30,20,10,.22)"); g.fillStyle = vg; g.fillRect(0, 0, size, size);
    } finally {
      r.setViewport(vp); r.setScissor(sc); r.setScissorTest(stt); env.scene.remove(grp); hidden?.();
      for (const m of made) { m.userData.gpMixer?.stopAllAction?.(); m.userData.gpMixer?.uncacheRoot?.(m); m.traverse(n => { if (n.isSkinnedMesh) n.skeleton?.dispose?.(); }); }
    }
    return o.toDataURL("image/webp", 0.85);
  }
  /** 바라볼 곳에서 사진기 쪽으로 가는 길이 트였는지(건물·높은 땅·섬 밖에 안 막힘). env.open(칸 x, z, 높이)이 없으면 늘 트임 */
  clearLine(look, a, dist, pitch) {
    const open = this.env?.open; if (!open) return true;
    for (let d = 0.7; d <= dist; d += 0.5) {
      const h = d * Math.cos(pitch), wx = look.x + Math.sin(a) * h, wz = look.z + Math.cos(a) * h, wy = look.y + Math.sin(pitch) * d;
      if (!open(wx, wz, wy)) return false;
    }
    return true;
  }
  /** 사진 한 장 → data URL. 쪽지에 섬 자리(at)가 있고 섬 장면을 쓸 수 있으면 진짜 섬에서, 아니면 꾸민 작은 장면에서 */
  shoot(job) {
    if (job.ph.at && this.env?.scene && this.env.ok?.() !== false) return this.shootReal(job);
    this.stage(); const ph = job.ph, R = gpRand(ph.sd), r = this.renderer, cam = this.camera, cv = r.domElement, size = job.size;
    const st = this.styleOf?.(); if (st && st !== this.toon.style) this.toon.setStyle(st);   // 섬과 같은 그림체(툰·클레이·기본)
    this.holder.clear(); const made = [];
    // 빛·하늘·땅
    const L = GP_LIGHT[ph.tod] || GP_LIGHT.day, dim = ph.w === "storm" ? 0.6 : ph.w === "rain" ? 0.75 : ph.w === "cloudy" ? 0.85 : 1;
    this.sun.color.setHex(L.sun); this.sun.intensity = L.k * dim; this.hemi.color.setHex(L.sky); this.hemi.groundColor.setHex(L.gnd); this.hemi.intensity = L.hemi;
    this.sky(ph, R);
    this.ground.material.color.setHex(ph.g === "grass" ? GP_GRASS[ph.s] || GP_GRASS.spring : GP_GROUND[ph.g] ?? GP_GRASS.spring);
    const wet = ph.g === "water", dock = (ph.x || []).includes("dock");
    this.ground.position.y = wet ? -0.18 : -0.01;
    // 갈매미(+ 친구)
    const me = this.gull(ph.f, ph.p, ph.t, R, ph.wr); if (!me) return null;
    made.push(me); this.holder.add(me);
    let box = new THREE.Box3().setFromObject(me), H = Math.max(0.3, box.max.y - box.min.y), Wd = Math.max(0.3, box.max.x - box.min.x);
    me.position.y = (dock ? 0.06 : 0) + (ph.p === "Swim" ? -0.42 * H : 0) + (ph.sh === "jump" ? 0.32 * H : 0);   // 선착장 위 · 헤엄은 물에 잠김 · 점프는 공중
    me.rotation.y = (R() - 0.5) * 0.7;
    let pal = null;
    if (ph.sh === "duo" && ph.fr) { pal = this.gull(ph.fr, "Idle", null, R); if (pal) { made.push(pal); this.holder.add(pal); const pb = new THREE.Box3().setFromObject(pal), pw = Math.max(0.3, pb.max.x - pb.min.x);
      const gap = (Wd + pw) * 0.42; me.position.x = -gap; pal.position.x = gap; me.rotation.y = 0.45; pal.rotation.y = -0.45; pal.position.y = dock ? 0.06 : 0; H = Math.max(H, pb.max.y - pb.min.y); } }
    if (dock) { const d = this.mesh(this.parts.dock); d.position.set(0, 0, 0.1); d.scale.set(pal ? 1.6 : 1, 1, 1); }
    // 소품
    const xs = (ph.x || []).filter(k => k !== "dock");
    xs.forEach((k, i) => {
      if (k === "fish" || k === "cup" || k === "food" || k === "shell") this.prop(k, (i % 2 ? -1 : 1) * (Wd * 0.75 + 0.15), 0.25 + R() * 0.2, ph, R);
      else if (k === "bench") this.prop(k, 0, -0.32, ph, R);
      else if (k === "sprout") this.prop(k, 0.2, -1.1, ph, R);
      else this.prop(k, (i % 2 ? -1 : 1) * (0.9 + R() * 1.4), -0.8 - R() * 1.6, ph, R);
    });
    if (!wet && ph.g !== "floor" && !ph.b) for (let i = 0; i < 3; i++) this.prop(R() < 0.7 ? "tree" : "rock", (R() - 0.5) * 9, -3.5 - R() * 4, ph, R);   // 뒤쪽 멀리 나무 몇 그루
    // 배경 건물(뒤쪽, 정문이 카메라 쪽)
    if (job.bld) { const b = job.bld; b.position.set(0, 0, 0); b.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(b), d = Math.max(0.6, bb.max.z - bb.min.z);
      b.position.set((R() - 0.5) * 0.8 - (bb.min.x + bb.max.x) / 2, 0, -1.3 - d / 2 - (bb.min.z + bb.max.z) / 2); this.holder.add(b); }
    this.holder.updateMatrixWorld(true); this.toon.sweep(this.holder);
    // 카메라: 장면마다 거리·높이
    const fov = ph.sh === "self" ? 50 : 35; cam.fov = fov; cam.aspect = 1; const tanV = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const span = pal ? Math.max(H, Wd * 2.2) : H, base = Math.max(0, me.position.y);
    const SH = { full: [0.5, 0.62, 12], wide: [0.8, 1.7, 16], face: [0.74, 0.3, 7], duo: [0.5, 0.7, 10], jump: [0.55, 0.75, -4], self: [0.7, 0.42, 14] }[ph.sh] || [0.5, 0.62, 12];
    const look = new THREE.Vector3(0, base + span * SH[0] * (ph.sh === "wide" ? 0.9 : 1), 0), dist = (span * SH[1]) / tanV + (ph.sh === "face" ? 0.35 : 0.2);
    const yaw = (R() - 0.5) * 0.6 + (ph.sh === "self" ? 0 : 0.12), pitch = THREE.MathUtils.degToRad(SH[2]);
    if (ph.sh === "wide") look.y = Math.max(look.y, H * 0.8);
    cam.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    if (cam.position.y < 0.12) cam.position.y = 0.12;
    cam.lookAt(look); cam.near = 0.05; cam.far = 200; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    // 게임 캔버스 왼쪽 아래에 그렸다가 옮겨 담음
    const pr = r.getPixelRatio(), q = Math.max(0.25, Math.min(GP_SUPER, cv.width / size, cv.height / size)), pw = Math.floor(size * q);
    const vp = r.getViewport(new THREE.Vector4()), sc = r.getScissor(new THREE.Vector4()), stt = r.getScissorTest(), ex = r.toneMappingExposure;
    r.setViewport(0, 0, pw / pr, pw / pr); r.setScissor(0, 0, pw / pr, pw / pr); r.setScissorTest(true); r.toneMappingExposure = ph.tod === "night" ? 1.05 : 1.12;
    const o = this.out; o.width = o.height = size;
    try {
      withFountainDay(pw, () => r.render(this.scene, cam));
      const g = o.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(cv, 0, cv.height - pw, pw, pw, 0, 0, size, size);
      const vg = g.createRadialGradient(size / 2, size / 2, size * 0.42, size / 2, size / 2, size * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(30,20,10,.22)"); g.fillStyle = vg; g.fillRect(0, 0, size, size);   // 사진 같은 가장자리 그늘
    } finally {
      r.setViewport(vp); r.setScissor(sc); r.setScissorTest(stt); r.toneMappingExposure = ex; this.holder.clear();
      for (const m of made) { m.userData.gpMixer?.stopAllAction?.(); m.userData.gpMixer?.uncacheRoot?.(m); m.traverse(n => { if (n.isSkinnedMesh) n.skeleton?.dispose?.(); }); }
    }
    return o.toDataURL("image/webp", 0.85);
  }
}

