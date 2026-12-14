// 방 화면(실내 꾸미기): 집을 고르면 섬 대신 그 집의 방(바닥 + 네 벽, 카메라 쪽 벽은 낮게 자름)을 보여 주고 가구를 놓음.
//  · 문을 누르면 다른 방으로(작은 집은 원룸), 현관(🚪 밖으로)을 누르면 나감. 계단을 누르면 위·아래층으로
//  · 누르기: 가구를 고르거나(고른 가구는 옮기기, 돌리기, 치우기), 놓을 가구가 있으면 그 칸에 미리 보기(초록 = 놓을 수 있음, 빨강 = 못 놓음)
//    같은 칸을 한 번 더 누르거나 ✅ 놓기로 확정. 마우스는 움직이면 미리 보기가 따라옴.
//  · 끌기: 방을 한 바퀴 돌려 보기, 휠·벌리기: 확대
//  · 섬 조작과 섞이지 않게 화면 전체를 덮는 #roomTouch가 손가락을 받음. 마을 시간은 계속 흐름.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { FURNITURE, FLOORS, WALLPAPERS, BUILDINGS, ITEMS } from "../data/catalog.js";
import { DONATE_GIFTS } from "../world/aquarium.js";
import * as F from "../world/furniture.js";
import { homeCap, residentsOf } from "../world/homes.js";
import { roomHeadOf, roomActsOf, furniCardOf, roomFreeRect, roomFitStep, levelIcon, levelFloor } from "../ui/roomUi.js";
import { furnitureModel } from "./furniture.js";
import { UI_FONT_FAMILY } from "../ui/fontStack.js";
import { Toon } from "./toon.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { formOf } from "../world/evolve.js";
import { roomLight, ROOM_DARK_WHY } from "./roomLight.js";
import { objTurnSvg } from "../ui/rotIcons.js";
import { RoomLife, bubbleFits } from "./roomLife.js";
import { TalkFocus, modelH } from "./talkFocus.js";
import { SipSteam, setSip, steamOf } from "./sip.js";
import { furniFnOf } from "../ui/roomUi.js";

// 마을 가방 가구가 어디서 왔는지(가구 버튼 설명용): 도장 가게 · 계절 축제 · 수족관 기념 선물 · 낚시
const roomFurniSource = itemId => { const it = ITEMS.find(i => i.id === itemId); if (!it) return "마을 가방의 가구";
  if (it.stamp) return "도장 가게에서 바꾼 가구"; if (it.dream) return "꿈 가게에서 꿈방울로 바꾼 가구"; if (it.fest) return "계절 축제 기념 가구"; if (it.medal) return `물고기 금메달 ${it.medal}종 기념 가구`;
  return DONATE_GIFTS.some(g => g.item === it.id) ? "낚시로 건졌거나 수족관 기념으로 받은 가구" : "낚시로 건진 가구"; };

