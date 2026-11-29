// 게임 주스 파편 풀(three): 점 파편 Points 1개 + 땅 고리 InstancedMesh 1개 = 그리기 호출 +2(쉴 때는 숨겨서 0).
//  · 모두 미리 만든 버퍼(링 버퍼 JuSlots)에 씀 → 버스트마다 할당 0. 그림자 패스 0(castShadow 끔), 툰 바꾸기 제외(noToon), 깊이는 쓰지 않음
//  · 색은 수채 팔레트(JU_PAL) sRGB 값을 그대로(톤 매핑 없이) — 프리멀티플라이 알파 하나로 보통 혼합(먼지)과 더하기 혼합(반짝)을 같은 호출에 그림
//  · 아틀라스: 시작할 때 캔버스로 256×256(64 px 칸 4×4) 한 장. 수채 붓처럼 가장자리가 조금 진하고 알파에 잡음
//  · 화면 크기: 세상 크기(m)로 정하되 화면 6 px 이상 · 화질 상한(JU_TIER.px) 이하(× 렌더러 픽셀 배율)
import * as THREE from "three";
import { JuSlots, JU_PAL, juRgb } from "../ui/juiceRules.js";

export const JU_CELL = { dot: 0, puff: 1, star: 2, heart: 3, leaf: 4, chip: 5, shell: 6, drop: 7, glow: 8 };
const JU_RGB = Object.fromEntries(Object.entries(JU_PAL).map(([k, v]) => [k, juRgb(v)]));
export const juColor = name => JU_RGB[name] || JU_RGB.cream;

