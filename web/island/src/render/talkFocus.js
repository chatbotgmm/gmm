// 💬 이야기 카메라(개편 R11): 갈매미 앞으로 다가가 얼굴과 옷이 보이게, 끝나면 처음 시점(카메라 자리·보는 점) 그대로 돌아감.
//  섬(main.js)·집 방(room.js)·들여다보기(peek.js)가 같이 씀. 새로 그리는 것 없음(카메라만 옮김 → 그리기 호출 같음).
//  · 갈매미는 화면 위쪽에(setViewOffset으로 그림을 TALK_SHIFT만큼 올림) — 아래 대사 상자에 안 가리게
//  · 거리는 갈매미 키가 화면 높이의 25~40%가 되게(talkSpot.js talkDistFor, 폰 세로·PC 가로)
//  · 가림 막기: 갈매미 눈과 몸 가운데에서 카메라까지 광선을 쏴 벽·판매대·가구·건물·땅에 막히면 옆으로 돌기 · 위에서 보기 · 더 가까이 차례로 맑은 자리를 찾음.
//    맑은 자리가 없으면 막는 것만 이야기하는 동안 흐리게(재질을 잠깐 바꿈) 하고 끝나면 되돌림. occ = { roots() 살펴볼 묶음들, skip(o) 빼는 것, camOk(c) 카메라가 있어도 되는 자리(방 벽 속 아님) }
//  · 끝나면(end) 부드럽게 되돌아가고, 다 돌아가면 onDone(방·들여다보기는 그때 다시 화면 맞추기)
import * as THREE from "three";
import { talkDistFor, findTalkSpot, talkCam } from "./talkSpot.js";

export const TALK_SHIFT = 0.17;     // 화면 높이 비율만큼 그림을 위로
export const TALK_FADE = 0.22;      // 맑은 자리가 없을 때 막는 것의 불투명도
/** 갈매미 키(h) → 카메라 거리(m), 화각 45° 가로 화면 기준(실제 거리는 start가 화각·화면 비로 다시 잼) */
export const talkDist = h => talkDistFor(h, 45, 1.6);

const talkBox = new THREE.Box3();
/** 모델의 실제 키(m, 보이는 모습 그대로 — 자이언트처럼 큰 모습도 머리까지 화면에). 못 재면 fallback */
export function modelH(root, fallback = 0.9) { if (!root) return fallback; talkBox.setFromObject(root, true); const h = talkBox.max.y - talkBox.min.y; return Number.isFinite(h) && h > 0.2 && h < 6 ? h : fallback; }

const tfShown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const tfSolid = m => !!m && m.visible !== false && !(m.transparent && m.opacity < 0.5);
const tfUnder = (o, root) => { for (let p = o.parent; p; p = p.parent) if (p === root) return true; return false; };
const tfBox = new THREE.Box3(), tfSph = new THREE.Sphere(), tfA = new THREE.Vector3(), tfB = new THREE.Vector3(), tfDir = new THREE.Vector3();

