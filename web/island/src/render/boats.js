// ⛵ 손님 배와 손님 갈매미 그리기(월드는 그림을 모름: world.boat · world.guests · "guestLeave"를 읽음).
//  · 들어오는 배: world.boat.t가 남은 동안 먼 바다에서 부두 앞 물 칸까지 물길을 따라 들어옴 → 닿으면 부두에 매인 배(pierDress.js)가 됨.
//  · 떠나는 배: 손님이 떠나면 작은 쪽배가 그 손님을 태우고 먼 바다로(다녀온 사이에 떠난 손님은 그리지 않음).
//  · 손님: 갈매미 모델을 마리마다 복제(charInstance.js — 주민과 같은 모습이어도 서로 빼앗지 않음). 배 안·묵는 집 안이면 안 그림. 머리 위 말풍선은 주민과 같은 .emote
//  · 부두 위 ⛵ 배지: 손님이 있으면 손님 수. 배지·손님을 누르면 부두 카드·손님 카드(main.js onTapFirst → hit*)
//  · 화질 낮음(lite): 배 연출 없음(world.boatSkip이 바로 닿게 함), 떠나는 쪽배도 생략
import * as THREE from "three";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { toWorldX, toWorldZ, WATER_Y } from "../config.js";
import { boatModel } from "./views.js";
import { instanceChar } from "./charInstance.js";
import { placeEl, showEl } from "../util.js";
import { BOAT_SECS } from "../world/boats.js";

const _bv = new THREE.Vector3();
export const LEAVE_SECS = 9;                 // 떠나는 쪽배가 먼 바다로 사라지는 시간(초)
export const BV_HIT_PX = 40, BADGE_HIT_PX = 36;
export const BADGE_Y = 2.6;                 // ⛵ 배지 높이: 부두에 내린 손님 말풍선(머리 위 약 1)과 겹치지 않게 그 위로
const BV_BLOB_GEO = new THREE.CircleGeometry(1, 16), BV_BLOB_MAT = new THREE.MeshBasicMaterial({ color: 0x1d2b14, transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

/** 손님 배 모델: 쪽배(별 0~1) → 돛단배(별 2) → 굴뚝 달린 여객선(별 3부터). 단순한 상자·원기둥으로 만듦.
 *  userData.front: 뱃머리 끝(모델 +z 쪽 길이). 뱃머리를 뭍 쪽으로 대므로 그만큼 바다 쪽으로 물려 댐(berthOff) */
export function guestBoatModel(stars = 0) {
  const g = new THREE.Group(), M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
  if (stars >= 3) {                                                               // 여객선: 흰 배 몸 + 파란 띠 + 뾰족한 뱃머리 + 선실(창 줄) + 빨간 굴뚝
    const white = M(0xf7f2e6), blue = M(0x3f7fb8), red = M(0xc9483a), win = M(0x2b3a4a, { emissive: 0xffd27a, emissiveIntensity: 0.25 });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    add(new THREE.BoxGeometry(1.3, 0.5, 2.3), white, 0, 0.08, -0.25);
    const bow = add(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 3), white, 0, 0.08, 1.27); bow.scale.z = 0.9;   // 세모 기둥: 꼭짓점이 +z(뱃머리)
    add(new THREE.BoxGeometry(1.33, 0.09, 2.33), blue, 0, 0.22, -0.25);
    const band = add(new THREE.CylinderGeometry(0.77, 0.77, 0.09, 3), blue, 0, 0.22, 1.27); band.scale.z = 0.9;
    add(new THREE.BoxGeometry(0.95, 0.46, 1.25), white, 0, 0.56, -0.45);
    add(new THREE.BoxGeometry(0.97, 0.14, 1.1), win, 0, 0.62, -0.45);
    add(new THREE.BoxGeometry(1.08, 0.07, 1.4), blue, 0, 0.82, -0.45);
    add(new THREE.CylinderGeometry(0.13, 0.15, 0.42, 10), red, 0, 1.06, -0.85);
    add(new THREE.CylinderGeometry(0.135, 0.135, 0.07, 10), M(0x2a2a2a), 0, 1.29, -0.85);
  } else {
    const hull = boatModel(); hull.scale.setScalar(1.6); g.add(hull);
    if (stars >= 2) {                                                             // 돛단배: 돛대 + 세모 돛
      const white = M(0xf7f2e6, { side: THREE.DoubleSide }), wood = M(0x7a5236);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.5, 6), wood); mast.position.set(0, 0.85, -0.1); g.add(mast);
      const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(0, 1.15); shape.lineTo(0.75, 0.05); shape.lineTo(0, 0);
      const sail = new THREE.Mesh(new THREE.ShapeGeometry(shape), white); sail.position.set(0.02, 0.3, -0.1); sail.rotation.y = Math.PI / 2 + 0.45; g.add(sail);   // 돛을 한쪽으로 조금 틀어 위에서 봐도 돛 면이 보이게
    }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.front = new THREE.Box3().setFromObject(g).max.z;
  return g;
}
/** 배를 댈 때 바다 쪽으로 물리는 거리: 뱃머리가 뭍 칸(배 대는 물 칸 가운데에서 0.5)을 덮지 않게 */
export const berthOff = obj => Math.max(0, (obj?.userData?.front || 0) - 0.45);

