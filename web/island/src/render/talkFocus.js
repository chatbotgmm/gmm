// 💬 이야기 카메라(개편 R11): 갈매미 앞으로 다가가 얼굴과 옷이 보이게, 끝나면 처음 시점(카메라 자리·보는 점) 그대로 돌아감.
//  섬(main.js)·집 방(room.js)·들여다보기(peek.js)가 같이 씀. 새로 그리는 것 없음(카메라만 옮김 → 그리기 호출 같음).
//  · 갈매미는 화면 위쪽에(setViewOffset으로 그림을 TALK_SHIFT만큼 올림) — 아래 대사 상자에 안 가리게
//  · 끝나면(end) 부드럽게 되돌아가고, 다 돌아가면 onDone(방·들여다보기는 그때 다시 화면 맞추기)
import * as THREE from "three";

export const TALK_SHIFT = 0.17;     // 화면 높이 비율만큼 그림을 위로
/** 갈매미 키(h) → 카메라 거리(m): 얼굴과 목도리가 화면 높이의 40% 안팎 */
export const talkDist = h => 0.6 + Math.max(0.4, h) * 1.3;

/** 좁은 화각(들여다보기 세로 폰 36° 등)은 같은 거리에서 크게 보이므로 그만큼 물러섬(50° 이상은 그대로) */
export const talkFovK = fov => (Number.isFinite(fov) && fov > 1 && fov < 50 ? Math.tan(25 * Math.PI / 180) / Math.tan(fov * Math.PI / 360) : 1);
const talkBox = new THREE.Box3();
/** 모델의 실제 키(m, 보이는 모습 그대로 — 자이언트처럼 큰 모습도 머리까지 화면에). 못 재면 fallback */
export function modelH(root, fallback = 0.9) { if (!root) return fallback; talkBox.setFromObject(root, true); const h = talkBox.max.y - talkBox.min.y; return Number.isFinite(h) && h > 0.2 && h < 6 ? h : fallback; }

export class TalkFocus {
  /** camera: 움직일 카메라 · target: 보는 점(OrbitControls.target — 같은 Vector3를 고침) */
  constructor(camera, target) { this.cam = camera; this.target = target; this.mode = null; this.shift = 0; this.gt = new THREE.Vector3(); this.gp = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, 1); this.h = 0.8; }
  /** 이야기 중이거나 돌아가는 중 */
  get active() { return this.mode != null; }
  /** pos = 갈매미 발 자리(월드), h = 키, dir = 갈매미에서 카메라 쪽(가로) · snap = 바로(멀리 있는 갈매미에게 전화) */
  start(pos, h, dir, { snap = false } = {}) {
    if (this.mode == null) this.save = { p: this.cam.position.clone(), t: this.target.clone() };   // 돌아가는 중에 다시 시작해도 처음 시점을 지킴
    this.mode = "on"; this.pos.copy(pos); this.h = h || 0.8; this.dir.set(dir?.x ?? 0, 0, dir?.z ?? 1); if (this.dir.lengthSq() < 1e-6) this.dir.set(0, 0, 1); this.dir.normalize();
    if (snap) { this.goal(); this.target.copy(this.gt); this.cam.position.copy(this.gp); this.shift = TALK_SHIFT; }
  }
  /** 갈매미 자리가 바뀌면(방 안 생활이 조금 움직임) 따라감 */
  follow(pos) { if (this.mode === "on" && pos) this.pos.copy(pos); }
  /** 세로 화면은 가로가 좁아 조금 더 물러섬(날개까지 보이게) */
  goal() { this.gt.copy(this.pos); this.gt.y += this.h * 0.6; const a = this.cam.aspect || 1; this.gp.copy(this.gt).addScaledVector(this.dir, talkDist(this.h) * (a < 1 ? Math.min(1.5, 1 / Math.sqrt(a)) : 1) * talkFovK(this.cam.fov)); this.gp.y += this.h * 0.18 + 0.06; }
  end() { if (this.mode === "on") this.mode = "back"; }
  /** 매 프레임. 카메라를 맡았으면 true(부르는 쪽은 자기 카메라 조작을 건너뜀) */
  step(dt, calm = false) {
    if (!this.mode) return false;
    const k = calm ? 1 : 1 - Math.exp(-dt * 6);
    if (this.mode === "on") { this.goal(); this.target.lerp(this.gt, k); this.cam.position.lerp(this.gp, k); this.shift += (TALK_SHIFT - this.shift) * k; }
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
