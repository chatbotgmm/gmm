// ⭐ 별이 오르면 부두가 바뀜(그림만: 월드 격자를 차지하지 않음 · 월드는 그림을 모름 → world.fame · world.harbor()를 읽음).
//  · 늘: 부두에 매인 손님 배(별 0~1 쪽배 → 별 2 돛단배 → 별 3부터 굴뚝 달린 여객선, render/boats.js guestBoatModel). 뱃머리만큼 바다 쪽으로 물려 댐(berthOff).
//    들어오는 배 연출 중엔 숨김(그 배가 닿아 매인 배가 됨)
//  · ★1 섬 이름 간판과 깃발(부두 들머리) · ★2 계류 말뚝과 등불 줄(판자 양옆) · ★3 밤에 부두 등불이 환히 · ★4 환영 아치 · ★5 첫 갈매미 동상(이름 새김)
//  · 별이 막 오르면(grow) 그 별의 것이 하나씩 솟아남(약 3초). 불러온 섬은 연출 없이 다 서 있음
//  · 자리: 부두 지형지물이면 들머리(마을 쪽 첫 판자의 한 칸 뒤 땅), 지은 선착장·바닷가면 손님이 서는 칸. 부두를 옮기면 다시 놓음
import * as THREE from "three";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { toWorldX, toWorldZ, WATER_Y } from "../config.js";
import { guestBoatModel, berthOff } from "./boats.js";
import { ISLAND_DEFAULT, starDress } from "../world/fame.js";
import { pierShape } from "../world/guests.js";
import { UI_FONT_FAMILY } from "../ui/fontStack.js";

export const PD_GROW_SECS = 0.8, PD_GROW_GAP = 0.55;   // 솟아나는 시간 · 다음 것까지 사이(초)
const PD_STONE = 0xb9b2a4, PD_WOOD = 0x7a5236, PD_RED = 0xd2553f, PD_CREAM = 0xf3e6c8;

/** 땅 위 빈 칸 찾기(want에서 가까운 차례): 물이 아니고 건물이 없는 칸 · 없으면 want */
function pdLand(world, want, R = 4, avoid = []) {
  const g = world.grid; let best = null, bd = Infinity;
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const x = want[0] + dx, z = want[1] + dz; if (!g.inBounds(x, z) || g.isWater(x, z) || g.get(x, z)?.occupiedId || avoid.some(a => a[0] === x && a[1] === z)) continue;
    const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = [x, z]; }
  }
  return best || want;
}
/** 글자 판(캔버스 무늬): 간판·동상 이름 */
function pdTextTex(text, { w = 256, h = 96, bg = "#8a5a36", fg = "#fff6e2", font = 44 } = {}) {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const x = cv.getContext("2d"); if (!x) return null;
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = "rgba(0,0,0,.25)"; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
  x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; let f = font; x.font = `700 ${f}px ${UI_FONT_FAMILY}`;
  while (x.measureText(text).width > w - 24 && f > 16) { f -= 2; x.font = `700 ${f}px ${UI_FONT_FAMILY}`; }
  x.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const pdMat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const pdBox = (w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; m.receiveShadow = true; return m; };
const pdCyl = (r, h, mat, seg = 8) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); m.castShadow = true; return m; };