/** 부두 앞 물 칸에서 바다 쪽으로 물 칸만 따라 먼 곳까지(너비 우선, 섬 가운데에서 가장 먼 칸) → [[x, z]…] 바다 → 부두 차례. 못 찾으면 곧은 줄 */
export function seaRoute(world, h, maxCells = 5000) {
  const grid = world.grid, c = world.center, start = [h.bx, h.bz], key = (x, z) => `${x},${z}`, from = new Map([[key(...start), null]]), q = [start];
  let best = start, bd = -1;
  for (let i = 0; i < q.length && q.length < maxCells; i++) {
    const [x, z] = q[i], d = Math.hypot(x - c.x, z - c.z); if (d > bd) { bd = d; best = [x, z]; }
    if (Math.hypot(x - h.bx, z - h.bz) > 40) continue;
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const nx = x + dx, nz = z + dz, k = key(nx, nz);
      if (from.has(k) || !grid.inBounds(nx, nz) || !grid.isWater(nx, nz) || grid.get(nx, nz)?.occupiedId) continue; from.set(k, [x, z]); q.push([nx, nz]); }
  }
  const out = []; let p = best; while (p) { out.push(p); p = from.get(key(...p)); }
  if (out.length < 2) return [[h.bx + h.dx * 30, h.bz + h.dz * 30], [h.bx, h.bz]];
  return out.filter((_, i, a) => i % 3 === 0 || i === a.length - 1);              // 바다 → 부두
}
/** 물길 위 한 점(0 = 바다, 1 = 부두): { x, z, heading } */
export function routeAt(pts, t) {
  if (pts.length < 2) return { x: pts[0][0], z: pts[0][1], heading: 0 };
  const seg = [], L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; L.push(tot); }
  const s = Math.max(0, Math.min(1, t)) * tot; let i = 0; while (i < L.length - 1 && L[i] < s) i++;
  const a = pts[i], b = pts[i + 1], s0 = i ? L[i - 1] : 0, k = seg[i] > 0 ? (s - s0) / seg[i] : 1;
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, heading: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}

