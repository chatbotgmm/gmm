// 🎆 ★5 「유명한 마을」이 된 날 밤 불꽃놀이(그림만: 월드 난수를 안 씀 · Math.random은 그림 흔들림에만).
//  · 켜지는 때: 별 5개이고, 밤이고, ★5가 된 마을 날이나 그다음 날(fireworksOn). 마을 하루(600초)라 오른 뒤 곧 오는 첫 밤에 열림
//  · 점 하나짜리 Points 묶음(불꽃 FW_BURSTS개 × FW_SPARKS알)을 다시 써서 가벼움 · 화질 낮음은 절반
import * as THREE from "three";
import { toWorldX, toWorldZ } from "../config.js";
import { fireworksOn } from "../world/fame.js";

export const FW_BURSTS = 6, FW_SPARKS = 56, FW_LIFE = 1.8, FW_EVERY = 1.1, FW_GRAV = 3.2;
/** 둥근 불티 무늬(가운데가 밝고 가장자리로 사라짐): 점이 네모로 보이지 않게 */
function fwDot() {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"); if (!x) return null;
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(255,255,255,0.8)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
export class Fireworks {
  constructor(scene, { lite = false } = {}) {
    this.scene = scene; this.n = (lite ? Math.ceil(FW_BURSTS / 2) : FW_BURSTS) * FW_SPARKS; this.t = 0; this.next = 0; this.slot = 0; this.onBurst = null; this.first = true;
    const geo = new THREE.BufferGeometry(); this.pos = new Float32Array(this.n * 3); this.col = new Float32Array(this.n * 3); this.vel = new Float32Array(this.n * 3); this.age = new Float32Array(this.n).fill(FW_LIFE);
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.PointsMaterial({ size: 0.7, map: fwDot(), vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }); this.mat.userData.noToon = true;
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 3; scene.add(this.points);
  }
  dispose() { this.scene.remove(this.points); this.points.geometry.dispose(); this.mat.map?.dispose(); this.mat.dispose(); }
  /** 한 번 터뜨림: (x, y, z) 둘레로 FW_SPARKS알. onBurst({ first: 이번 밤 첫 불꽃인지, pos: 부두 자리(월드 m) }) → false면 첫 불꽃을 아직 안 쓴 것으로 둠(소리가 아직 안 켜졌을 때 첫 종을 다음 불꽃에) */
  burst(x, y, z, pier = null) {
    const per = FW_SPARKS, base = (this.slot++ % Math.floor(this.n / per)) * per, c = new THREE.Color().setHSL(Math.random(), 1, 0.56);
    for (let i = 0; i < per; i++) {
      const k = base + i, u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), sp = 4.2 + Math.random() * 1.4;
      this.pos.set([x, y, z], k * 3); this.vel.set([Math.cos(a) * r * sp, u * sp + 1.2, Math.sin(a) * r * sp], k * 3); this.col.set([c.r, c.g, c.b], k * 3); this.age[k] = 0;
    }
    if (this.onBurst?.({ first: this.first, pos: pier || { x, z } }) !== false) this.first = false;
  }
  /** 매 프레임. at: 터뜨릴 곳 가운데(격자 좌표 { x, z, dx?, dz? }: 부두면 바다 쪽으로 조금 나가서) */
  update(dt, world, at) {
    const on = fireworksOn(world); this.t += dt; if (!on) this.first = true;      // 꺼지면 다음 밤의 첫 불꽃을 다시 셈
    if (on && at && (this.next -= dt) <= 0) { this.next = FW_EVERY * (0.7 + Math.random() * 0.6); const ox = (at.dx || 0) * 6, oz = (at.dz || 0) * 6;
      this.burst(toWorldX(at.x + ox + (Math.random() - 0.5) * 14), 7 + Math.random() * 4, toWorldZ(at.z + oz + (Math.random() - 0.5) * 14), { x: toWorldX(at.x), z: toWorldZ(at.z) }); }
    let alive = false;
    for (let k = 0; k < this.n; k++) {
      if (this.age[k] >= FW_LIFE) { this.pos[k * 3 + 1] = -999; continue; }
      alive = true; this.age[k] += dt; const f = 1 - this.age[k] / FW_LIFE;
      this.vel[k * 3 + 1] -= FW_GRAV * dt; for (let j = 0; j < 3; j++) { this.vel[k * 3 + j] *= 1 - dt * 0.9; this.pos[k * 3 + j] += this.vel[k * 3 + j] * dt; }
      if (f < 0.35) for (let j = 0; j < 3; j++) this.col[k * 3 + j] *= 1 - dt * 3;   // 끝에서 사그라듦
    }
    this.points.visible = alive;
    if (alive) { this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true; }
  }
}