/** 수채 아틀라스(캔버스 한 장) */
export function juAtlas() {
  const N = 256, C = 64, cv = document.createElement("canvas"); cv.width = cv.height = N; const g = cv.getContext("2d");
  const cell = (i, draw) => { g.save(); g.translate((i % 4) * C + C / 2, Math.floor(i / 4) * C + C / 2); draw(); g.restore(); };
  const wash = (path, core = 0.82, rim = 1) => {                                   // 물감 번짐: 안은 옅고 가장자리가 조금 진함
    g.fillStyle = `rgba(255,255,255,${core})`; path(); g.fill();
    g.strokeStyle = `rgba(236,236,236,${rim})`; g.lineWidth = 2.2; path(); g.stroke();
  };
  const blob = (r, a = 1) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.55, `rgba(255,255,255,${a * 0.75})`); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); };
  cell(JU_CELL.dot, () => blob(22));
  cell(JU_CELL.puff, () => { for (const [x, y, r] of [[-8, 4, 15], [7, 5, 14], [0, -6, 16], [-2, 8, 12]]) { g.save(); g.translate(x, y); blob(r, 0.8); g.restore(); } });
  cell(JU_CELL.star, () => {
    const p = () => { g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.lineTo(Math.cos(a) * 27, Math.sin(a) * 27); g.quadraticCurveTo(Math.cos(a + Math.PI / 4) * 5, Math.sin(a + Math.PI / 4) * 5, Math.cos(a + Math.PI / 2) * 27, Math.sin(a + Math.PI / 2) * 27); } g.closePath(); };
    blob(14, 0.7); wash(p, 0.95, 1);
  });
  cell(JU_CELL.heart, () => wash(() => { g.beginPath(); g.moveTo(0, 18); g.bezierCurveTo(-26, 2, -16, -22, 0, -8); g.bezierCurveTo(16, -22, 26, 2, 0, 18); g.closePath(); }, 0.86));
  cell(JU_CELL.leaf, () => { wash(() => { g.beginPath(); g.moveTo(-22, 8); g.quadraticCurveTo(-4, -22, 22, -8); g.quadraticCurveTo(4, 20, -22, 8); g.closePath(); }, 0.85); g.strokeStyle = "rgba(225,225,225,.9)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-18, 6); g.lineTo(18, -6); g.stroke(); });
  cell(JU_CELL.chip, () => wash(() => { g.beginPath(); g.moveTo(-16, -9); g.lineTo(12, -14); g.lineTo(18, 7); g.lineTo(-6, 14); g.closePath(); }, 0.92));
  cell(JU_CELL.shell, () => wash(() => { g.beginPath(); g.moveTo(-18, 10); g.quadraticCurveTo(-10, -18, 16, -12); g.lineTo(6, -2); g.lineTo(12, 6); g.lineTo(-2, 4); g.closePath(); }, 0.96));
  cell(JU_CELL.drop, () => wash(() => { g.beginPath(); g.moveTo(0, -22); g.quadraticCurveTo(15, 2, 0, 15); g.quadraticCurveTo(-15, 2, 0, -22); g.closePath(); }, 0.8));
  cell(JU_CELL.glow, () => blob(28, 1));
  const img = g.getImageData(0, 0, N, N), d = img.data;                          // 종이결: 알파를 조금씩 흔듦
  for (let i = 3; i < d.length; i += 4) if (d[i]) d[i] = Math.max(0, Math.min(255, d[i] * (0.9 + Math.random() * 0.14)));
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

// 파편 모양(속도 m/s, 크기 m, 수명 s). calm(움직임 줄이기)이면 그 자리에서 옅어지기만
export const JU_BURSTS = {
  puff:  { cell: JU_CELL.puff,  cols: ["dust", "cream", "dust"], s: [0.32, 0.5], grow: 1.8, life: [0.5, 0.8], out: [0.5, 1.1], up: [0.25, 0.6], grav: -0.6, drag: 2.6, a: 0.42, add: 0, spin: 1 },
  chip:  { cell: JU_CELL.chip,  cols: ["dust", "cream", "dust"], s: [0.07, 0.12], grow: 0.8, life: [0.45, 0.65], out: [0.9, 1.9], up: [1.6, 2.6], grav: -9, drag: 0.4, a: 0.95, add: 0, spin: 9 },
  star:  { cell: JU_CELL.star,  cols: ["gold", "ochre", "cream", "coral"], s: [0.16, 0.26], grow: 0.25, life: [0.7, 0.95], out: [0.4, 1.1], up: [1.4, 2.8], grav: -2.5, drag: 1.1, a: 1, add: 0.4, spin: 3 },   // add 0.4: 반쯤만 더해 금빛이 하얗게 바래지 않게
  shell: { cell: JU_CELL.shell, cols: ["cream", "cream", "ochre"], s: [0.07, 0.11], grow: 0.9, life: [0.6, 0.85], out: [0.9, 1.7], up: [1.6, 2.6], grav: -9, drag: 0.5, a: 1, add: 0, spin: 10 },
  drop:  { cell: JU_CELL.drop,  cols: ["sky", "sky", "cream"], s: [0.06, 0.1], grow: 0.7, life: [0.45, 0.65], out: [0.5, 1.1], up: [1.8, 2.9], grav: -9, drag: 0.3, a: 0.85, add: 0, spin: 0 },
  heart: { cell: JU_CELL.heart, cols: ["rose", "rose", "rose", "cream"], s: [0.24, 0.32], grow: 1.15, life: [0.8, 1.0], out: [0.05, 0.2], up: [0.55, 0.85], grav: 0, drag: 1.4, a: 1, add: 0, spin: 0, upright: true, wob: 0.22 },   // 머리 위에서 좌우로 흔들리며(1.5 Hz) 떠오름
  cloud: { cell: JU_CELL.puff,  cols: ["cream", "cream", "dust", "cream"], s: [1.1, 1.6], grow: 1.45, life: [0.9, 1.3], out: [0.25, 0.7], up: [0.15, 0.5], grav: -0.3, drag: 2, a: 0.5, add: 0, spin: 0.6, big: true },   // 철거 먼지 구름: 건물이 서 있던 부피를 짙게 덮음(풀밭에서 보이게 크림 위주 · 보통 혼합 0.5 이하)
  saw:   { cell: JU_CELL.chip,  cols: ["ochre", "ochre", "cream"], s: [0.07, 0.11], grow: 0.8, life: [0.35, 0.5], out: [0.5, 1.1], up: [1.2, 2.0], grav: -9, drag: 0.5, a: 0.95, add: 0, spin: 10 },   // 망치질 톱밥
  spark: { cell: JU_CELL.glow,  cols: ["cream", "gold"], s: [0.07, 0.1], grow: 0.4, life: [0.18, 0.28], out: [0.6, 1.4], up: [1.0, 1.8], grav: -6, drag: 1, a: 1, add: 1, spin: 0 },   // 망치 작은 불꽃(더하기 혼합은 빛에만)
};
const juRand = (a, b) => a + Math.random() * (b - a);

const JU_PT_VS = `
attribute vec4 aCol; attribute vec4 aMisc;
uniform float uScale; uniform float uMinPx; uniform float uMaxPx; uniform float uFogNear; uniform float uFogFar;
varying vec4 vCol; varying vec2 vCell; varying float vRot; varying float vAdd;
void main() {
  float big = step(15.5, aMisc.y), cell = aMisc.y - 16.0 * big;                 // 칸 번호 + 16 = 큰 알(철거 먼지 구름: 화면 상한 3배)
  vCol = aCol; vRot = aMisc.z; vAdd = aMisc.w; vCell = vec2(mod(cell, 4.0), floor(cell / 4.0));
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  float s = aMisc.x * uScale / max(0.1, -mv.z);
  gl_PointSize = aMisc.x > 0.0 ? clamp(s, uMinPx, uMaxPx * (1.0 + 2.0 * big)) : 0.0;
  vCol.a *= 1.0 - smoothstep(uFogNear, uFogFar, -mv.z);
}`;
const JU_PT_FS = `
uniform sampler2D uMap; varying vec4 vCol; varying vec2 vCell; varying float vRot; varying float vAdd;
void main() {
  vec2 p = gl_PointCoord - 0.5; float c = cos(vRot), s = sin(vRot); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
  if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) discard;
  vec4 t = texture2D(uMap, vec2((vCell.x + p.x) * 0.25, 1.0 - (vCell.y + p.y) * 0.25));   // 캔버스 위쪽 = 텍스처 v 1(flipY)
  float a = t.a * vCol.a; if (a < 0.004) discard;
  gl_FragColor = vec4(vCol.rgb * t.rgb * a, a * (1.0 - vAdd));
}`;

/** 점 파편 풀(링 버퍼). spawn은 할당 없음 */
export class JuPoints {
  constructor(cap, tex) {
    this.cap = cap; this.slots = new JuSlots(cap); this.wx = 1; this.wz = 0;          // wx·wz: 하트가 좌우로 흔들릴 방향(화면 오른쪽, juice.update가 매 프레임)
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 4); this.misc = new Float32Array(cap * 4);
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aCol", new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aMisc", new THREE.BufferAttribute(this.misc, 4).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.mat = new THREE.ShaderMaterial({ vertexShader: JU_PT_VS, fragmentShader: JU_PT_FS, transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uMap: { value: tex }, uScale: { value: 600 }, uMinPx: { value: 6 }, uMaxPx: { value: 48 }, uFogNear: { value: 1e5 }, uFogFar: { value: 2e5 } } });
    const P = this.obj = new THREE.Points(geo, this.mat); P.frustumCulled = false; P.renderOrder = 6; P.visible = false; P.userData.noToon = true; P.matrixAutoUpdate = false; P.castShadow = false; P.name = "juicePoints";
    const f = n => new Float32Array(cap * n);
    this.vel = f(3); this.age = f(1); this.life = f(1); this.s0 = f(1); this.s1 = f(1); this.a0 = f(1); this.vrot = f(1); this.grav = f(1); this.drag = f(1); this.ymax = f(1); this.rgb = f(3); this.wob = f(1); this.wph = f(1);   // wob: 좌우 흔들림 세기(m/s, 하트)
  }
  /** 한 알: (위치, 속도, 수명, 크기 시작·끝, 불투명, 색 rgb 배열, 칸, 회전·회전 속도, 중력, 끌림, 더하기, 위 상한) */
  spawn(x, y, z, vx, vy, vz, life, s0, s1, a, rgb, cell, rot, vrot, grav, drag, add, ymax, wob = 0) {
    const i = this.slots.alloc(), i3 = i * 3, i4 = i * 4; this.wob[i] = wob; this.wph[i] = Math.random() * 6.283;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z; this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.age[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a; this.vrot[i] = vrot; this.grav[i] = grav; this.drag[i] = drag; this.ymax[i] = ymax;
    this.rgb[i3] = rgb[0]; this.rgb[i3 + 1] = rgb[1]; this.rgb[i3 + 2] = rgb[2];
    this.col[i4] = rgb[0]; this.col[i4 + 1] = rgb[1]; this.col[i4 + 2] = rgb[2]; this.col[i4 + 3] = 0;
    this.misc[i4] = s0; this.misc[i4 + 1] = cell; this.misc[i4 + 2] = rot; this.misc[i4 + 3] = add;
    this.obj.visible = true;
  }
  /** 모양(JU_BURSTS) n알을 (x, y, z) 둘레에. rad: 퍼지는 반지름(m), edge: { w, d, rot }면 네모 둘레에서, col: 색 이름 덮어쓰기, ymax: 위 상한(월드 y), k: 크기 배율, vol: 높이 0~vol(m) 사이에 흩어 냄(철거 먼지 구름) */
  burst(style, n, x, y, z, { rad = 0.2, edge = null, col = null, ymax = 1e5, k = 1, calm = false, speed = 1, vol = 0 } = JU_NOOPT) {
    const S = JU_BURSTS[style]; if (!S || !(n > 0)) return;
    for (let j = 0; j < n; j++) {
      let px = x, pz = z, dx, dz;
      if (edge) {                                                                   // 네모 둘레(건물 발자국)에서 바깥으로
        const per = 2 * (edge.w + edge.d), u = Math.random() * per, hw = edge.w / 2, hd = edge.d / 2;
        let lx, lz, nx, nz; if (u < edge.w) { lx = -hw + u; lz = hd; nx = 0; nz = 1; } else if (u < 2 * edge.w) { lx = -hw + u - edge.w; lz = -hd; nx = 0; nz = -1; } else if (u < 2 * edge.w + edge.d) { lx = hw; lz = -hd + u - 2 * edge.w; nx = 1; nz = 0; } else { lx = -hw; lz = -hd + u - 2 * edge.w - edge.d; nx = -1; nz = 0; }
        const c = Math.cos(edge.rot || 0), s = Math.sin(edge.rot || 0); px = x + lx * c + lz * s; pz = z - lx * s + lz * c; dx = nx * c + nz * s; dz = -nx * s + nz * c;
        dx += (Math.random() - 0.5) * 0.6; dz += (Math.random() - 0.5) * 0.6;
      } else { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * rad; dx = Math.cos(a); dz = Math.sin(a); px = x + dx * r; pz = z + dz * r; }
      const out = calm ? 0 : juRand(S.out[0], S.out[1]) * speed, up = calm ? 0 : juRand(S.up[0], S.up[1]) * speed, s0 = juRand(S.s[0], S.s[1]) * k;
      const rgb = juColor(col || S.cols[(Math.random() * S.cols.length) | 0]);
      this.spawn(px, y + (style === "cloud" ? 0.45 : style === "puff" ? 0.12 : 0.05) + (vol ? Math.random() * vol : 0), pz, dx * out, up, dz * out, juRand(S.life[0], S.life[1]) * (calm ? 0.8 : 1), s0, s0 * S.grow, S.a, rgb, S.cell + (S.big ? 16 : 0),
        S.upright ? (Math.random() - 0.5) * 0.5 : Math.random() * 6.283, calm ? 0 : (Math.random() - 0.5) * 2 * S.spin, calm ? 0 : S.grav, S.drag, S.add, ymax, calm ? 0 : S.wob || 0);
    }
  }
  update(dt) {
    const sl = this.slots; if (!sl.alive) { this.obj.visible = false; return false; }
    const live = sl.live, pos = this.pos, vel = this.vel, col = this.col, misc = this.misc;
    for (let i = 0; i < this.cap; i++) {
      if (!live[i]) continue;
      const i3 = i * 3, i4 = i * 4, a = (this.age[i] += dt), L = this.life[i];
      if (a >= L) { sl.free(i); misc[i4] = 0; col[i4 + 3] = 0; continue; }
      const f = a / L, dr = Math.exp(-this.drag[i] * dt);
      vel[i3] *= dr; vel[i3 + 2] *= dr; vel[i3 + 1] = vel[i3 + 1] * dr + this.grav[i] * dt;
      pos[i3] += vel[i3] * dt; pos[i3 + 2] += vel[i3 + 2] * dt; let y = pos[i3 + 1] + vel[i3 + 1] * dt;
      if (y > this.ymax[i]) { y = this.ymax[i]; if (vel[i3 + 1] > 0) vel[i3 + 1] = 0; }
      pos[i3 + 1] = y;
      if (this.wob[i]) { const sw = Math.sin(a * 9.4248 + this.wph[i]), w = sw * this.wob[i] * dt; pos[i3] += w * this.wx; pos[i3 + 2] += w * this.wz; misc[i4 + 2] = sw * 0.3; }   // 좌우 1.5 Hz로 흔들리며 몸도 살짝 기울임
      misc[i4] = this.s0[i] + (this.s1[i] - this.s0[i]) * f; misc[i4 + 2] += this.vrot[i] * dt;
      col[i4 + 3] = this.a0[i] * Math.min(1, a / 0.05) * (1 - f) * (1 - f * 0.4);   // 톡 나타났다가 옅어짐
    }
    const g = this.obj.geometry.attributes; g.position.needsUpdate = g.aCol.needsUpdate = g.aMisc.needsUpdate = true;
    return true;
  }
  clear() { this.slots.clear(); this.misc.fill(0); this.col.fill(0); this.obj.visible = false; }
  dispose() { this.obj.geometry.dispose(); this.mat.dispose(); }
}
const JU_NOOPT = {};

const JU_RING_VS = `
attribute vec4 aRing; attribute vec3 aRCol; varying vec4 vRing; varying vec3 vCol; varying vec2 vUv;
void main() { vRing = aRing; vCol = aRCol; vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
const JU_RING_FS = `
varying vec4 vRing; varying vec3 vCol; varying vec2 vUv;
void main() {
  float d = length(vUv), th = vRing.z, so = vRing.w;
  float a = smoothstep(1.0 - th - so, 1.0 - th, d) * (1.0 - smoothstep(1.0 - so, 1.0, d));
  float ang = atan(vUv.x, -vUv.y) / 6.2831853 + 0.5;
  a *= step(ang, vRing.y + 0.0005) * (0.86 + 0.14 * sin(ang * 43.0 + d * 9.0));   // 붓 자국처럼 조금 고르지 않게
  a *= vRing.x; if (a < 0.004) discard;
  gl_FragColor = vec4(vCol * a, a);
}`;
/** 땅 고리 풀: 퍼지는 고리(먼지·금빛) · 차오르는 고리(길게 누르기) · 고르기 고리. 고리마다 { x, y, z, r, a, arc, thick } */
export class JuRings {
  constructor(cap) {
    this.cap = cap; this.slots = new JuSlots(cap);
    const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.aRing = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aRCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aRing", this.aRing); geo.setAttribute("aRCol", this.aRCol);
    this.mat = new THREE.ShaderMaterial({ vertexShader: JU_RING_VS, fragmentShader: JU_RING_FS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const M = this.obj = new THREE.InstancedMesh(geo, this.mat, cap); M.frustumCulled = false; M.renderOrder = 4; M.visible = false; M.userData.noToon = true; M.castShadow = M.receiveShadow = false; M.name = "juiceRings";
    M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m = new THREE.Matrix4();
    this.st = Array.from({ length: cap }, () => ({ on: false, x: 0, y: 0, z: 0, r0: 0, r1: 0, t: 0, ms: 300, fade: 300, hold: 0, a: 0.7, thick: 0.2, arc: 1, rgb: null, man: false, r: 0, alpha: 0 }));
    for (let i = 0; i < cap; i++) this.write(i, 0, 0, 0, 0);
  }
  /** 퍼지는 고리 하나(저절로 끝남). 돌려줌: 칸 번호 */
  spawn(x, y, z, r0, r1, ms, fade, col, a, thick, hold = 0) {
    const i = this.slots.alloc(), s = this.st[i]; Object.assign(s, JU_RING_RESET); s.on = true; s.x = x; s.y = y; s.z = z; s.r0 = r0; s.r1 = r1; s.ms = ms; s.fade = fade; s.hold = hold; s.a = a; s.thick = thick; s.rgb = juColor(col);
    this.obj.visible = true; return i;
  }
  /** 손으로 움직이는 고리(차오르는 고리 등): 매 프레임 set으로 값만 바꿈, free로 끝냄 */
  hold(col) { const i = this.slots.alloc(), s = this.st[i]; Object.assign(s, JU_RING_RESET); s.on = true; s.man = true; s.rgb = juColor(col); this.obj.visible = true; return i; }
  set(i, x, y, z, r, alpha, arc = 1, thick = 0.2) { const s = this.st[i]; if (!s.on) return; s.x = x; s.y = y; s.z = z; s.r = r; s.alpha = alpha; s.arc = arc; s.thick = thick; }
  free(i) { const s = this.st[i]; if (!s?.on) return; s.on = false; this.slots.free(i); this.write(i, 0, 0, 0, 0); }
  write(i, x, y, z, r, alpha = 0, arc = 1, thick = 0.2, rgb = null) {
    this.m.makeScale(Math.max(1e-4, r), 1, Math.max(1e-4, r)).setPosition(x, y, z); this.obj.setMatrixAt(i, this.m);
    const a = this.aRing.array, c = this.aRCol.array; a[i * 4] = alpha; a[i * 4 + 1] = arc; a[i * 4 + 2] = Math.max(0.02, thick); a[i * 4 + 3] = 0.06;
    if (rgb) { c[i * 3] = rgb[0]; c[i * 3 + 1] = rgb[1]; c[i * 3 + 2] = rgb[2]; }
  }
  update(dt) {
    if (!this.slots.alive) { this.obj.visible = false; return false; }
    for (let i = 0; i < this.cap; i++) {
      const s = this.st[i]; if (!s.on) continue;
      if (s.man) { this.write(i, s.x, s.y, s.z, s.r, s.alpha, s.arc, s.thick, s.rgb); continue; }
      s.t += dt * 1000; const g = Math.min(1, s.t / s.ms), r = s.r0 + (s.r1 - s.r0) * (1 - (1 - g) ** 3), ft = Math.max(0, s.t - s.hold);
      const alpha = s.a * Math.max(0, 1 - ft / Math.max(1, s.fade)) * Math.min(1, s.t / 40);
      if (s.t >= s.hold + s.fade && s.t >= s.ms) { this.free(i); continue; }
      this.write(i, s.x, s.y, s.z, r, alpha, 1, s.thick, s.rgb);
    }
    this.obj.instanceMatrix.needsUpdate = true; this.aRing.needsUpdate = true; this.aRCol.needsUpdate = true;
    return true;
  }
  clear() { for (let i = 0; i < this.cap; i++) if (this.st[i].on) this.free(i); this.obj.visible = false; }
  dispose() { this.obj.geometry.dispose(); this.mat.dispose(); }
}
const JU_RING_RESET = { t: 0, man: false, r: 0, alpha: 0, arc: 1, hold: 0 };