export class BoatViews {
  /** pool: 갈매미 모델 캐시(get(모습)) · playAnim(ch, 동작, 빠르기) */
  constructor(scene, world, overlay, pool, { playAnim, walkScale = 2.2, speedBoost = 1 } = {}) {
    this.scene = scene; this.world = world; this.overlay = overlay; this.pool = pool; this.playAnim = playAnim; this.walkScale = walkScale; this.speedBoost = speedBoost;
    this.views = new Map(); this.incoming = null; this.leaving = []; this.lite = false;
    this.badge = document.createElement("div"); this.badge.className = "harborBadge"; this.badge.hidden = true; overlay.appendChild(this.badge);
    world.on("guestLeave", e => { if (!e.away && !this.lite) this.depart(e.g); });
    world.on("leaverSail", e => { if (!this.lite) this.depart(e.g); });            // 🧳 섬을 떠나는 주민(world.leavers)도 같은 쪽배로
  }
  setLite(on) { this.lite = !!on; }
  route() { const h = this.world.harbor?.(); if (!h) return null; const k = `${h.bx},${h.bz},${this.world.grid.version ?? 0}`; if (this.routeKey !== k) { this.routeKey = k; this.routePts = seaRoute(this.world, h); } return this.routePts; }
  charOf(form) { const proto = this.pool?.get?.(form); return proto ? instanceChar(proto, { cloneRoot: SkeletonUtils.clone, Mixer: THREE.AnimationMixer }) : null; }
  /** 떠나는 쪽배 + 그 손님 */
  depart(g) {
    const pts = this.route(); if (!pts) return;
    const boat = guestBoatModel(0), ch = this.charOf(g.form); if (ch) { ch.root.position.set(0, 0.12, 0); boat.add(ch.root); for (const t of Object.values(ch.inHand)) t.visible = false; this.playAnim?.(ch, "Idle", 1); }
    this.scene.add(boat); this.leaving.push({ boat, ch, t: 0, pts: pts.slice().reverse() });
  }
  dispose() {
    for (const v of this.views.values()) this.dropView(v);
    if (this.incoming) this.scene.remove(this.incoming.obj);
    for (const l of this.leaving) this.scene.remove(l.boat);
    this.views.clear(); this.leaving = []; this.incoming = null; this.badge.remove();
  }
  dropView(v) { this.scene.remove(v.g); v.bubble?.remove(); v.ch?.mixer?.stopAllAction?.(); }
  viewOf(g) {
    let v = this.views.get(g.gid);
    if (!v) { const grp = new THREE.Group(); grp.visible = false; this.scene.add(grp);
      const blob = new THREE.Mesh(BV_BLOB_GEO, BV_BLOB_MAT); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02; blob.renderOrder = 1; blob.scale.setScalar(0.32 * (g.scale || 1) + 0.08); grp.add(blob);
      const bubble = document.createElement("div"); bubble.className = "emote guest"; bubble.hidden = true; this.overlay.appendChild(bubble);
      v = { g: grp, ch: null, form: null, bubble }; this.views.set(g.gid, v); }
    if (!v.ch || v.form !== g.form) { if (v.ch) v.g.remove(v.ch.root); v.ch = this.charOf(g.form); v.form = g.form; if (v.ch) { v.g.add(v.ch.root); for (const t of Object.values(v.ch.inHand)) t.visible = false; } }
    return v;
  }
  /** 매 프레임 */
  update(dt, camera, w, h) {
    const world = this.world, seen = new Set(), now = performance.now();
    // 손님
    for (const g of world.leavers?.length ? [...world.guests, ...world.leavers] : world.guests) {   // 🧳 부두로 걸어가는 작별 갈매미도 손님처럼 그림(누르기는 손님만)
      seen.add(g.gid); const v = this.viewOf(g), show = g.state !== "boat" && g.state !== "inside" && g.x != null && !!v.ch;
      v.g.visible = show; if (!show) { showEl(v.bubble, false); continue; }
      v.g.position.set(toWorldX(g.x), g.y ?? 0, toWorldZ(g.z));
      let d = (g.heading || 0) - v.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); v.g.rotation.y += d * Math.min(1, dt * 10);
      const walking = g.state === "walk" && g.path && g.pi < g.path.length;
      if (walking) this.playAnim?.(v.ch, "Walk", this.walkScale * this.speedBoost); else this.playAnim?.(v.ch, "Idle", 1);   // 주민과 같은 걸음 배율(발이 미끄러지지 않게)
      v.ch.mixer.update(dt);
      // 말풍선
      const say = g.sayT > 0 && g.say;
      if (!say) { showEl(v.bubble, false); continue; }
      _bv.set(toWorldX(g.x), (g.y ?? 0) + (g.height ?? 0.8) + 0.12, toWorldZ(g.z)); const dist = camera.position.distanceTo(_bv); _bv.project(camera);
      const off = _bv.z > 1 || dist > 75 || Math.abs(_bv.x) > 1.3 || Math.abs(_bv.y) > 1.3; showEl(v.bubble, !off); if (off) continue;
      const text = say; if (v.bubble.dataset.t !== text) { v.bubble.dataset.t = text; v.bubble.textContent = text; const icon = [...text].length <= 2; v.bubble.className = "emote guest" + (icon ? " icon" : ""); void v.bubble.offsetWidth; v.bubble.classList.add("pop"); }
      placeEl(v.bubble, (_bv.x * 0.5 + 0.5) * w, (-_bv.y * 0.5 + 0.5) * h);
      const sc = THREE.MathUtils.clamp(1.15 - dist / 90, 0.6, 1.1).toFixed(2), op = Math.min(1, g.sayT / 0.3).toFixed(2);
      if (v.bubble._sc !== sc) { v.bubble._sc = sc; v.bubble.style.setProperty("--s", sc); } if (v.bubble._op !== op) { v.bubble._op = op; v.bubble.style.opacity = op; }
    }
    for (const [gid, v] of this.views) if (!seen.has(gid)) { this.dropView(v); this.views.delete(gid); }
    // 들어오는 배
    const b = world.boat;
    if (b && b.t > 0 && !this.lite && (!this.incoming || this.incoming.slot !== b.slot)) {
      const pts = this.route(); if (pts) { if (this.incoming) this.scene.remove(this.incoming.obj); const obj = guestBoatModel(b.stars || 0); this.scene.add(obj); this.incoming = { slot: b.slot, obj, pts, off: berthOff(obj) }; }
    }
    if (this.incoming) {
      const inc = this.incoming, tt = world.boat?.slot === inc.slot ? world.boat.t : 0;
      const p = tt > 0 ? 1 - tt / BOAT_SECS : 1;
      if (tt <= 0) { this.scene.remove(inc.obj); this.incoming = null; }             // 닿으면 부두에 매인 배(render/pierDress.js)가 그 자리를 이어받음 → 되돌아가지 않음
      else { const at = routeAt(inc.pts, p), k = inc.off * Math.min(1, p * 4);     // 끝에서 뱃머리만큼 물려 댐(매인 배와 같은 자리 → 바뀔 때 튀지 않음)
        inc.obj.position.set(toWorldX(at.x + 0.5 - Math.sin(at.heading) * k), WATER_Y + Math.sin(now / 400) * 0.03, toWorldZ(at.z + 0.5 - Math.cos(at.heading) * k)); inc.obj.rotation.y = at.heading; }
    }
    // 떠나는 쪽배
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const l = this.leaving[i]; l.t += dt / LEAVE_SECS; if (l.t >= 1) { this.scene.remove(l.boat); this.leaving.splice(i, 1); continue; }
      const at = routeAt(l.pts, l.t); l.boat.position.set(toWorldX(at.x + 0.5), WATER_Y + Math.sin(now / 380 + i) * 0.03, toWorldZ(at.z + 0.5)); l.boat.rotation.y = at.heading; l.ch?.mixer.update(dt);
    }
    // ⛵ 배지
    const hb = world.harbor?.(), n = world.guests.length;
    if (!hb || !n) { showEl(this.badge, false); this.badgeAt = null; return; }
    _bv.set(toWorldX(hb.x + 0.5), world.standHeight(hb.x + 0.5, hb.z + 0.5) + BADGE_Y, toWorldZ(hb.z + 0.5)); const dist = camera.position.distanceTo(_bv); _bv.project(camera);
    const off = _bv.z > 1 || dist > 90 || Math.abs(_bv.x) > 1.2 || Math.abs(_bv.y) > 1.2; showEl(this.badge, !off);
    if (off) { this.badgeAt = null; return; }
    const t = `⛵ ${n}`; if (this.badge.textContent !== t) this.badge.textContent = t;
    const px = (_bv.x * 0.5 + 0.5) * w, py = (-_bv.y * 0.5 + 0.5) * h; placeEl(this.badge, px, py); this.badgeAt = { x: px, y: py };
  }
  /** 화면 (cx, cy) 가까이(BV_HIT_PX 안)의 손님 gid · 없으면 null */
  hitGuest(cx, cy, camera, dom, rpx = BV_HIT_PX) {
    const r = dom.getBoundingClientRect(); let best = null, bd = rpx;
    for (const g of this.world.guests) {
      const v = this.views.get(g.gid); if (!v?.g.visible) continue;
      _bv.set(toWorldX(g.x), (g.y ?? 0) + (g.height ?? 0.8) * 0.5, toWorldZ(g.z)).project(camera); if (_bv.z < -1 || _bv.z > 1) continue;
      const px = r.left + (_bv.x + 1) / 2 * r.width, py = r.top + (1 - _bv.y) / 2 * r.height, d = Math.hypot(px - cx, py - cy);
      if (d <= bd) { bd = d; best = g.gid; }
    }
    return best;
  }
  /** 화면 (cx, cy)가 ⛵ 배지 위인가 */
  hitBadge(cx, cy, dom) {
    if (!this.badgeAt || this.badge.hidden) return false; const r = dom.getBoundingClientRect();
    return Math.hypot(r.left + this.badgeAt.x - cx, r.top + this.badgeAt.y - 12 - cy) <= BADGE_HIT_PX;
  }
}