/** ★1 섬 이름 간판(기둥 둘 + 판 + 작은 깃발) */
export function signModel(name) {
  const g = new THREE.Group(), wood = pdMat(PD_WOOD);
  for (const x of [-0.55, 0.55]) { const p = pdCyl(0.05, 1.3, wood); p.position.set(x, 0.65, 0); g.add(p); }
  const tex = pdTextTex(name), face = tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }) : pdMat(0x8a5a36);
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 0.06), [pdMat(0x6d4529), pdMat(0x6d4529), pdMat(0x6d4529), pdMat(0x6d4529), face, face]); board.position.set(0, 1.08, 0); board.castShadow = true; g.add(board);
  const pole = pdCyl(0.025, 0.7, wood, 6); pole.position.set(0.55, 1.65, 0); g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), pdMat(PD_RED, { side: THREE.DoubleSide })); flag.position.set(0.77, 1.85, 0); flag.name = "pdFlag"; g.add(flag);
  return g;
}
/** ★2 계류 말뚝 하나 */
export function bollardModel() { const g = new THREE.Group(), m = pdMat(0x5b4636); const p = pdCyl(0.07, 0.42, m, 8); p.position.y = 0.21; g.add(p); const cap = pdCyl(0.09, 0.05, m, 8); cap.position.y = 0.44; g.add(cap); return g; }
/** ★2 등불 기둥(등불 재질은 함께 씀 → 밤이면 한꺼번에 밝아짐) */
export function lanternModel(glow) { const g = new THREE.Group(); const p = pdCyl(0.03, 1.0, pdMat(PD_WOOD), 6); p.position.y = 0.5; g.add(p); const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glow); l.position.y = 1.05; g.add(l); return g; }
/** ★4 환영 아치(기둥 둘 + 둥근 지붕 + 천 띠) */
export function archModel(span = 2.0) {
  const g = new THREE.Group(), red = pdMat(PD_RED), cream = pdMat(PD_CREAM);
  const H = 1.9;
  for (const x of [-span / 2, span / 2]) { const p = pdCyl(0.09, H, red, 10); p.position.set(x, H / 2, 0); g.add(p); }
  const top = new THREE.Mesh(new THREE.TorusGeometry(span / 2, 0.08, 8, 24, Math.PI), red); top.position.y = H; top.castShadow = true; g.add(top);
  const band = pdBox(span * 0.8, 0.28, 0.05, cream); band.position.y = H - 0.22; g.add(band);
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 3), pdMat([0xf2c94c, 0x6fb7e9, 0x8fd16a, 0xf28fb1, 0xb58ee8][i])); f.rotation.x = Math.PI; f.position.set((i - 2) * span * 0.18, H - 0.48, 0.04); g.add(f); }
  return g;
}
/** ★5 첫 갈매미 동상: 돌 받침(이름 판) + 갈매미 모습(돌빛). proto: 그 모습의 갈매미 모델(없으면 둥근 돌 갈매미) */
export function statueModel(name, proto = null) {
  const g = new THREE.Group(), stone = pdMat(PD_STONE, { roughness: 0.95 });
  const base = pdBox(0.95, 0.55, 0.95, stone); base.position.y = 0.275; g.add(base);
  const top = pdBox(1.1, 0.1, 1.1, stone); top.position.y = 0.6; g.add(top);
  const tex = pdTextTex(name, { w: 256, h: 80, bg: "#9d9688", fg: "#3b3832", font: 40 });
  if (tex) { const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); plate.position.set(0, 0.3, 0.48); g.add(plate); }
  let fig = null;
  if (proto?.root) { try {                                                        // 그 모습 갈매미를 복제 → 서 있는 자세 한 번 → 돌 재질(손 도구는 숨김)
    fig = SkeletonUtils.clone(proto.root); const idle = proto.acts?.Idle?.getClip?.();
    if (idle) { const mx = new THREE.AnimationMixer(fig); mx.clipAction(idle).play(); mx.update(0.05); }
    fig.traverse(o => { if (/^prop/i.test(o.name || "")) o.visible = false; if (o.isMesh || o.isSkinnedMesh) { o.material = stone; o.castShadow = true; o.frustumCulled = false; } });
    fig.scale.multiplyScalar(1.25); } catch { fig = null; } }
  if (!fig) { fig = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), stone); b.scale.set(1, 0.85, 1.2); b.position.y = 0.32; fig.add(b);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), stone); hd.position.set(0, 0.68, 0.22); fig.add(hd); const bk = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), stone); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.66, 0.46); fig.add(bk); }
  fig.position.y = 0.65; g.add(fig);
  return g;
}