export class TalkFocus {
  /** camera: 움직일 카메라 · target: 보는 점(OrbitControls.target — 같은 Vector3를 고침) · occ: 가림 살피기(없으면 안 살핌) */
  constructor(camera, target, occ = null) {
    this.cam = camera; this.target = target; this.occ = occ; this.mode = null; this.shift = 0;
    this.gt = new THREE.Vector3(); this.gp = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, 1); this.h = 0.8;
    this.yaw = 0; this.yaw0 = 0; this.dist = 2; this.elev = 0; this.spotAt = new THREE.Vector3(); this.spot = null; this.faded = new Map(); this.ray = new THREE.Raycaster(); this.list = [];
  }
  /** 이야기 중이거나 돌아가는 중 */
  get active() { return this.mode != null; }
  /** pos = 갈매미 발 자리(월드), h = 키, dir = 갈매미에서 카메라 쪽(가로) · snap = 바로(멀리 있는 갈매미에게 전화) · still = 몸을 못 돌림(앉음) · self = 이 갈매미 모델(가림에서 뺌).
   *  돌려주는 값: 고른 방향 this.dir(서 있는 갈매미가 카메라 쪽을 보게 부르는 쪽이 씀) */
  start(pos, h, dir, { snap = false, still = false, self = null, lie = null, cover = null } = {}) {
    if (this.mode == null) this.save = { p: this.cam.position.clone(), t: this.target.clone() };   // 돌아가는 중에 다시 시작해도 처음 시점을 지킴
    this.restore(); this.mode = "on"; this.pos.copy(pos); this.h = h || 0.8; this.still = still; this.self = self;
    // 이불 덮고 누움: 몸 뿌리 대신 베개 위 머리를 봄(몸은 이불 속이라 얼굴만 살핌 — 검토 화면 병원 침대). lie = 머리 위 말풍선 자리
    this.faceOnly = !!lie; if (lie) { this.h = Math.max(0.22, Math.min(0.9, (h || 0.5) * 0.9)); this.pos.set(lie.x, lie.y - 0.12 - 0.8 * this.h, lie.z); this.lieAt = lie.clone(); }
    this.cover = cover ? cover.filter(Boolean) : null;   // 이야기하는 동안 늘 흐리게 할 것(누운 갈매미의 이불 — 얼굴까지 덮음)
    let dx = dir?.x ?? 0, dz = dir?.z ?? 1; if (dx * dx + dz * dz < 1e-6) { dx = 0; dz = 1; }
    this.yaw0 = Math.atan2(dx, dz); this.choose();
    if (snap) { this.goal(); this.target.copy(this.gt); this.cam.position.copy(this.gp); this.shift = TALK_SHIFT; }
    return this.dir;
  }
  /** 거리와 자리를 정함(가림 살피기). 갈매미가 조금 움직이면 다시 */
  choose() {
    this.dist = talkDistFor(this.h, this.cam.fov, this.cam.aspect || 1);
    this.restore(); this.spotAt.copy(this.pos);
    const clear = this.occ ? this.gather() : null;
    const s = this.spot = findTalkSpot({ pos: this.pos, h: this.h, yaw0: this.yaw0, dist: this.dist, still: !!this.still, clear, e0: this.faceOnly ? 4 : 0 });   // 누운 얼굴은 위를 보므로 위에서
    this.yaw = s.yaw; this.dist = s.d; this.elev = s.e; this.dir.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    if (s.ok === "none" && clear) this.fade(s.cam);
    for (const o of this.cover || []) this.fadeObj(o);
    this.list = [];
  }
  /** 갈매미 둘레의 막을 수 있는 것들을 모아 광선 검사 함수를 돌려줌 */
  gather() {
    const R = this.dist + 1.5, list = this.list = [], skip = this.occ.skip, self = this.self;
    for (const root of this.occ.roots?.() || []) root?.traverse?.(o => {
      if (!o.isMesh || o.isSprite || !o.geometry) return;
      if (self && (o === self || tfUnder(o, self))) return; if (skip?.(o)) return; if (!tfShown(o)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material]; if (!mats.some(tfSolid)) return;
      if (o.isInstancedMesh || o.isSkinnedMesh) { if (o.isInstancedMesh && !o.count) return; o.computeBoundingSphere(); tfSph.copy(o.boundingSphere).applyMatrix4(o.matrixWorld); }   // 뼈로 움직이는 갈매미는 지금 자세로 다시 잼(광선 검사도 이 구를 씀)
      else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); tfSph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); }
      if (tfSph.center.distanceTo(this.pos) - tfSph.radius > R) return;
      list.push(o);
    });
    const camOk = this.occ.camOk;
    return (c, t) => {
      if (camOk && !camOk(c)) return { head: false, chest: false };
      if (this.faceOnly) { const L = this.lieAt, head = !this.hits(tfA.set(L.x, L.y - 0.16, L.z), c).length; return { head, chest: head }; }   // 누움: 베개 위 얼굴 윗면 한 점(몸은 이불 속)
      let sx = c.z - this.pos.z, sz = -(c.x - this.pos.x); const sl = Math.hypot(sx, sz) || 1; sx *= 0.3 * this.h / sl; sz *= 0.3 * this.h / sl;   // 카메라에서 본 옆(날개 쪽)
      const free = ([s, y]) => !this.hits(tfB.set(this.pos.x + sx * s, this.pos.y + this.h * y, this.pos.z + sz * s), c).length;
      // 얼굴은 한 점이 아니라 눈 높이 가운데와 양 볼까지(가는 식탁 다리·모서리가 얼굴 한쪽을 가리는 자리를 뺌 — 검토 화면 집 방)
      const head = !this.hits(this.headAt(t, tfA), c).length && [[0.55, 0.74], [-0.55, 0.74], [0, 0.62]].every(free); if (!head || this.faceOnly) return { head, chest: head };
      const body = [[0, 0.35], [0, 0.5], [1, 0.45], [-1, 0.45], [0.5, 0.22], [-0.5, 0.22]];   // 몸 가운데 · 목 · 양 날개 · 아랫배 양쪽
      return { head, chest: body.every(free) };
    };
  }
  headAt(t, out) { return this.faceOnly && this.lieAt ? out.set(this.lieAt.x, this.lieAt.y - 0.16, this.lieAt.z) : out.set(t.x, this.pos.y + this.h * 0.78, t.z); }   // 눈 높이(머리가 큰 갈매미)
  chestAt(out) { return out.copy(this.pos).setY(this.pos.y + this.h * 0.35); }   // 몸 가운데(판매대·식탁 위로 몸도 보이게)
  /** from에서 카메라 자리 c까지 막는 것들 */
  hits(from, c) {
    tfDir.set(c.x - from.x, c.y - from.y, c.z - from.z); const len = tfDir.length(); if (len < 1e-4 || !this.list.length) return [];
    this.ray.set(from, tfDir.multiplyScalar(1 / len)); this.ray.near = 0.05; this.ray.far = len + 0.1;
    return this.ray.intersectObjects(this.list, false).filter(x => tfSolid(Array.isArray(x.object.material) ? x.object.material[x.face?.materialIndex ?? 0] : x.object.material));
  }
  /** 맑은 자리가 없을 때: 머리·가슴에서 카메라까지 막는 것을 이야기하는 동안 흐리게 */
  fade(c) {
    const seen = new Set();
    for (const from of [this.headAt(this.pos, new THREE.Vector3()), this.chestAt(new THREE.Vector3())]) for (const x of this.hits(from, c)) seen.add(x.object);
    for (const o of seen) this.fadeObj(o);
  }
  /** 이 물체(와 그 안의 그물들)를 이야기하는 동안 흐리게 */
  fadeObj(root) {
    root?.traverse?.(o => {
      if (!o.isMesh || this.faded.has(o) || !o.material) return; const orig = o.material;
      const one = m => { const f = m.clone(); f.transparent = true; f.opacity = Math.min(m.opacity ?? 1, TALK_FADE); f.depthWrite = false; f.userData = { ...m.userData, noToon: true, talkFade: true };
        if (Object.prototype.hasOwnProperty.call(m, "onBeforeCompile")) { f.onBeforeCompile = m.onBeforeCompile; f.customProgramCacheKey = m.customProgramCacheKey; } return f; };
      o.material = Array.isArray(orig) ? orig.map(one) : one(orig); this.faded.set(o, orig);
    });
  }
  /** 흐리게 한 것을 원래대로 */
  restore() { for (const [o, m] of this.faded) { const cur = o.material; o.material = m; for (const x of Array.isArray(cur) ? cur : [cur]) if (x?.userData?.talkFade) x.dispose(); } this.faded.clear(); }
  /** 갈매미 자리가 바뀌면(방 안 생활이 조금 움직임) 따라감. 많이 움직이면 자리를 다시 살핌 */
  follow(pos) { if (this.mode === "on" && pos) { this.pos.copy(pos); if (this.occ && this.pos.distanceTo(this.spotAt) > 0.5) { this.yaw0 = this.yaw; this.choose(); } } }
  /** 이야기 중 가끔: 다른 갈매미가 걸어 들어와 얼굴을 가리면 그것도 흐리게(검토 화면 은행) */
  recheck() {
    this.goal(); this.gather(); const c = this.gp, hd = this.headAt(this.pos, new THREE.Vector3());
    for (const from of [hd, this.chestAt(new THREE.Vector3())]) for (const x of this.hits(from, c)) this.fadeObj(x.object);
    for (const o of this.list) if (o.isSkinnedMesh && !this.faded.has(o)) { o.computeBoundingBox(); tfBox.copy(o.boundingBox).applyMatrix4(o.matrixWorld); if (tfBox.containsPoint(hd)) this.fadeObj(o); }   // 다른 갈매미가 같은 자리에 겹쳐 앉음(광선이 그 몸 안에서 시작해 못 잡음)
    this.list = [];
  }
  goal() { const { t, c } = talkCam(this.pos, this.h, this.yaw, this.dist, this.elev); this.gt.set(t.x, t.y, t.z); this.gp.set(c.x, c.y, c.z); }
  end() { if (this.mode === "on") { this.mode = "back"; this.restore(); } }
  /** 바로 그만(방·들여다보기를 닫을 때): 흐리게 한 것도 되돌림 */
  cancel() { this.restore(); this.mode = null; this.save = null; this.shift = 0; }
  /** 지금 화면에서 갈매미 키가 차지하는 비율(시험·측정용) */
  screenFrac() { const v = this.pos.clone(), w = this.pos.clone().setY(this.pos.y + this.h); v.project(this.cam); w.project(this.cam); return Math.abs(w.y - v.y) / 2; }
  /** 매 프레임. 카메라를 맡았으면 true(부르는 쪽은 자기 카메라 조작을 건너뜀) */
  step(dt, calm = false) {
    if (!this.mode) return false;
    const k = calm ? 1 : 1 - Math.exp(-dt * 6);
    if (this.mode === "on") { this.goal(); this.target.lerp(this.gt, k); this.cam.position.lerp(this.gp, k); this.shift += (TALK_SHIFT - this.shift) * k;
      if (this.occ && (this.chk = (this.chk || 0) + dt) > 0.5) { this.chk = 0; this.recheck(); } }
    else {
      const s = this.save; this.target.lerp(s.t, k); this.cam.position.lerp(s.p, k); this.shift -= this.shift * k;
      if (this.cam.position.distanceTo(s.p) < 0.02 && this.target.distanceTo(s.t) < 0.02) { this.target.copy(s.t); this.cam.position.copy(s.p); this.shift = 0; this.mode = null; this.save = null; }
    }
    this.cam.lookAt(this.target);
    const W = innerWidth, H = innerHeight;
    if (this.shift > 0.002) this.cam.setViewOffset(W, H, 0, Math.round(H * this.shift), W, H); else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
    if (!this.mode) this.onDone?.();
    return true;
  }
}