const ROOM_WALL_H = 2.4, ROOM_TAP_PX = 8, ROOM_GULL_PICK = 60;   // 갈매미 누르기: 몸 가운데에서 화면 60px 안
const ROOM_GULL_NEAR = 30;   // 누른 곳에 가구가 있으면 갈매미 몸 가운데 30px 안일 때만 이야기(침대·의자 옆을 눌러 가구를 고를 수 있게 — R11 검토)
/** 이불: 침대(1×2칸, 베개 = −z) 위 누운 갈매미를 어깨 아래부터 덮는 천(머리는 베개 위로 나옴). 몸 위는 볼록(몸 크기에 맞춤), 양옆은 침대 밖으로 늘어짐, 발치는 납작. 원점 = 침대 가운데, 높이는 BLANKET_BASE 기준 */
export const BLANKET_BASE = 0.48;
/** fit(갈매미마다 잰 누운 몸 크기, 침대 기준 좌표): z0 = 어깨(이불 시작), zFeet = 발끝, peak = 몸 높이(BLANKET_BASE 위), halfW = 몸 반폭 */
export function makeBlanket(color, fit) {
  const humpW = Math.min(0.8, Math.max(0.15, fit.halfW + 0.05 + (fit.len > 1.1 ? 0.12 : 0))), edge = Math.max(0.42, humpW), half = edge + 0.08;
  const zEnd = Math.max(0.95, fit.zFeet + 0.12), len = zEnd - fit.z0;
  const g = new THREE.PlaneGeometry(half * 2, len, 22, 20); g.rotateX(-Math.PI / 2); g.translate(0, 0, fit.z0 + len / 2);
  const pos = g.attributes.position, ss = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), axh = Math.abs(x) / humpW;
    const hump = axh < 1 ? Math.pow(Math.cos(axh * Math.PI / 2), 0.45) : 0, along = ss(fit.z0 - 0.02, fit.z0 + 0.18 * fit.len, z) * 0.75 + 0.25 - ss(fit.zFeet - 0.05, fit.zFeet + 0.2, z);   // 어깨에서 완만히 올라가 몸 위 볼록, 발 뒤는 납작
    let y = 0.02 + (fit.peak * Math.max(0, along) + 0.02) * hump + 0.012 * Math.sin(x * 17 + z * 6);
    if (Math.abs(x) > edge) y = 0.02 - (Math.abs(x) - edge) / 0.08 * 0.2;          // 침대 옆으로 늘어짐
    if (z < fit.z0 + 0.05) y += (fit.z0 + 0.05 - z) * 0.3;                        // 어깨 쪽 끝을 살짝 접어 올림
    pos.setY(i, y);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(m); return grp;
}
export const SHOULDER = 0.42, PILLOW_END = -0.52;                                       // PILLOW_END: 베개 앞(발치 쪽) 끝 z(furniture.js 침대: 베개 z −0.68 ± 0.14)                                                           // 누운 몸 길이 중 머리~어깨 비율(이불은 그 뒤부터)
export const WING_BONES = ["wing_upperL", "wing_upperR", "upperarmL", "upperarmR", "wingL", "wingR"];   // 갈매미 모델마다 날개 뼈 이름이 다름(자이언트 = 팔 upperarm + 깃털 wing 따로)
/** 누운 자세(침대 가운데, 머리 = −z)에서 몸이 차지하는 범위를 꼭짓점으로 잼(날개 접은 채). 갈매미마다 한 번 */
export function measureLying(v) {
  let m; for (const ws of [0.55, 0.4, 0.28]) { m = measureAt(v, ws); m.wingScale = ws; if (m.xM <= 0.46) break; }   // 몸 폭이 침대(반폭 0.5) 안에 들 때까지 날개를 더 접음(자이언트처럼 날개가 큰 모델)
  return m;
}
function measureAt(v, ws) {
  const r = v.root, keep = { p: r.position.clone(), q: r.quaternion.clone(), parent: r.parent };
  keep.parent?.remove(r); r.position.set(0, 0.52, 0); r.rotation.set(-Math.PI / 2, 0, 0, "YXZ");
  for (const w of v.wings) w.scale.setScalar(ws); v.mixer.update(0); r.updateMatrixWorld(true);
  const t = new THREE.Vector3(), pts = []; let zMin = 9, zMax = -9, headY = -9;
  r.traverse(o => { if (!o.isSkinnedMesh) return; const n = o.geometry.attributes.position.count;
    for (let k = 0; k < n; k += 2) { o.getVertexPosition(k, t); t.applyMatrix4(o.matrixWorld); pts.push(t.x, t.y, t.z); zMin = Math.min(zMin, t.z); zMax = Math.max(zMax, t.z); } });
  const wingZ = Math.min(9, ...v.wings.map(w => w.getWorldPosition(t).z));          // 날개 뿌리(어깨) 위치(누운 자세 그대로일 때 잼)
  r.position.copy(keep.p); r.quaternion.copy(keep.q); keep.parent?.add(r);
  const zSh = zMin + SHOULDER * (zMax - zMin); let xM = 0, yM = -9;                 // 이불 아래(어깨~발) 몸통만으로 폭·높이(머리·볏은 빼고)
  for (let i = 0; i < pts.length; i += 3) { if (pts[i + 2] >= zSh) { xM = Math.max(xM, Math.abs(pts[i])); yM = Math.max(yM, pts[i + 1]); } else headY = Math.max(headY, pts[i + 1]); }
  return { xM, yM, zMin, zMax, headY, wingZ };
}
/** 문·계단 위 그림 동그라미(2026-12-08 「UI가 화면을 너무 가림」: 「🚪 밖으로」 「🚪 1층 부엌」 「⬆ 위층」 글씨 대신). 빛나는 테 + 그림 하나(움직임은 아직 없음) */
function glyph(icon, ring = "#ffb347") {
  const c = document.createElement("canvas"), S = 96, x = c.getContext("2d"); c.width = c.height = S;
  const g = x.createRadialGradient(S / 2, S / 2, S * 0.28, S / 2, S / 2, S / 2); g.addColorStop(0, ring + "cc"); g.addColorStop(1, ring + "00");
  x.fillStyle = g; x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); x.fill();                       // 바깥 빛
  x.fillStyle = "rgba(255,255,255,0.95)"; x.beginPath(); x.arc(S / 2, S / 2, S * 0.33, 0, Math.PI * 2); x.fill();
  x.lineWidth = 4; x.strokeStyle = ring; x.stroke();
  x.font = `${Math.round(S * 0.36)}px ${UI_FONT_FAMILY}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#4a3a2a"; x.fillText(icon, S / 2, S / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); sp.scale.set(0.5, 0.5, 1); sp.userData.base = sp.scale.clone(); sp.userData.glyph = true; sp.renderOrder = 5; sp.userData.noToon = true; return sp;
}
const rel = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export class RoomView {
  constructor({ renderer, onExit }) {
    this.renderer = renderer; this.onExit = onExit; this.isOpen = false; this.tab = "furniture";
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x30343c);
    this.camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
    s.add(this.hemi = new THREE.HemisphereLight(0xfff4e2, 0x8a7a6a, 1.1));          // 세기·색은 relight()가 바깥 시간대 × 집 전기로 정함(roomLight.js)
    const sun = this.sun = new THREE.DirectionalLight(0xfff0d8, 1.6); sun.position.set(4, 7, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 }); sun.shadow.bias = -0.0008; s.add(sun);
    this.root = new THREE.Group(); s.add(this.root); this.gulls = new Map(); this.chars = null; this.sipSteam = new SipSteam(6); s.add(this.sipSteam.points);   // chars: 갈매미 모델(main이 넣어 줌) · ☕ 탁자 앞 한 모금의 김(장면 하나로 그리기 호출 1)
    this.life = new RoomLife(); this.life.onStep = G => { if (this.isOpen && G.li === this.li) this.onSound?.("step"); };   // 보이는 층 갈매미가 걸을 때마다 방 바닥 발소리(roomLife.js walkStep)
    this.tmpV = new THREE.Vector3(); this.seen = new Set();    // 방 안 갈매미 생활(roomLife.js: 걷기·들르기·수다) · 말풍선 계산 그릇(매 프레임 새로 안 만듦)
    this.toon = new Toon(s, { snow: false });                                   // 방 안 가구엔 눈이 안 쌓임
    this.touch = document.getElementById("roomTouch"); this.ui = document.getElementById("room");
    this.bubbleBox = document.createElement("div"); this.bubbleBox.className = "roomBubbles"; this.bubbleBox.hidden = true; document.body.appendChild(this.bubbleBox); this.bubbles = new Map();
    // 방 안 갈매미 모델이 아직 메모리에 없을 때(이론상 불러오는 중 화면 뒤엔 없음) 방 가운데 작은 「불러오는 중」 — 모델이 오면 지우고 갈매미를 그림
    this.waitEl = rel("div", "roomWait"); this.waitEl.setAttribute("role", "status"); this.waitEl.hidden = true;
    const ico = rel("span", "gull", "🐦"); ico.setAttribute("aria-hidden", "true"); this.waitEl.append(ico, rel("span", "", "갈매미 불러오는 중…")); this.bubbleBox.appendChild(this.waitEl);   // 방 안 갈매미 말풍선(섬과 같은 모양)
    const c = this.controls = new OrbitControls(this.camera, this.touch);
    Object.assign(c, { enablePan: false, enableDamping: true, minPolarAngle: 0.45, maxPolarAngle: 1.2, minDistance: 4, maxDistance: 16 });
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2(); this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.touch.addEventListener("pointerdown", e => { this.press = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    this.touch.addEventListener("pointerup", e => { const p = this.press; this.press = null; if (p && p.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) < ROOM_TAP_PX) this.tap(e); });
    this.touch.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && this.ghost && !this.press) this.hover(e); });
    // 마우스: 미리 보기는 커서를 따라가지만, 커서가 방 판(✅ 놓기)으로 나가면 마지막으로 누른 칸으로 되돌림(가는 길에 지나간 방 밖 칸에 남아 「놓기」가 안 되던 것)
    this.touch.addEventListener("pointerleave", e => { const g = this.ghost; if (e.pointerType !== "mouse" || !g?.pin || (g.x === g.pin.x && g.z === g.pin.z)) return; g.x = g.pin.x; g.z = g.pin.z; this.drawGhost(); this.syncGo(); });
    addEventListener("keydown", e => { if (!this.isOpen) return; if (e.code === "KeyR") this.rotate(); if (e.code === "Escape") this.ghost || this.sel != null ? this.cancel() : this.close(); if (e.code === "Delete") this.stow(); });
    for (const b of this.ui.querySelectorAll(".rexit")) b.onclick = () => this.close();   // 위 머리줄 + (세로 폰) 아래 탭 줄
    for (const b of this.ui.querySelectorAll(".rtabs button[data-tab]")) b.onclick = () => { const same = this.tab === b.dataset.tab && this.listOpen; this.tab = b.dataset.tab; this.listOpen = !same; this.refreshUI(); };   // 탭을 누르면 가구 띠가 펼쳐짐(같은 탭을 또 누르면 접힘)
    const mo = this.ui.querySelector(".rmore"); if (mo) mo.onclick = () => { this.listOpen = !this.listOpen; this.refreshUI(); };   // 2026-12-08: 아래 판은 접힌 한 줄이 기본
  }
  get L() { return F.levels(this.b)[this.li] || F.levels(this.b)[0]; }
  /** 층 바꾸기(2층집·큰 집) */
  setLevel(i) { this.li = i; this.sel = null; this.ghost = null; this.build(); this.refreshUI(); this.fit(); this.status(""); }   // 방 이름 알림 없음: 층 탭이 바뀌고 방 그림이 바뀜
  open(world, b) {
    this.world = world; this.b = b; this.sel = null; this.ghost = null; this.isOpen = true; this.li = 0; this.life.clear(); this.listOpen = false;   // 방을 열 때 이미 안에 있던 갈매미는 하던 자리에서 시작
    this.pw = this.gl = null; F.room(b); this.build();                            // pw·gl: 전기·어둠(부드럽게 따라감) — 들어올 땐 바로 지금 값
    const it = this.L, span = Math.max(it.w, it.d);
    this.controls.target.set(0, 0.4, 0); this.camera.position.set(span * 0.55, span * 0.95, span * 1.15);
    this.onSound?.("doorIn"); this.touch.hidden = false; this.ui.hidden = false; this.bubbleBox.hidden = false; document.body.classList.add("inroom"); this.refreshUI();
    this.fit(); this.controls.update();                                           // 판이 보인 뒤 그 크기를 빼고 맞춤
    this.offFurn = () => {}; this.status("");                                    // 들어왔다는 안내 글 없음(2026-12-08): 문 소리 + 방 그림 + 놓을 가구가 있으면 아래 판 손잡이가 통통
  }
  /** 화면 모양에 맞춰 방 전체가 보이게: 판(머리 줄·아래 판·옆 판)이 덮지 않는 빈 네모(roomFreeRect) 안에 방 바닥·벽 꼭대기·문과 계단 글씨까지 들어가게
   *  거리(크기)와 화면 밀기(setViewOffset)를 맞춤. 세로 화면은 렌즈를 넓힘. 방향(돌려 본 각도)은 그대로 */
  fit() {
    const it = this.L, W = innerWidth, H = innerHeight, a = W / H, portrait = a < 1, cam = this.camera;
    cam.fov = portrait ? 55 : 40; cam.aspect = a; cam.clearViewOffset(); cam.updateProjectionMatrix(); this.lastAspect = a;
    const free = this.freeRect = roomFreeRect(W, H, this.panelRects()), pad = Math.max(12, Math.min(W, H) * 0.03);
    const WH = it.wallH || ROOM_WALL_H, pts = [];
    const ex = 0.3; for (const x of [-it.w / 2 - ex, it.w / 2 + ex]) for (const z of [-it.d / 2 - ex, it.d / 2 + ex]) pts.push(new THREE.Vector3(x, -0.1, z), new THREE.Vector3(x, WH, z));   // 벽 두께·바닥 판까지
    const signs = (this.doorHits || []).filter(o => o.isSprite), rt = new THREE.Vector3(), up = new THREE.Vector3(), minPx = matchMedia?.("(any-pointer: coarse)").matches ? 30 : 26;   // 문·계단 글씨: 늘 화면을 보므로 카메라 오른쪽·위 방향으로 폭·높이를 더함
    const t = this.controls.target, dir = cam.position.clone().sub(t).normalize();
    let dist = Math.hypot(it.w, it.d) * 1.6, off = { x: 0, y: 0 }, v = new THREE.Vector3();
    for (let k = 0; k < 10; k++) {
      cam.position.copy(t).addScaledVector(dir, dist); cam.lookAt(t); cam.updateMatrixWorld(true); this.cutWalls(true); this.root.updateMatrixWorld(true);   // 잘린 벽의 글씨는 낮게 내려옴
      if (off.x || off.y) cam.setViewOffset(W, H, -off.x, -off.y, W, H); else cam.clearViewOffset();
      rt.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
      const pxU = H / (2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))), k = Math.max(1, minPx / (0.32 * pxU));   // 글씨가 화면에서 minPx보다 작으면(좁은 폰) 그만큼 키움
      for (const o of signs) if (o.userData.base) { o.scale.copy(o.userData.base).multiplyScalar(k); o.userData.k = k; }
      const all = pts.slice(); for (const o of signs) { const p = o.getWorldPosition(new THREE.Vector3()), hw = o.scale.x / 2 + 0.05, hh = o.scale.y / 2 + 0.05; for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) all.push(p.clone().addScaledVector(rt, sx * hw).addScaledVector(up, sy * hh)); }
      const box = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 };
      for (const p of all) { v.copy(p).project(cam); const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H; box.left = Math.min(box.left, sx); box.right = Math.max(box.right, sx); box.top = Math.min(box.top, sy); box.bottom = Math.max(box.bottom, sy); }
      const st = roomFitStep(box, free, pad);
      off = { x: off.x + st.dx, y: off.y + st.dy }; dist *= st.scale;
      if (Math.abs(st.scale - 1) < 0.01 && Math.abs(st.dx) < 1 && Math.abs(st.dy) < 1) break;
    }
    cam.position.copy(t).addScaledVector(dir, dist);
    if (Math.abs(off.x) > 0.5 || Math.abs(off.y) > 0.5) cam.setViewOffset(W, H, -off.x, -off.y, W, H); else cam.clearViewOffset();
    cam.updateProjectionMatrix(); this.fitOff = off;
    this.controls.minDistance = Math.min(4, dist * 0.6); this.controls.maxDistance = Math.max(16, dist * 1.4);
  }
  /** 방 그림을 덮는 판들(화면 px): 머리 줄·아래(옆) 판 */
  panelRects() { return [...this.ui.querySelectorAll(".rhead, .rbottom")].filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect()); }
  /** 판 크기가 바뀌었으면(탭·고르기로 아래 판 높이가 변함) 다시 맞춤 */
  refit() { if (!this.isOpen) return; const f = roomFreeRect(innerWidth, innerHeight, this.panelRects()), o = this.freeRect;
    if (!o || Math.abs(f.left - o.left) + Math.abs(f.top - o.top) + Math.abs(f.right - o.right) + Math.abs(f.bottom - o.bottom) > 12) this.fit(); }
  close() {
    if (!this.isOpen) return; this.talk?.cancel(); this.talkId = null; this.controls.enabled = true;   // 이야기 중에 나가면 이야기 카메라도 끝
    this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); this.isOpen = false; this.onSound?.("doorOut"); this.touch.hidden = true; this.ui.hidden = true; this.bubbleBox.hidden = true; document.body.classList.remove("inroom");
    this.root.clear(); this.waitEl.hidden = true; this.life.clear(); this.onExit?.();
  }
  status(t) { this.ui.querySelector(".rmsg").textContent = t; }
  // ---- 방 만들기
  cellCenter(x, z, sz) { const it = this.L; return new THREE.Vector3(x + sz.w / 2 - it.w / 2, 0, z + sz.d / 2 - it.d / 2); }
  build() {
    const it = this.L, r = this.root; r.clear(); this.items = []; this.gullT = 0; this.levelsNow = F.levels(this.b);   // 다시 그리면 갈매미도 다시 놓음
    this.life.fit(this.levelsNow);                                                // 가구를 놓거나 옮기면 갈매미가 걷는 칸 지도도 바로 다시(층만 바꾸면 그대로)
    const WH = it.wallH || ROOM_WALL_H;
    const m = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(it.w, 0.1, it.d), m(FLOORS[it.floor]?.color ?? 0xc49a6c)); floor.position.y = -0.05; floor.receiveShadow = true; r.add(floor);
    // 바닥 판자·타일 줄
    const lines = []; for (let x = 1; x < it.w; x++) lines.push(x - it.w / 2, 0.002, -it.d / 2, x - it.w / 2, 0.002, it.d / 2);
    for (let z = 1; z < it.d; z++) lines.push(-it.w / 2, 0.002, z - it.d / 2, it.w / 2, 0.002, z - it.d / 2);
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
    this.grid = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12 })); this.grid.userData.noToon = true; r.add(this.grid);
    const wc = WALLPAPERS[it.wallpaper]?.color ?? 0xf6eedc;
    // 네 벽: 카메라 쪽 벽은 낮게 잘라(무릎 높이) 안이 보이게 함(update에서 매 프레임). 문을 누르면 다른 방으로 가거나 밖으로 나감
    this.walls = []; this.doorHits = []; this.wins = []; this.lamps = []; this.shades = [];
    const trim = 0xe9dcc4, wmat = m(wc), T = 0.15, STUB = 0.45;
    const SIDES = { N: [it.w, 0, -it.d / 2 - T / 2, 0], S: [it.w, 0, it.d / 2 + T / 2, Math.PI], W: [it.d, -it.w / 2 - T / 2, 0, Math.PI / 2], E: [it.d, it.w / 2 + T / 2, 0, -Math.PI / 2] };
    const along = (side, at, len) => (side === "N" || side === "E" ? 1 : -1) * (at + 0.5 - len / 2);   // 문 칸 번호 → 벽 그룹 안 x
    for (const [side, [len, x, z, ry]] of Object.entries(SIDES)) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; r.add(g);           // 그룹의 +z = 방 안쪽
      const full = new THREE.Mesh(new THREE.BoxGeometry(len + 2 * T, WH, T), wmat); full.position.y = WH / 2; full.receiveShadow = full.castShadow = true;
      const stub = new THREE.Mesh(new THREE.BoxGeometry(len + 2 * T, STUB, T), wmat); stub.position.y = STUB / 2; stub.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 2 * T, 0.03, T + 0.02), m(trim)); stub.add(cap); cap.position.y = STUB / 2 + 0.015;
      const tb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.03), m(trim)); tb.position.set(0, 0.06, T / 2 + 0.015);
      g.add(full, stub, tb);
      const tall = [];                                                             // 잘린 벽에선 숨길 것(창문·문짝)
      const doors = (it.doors || []).filter(d => d.wall === side);
      for (const d of doors) {
        const ax = along(side, d.at, len), exit = d.to === "exit";
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.9, 0.05), m(exit ? 0x8a5a36 : 0xc49a6c)); panel.position.set(ax, 0.95, T / 2 + 0.03);
        const fr = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.0, 0.03), m(0xf3ead8)); fr.position.set(ax, 1.0, T / 2 + 0.012);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), m(0xe0b84a)); knob.position.set(0.3, -0.05, 0.04); panel.add(knob);
        const mat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.5), m(exit ? 0xb5523b : 0x7f9a6a)); mat.position.set(ax, 0.012, T / 2 + 0.3);   // 문 앞 깔개(벽이 잘려도 보이고 눌림)
        const to = this.levelsNow[d.to]?.name ?? "방", sign = glyph(exit ? "🌳" : levelIcon(to), exit ? "#7fcf6a" : "#ffb347"); sign.userData.tip = exit ? "밖으로" : to; sign.position.set(ax, 2.25, T / 2 + 0.08);
        for (const o of [panel, mat, sign]) { o.userData.go = d.to; this.doorHits.push(o); }
        g.add(panel, fr, mat, sign); tall.push(panel, fr); this.walls.push({ g, full, stub, tall, sign, side, signY: [2.25, 0.75] });
      }
      if (!doors.length && (side === "N" || side === "E")) {                       // 문이 없는 뒤·오른쪽 벽엔 창문
        const win = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.3, len - 1), 0.9, 0.04), new THREE.MeshStandardMaterial({ color: 0xbfe4f5, emissive: 0x9fd4f0, emissiveIntensity: 0.35 })); win.position.set(0, 1.45, T / 2 + 0.01); this.wins.push(win);
        const wf = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.42, len - 0.88), 1.02, 0.03), m(0xffffff)); wf.position.set(0, 1.45, T / 2 + 0.002); g.add(win, wf); tall.push(win, wf);
      }
      if (!doors.length) this.walls.push({ g, full, stub, tall, side });
      else this.walls.filter(w => w.g === g).forEach(w => { w.tall = tall; });
    }
    this.cutWalls(true);
    // 칸막이벽(문 칸은 비움)
    for (const wl of it.walls || []) for (let z = wl.z0; z < wl.z1; z++) {
      if (wl.door && z >= wl.door[0] && z <= wl.door[1]) { const top = new THREE.Mesh(new THREE.BoxGeometry(0.12, WH - 2, 1), m(wc)); top.position.set(wl.x - it.w / 2, 2 + (WH - 2) / 2, z + 0.5 - it.d / 2); r.add(top); continue; }
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.12, WH * 0.85, 1), m(wc)); seg.position.set(wl.x - it.w / 2, WH * 0.425, z + 0.5 - it.d / 2); seg.castShadow = seg.receiveShadow = true; r.add(seg);
    }
    // 계단(아래층: 올라가는 디딤판) · 계단 구멍(위층: 난간 + 어두운 구멍)
    const st = it.stairs;
    if (st) {
      const c = this.cellCenter(st.x, st.z, { w: st.w, d: st.d }), long = st.w >= st.d, n = 6, len = long ? st.w : st.d;
      const ld = F.landing(st);
      if (ld) { const mk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.01, 0.9), new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.12 })); mk.position.copy(this.cellCenter(ld[0], ld[1], { w: 1, d: 1 })).y = 0.006; r.add(mk); }   // 계단 앞(비워 둠)
      if (st.to != null) { const sg = glyph(st.dir === "up" ? "⬆" : "⬇"); sg.userData.tip = st.dir === "up" ? "위층" : "아래층"; sg.position.set(c.x, st.dir === "up" ? WH * 0.9 + 0.35 : 0.9, c.z); sg.userData.go = st.to; this.doorHits.push(sg); r.add(sg); }
      if (st.dir === "up") for (let k = 0; k < n; k++) {
        const h = (k + 1) / n * WH * 0.9, step = new THREE.Mesh(new THREE.BoxGeometry(long ? len / n : (long ? 1 : st.w), h, long ? st.d : len / n), m(k % 2 ? 0xa8774a : 0xb98352));
        const t = -len / 2 + (k + 0.5) * len / n; step.position.set(c.x + (long ? -t : 0), h / 2, c.z + (long ? 0 : -t)); step.castShadow = step.receiveShadow = true; step.userData.go = st.to; this.doorHits.push(step); r.add(step);   // 벽 쪽(왼쪽·뒤)으로 올라감
      } else {
        const hole = new THREE.Mesh(new THREE.BoxGeometry(st.w - 0.05, 0.02, st.d - 0.05), m(0x2a2420)); hole.position.set(c.x, 0.012, c.z); hole.userData.go = st.to; this.doorHits.push(hole); r.add(hole);
        const rail = m(0x8a5a32); for (const [w, d, x, z] of [[st.w, 0.06, c.x, c.z + st.d / 2], [0.06, st.d, c.x + st.w / 2, c.z]]) { const b2 = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), rail); b2.position.set(x, 0.75, z); r.add(b2);
          for (let k = 0; k <= 3; k++) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.05), rail); post.position.set(w > d ? x - w / 2 + k * w / 3 : x, 0.375, w > d ? z : z - d / 2 + k * d / 3); r.add(post); } }
      }
    }
    // 가구
    it.furniture.forEach((o, i) => { const g = furnitureModel(o.id), sz = F.size(o.id, o.rot); g.position.copy(this.cellCenter(o.x, o.z, sz)); g.rotation.y = -o.rot * Math.PI / 2; g.userData.index = i; r.add(g); this.items.push(g); });
    // 스탠드 불빛(방 안에서만, 최대 2개)
    it.furniture.filter(o => FURNITURE[o.id].light).slice(0, 2).forEach(o => { const p = new THREE.PointLight(0xffd59a, 2.5, 6, 1.5), sz = F.size(o.id, o.rot); p.position.copy(this.cellCenter(o.x, o.z, sz)).y = 1.3; r.add(p); this.lamps.push(p); });   // 전기 없는 저녁·밤엔 세기 0(빛 개수는 그대로 — 셰이더 다시 안 만듦)
    for (const g of this.items) g.traverse(o => { if (o.userData.lampShade) { o.material = o.material.clone(); this.shades.push(o); } });   // 갓 발광도 불과 같이 켜고 끔(가구 재질은 섬·썸네일과 같이 쓰므로 방에서만 복사)
    this.relight();
    this.toon.sweep(); this.drawSel(); this.drawGhost();
    const late = () => { for (const h of this.items) if (h.userData.hasModel && h.parent === r) this.toon.sweep(h); this.drawSel(); };
    for (const g of this.items) g.userData.ready?.then(late);   // 가구 모델(render/furniture.js)이 늦게 오면: 모델로 바뀐 가구를 모두 툰 재질로 바꾼 뒤 고른 표시(같은 모델 여럿이 한꺼번에 바뀔 때 drawSel이 툰 전 재질을 baseMat으로 저장하지 않게)
  }
  /** 문·계단: 다른 방으로 가거나 밖으로 */
  go(to) {
    if (to === "exit") return this.close();
    if (typeof to !== "number" || !F.levels(this.b)[to]) return;
    this.onSound?.("doorIn"); this.setLevel(to);
  }
  /** 카메라가 벽 바깥쪽에 있으면 그 벽은 낮게(안이 보이게), 아니면 온전히 */
  cutWalls(force = false) {
    if (!this.walls) return; const cam = this.camera.position;
    for (const w of this.walls) {
      const n = new THREE.Vector3(0, 0, -1).applyQuaternion(w.g.quaternion), cut = cam.clone().sub(w.g.position).dot(n) > 0.2;   // n = 바깥쪽
      if (!force && w.cut === cut) continue; w.cut = cut;
      w.full.visible = !cut; w.stub.visible = cut; for (const o of w.tall || []) o.visible = !cut;
      if (w.sign) w.sign.position.y = w.signY[cut ? 1 : 0];
    }
  }
  // ---- 고르기·미리 보기
  rayAt(e) { const rc = this.touch.getBoundingClientRect(); this.ndc.set((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); this.ray.setFromCamera(this.ndc, this.camera); }
  cellAt(e) { this.rayAt(e); const p = this.ray.ray.intersectPlane(this.floorPlane, new THREE.Vector3()); if (!p) return null; const it = this.L; return { x: Math.floor(p.x + it.w / 2), z: Math.floor(p.z + it.d / 2) }; }
  anchor(c, id, rot) { const sz = F.size(id, rot); return { x: c.x - Math.floor((sz.w - 1) / 2), z: c.z - Math.floor((sz.d - 1) / 2) }; }
  tap(e) {
    if (this.ghost) {
      const c = this.cellAt(e); if (!c) return; const a = this.anchor(c, this.ghost.id, this.ghost.rot);
      if (a.x === this.ghost.x && a.z === this.ghost.z) return this.commit();   // 같은 칸을 한 번 더 = 놓기
      Object.assign(this.ghost, a); this.ghost.pin = { ...a }; this.drawGhost(); this.refreshUI(); return;
    }
    this.rayAt(e);
    const door = this.ray.intersectObjects(this.doorHits || [], false).find(h => h.object.visible);
    if (door && this.sel == null) return this.go(door.object.userData.go);
    const gid = this.sel == null ? this.gullAt(e, this.ray.intersectObjects(this.items, true).length ? ROOM_GULL_NEAR : ROOM_GULL_PICK) : null; if (gid != null && this.onTalk) { this.onTalk(gid); return; }   // 💬 갈매미를 누르면 그 갈매미와 이야기(개편 R11). 문·계단이 먼저, 가구를 고른 동안은 가구 조작

    const hit = this.ray.intersectObjects(this.items, true)[0];
    let o = hit?.object; while (o && o.userData.index === undefined) o = o.parent;
    this.sel = o ? o.userData.index : null; this.drawSel(); this.refreshUI();
    if (this.sel != null) this.status("");                                      // 고른 가구 이름은 아래 행동 줄(rsh)과 노란 빛이 알려 줌
  }
  // ---- 💬 이야기(개편 R11): 누르면 이야기, 그동안 카메라가 그 갈매미 앞으로(talkFocus.js), 끝나면 보던 시점으로
  /** 누른 곳에서 가장 가까운 이 층 갈매미 id(화면 거리, 몸 가운데·누우면 머리). 없으면 null */
  gullAt(e, pick = ROOM_GULL_PICK) {
    const p = this.tmpV, units = this.world.units; let best = null, bd = Infinity;
    for (const v of this.gulls.values()) {
      if (!v.root?.parent) continue; const u = units.find(o => o.unitId === v.id); if (!u || u.insideBuildingId !== this.b.id) continue;
      if (v.asleep && v.head) p.copy(v.head); else { v.root.getWorldPosition(p); p.y += (u.height || 0.9) * 0.5; }
      p.project(this.camera); if (p.z > 1) continue;
      const d = Math.hypot((p.x * 0.5 + 0.5) * innerWidth - e.clientX, (-p.y * 0.5 + 0.5) * innerHeight - e.clientY); if (d < bd) { bd = d; best = v.id; }
    }
    return bd <= pick ? best : null;
  }
  /** 이야기 시작: 갈매미는 제자리(앉았거나 누웠으면 그대로, 서 있으면 카메라 쪽으로 돎) */
  talkStart(id) {
    const v = this.gulls.get(id), G = this.life.get(id), u = this.world.units.find(o => o.unitId === id); if (!v?.root?.parent || !u) return false;
    this.talk ||= new TalkFocus(this.camera, this.controls.target, this.talkOcc()); this.talk.onDone = () => { this.controls.enabled = true; if (this.isOpen) this.fit(); };
    const p = new THREE.Vector3(); v.root.getWorldPosition(p); const still = !G || G.mode === "bed" || G.anim === "Sit" || !!G.seat;
    const dir = still && G && G.mode !== "bed" ? new THREE.Vector3(Math.sin(G.yaw), 0, Math.cos(G.yaw)) : this.camera.position.clone().sub(p).setY(0);
    this.talkId = id; this.controls.enabled = false;
    const d = this.talk.start(p, G?.mode === "bed" ? u.height || 0.6 : modelH(v.root, u.height || 0.9), dir, { still: still && G?.mode !== "bed", self: v.root, lie: G?.mode === "bed" && v.head ? v.head : null, cover: G?.mode === "bed" ? [v.blanket] : null });   // 누웠으면 베개 위 얼굴   // 벽·가구에 안 가리는 자리
    if (G) { G.talk = true; G.talkYaw = still ? null : Math.atan2(d.x, d.z); } return true;
  }
  /** 💬 이야기 카메라 가림 살피기: 이 방의 벽·붙박이·가구(갈매미는 뺌) */
  talkOcc() { const under = o => !!o.userData?.noTalkOcc;   // 다른 갈매미도 가리는 것으로 셈(이야기하는 갈매미만 self로 뺌)
    const camOk = c => (this.walls || []).every(w => { const n = new THREE.Vector3(0, 0, -1).applyQuaternion(w.g.quaternion), d = n.x * (c.x - w.g.position.x) + n.z * (c.z - w.g.position.z); return d < -0.25 || d > 0.35; });   // 카메라가 벽 속이나 벽에 바짝 붙지 않게(벽 자르기 0.2 m 둘레)
    return { roots: () => [this.root], skip: under, camOk }; }
  talkEnd() { const G = this.talkId != null && this.life.get(this.talkId); if (G) { G.talk = false; G.talkYaw = null; } this.talkId = null; this.talk?.end(); }
  hover(e) { const c = this.cellAt(e); if (!c) return; Object.assign(this.ghost, this.anchor(c, this.ghost.id, this.ghost.rot)); this.drawGhost(); this.syncGo(); }
  /** ✅ 놓기 단추 색만 지금 자리에 맞춤(마우스로 움직일 때 판 전체를 다시 그리지 않게) */
  syncGo() { const b = this.ui.querySelector(".racts .commit"); if (b && b.classList.contains("go") !== !!this.ghostOk) b.classList.toggle("go", !!this.ghostOk); }
  startPlace(id) { const it = this.L; this.sel = null; this.ghost = { id, rot: 0, x: Math.floor(it.w / 2), z: Math.floor(it.d / 2), moving: null }; this.ghost.pin = { x: this.ghost.x, z: this.ghost.z }; this.drawSel(); this.drawGhost(); this.refreshUI(); this.status(""); }
  startMove() { const o = this.L.furniture[this.sel]; if (!o) return; this.ghost = { id: o.id, rot: o.rot, x: o.x, z: o.z, moving: this.sel, pin: { x: o.x, z: o.z } }; this.items[this.sel].visible = false; this.sel = null; this.drawSel(); this.drawGhost(); this.refreshUI(); this.status("옮길 칸을 누르세요"); }
  rotate() {
    if (this.ghost) { this.ghost.rot = (this.ghost.rot + 1) % 4; this.drawGhost(); this.refreshUI(); return; }
    if (this.sel == null) return; const o = this.L.furniture[this.sel];
    for (let k = 1; k <= 3; k++) if (F.move(this.world, this.b, this.sel, o.x, o.z, (o.rot + k) % 4, this.li)) { const s = this.sel; this.build(); this.sel = s; this.drawSel(); return; }
    this.status("돌릴 자리가 없어요");
  }
  commit() {
    const g = this.ghost, ok = g.moving != null ? F.move(this.world, this.b, g.moving, g.x, g.z, g.rot, this.li) : F.place(this.world, this.b, g.id, g.x, g.z, g.rot, this.li);
    if (!ok) { this.onSound?.("no"); return this.status("여기엔 놓을 수 없어요"); }   // 까닭은 빨간 미리 보기가 보여 줌
    this.onSound?.("furniture"); this.status(""); this.ghost = null; this.build(); this.refreshUI();
  }
  /** 🪄 정리하기: 갈매미가 알아서 놓은 가구만 벽·앞면·길을 보고 다시 놓음(world/furniture.js relayout) */
  tidy() {
    const r = F.relayout(this.world, this.b); this.sel = null; this.ghost = null; this.build(); this.refreshUI(); this.onSound?.("furniture");
    this.status(r.moved ? `가구 ${r.moved}개를 정리했어요${r.stashed.length ? `. 자리가 없는 ${r.stashed.length}개는 창고에 넣었어요` : ""}` : "이미 잘 정리돼 있어요");
  }
  /** 🛋️ 고른 가구 쓰게 하기(침대 = 지친 주민 재우기, 의자·책장 = 방 안 갈매미가 씀). 결과는 아래 알림 줄에 */
  useSel() { const o = this.sel != null ? this.L.furniture[this.sel] : null; if (!o) return; const r = this.world.useFurniture?.(this.b, o); if (r) this.status(r.say); this.gullT = 0; this.refreshUI(); }
  stow() { if (this.sel == null) return; const id = this.L.furniture[this.sel].id; F.stow(this.world, this.b, this.sel, this.li); this.sel = null; this.build(); this.refreshUI(); this.status(`${FURNITURE[id].name}을 집 창고에 넣었어요`); }
  cancel() { this.ghost = null; this.sel = null; this.build(); this.refreshUI(); this.status(""); }
  drawSel() {
    this.items?.forEach((g, i) => g.traverse(m => { if (m.isMesh && m.material.emissive) { if (!m.userData.baseMat) m.userData.baseMat = m.material; m.material = i === this.sel ? selMat(m.userData.baseMat) : m.userData.baseMat; } }));
  }
  drawGhost() {
    if (this.ghostObj) { this.root.remove(this.ghostObj); this.ghostObj = null; }
    const g = this.ghost; this.grid.material.opacity = g || this.sel != null ? 0.3 : 0.12; if (!g) return;
    const ok = g.moving != null ? F.fits(this.L, g.id, g.x, g.z, g.rot, g.moving) : F.fits(this.L, g.id, g.x, g.z, g.rot);
    const obj = furnitureModel(g.id), tint = new THREE.MeshBasicMaterial({ color: ok ? 0x6fdc8c : 0xff6b6b, transparent: true, opacity: 0.55, depthWrite: false });
    const paint = () => obj.traverse(m => { if (m.isMesh) { m.material = tint; m.castShadow = false; } }); paint(); obj.userData.noToon = true;
    obj.userData.ready?.then(() => { if (this.ghostObj === obj) paint(); });     // 모델로 바뀐 뒤에도 미리보기 색(초록·빨강)
    obj.position.copy(this.cellCenter(g.x, g.z, F.size(g.id, g.rot))); obj.rotation.y = -g.rot * Math.PI / 2; this.root.add(obj); this.ghostObj = obj; this.ghostOk = ok;
  }
  // ---- 아래 판(가구·바닥·벽지)
  refreshUI() {
    const w = this.world, b = this.b, it = this.L, list = this.ui.querySelector(".rlist"), act = this.ui.querySelector(".racts"); list.innerHTML = ""; act.innerHTML = ""; list.classList.remove("empty");
    const nm = id => w.units.find(u => u.unitId === id)?.name, mates = (b.mates || []).map(nm).filter(Boolean);
    const head = roomHeadOf(BUILDINGS[b.defId].name, { owner: nm(b.owner) || null, mates, count: residentsOf(b).length, cap: homeCap(b) }, F.comfort(b));   // 머리 줄(roomUi.js)
    this.ui.querySelector(".rtitle").textContent = head.title; this.ui.querySelector(".rsub").textContent = head.sub; this.ui.querySelector(".rname").title = head.sub;   // 세로 폰은 주인 줄을 숨기고 누르면(툴팁) 보임
    const pills = this.ui.querySelector(".rpills"); pills.innerHTML = "";
    for (const p of head.pills) { const e = rel("span", "rpill " + p.key); e.setAttribute("aria-label", p.label); e.title = p.label; const i = rel("span", "", p.icon); i.setAttribute("aria-hidden", "true"); e.append(i, rel("b", "", p.text)); pills.appendChild(e); }
    this.ui.querySelector(".rwho").textContent = this.whoLine();
    for (const t of this.ui.querySelectorAll(".rtabs button[data-tab]")) { const on = t.dataset.tab === this.tab; t.classList.toggle("on", on); t.setAttribute("aria-selected", String(on)); }
    const lvBox = this.ui.querySelector(".rlevels"), ls = F.levels(b); lvBox.innerHTML = ""; lvBox.hidden = ls.length < 2; lvBox.classList.toggle("many", ls.length > 3);   // 층(방)이 하나면 나눔 단추 없음
    if (ls.length > 1) ls.forEach((L, i) => { const bt = rel("button", "k-segb" + (i === this.li ? " on" : ""), levelIcon(L.name)); bt.type = "button"; bt.setAttribute("aria-label", L.name); bt.dataset.tip = L.name;   // 층 탭은 그림 + 층 숫자(이름은 읽어 주기·툴팁)
      const fl = levelFloor(L.name); if (fl) { const sp = rel("sup", "rfl", String(fl)); sp.setAttribute("aria-hidden", "true"); bt.appendChild(sp); } bt.setAttribute("role", "tab"); bt.setAttribute("aria-selected", String(i === this.li)); bt.onclick = () => this.setLevel(i); lvBox.appendChild(bt); });
    if (this.tab === "furniture") {
      const av = F.available(w, b), ids = Object.keys(av);
      for (const id of ids) {                                                        // 가구 카드: 색 · 이름 · 개수 · 크기 · 아늑함(글자로 — 툴팁에 기대지 않음)
        const f = FURNITURE[id], bag = av[id].from !== "stash", c = furniCardOf(f, av[id].n, bag), bt = rel("button", "fcard" + (this.ghost?.id === id && this.ghost.moving == null ? " on" : "")), sw = rel("i", "fsw");
        bt.type = "button"; sw.style.background = "#" + (f.colors?.[0] ?? 0xcccccc).toString(16).padStart(6, "0"); sw.setAttribute("aria-hidden", "true");
        const top = rel("span", "fnm"); top.append(rel("b", "", c.name), rel("span", "fn", c.count));
        const meta = rel("span", "fmeta"); meta.append(rel("span", "fsz", c.size), rel("span", "fcf", `🛋️ ${c.comfort}`)); if (bag) meta.append(rel("span", "fbag", "🎒 가방"));
        bt.append(sw, top, meta); bt.setAttribute("aria-label", `${c.name} ${c.count}, ${c.size}, 아늑함 ${c.comfort}${bag ? ", 마을 가방" : ""}`);
        if (bag) bt.dataset.tip = `${roomFurniSource(av[id].item)}, 마을 가방에 있어요`;
        bt.onclick = () => this.startPlace(id); list.appendChild(bt); }
      if (!ids.length) { list.classList.add("empty");                                                             // 가구가 없으면: 어디서 얻는지 + 🏵️ 도장 가게 바로가기(편의성 점검 10번) · 바닥·벽지는 탭에서 바꿀 수 있음
        { const e = rel("span", "dim", "놓을 가구가 없어요"); e.title = `${w.shopB() ? "집주인이 돈이 모이면 잡화점에서 사 와요." : "별 2개 마을이 되어 잡화점이 생기면 집주인이 가구를 사 와요."} 도장 가게나 낚시, 축제에서 얻은 가구도 놓을 수 있어요.`; list.appendChild(e); }   // 어디서 얻는지 긴 글은 툴팁으로만(2026-12-08)
        if (this.onShop) { const sb = rel("button", "go", "🏵️ 도장 가게 보기"); sb.onclick = () => { this.close(); this.onShop(); }; list.appendChild(sb); } }
    } else {
      const table = this.tab === "floor" ? FLOORS : WALLPAPERS, key = this.tab === "floor" ? "floor" : "wallpaper";
      for (const [id, d] of Object.entries(table)) { const bt = rel("button", "fcard sw1" + (it[key] === id ? " on" : "")); bt.type = "button"; bt.setAttribute("aria-pressed", String(it[key] === id));
        const sw = rel("i", "fsw"); sw.style.background = "#" + d.color.toString(16).padStart(6, "0"); sw.setAttribute("aria-hidden", "true"); const top = rel("span", "fnm"); top.append(rel("b", "", d.name)); bt.append(sw, top);
        bt.onclick = () => { it[key] = id; this.build(); this.refreshUI(); w.emit?.("furniture", { b }); }; list.appendChild(bt); }   // 바닥·벽지는 층마다
    }
    // 고른 가구·놓는 가구 줄: 이름 + 아늑함, 그 아래 행동 단추(그림 + 낱말). 주요 행동(옮기기·놓기)은 맨 앞, 치우기는 빨간 테
    const cur = this.ghost ? FURNITURE[this.ghost.id] : this.sel != null ? FURNITURE[this.L.furniture[this.sel]?.id] : null;
    this.ui.classList.toggle("picking", !!cur);
    const rb = this.ui.querySelector(".rbottom"), mo = this.ui.querySelector(".rmore"), open = !!this.listOpen;
    if (rb) rb.classList.toggle("open", open); if (mo) { mo.setAttribute("aria-expanded", String(open)); mo.setAttribute("aria-label", open ? "목록 접기" : "목록 펼치기"); }
    if (cur) { const h = rel("div", "rsh"); h.append(rel("b", "", cur.name), rel("span", "fcf", `🛋️ +${cur.comfort || 0}`)); act.appendChild(h); }
    const selO = !this.ghost && this.sel != null ? it.furniture[this.sel] : null;
    if (selO && cur) act.appendChild(rel("div", "rfn", furniFnOf(cur, w.units.find(u => u.insideBuildingId === b.id && u.useFurni === selO) || null)));   // 고른 가구가 하는 일 · 지금 쓰는 갈매미
    const row = rel("div", "rbtns"), run = { cancel: () => this.cancel(), rotate: () => this.rotate(), commit: () => this.commit(), move: () => this.startMove(), stow: () => this.stow(), tidy: () => this.tidy(), use: () => this.useSel() };
    const addRot = () => { const bt = rel("button", "rotObj"); bt.type = "button"; bt.innerHTML = `${objTurnSvg()}<span class="rl">돌리기</span>`; bt.setAttribute("aria-label", "가구 방향 돌리기"); bt.dataset.tip = "가구를 시계 방향으로 90° 돌려요. R 키로도 돼요"; bt.onclick = run.rotate; row.appendChild(bt); };   // 섬의 건물 돌리기와 같은 주황 고리 그림
    for (const a of roomActsOf({ ghost: !!this.ghost, ghostOk: !!this.ghostOk, sel: this.sel != null, use: selO && cur?.use || null, hasAuto: F.allFurniture(b).some(o => !o.hand) })) {
      if (a.key === "rotate") { addRot(); continue; }
      const bt = rel("button", [a.key, a.kind === "main" ? "go" : "", a.kind === "danger" ? "stow" : ""].filter(Boolean).join(" ")); bt.type = "button";
      const ic = rel("span", "ri", a.icon); ic.setAttribute("aria-hidden", "true"); bt.append(ic, rel("span", "rl", a.label)); bt.onclick = run[a.key]; row.appendChild(bt);
    }
    if (row.childElementCount) act.appendChild(row);
    if (this.isOpen) requestAnimationFrame(() => this.refit());                     // 아래 판 높이가 바뀌면 방을 다시 맞춤
  }
  // ---- 방 안의 갈매미: 집에 들어온 갈매미를 그 층에 보여 주고 가구를 씀(침대 = 누워 자기, 의자·소파 = 앉기, 책장 = 앞에 서서 읽기, 없으면 방에 서 있기)
  /** 방 안 갈매미 모습: 처음에 받아 둔 메모리 캐시(this.chars = GullPool)의 모델을 복제(다시 받지 않음).
   *  아직 없으면 root 없이 두고(캡슐 없음) syncGulls가 다시 볼 때마다 캐시를 확인 — 오면 바꿔 끼움(누운 몸 크기·날개·옷·이불은 그때 잼).
   *  (예전 버그: 없으면 root 없이 굳어 다시 보지 않아 방에 갈매미가 안 나왔음) */
  gullModel(u) {
    let v = this.gulls.get(u.unitId);
    if (!v) { v = { root: null, id: u.unitId }; this.gulls.set(u.unitId, v); }
    if (v.root && v.form !== formOf(u)) { v.root.parent?.remove(v.root); v.blanket?.parent?.remove(v.blanket); v.root = null; }   // 변신했으면 새 모습으로
    if (!v.root) { const ch = this.chars?.get?.(formOf(u)); if (ch) { this.useModel(v, ch); v.form = formOf(u); } }
    return v;
  }
  useModel(v, ch) {
    const root = SkeletonUtils.clone(ch.root), mixer = new THREE.AnimationMixer(root), acts = {};
    for (const [k, a] of Object.entries(ch.acts)) acts[k] = mixer.clipAction(a.getClip());
    for (const k of ["Jump", "Attack"]) if (acts[k]) { acts[k].setLoop(THREE.LoopOnce, 1); acts[k].clampWhenFinished = true; }   // 깡충·파닥파닥은 한 번만(복제한 동작은 반복으로 돌아가 있음)
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    v.root?.parent?.remove(v.root); v.blanket?.parent?.remove(v.blanket);              // 다음 syncGulls가 모델을 그 자리에 놓음(누운 몸 크기·날개·옷·이불도 그때 잼)
    Object.assign(v, { root, mixer, acts, cur: null, wear: null, wings: null, lying: null, blanket: null, blanketFor: null, sipKey: null, sipPhase: 0, sipCup: null });   // sipPhase 0: 탁자에 서면 바로 한 모금
    this.gullT = 0;
  }
  /** 동작 바꾸기(0.25초 섞음). 같은 동작이면 배속만 바꿈. seq가 바뀌면 같은 동작도 처음부터(깡충을 두 번) */
  play(v, key, speed = 1, seq = 0) {
    const a = v.acts?.[key]; if (!a) return;
    if (v.cur === key && (v.seq ?? 0) === seq) { a.timeScale = speed; return; }
    if (v.cur !== key) v.acts[v.cur]?.fadeOut(0.25);
    a.reset().fadeIn(0.25).play(); a.timeScale = speed; v.cur = key; v.seq = seq;
  }
  /** 1초마다: 안에 있는 갈매미를 생활(roomLife.js)에 맞추고 모델을 이 층에 붙이거나 뗌. 위치·방향·동작은 update가 매 프레임 생활에서 가져옴.
   *  침대 쓰는 갈매미(낮잠·아파서)만 여기서 눕힘(누운 몸 크기·이불) — 생활은 침대 옆까지 걸어온 뒤 mode "bed"로 넘김 */
  syncGulls() {
    const w = this.world, b = this.b, inside = w.units.filter(u => u.insideBuildingId === b.id), life = this.life;
    life.sync(inside, F.levels(b), w.time || 0, this.li);
    for (const [id, v] of this.gulls) if (!life.get(id)) { v.root?.parent?.remove(v.root); v.blanket?.parent?.remove(v.blanket); }   // 나갔음(입구까지 걸어가 사라진 뒤)
    let waiting = 0;
    for (const u of inside) {
      const v = this.gullModel(u), G = life.get(u.unitId), o = u.useFurni;
      if (!v.root) { if (G?.li === this.li) waiting++; continue; }                  // 이 층에 있어야 할 갈매미의 모델이 아직 없음 → 「불러오는 중」(생활은 그동안에도 흘러감)
      if (!this.isOpen || !G) continue;
      if (G.li !== this.li) { if (v.root.parent) v.root.parent.remove(v.root); v.blanket?.parent?.remove(v.blanket); continue; }
      if (!v.root.parent) { this.root.add(v.root); this.toon.sweep(v.root); }
      const r = v.root;
      v.wear ||= ["scarf", "coat"].map(k => [k, r.getObjectByName("wear_" + k)]).filter(([, m]) => m);   // 복제는 복제할 때의 보이기를 굳혀 둠 → 입은 옷(u.wear)대로 다시
      for (const [k, m] of v.wear) m.visible = u.wear?.neck === k || u.wear?.body === k;
      v.asleep = G.mode === "bed" && !!o && FURNITURE[o.id]?.use === "sleep";
      if (v.blanket?.parent && !v.asleep) v.blanket.parent.remove(v.blanket);
      if (!v.asleep) continue;
      const f = FURNITURE[o.id], sz = F.size(o.id, o.rot), c = this.cellCenter(o.x, o.z, sz), yaw = -o.rot * Math.PI / 2;
      // 누워서 이불 덮고 자기: 갈매미마다 몸 크기를 재서 머리를 베개(머리 끝 z −0.8)에 맞추고 이불도 몸에 맞춤
      this.play(v, "Idle", 0.35); v.wings ||= WING_BONES.map(n => v.root.getObjectByName(n)).filter(Boolean);
      const m = v.lying ||= measureLying(v), len = m.zMax - m.zMin, fx = Math.sin(yaw), fz = Math.cos(yaw);
      const top = Math.max(-0.8, PILLOW_END - SHOULDER * len), shift = top - m.zMin;   // 머리 끝 z −0.8. 몸이 짧으면(미니) 어깨가 베개 바로 앞에 오게(이불이 베개를 덮지 않게)
      r.position.set(c.x + fx * shift, 0.52, c.z + fz * shift); r.rotation.set(-Math.PI / 2, yaw, 0, "YXZ");
      const z0 = Math.max(PILLOW_END - 0.03, Math.min(top + SHOULDER * len, m.wingZ + shift - 0.1));   // 어깨(날개 뿌리 조금 앞)부터 덮음(몸이 긴 자이언트는 날개가 머리 쪽). 베개 위는 안 덮음(미니 머리가 가려짐)
      const fit = { z0, zFeet: m.zMax + shift, peak: Math.max(0.04, m.yM - BLANKET_BASE + 0.03), halfW: m.xM, len };
      const hz = top + 0.18 * len; v.head = new THREE.Vector3(c.x + fx * hz, Math.max(m.headY, m.yM) + 0.12, c.z + fz * hz);   // 말풍선 자리(머리 위)
      if (!v.blanket || v.blanketFor !== o.id) { v.blanket?.parent?.remove(v.blanket); v.blanket = makeBlanket(f.colors?.[2] ?? 0x9fb7c9, fit); v.blanketFor = o.id; }
      v.blanket.position.set(c.x, BLANKET_BASE, c.z); v.blanket.rotation.y = yaw; if (!v.blanket.parent) { this.root.add(v.blanket); this.toon.sweep(v.blanket); }
    }
    this.waiting = waiting; this.waitEl.hidden = !(waiting && this.isOpen); this.placeGulls();   // 막 붙인 모델도 이번 프레임에 제자리(원점에 한 번 보이지 않게)
  }
  /** 매 프레임: 생활(roomLife.js)의 위치·방향·동작을 모델에 옮김(침대에 누운 갈매미는 syncGulls가 놓음). 새로 만드는 것 없음 */
  placeGulls() {
    const L = this.L, life = this.life;
    for (const v of this.gulls.values()) {
      const G = life.get(v.id), r = v.root; if (!G || !r?.parent || G.mode === "bed") continue;
      r.position.set(G.x - L.w / 2, G.y, G.z - L.d / 2); r.rotation.set(0, G.yaw, 0);
      if (v.blanket?.parent) v.blanket.parent.remove(v.blanket);                     // 침대에서 일어남
      v.asleep = false; this.play(v, G.anim, G.animSpeed, G.onceT > 0 ? G.animSeq : 0);
      setSip(v, G.act === "table" && G.mode === "stop" ? "idle" : null);         // ☕ 탁자 앞(☕ 하기)에서 서서 한 모금(render/sip.js)
    }
  }
  /** 「지금 안에」 줄: 갈매미마다 지금 보이는 하기(생활의 자리 이름). 걷는 중엔 이름만 — 시뮬이 고른 가구 이름을 늘 붙이면 창가에 선 갈매미가 「책 읽기」로 나왔음 */
  whoLine() {
    const inside = this.world.units.filter(u => u.insideBuildingId === this.b.id);
    return inside.length ? `지금 안에: ${inside.map(u => { const G = this.life.get(u.unitId); return G?.label ? `${u.name} ${G.icon} ${G.label}` : u.name; }).join(", ")}` : "";
  }
  /** 방 안 갈매미 말풍선: 이 방에 보이는 갈매미의 말(u.emoteText)을 머리 위에. 누워 자면 머리(베개) 쪽 위. 수다 말이 가장 먼저, 그다음 시뮬 말, 없으면 생활의 혼잣말.
   *  시뮬 말 중 책 읽기 말은 책장 앞에 있을 때만(bubbleFits). 나가는 중인 갈매미(시뮬에선 밖)는 생활의 말만 */
  drawBubbles() {
    const W = innerWidth, H = innerHeight, seen = this.seen, p = this.tmpV; seen.clear();
    const units = this.world.units;
    for (const v of this.gulls.values()) {
      const id = v.id, e = this.bubbleFor(id), G = this.life.get(id); let u = null; for (let i = 0; i < units.length; i++) if (units[i].unitId === id) { u = units[i]; break; }
      seen.add(id);
      const here = !!u && u.insideBuildingId === this.b.id, said = G && G.sayT > 0 ? G.say : "", chat = said && G.sayChat ? said : "";   // 수다 말은 시뮬 말보다 먼저(가리면 수다로 안 보임)
      const sim = !chat && here && u.emoteT > 0 && u.emoteText && bubbleFits(u.emoteText, G) ? u.emoteText : "", text = chat || sim || said, show = !!(v.root?.parent && (here || G?.leaving) && text); e.hidden = !show; if (!show) { e.dataset.t = ""; continue; }
      const lying = Math.abs(v.root.rotation.x) > 0.5, h = u?.height || 0.9; v.root.getWorldPosition(p);
      if (lying && v.head) p.copy(v.head); else p.y += h + (v.cur === "Sit" ? 0.12 : 0.2);   // 머리 위(키는 모습마다: 미니는 낮게, 자이언트는 높게). 앉으면 몸이 내려앉음
      const dist = this.camera.position.distanceTo(p); p.project(this.camera); if (p.z > 1) { e.hidden = true; continue; }
      if (e.dataset.t !== text) {
        e.dataset.t = text; e.textContent = text; const think = text.startsWith("💭"), icon = [...text].length <= 2 || /^(…|zZ…|!\?)$/.test(text);
        e.className = "emote" + (think ? " think" : icon ? " icon" : ""); void e.offsetWidth; e.classList.add("pop");
      }
      e.style.left = `${(p.x * 0.5 + 0.5) * W}px`; e.style.top = `${(-p.y * 0.5 + 0.5) * H}px`;
      e.style.setProperty("--s", THREE.MathUtils.clamp(1.35 - dist / 25, 0.8, 1.2).toFixed(2)); e.style.opacity = Math.min(1, (sim ? u.emoteT : G.sayT) / 0.3).toFixed(2);
    }
    for (const [id, e] of this.bubbles) if (!seen.has(id)) e.hidden = true;
  }
  /** 방 조명: 바깥 시간대(daylight.glow, main이 this.daylight로 넣어 줌) × 이 집 전기(world.powered). 풍차 완공·철거·해 짐을 몇 초에 걸쳐 따라감(움직임 줄이기면 빨리) */
  relight(dt) {
    const want = this.world?.powered?.(this.b) ? 1 : 0, glow = this.daylight?.glow ?? 0;
    if (this.pw == null || dt == null) { this.pw ??= want; this.gl ??= glow; }
    else { const k = Math.min(1, dt * (this.calm ? 8 : 1.5)); this.pw += (want - this.pw) * k; this.gl += (glow - this.gl) * k; }
    const o = this.lit = roomLight(this.gl, this.pw, this.lit);
    this.hemi.color.setRGB(...o.sky); this.hemi.groundColor.setRGB(...o.ground); this.hemi.intensity = o.hemi;
    this.sun.color.setRGB(...o.key); this.sun.intensity = o.keyI; this.scene.background.setRGB(...o.bg);
    for (const l of this.lamps || []) l.intensity = 2.5 * o.lamp;
    for (const sh of this.shades || []) for (const m of [sh.material, sh.material.userData.src]) if (m) m.emissiveIntensity = 0.6 * o.lamp;
    for (const w of this.wins || []) for (const m of [w.material, w.material.userData.src]) if (m) { m.color.setRGB(...o.win); m.emissive.setRGB(...o.winE); m.emissiveIntensity = o.winI; }
    const el = this.ui.querySelector(".rpow"); if (el && el.hidden === o.dark) { el.textContent = "💡"; el.title = ROOM_DARK_WHY; el.setAttribute("aria-label", ROOM_DARK_WHY); el.hidden = !o.dark; }   // 전기 없음: 글 줄 대신 꺼진 전구 그림(어두운 방 자체가 알려 줌, 까닭은 툴팁·읽어 주기)
  }
  get calm() { try { return (this.calmQ ??= matchMedia("(prefers-reduced-motion: reduce)")).matches; } catch { return false; } }
  bubbleFor(id) { let e = this.bubbles.get(id); if (!e) { e = document.createElement("div"); e.className = "emote"; e.hidden = true; this.bubbleBox.appendChild(e); this.bubbles.set(id, e); } return e; }
  update(dt) {
    if (!this.isOpen) return; const talking = !!this.talk?.active; if (!talking) this.controls.update(); this.cutWalls();
    this.breath = (this.breath || 0) + dt;
    const life = this.life; life.calm = this.calm; life.step(dt); if (life.dirty) { life.dirty = false; this.gullT = 0; }   // 침대에 닿은 갈매미는 바로 눕힘
    this.placeGulls();
    if (talking) { const tv = this.talkId != null && this.gulls.get(this.talkId); if (tv?.root?.parent) this.talk.follow(tv.root.getWorldPosition(this.tmpV)); this.talk.step(dt, this.calm); }   // 💬 이야기 카메라(방 맞추기는 끝난 뒤에)
    for (const v of this.gulls.values()) { if (v.root?.parent) v.mixer?.update(dt); if (v.blanket?.parent) v.blanket.scale.y = 1 + 0.04 * Math.sin(this.breath * 1.6);   // 이불이 숨 쉬듯 오르내림
      for (const w of v.wings || []) w.scale.setScalar(v.asleep ? v.lying?.wingScale ?? 0.55 : 1); }          // 자는 동안 날개를 몸 쪽으로 접어 이불 밖으로 안 나오게(기본 갈매미: 날개 끝 x 0.43 → 0.34 m)
    this.sipSteam.update([...this.gulls.values()].filter(v => v.sipKey && v.root?.parent).map(v => ({ root: v.root, cup: v.sipCup ||= v.root.getObjectByName("sipCup"), k: steamOf(v) })), this.breath);
    this.drawBubbles(); this.relight(dt);
    if ((this.gullT = (this.gullT ?? 0) - dt) <= 0) { this.gullT = this.waiting ? 0.25 : 1; this.syncGulls(); }   // 모델을 기다리는 동안은 자주 확인(오면 0.25초 안에 그림)
    if (talking || this.talk?.active) { /* 이야기 중엔 방 맞추기를 쉼 */ } else if (Math.abs(innerWidth / innerHeight - (this.lastAspect || 0)) > 0.01) this.fit(); else if ((this.refitT = (this.refitT ?? 0) - dt) <= 0) { this.refitT = 0.5; this.refit(); }   // 화면을 돌리면 다시 맞춤
    if (this.whoT === undefined || (this.whoT -= dt) <= 0 || this.whoSeq !== life.labelSeq) { this.whoT = 1; this.whoSeq = life.labelSeq; const t = this.whoLine(), el = this.ui.querySelector(".rwho"); if (el.textContent !== t) el.textContent = t; }   // 보이는 하기가 바뀌면 바로(걷기 시작하면 이름만)
  }
}
const selCache = new Map();
function selMat(m) { if (!selCache.has(m)) { const s = m.clone(); s.emissive = new THREE.Color(0xffd36b); s.emissiveIntensity = 0.45; selCache.set(m, s); } return selCache.get(m); }
// 들여다보기(render/peek.js)가 같은 누운 자세·이불을 씀