export class PierDress {
  /** pool: 갈매미 모델 캐시(get(모습) → 원본) · 동상에 씀 */
  constructor(scene, world, pool = null) {
    this.scene = scene; this.world = world; this.pool = pool; this.root = new THREE.Group(); this.root.name = "pierDress"; scene.add(this.root);
    this.key = null; this.parts = []; this.growing = []; this.boat = null; this.clock = 0; this.t = 0;
    this.glow = new THREE.MeshStandardMaterial({ color: 0x3a2a12, emissive: 0xffc062, emissiveIntensity: 0.25, roughness: 0.6 }); this.glow.userData.noToon = true;
  }
  dispose() { this.clear(); this.scene.remove(this.root); this.glow.dispose(); }
  clear() {                                                                       // 동상은 갈매미 모델과 지오메트리를 같이 씀 → 재질만 버림 · 등불 재질(glow)은 계속 씀
    for (const p of this.parts) { this.root.remove(p.obj); p.obj.traverse(o => { if (!p.shared) o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) if (m !== this.glow) { m.map?.dispose?.(); m.dispose?.(); } }); }
    this.parts = []; this.growing = []; this.boat = null; this.flag = null; }
  /** 별이 막 올랐음: 그 별의 것이 하나씩 솟아남 */
  grow(n) { (this.pendingGrow ||= new Set()).add(n); this.key = null; }   // 한 번에 별 둘이 오르면(★4·★5 같은 판정) 둘 다 솟아남
  add(obj, star, x, z, y, yaw = 0) { obj.position.set(toWorldX(x + 0.5), y, toWorldZ(z + 0.5)); obj.rotation.y = yaw; this.root.add(obj); const p = { obj, star }; this.parts.push(p); return p; }
  /** 지금 별·부두 자리·섬 이름에 맞게 다시 놓음 */
  build() {
    const w = this.world, f = w.fame, sh = pierShape(w); this.clear(); if (!f || !sh) return;
    const s = f.stars || 0, d = starDress(s), H = (x, z) => w.standHeight(x + 0.5, z + 0.5), yawIn = Math.atan2(-sh.dir[0], -sh.dir[1]);   // 간판·아치는 마을 쪽을 봄
    const [gx, gz] = sh.gate, [px, pz] = sh.perp;
    // 매인 배(늘): 배 대는 물 칸, 뱃머리는 뭍 쪽
    { const b = guestBoatModel(d.boat), off = berthOff(b); const p = this.add(b, d.boat, sh.berth[0] + sh.dir[0] * off, sh.berth[1] + sh.dir[1] * off, WATER_Y, yawIn); this.boat = p.obj; p.boat = true; }   // 뱃머리가 뭍을 덮지 않게 물려 댐
    if (d.sign) { const sp = pdLand(w, [gx + px * 2, gz + pz * 2], 2, [sh.gate]); this.flag = this.add(signModel(f.islandName || ISLAND_DEFAULT), 1, sp[0], sp[1], H(sp[0], sp[1]), yawIn).obj.getObjectByName("pdFlag"); }
    if (d.lanterns) {
      sh.cells.forEach(([x, z], i) => { if (i % 2) return; for (const side of [-1, 1]) { const o = i % 4 ? bollardModel() : lanternModel(this.glow); const p = this.add(o, 2, x, z, H(x, z), 0); p.obj.position.x += toWorldX(side * 0.46 * px) - toWorldX(0); p.obj.position.z += toWorldZ(side * 0.46 * pz) - toWorldZ(0); } });
    }
    if (d.arch) this.add(archModel(), 4, gx, gz, H(gx, gz), yawIn);
    if (d.statue && f.statue) { const sp = pdLand(w, [gx - sh.dir[0] * 2 - px * 2, gz - sh.dir[1] * 2 - pz * 2], 3, [sh.gate]); this.add(statueModel(f.statue.name, this.pool?.get?.(f.statue.form) || null), 5, sp[0], sp[1], H(sp[0], sp[1]), yawIn).shared = true; }   // 갈매미 모델과 지오메트리를 같이 씀 → 버리지 않음
    const g = this.pendingGrow; this.pendingGrow = null;
    if (g) { let k = 0; for (const p of this.parts) if (g.has(p.star)) { p.obj.scale.setScalar(0.001); this.growing.push({ obj: p.obj, t: -k++ * PD_GROW_GAP }); } }
  }
  /** 매 프레임. hideBoat: 들어오는 배 연출 중(매인 배를 숨김) */
  update(dt, { hideBoat = false } = {}) {
    const w = this.world, f = w.fame; if (!f) return;
    this.t += dt;
    if ((this.clock -= dt) <= 0 || this.key === null) {                               // 0.5초마다 자리·별·이름이 바뀌었나 봄(부두 자리는 격자가 그대로면 기억한 답)
      this.clock = 0.5; const sh = pierShape(w), st = f.statue && starDress(f.stars || 0).statue ? `${f.statue.name}:${this.pool?.get?.(f.statue.form) ? 1 : 0}` : "";   // 동상: 그 모습 모델이 늦게 오면(불러온 섬의 첫 프레임) 받은 뒤 다시 놓음
      const k = sh ? `${sh.key}|${f.stars}|${f.islandName}|${st}` : "none";
      if (k !== this.key) { this.key = k; this.build(); }
    }
    for (let i = this.growing.length - 1; i >= 0; i--) { const gr = this.growing[i]; gr.t += dt; const a = Math.max(0, Math.min(1, gr.t / PD_GROW_SECS)), e = a < 1 ? 1 - Math.pow(1 - a, 3) * (1 - a * 0.6) : 1;
      gr.obj.scale.setScalar(Math.max(0.001, e * (1 + Math.sin(a * Math.PI) * 0.12))); if (a >= 1) { gr.obj.scale.setScalar(1); this.growing.splice(i, 1); } }
    if (this.boat) { this.boat.visible = !hideBoat; this.boat.position.y = WATER_Y + Math.sin(this.t * 1.6) * 0.03; }
    const night = !!w.isNight, want = night ? (starDress(f.stars || 0).glow ? 1.6 : 0.7) : 0.15;   // ★3: 밤에 부두 불빛이 환히
    if (Math.abs(this.glow.emissiveIntensity - want) > 0.01) this.glow.emissiveIntensity += (want - this.glow.emissiveIntensity) * Math.min(1, dt * 2);
    if (this.flag) this.flag.rotation.y = Math.sin(this.t * 2.3) * 0.35;
  }
}
