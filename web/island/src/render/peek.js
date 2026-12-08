// 들여다보기(공공 건물 안): 섬에서 카페·병원·시장·은행의 문을 누르면 섬 대신 그 건물 안을 3D로 보여 줌. 아래 판 없이 3D + 머리 아이콘 + 말풍선만.
//  · 안 모양은 world/interiors.js 표(읽기 전용, 저장 안 함 — b.interior·F.room을 안 씀)
//  · 갈매미 자리·동작은 render/peekLife.js(시뮬 상태 + 사건 버퍼 world/peekLog.js의 실제 사건만)
//  · 폰에서 읽기 쉽게(비평 4절): 카메라를 방 전체가 아니라 갈매미가 있는 곳에 맞춤 · 앞쪽 높은 가구는 반투명 · 머리 아이콘은 늘 보임 · 글씨 13/15/16/19 · 누르는 곳 44px 이상
//  · 나가는 길 하나: 머리 판 「나가기」(문 「밖으로」를 눌러도 같음). Esc도 나감
//  · 그리기 호출: 붙박이·가구는 재질마다 한 덩이로 합침(BufferGeometryUtils) → 장면 하나 150번 아래
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FLOORS, WALLPAPERS, BUILDINGS, FURNITURE } from "../data/catalog.js";
import { interiorOf, peekDoorCell, exhibitsOf } from "../world/interiors.js";
import { DONATE_KINDS } from "../world/aquarium.js";
import { BREAD_PRICE } from "../world/World.js";
import { peekLine } from "../world/peekLog.js";
import { cafeQueueOf } from "../world/cafe.js";
import { dealQueueOf } from "../world/counter.js";
import { furnitureModel } from "./furniture.js";
import { Toon } from "./toon.js";
import { formOf } from "../world/evolve.js";
import { roomLight } from "./roomLight.js";
import { roomFreeRect, roomFitStep } from "../ui/roomUi.js";
import { measureLying, makeBlanket, WING_BONES, PILLOW_END, SHOULDER, BLANKET_BASE } from "./room.js";
import { PeekLife, PL, VISIT_KINDS, ateOf, staffStepH } from "./peekLife.js";
import { TalkFocus, modelH } from "./talkFocus.js";
import { SipSteam, setSip, steamOf } from "./sip.js";
import { josa } from "../util.js";
import { UI_FONT_FAMILY } from "../ui/fontStack.js";

const PK_WALL_H = 2.4, PK_TAP_PX = 8, PK_FRONT_FADE = 0.35, PK_GULL_PICK = 56;   // 갈매미 누르기: 화면 56px 안
const PK_FOV_PORTRAIT = 36;   // 세로 폰: 좁은 화각(멀리서) — 앞줄이 덜 커지고 안쪽 갈매미가 덜 작아짐(넓은 화각 50이면 뒤쪽 갈매미가 20px대)
const PK_CSS = `
#peekTouch { position: fixed; inset: 0; z-index: var(--z-roomtouch); touch-action: none; }
#peek { position: fixed; left: var(--safe-l); right: var(--safe-r); top: var(--safe-t); z-index: var(--z-room); pointer-events: none; }
#peek .pkhead { pointer-events: auto; display: flex; flex-direction: column; gap: var(--s-2); padding: var(--s-2); border-radius: calc(16*var(--u)); background: color-mix(in srgb, var(--c-surface, #fffaf2) 94%, transparent); box-shadow: var(--e-1); max-width: calc(560*var(--u)); }
#peek .pktop { display: flex; align-items: center; gap: var(--s-2); min-width: 0; }
#peek .pkexit { flex: none; min-height: max(44px, var(--hit)); min-width: max(44px, var(--hit)); padding: 0 var(--s-3); border-radius: calc(12*var(--u)); font-weight: 700; font-size: var(--fs-body); background: var(--c-btn); box-shadow: var(--e-1); white-space: nowrap; }
#peek .pkname { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; line-height: var(--lh-tight); }
#peek .pktitle { font-size: var(--fs-title); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#peek .pksub { font-size: max(13px, var(--fs-cap)); color: var(--c-ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#peek .pkpills { flex: none; display: flex; gap: var(--s-1); }
#peek .pkpill { display: inline-flex; align-items: center; gap: calc(3*var(--u)); min-height: calc(32*var(--u)); padding: 0 calc(10*var(--u)); border-radius: var(--r-pill); background: var(--c-surface-2); font-size: var(--fs-sm); white-space: nowrap; }
#peek .pkwho, #peek .pknow { font-size: var(--fs-sm); color: var(--c-ink-2); padding: 0 var(--s-1); line-height: var(--lh-tight); word-break: keep-all; }
#peek .pknow { color: var(--c-ink); } #peek .pkwho:empty, #peek .pknow:empty { display: none; }
#peek .pkempty { font-size: var(--fs-body); font-weight: 700; padding: 0 var(--s-1); word-break: keep-all; } #peek .pkempty:empty { display: none; }
#peek .pkhelp { align-self: flex-start; min-height: max(44px, var(--hit)); padding: 0 var(--s-3); border-radius: calc(12*var(--u)); font-weight: 700; font-size: var(--fs-body); background: #ffd89a; box-shadow: var(--e-1); white-space: nowrap; } #peek .pkhelp[hidden] { display: none !important; }
.peekTags { position: fixed; inset: 0; pointer-events: none; z-index: var(--z-roombubble); }
.pkTag { position: absolute; transform: translate(-50%, -100%); display: inline-flex; align-items: center; gap: calc(3*var(--u)); padding: calc(1*var(--u)) calc(8*var(--u)) calc(1*var(--u)) calc(4*var(--u)); border-radius: var(--r-pill); background: rgba(255,253,248,.94); box-shadow: 0 1px 3px rgba(40,30,20,.25); white-space: nowrap; }
.pkTag .ic { font-size: var(--fs-icon); line-height: 1.15; } .pkTag .nm { font-size: max(13px, var(--fs-cap)); font-weight: 700; color: #4a3a2a; }
.peekTags .emote { z-index: 1; } .pkTag[hidden], .peekTags .emote[hidden], .pkHint[hidden], #peek[hidden], #peekTouch[hidden], .peekTags[hidden] { display: none !important; }
.pkDoor { position: absolute; transform: translate(-50%, -100%); min-height: 44px; min-width: 44px; padding: 0 calc(12*var(--u)); border-radius: var(--r-pill); border: 0; background: rgba(255,253,248,.95); color: #4a3a2a; font-weight: 700; font-size: var(--fs-sm); box-shadow: var(--e-1); pointer-events: auto; white-space: nowrap; } .pkDoor[hidden] { display: none !important; }
.pkHint { position: absolute; transform: translate(-50%, -100%); min-height: 44px; min-width: 44px; padding: 0 calc(12*var(--u)); border-radius: var(--r-pill); border: 0; background: #2f2a26; color: #fff; font-weight: 700; font-size: var(--fs-sm); box-shadow: var(--e-1); pointer-events: auto; white-space: nowrap; }
.pkHint::after { content: ""; position: absolute; left: 50%; bottom: -7px; margin-left: -7px; border: 7px solid transparent; border-bottom: 0; border-top-color: #2f2a26; }
`;
const pkEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const pkMatCache = new Map();
const pkMat = (c, opts = {}) => { const k = `${c}|${opts.opacity ?? 1}|${opts.e ?? 0}`; if (!pkMatCache.has(k)) pkMatCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, transparent: (opts.opacity ?? 1) < 1, opacity: opts.opacity ?? 1, depthWrite: (opts.opacity ?? 1) >= 1, emissive: opts.e ? c : 0x000000, emissiveIntensity: opts.e || 0 })); return pkMatCache.get(k); };
/** 글씨 판(메뉴판·십자): CanvasTexture — 닫을 때 버림 */
function pkSignPlane(text, w, h, bg = 0x4a3a2a, fg = "#fff8ea") {
  const c = document.createElement("canvas"), x = c.getContext("2d"), H = 96, W = Math.round(H * w / h); c.width = W; c.height = H;
  x.fillStyle = "#" + bg.toString(16).padStart(6, "0"); x.beginPath(); x.roundRect(0, 0, W, H, 14); x.fill();
  x.font = `bold 56px ${UI_FONT_FAMILY}`; const fs = Math.max(30, Math.min(56, Math.floor(56 * (W - 28) / Math.max(1, x.measureText(text).width))));   // 판보다 긴 글은 글씨를 줄여 안에 맞춤
  x.fillStyle = fg; x.font = `bold ${fs}px ${UI_FONT_FAMILY}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, W / 2, H / 2 + 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.userData.noToon = true; m.userData.tex = t; return m;
}
/** 물고기 모양(몸통 + 꼬리, 종류마다 색). size m. 같은 색 재질은 pkMat로 나눠 씀 */
const PK_FISH_COLOR = { flatfish: 0xb59a74, octopus: 0xd0645a, tuna: 0x41627e, seabream: 0xe5b43c, whaleshark: 0x5d7f9a, doddari: 0xa58b6a, jukkumi: 0xc77a64, minnow: 0x9aa7ae, hamo: 0x8a7a5a, jeoneo: 0xb8c7d0, crab: 0xd8603e, bangeo: 0x5f86a8, cod: 0x9a8f78 };
function pkFish(f, size) {
  const g = new THREE.Group(), c = PK_FISH_COLOR[f.id] ?? 0x7fa8c0, big = f.rarity === "legend" ? 1.35 : f.rarity === "epic" ? 1.15 : 1, L = size * big;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), pkMat(c)); body.scale.set(L, L * 0.42, L * 0.24); body.castShadow = true;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(L * 0.2, L * 0.3, 4), pkMat(c)); tail.rotation.z = Math.PI / 2; tail.position.x = -L * 0.58; tail.scale.z = 0.35;
  const eye = new THREE.Mesh(new THREE.SphereGeometry(L * 0.045, 6, 4), pkMat(0x222222)); eye.position.set(L * 0.3, L * 0.06, L * 0.1);
  for (const m of [body, tail, eye]) m.userData.own = true;
  g.add(body, tail, eye); return g;
}
/** 김 한 조각(둥근 흰 그라데이션) — 처음 한 번 만들고 같이 씀 */
function pkPuff() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class PeekView {
  constructor({ renderer, onExit, log }) {
    this.renderer = renderer; this.onExit = onExit; this.log = log; this.isOpen = false; this.gulls = new Map(); this.chars = null;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x30343c);
    this.camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
    s.add(this.hemi = new THREE.HemisphereLight(0xfff4e2, 0x8a7a6a, 1.1));
    const sun = this.sun = new THREE.DirectionalLight(0xfff0d8, 1.6); sun.position.set(4, 7, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 }); sun.shadow.bias = -0.0008; s.add(sun);
    this.root = new THREE.Group(); s.add(this.root); this.toon = new Toon(s, { snow: false });
    this.sipSteam = new SipSteam(PL.WIDE_MAX); s.add(this.sipSteam.points);          // ☕ 코코아 김: 마시는 갈매미 모두 합쳐 그리기 호출 1
    if (!document.getElementById("peekCss")) { const st = pkEl("style"); st.id = "peekCss"; st.textContent = PK_CSS; document.head.appendChild(st); }
    this.touch = pkEl("div"); this.touch.id = "peekTouch"; this.touch.hidden = true; document.body.appendChild(this.touch);
    this.ui = pkEl("div"); this.ui.id = "peek"; this.ui.hidden = true; this.ui.setAttribute("role", "region"); this.ui.setAttribute("aria-label", "건물 안 들여다보기");
    const head = pkEl("div", "pkhead"), top = pkEl("div", "pktop"), ex = pkEl("button", "pkexit"); ex.type = "button"; ex.setAttribute("aria-label", "밖으로 나가기"); ex.textContent = "🚪 나가기"; ex.onclick = () => this.close();
    const nm = pkEl("div", "pkname"); this.tEl = pkEl("b", "pktitle"); this.sEl = pkEl("span", "pksub"); nm.append(this.tEl, this.sEl);
    this.pills = pkEl("div", "pkpills"); top.append(ex, nm, this.pills);
    this.emptyEl = pkEl("div", "pkempty"); this.whoEl = pkEl("div", "pkwho"); this.nowEl = pkEl("div", "pknow"); this.nowEl.setAttribute("role", "status");
    this.helpBtn = pkEl("button", "pkhelp", "🙋 내가 맡아 볼래요"); this.helpBtn.type = "button"; this.helpBtn.hidden = true; this.helpBtn.onclick = () => this.onHelp?.(this.b);   // 🙋 옆에서 거들기 한 판(world/shift.js, 판은 ui/shiftPanel.js) — 거들 수 있는 건물만(canHelp, main.js가 넣어 줌)
    head.append(top, this.emptyEl, this.whoEl, this.nowEl, this.helpBtn); this.ui.appendChild(head); document.body.appendChild(this.ui);
    this.tags = pkEl("div", "peekTags"); this.tags.hidden = true; document.body.appendChild(this.tags);
    this.doorBtn = pkEl("button", "pkDoor", "🚪 밖으로"); this.doorBtn.type = "button"; this.doorBtn.setAttribute("aria-label", "밖으로 나가기"); this.doorBtn.onclick = () => this.close();   // 문 글씨: 화면 가장자리에서 잘리지 않게 HTML로(문이 화면 밖이면 가장자리에 붙음)
    const c = this.controls = new OrbitControls(this.camera, this.touch);
    Object.assign(c, { enablePan: false, enableDamping: true, minPolarAngle: 0.45, maxPolarAngle: 1.15, minDistance: 3, maxDistance: 26 });
    c.addEventListener("start", () => { this.userT = 6; }); c.addEventListener("end", () => { this.dir = this.camera.position.clone().sub(c.target).normalize(); });   // 손으로 돌린 각도는 다음 맞추기에도 그대로                       // 손으로 돌리거나 확대하면 6초 동안은 저절로 맞추지 않음
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2(); this.tmp = new THREE.Vector3();
    this.touch.addEventListener("pointerdown", e => { this.press = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    this.touch.addEventListener("pointerup", e => { const p = this.press; this.press = null; if (p && p.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) < PK_TAP_PX) this.tap(e); });
    addEventListener("keydown", e => { if (this.isOpen && e.code === "Escape" && !document.body.classList.contains("talking")) { e.stopImmediatePropagation(); this.close(); } }, true);   // 💬 이야기 중 Esc는 이야기만 끝냄(keys.js)
  }
  get kind() { return peekKindOf(this.b?.defId); }
  /** 들여다보기 열기: 이 건물 종류의 안 모양(interiors.js)으로. 저장·b.interior는 건드리지 않음 */
  open(world, b) {
    const L = interiorOf(b.defId); if (!L) return false;
    this.world = world; this.b = b; this.L = L; this.isOpen = true; this.userT = 0; this.fitKey = ""; this.syncT = 0;
    this.life = new PeekLife(L, this.kind); this.life.max = matchMedia?.("(any-pointer: coarse)").matches && Math.min(innerWidth, innerHeight) < 600 ? PL.PHONE_MAX : PL.WIDE_MAX;
    this.log?.attach(world); this.life.skipTo(this.log?.of(b.id) || []);
    this.build(); this.sync();
    const span = Math.max(L.w, L.d); this.controls.target.set(0, 0.5, 0); if (innerWidth < innerHeight) this.camera.position.set(span * 0.2, span * 0.82, span * 1.1); else this.camera.position.set(span * 0.5, span * 0.95, span * 1.1);   // 세로 화면: 앞에서 거의 똑바로(대각선보다 방 폭이 좁게 보여 갈매미가 커짐)
    this.touch.hidden = false; this.ui.hidden = false; this.tags.hidden = false; document.body.classList.add("inroom", "inpeek");
    this.onSound?.("doorIn"); this.head(); this.fit(true); this.controls.update();
    try { localStorage.setItem("galmaemiman-peekSeen", "1"); } catch { /* 무시 */ }
    return true;
  }
  close() {
    if (!this.isOpen) return; this.isOpen = false; this.talk?.cancel(); this.talkId = null; this.controls.enabled = true;
    this.camera.clearViewOffset(); this.camera.updateProjectionMatrix();
    this.touch.hidden = true; this.ui.hidden = true; this.tags.hidden = true; document.body.classList.remove("inroom", "inpeek");
    this.dispose(); this.onSound?.("doorOut"); this.onExit?.();
  }
  dispose() {
    this.root.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); if (o.userData.tex) { o.userData.tex.dispose(); o.material.dispose(); } if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } });
    this.root.clear(); for (const v of this.gulls.values()) { v.tag?.remove(); v.bub?.remove(); } this.gulls.clear(); this.tags.textContent = ""; this.swim = []; this.steam = [];
  }
  // ---- 방 만들기
  cell(x, z) { return new THREE.Vector3(x - this.L.w / 2, 0, z - this.L.d / 2); }
  build() {
    const L = this.L, r = this.root; this.dispose(); this.walls = []; this.doorHits = []; this.fronts = []; this.doorG = null;
    const statics = [];                                                           // 합칠 것(움직이지 않는 상자들)
    const box = (w, h, d, x, y, z, c, opts) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pkMat(c, opts)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; statics.push(m); return m; };
    box(L.w, 0.1, L.d, 0, -0.05, 0, L.floorColor ?? FLOORS[L.floor]?.color ?? 0xc49a6c); this.swim = []; this.steam = []; this.exhibits = this.exhibitList();
    const wc = WALLPAPERS[L.wallpaper]?.color ?? 0xf6eedc, T = 0.15, STUB = 0.45;
    const SIDES = { N: [L.w, 0, -L.d / 2 - T / 2, 0], S: [L.w, 0, L.d / 2 + T / 2, Math.PI], W: [L.d, -L.w / 2 - T / 2, 0, Math.PI / 2], E: [L.d, L.w / 2 + T / 2, 0, -Math.PI / 2] };
    for (const [side, [len, x, z, ry]] of Object.entries(SIDES)) {                // 네 벽: 카메라 쪽은 무릎 높이(cutWalls) — 벽은 잘라 보이기를 바꾸므로 합치지 않음
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; r.add(g);
      const full = new THREE.Mesh(new THREE.BoxGeometry(len + 2 * T, PK_WALL_H, T), pkMat(wc)); full.position.y = PK_WALL_H / 2; full.receiveShadow = true; full.userData.own = true;
      const stub = new THREE.Mesh(new THREE.BoxGeometry(len + 2 * T, STUB, T), pkMat(wc)); stub.position.y = STUB / 2; stub.userData.own = true; g.add(full, stub);
      const w = { g, full, stub, tall: [], side, open: !!L.open };                     // 야외공연장(open): 벽 없이 낮은 울타리만
      if (L.open) { full.visible = false; stub.material = pkMat(0x8a6a48); stub.scale.y = 0.8; }
      if (L.door.wall === side) {                                                  // 현관 문(누르면 나감) · 글씨 「🚪 밖으로」는 HTML 단추(drawDoor)
        const along = (side === "N" || side === "E" ? 1 : -1) * (L.door.at + 0.5 - len / 2);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.9, 0.05), pkMat(0x8a5a36)); panel.position.set(along, 0.95, T / 2 + 0.03); panel.userData.own = true;
        const mt = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.5), pkMat(0xb5523b)); mt.position.set(along, 0.012, T / 2 + 0.3); mt.userData.own = true;
        if (L.door.at >= L.d - 2) { panel.material = pkMat(0x8a5a36, { opacity: PK_FRONT_FADE }); panel.castShadow = false; }                         // 앞쪽 문은 반투명(갈매미를 가리지 않게)
        if (L.open) panel.visible = false;
        for (const o of [panel, mt]) { o.userData.exit = true; this.doorHits.push(o); }
        g.add(panel, mt); w.tall.push(panel); this.doorG = { g, along };
      }
      this.walls.push(w);
    }
    // 붙박이
    let ped = 0;
    for (const f of L.fixtures) {
      const cx = f.x + (f.w ?? 0) / 2 - L.w / 2, cz = f.z + (f.d ?? 0) / 2 - L.d / 2, y0 = f.y || 0;
      if (f.k === "steam") { this.makeSteam(f); continue; }
      if (f.k === "loaves") { for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 3, 8), pkMat(i % 2 ? 0xd99a4e : 0xe9b872)); m.rotation.z = Math.PI / 2; m.position.set(f.x - L.w / 2 + 0.3 + i * 0.5, y0 + 0.1, f.z - L.d / 2 + 0.2); m.castShadow = true; statics.push(m); } continue; }   // 진열대 안 빵(그림)
      if (f.k === "pedestal") {                                                    // 🖼️ 박물관 진열대: 기증한 물고기가 있는 자리만 높은 진열대 + 물고기 + 이름판, 없는 자리는 낮은 받침만
        const si = ped++, ex = this.exhibits.find(e => e.slot === si);
        if (!ex) { box(0.7, 0.12, 0.7, cx, 0.06, cz, f.top); continue; }
        box(0.7, f.h, 0.7, cx, f.h / 2, cz, f.color); box(0.76, 0.05, 0.76, cx, f.h + 0.025, cz, f.top);
        const yaw = { S: 0, W: -Math.PI / 2, E: Math.PI / 2 }[f.face] || 0, fish = pkFish(ex.fish, 0.6); fish.position.set(cx, f.h + 0.3, cz); fish.rotation.y = yaw + Math.PI / 2; r.add(fish);   // 높은 진열대 위(구경하는 갈매미 머리 너머로 보이게)
        const plate = pkSignPlane(ex.fish.name, 0.66, 0.22, 0x4a3a2a); plate.position.set(cx + Math.sin(yaw) * 0.37, f.h + 0.62, cz + Math.cos(yaw) * 0.37 - (f.face === "S" ? 0.25 : 0)); plate.rotation.y = yaw; r.add(plate);   // 이름판: 물고기 위
        continue;
      }
      if (f.k === "tank") {                                                       // 🐠 수조: 유리 + 기증한 물고기만 헤엄침(update에서 움직임)
        box(f.w - 0.04, f.h - 0.04, 0.05, cx, y0 + f.h / 2, f.z - L.d / 2 + 0.06, 0x8fd8ee, { e: 0.35 });   // 수조 안쪽 뒤판(밝은 물빛 — 물고기가 잘 보이게)
        box(f.w, f.h, f.d, cx, y0 + f.h / 2, cz, f.color, { opacity: f.opacity });
        box(f.w + 0.08, 0.06, f.d + 0.08, cx, y0 + f.h + 0.03, cz, 0x3d5a73);
        this.exhibits.forEach((ex, i) => { const m = pkFish(ex.fish, 0.5); const n = this.exhibits.length, lane = (i + 0.5) / n;
          const sw = { m, x0: f.x - L.w / 2 + 0.35, x1: f.x + f.w - L.w / 2 - 0.35, y: y0 + 0.3 + lane * (f.h - 0.55), z: cz + ((i % 3) - 1) * 0.22, ph: i * 1.7, sp: 0.25 + (i % 4) * 0.06 };
          this.swim.push(sw); r.add(m); });
        continue;
      }
      if (f.text) { const s = pkSignPlane(this.signText(f.text), f.w, f.h, f.color ?? 0x4a3a2a); s.position.set(cx, y0 + f.h / 2, cz + 0.04); r.add(s); continue; }
      if (f.r) { const m = new THREE.Mesh(new THREE.CylinderGeometry(f.r, f.r * (f.k === "pot" ? 0.85 : 1), f.h, f.r > 0.5 ? 28 : 14), pkMat(f.color, f.opacity ? { opacity: f.opacity } : undefined)); m.position.set(f.x - L.w / 2, y0 + f.h / 2, f.z - L.d / 2); m.castShadow = !f.opacity; m.receiveShadow = true; statics.push(m); continue; }
      const front = f.z + (f.d || 1) >= L.d - 1 && y0 + f.h > 0.7, op = f.opacity ? { opacity: f.opacity } : front ? { opacity: PK_FRONT_FADE } : undefined;
      box(f.w, f.h - (f.top ? 0.05 : 0), f.d, cx, y0 + (f.h - (f.top ? 0.05 : 0)) / 2, cz, f.color, op);
      if (f.top) box(f.w + 0.06, 0.05, f.d + 0.06, cx, y0 + f.h - 0.025, cz, f.top, op);
      if (f.stock) this.stockBoxes(f, cx, cz, y0 + f.h, box);                    // 🛒 상인 창고 · 🏦 은행 창고: 지금 있는 나무·돌·철 수만큼 상자(열 때 한 번)
      if (f.k === "shelf") for (let i = 0; i < 6; i++) box(0.14, 0.16, 0.14, cx - f.w / 2 + 0.35 + i * 0.66, y0 + 0.11, cz, [0xffffff, 0xf2c6b0, 0x9fd3e6][i % 3]);   // 컵
    }
    // 가구(기존 모양): 앞쪽 두 줄의 높은 가구(0.7 m 넘게)는 반투명
    for (const o of L.furniture) {
      const g = furnitureModel(o.id, { asset: false }), f = FURNITURE[o.id], sz = o.rot % 2 ? { w: f.footprint.d, d: f.footprint.w } : f.footprint;
      g.position.copy(this.cell(o.x + sz.w / 2, o.z + sz.d / 2)); g.rotation.y = -o.rot * Math.PI / 2; g.updateMatrixWorld(true);
      const fade = o.z + sz.d >= L.d - 1 && (f.height || 0) > 0.7 && f.use !== "sit";
      g.traverse(m => { if (!m.isMesh) return; const c = m.material.color.getHex(), e = m.material.emissiveIntensity || 0; const mm = new THREE.Mesh(m.geometry, pkMat(c, { opacity: fade ? PK_FRONT_FADE : 1, e })); mm.position.copy(m.position); mm.quaternion.copy(m.quaternion); mm.scale.copy(m.scale); mm.castShadow = !fade; mm.receiveShadow = true;
        m.updateMatrixWorld(true); mm.matrix.copy(m.matrixWorld); mm.matrixAutoUpdate = false; mm.userData.world = true; statics.push(mm); });
      if (f.light) { const p = new THREE.PointLight(0xffd59a, 2.0, 6, 1.5); p.position.copy(this.cell(o.x + 0.5, o.z + 0.5)).y = 1.3; r.add(p); this.lamp = p; }
    }
    // 같은 재질끼리 합침(그리기 호출 줄이기)
    const byMat = new Map();
    for (const m of statics) { if (!m.userData.world) m.updateMatrix(); const mtx = m.matrix;   // 가구 조각은 matrix = 가구 묶음까지 곱한 matrixWorld(다시 계산하면 묶음 위치를 잃음)
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(mtx);
      for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      (byMat.get(m.material) || byMat.set(m.material, []).get(m.material)).push(g); }
    for (const [mtl, gs] of byMat) { const g = mergeGeometries(gs, false); for (const x of gs) x.dispose(); const m = new THREE.Mesh(g, mtl); m.castShadow = !mtl.transparent; m.receiveShadow = true; m.userData.own = true; r.add(m); }
    // 바닥 칸 줄(옅게)
    const lines = []; for (let x = 1; x < L.w; x++) lines.push(x - L.w / 2, 0.002, -L.d / 2, x - L.w / 2, 0.002, L.d / 2); for (let z = 1; z < L.d; z++) lines.push(-L.w / 2, 0.002, z - L.d / 2, L.w / 2, 0.002, z - L.d / 2);
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3)); const gl = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0, transparent: true, opacity: 0.1 })); gl.userData.noToon = true; gl.userData.own = true; r.add(gl);
    this.cutWalls(true); this.relight(); this.toon.sweep();
  }
  /** 판 글씨: "@prices" = 지금 시장이 사는 값(나무·돌·철) · 그 밖은 글 그대로 */
  signText(t) {
    if (t === "@bread") return `🥐 빵 한 조각 🪙${BREAD_PRICE}`;
    if (t === "@donated") { const n = DONATE_KINDS.filter(f => this.world?.donated?.[f.id]).length; return `🐟 기증 ${n}종`; }   // 박물관·수족관: 실제로 기증한 종류 수
    if (t !== "@prices") return t;
    const p = this.world?.prices || {}; return `🪵${p.wood ?? "?"} 🪨${p.stone ?? "?"} ⛓️${p.iron ?? "?"}`;
  }
  /** 기증한 물고기(박물관 진열대 · 수족관 수조 · 구경 자리). 열 때 한 번(world.donated) */
  exhibitList() { return exhibitsOf(this.b.defId, this.world?.donated, DONATE_KINDS); }
  /** ♨️ 김: 작은 흰 구름 몇 개가 탕 위로 천천히 오름(그림, update에서 움직임) */
  makeSteam(f) {
    const L = this.L, mat = new THREE.SpriteMaterial({ map: pkPuff(), transparent: true, depthWrite: false, opacity: 0.5 });   // 닫을 때 dispose가 지도·재질을 버림(다음에 열면 새로)
    for (let i = 0; i < 5; i++) { const sp = new THREE.Sprite(mat); sp.userData.noToon = true; const a = i / 5 * Math.PI * 2; sp.position.set(f.x - L.w / 2 + Math.sin(a) * f.r * 0.6, 0.6, f.z - L.d / 2 + Math.cos(a) * f.r * 0.6); this.root.add(sp); this.steam.push({ sp, ph: i / 5, x: sp.position.x, z: sp.position.z }); }
  }
  /** 창고 상자: 재료마다 수에 따라 0~3개(1~9개 = 1, 10~29 = 2, 30 넘음 = 3). 시장 = 오늘 창구에서 산 재료(World.rawTodayInfo), 은행 = 은행 창고 몫 */
  stockBoxes(f, cx, cz, y, box) {
    const w = this.world, today = f.stock === "today" ? w.rawTodayInfo?.() : null, K = ["wood", "stone", "iron"], C = { wood: 0xa8743f, stone: 0x9a9a96, iron: 0x6f7f95 };
    const n = k => f.stock === "today" ? (today?.items?.[k] || 0) : Math.floor(w.bankMat ? w.bankMat(k) : w.res?.[k] || 0);
    const long = (f.d || 1) >= (f.w || 1), L = long ? f.d : f.w;
    K.forEach((k, i) => { const c = n(k), stack = c <= 0 ? 0 : c < 10 ? 1 : c < 30 ? 2 : 3; const along = -L / 2 + (i + 0.5) * L / K.length;
      for (let j = 0; j < stack; j++) box(0.42, 0.3, 0.42, cx + (long ? 0 : along), y + 0.15 + j * 0.31, cz + (long ? along : 0), C[k]); });
  }
  cutWalls(force = false) {
    const cam = this.camera.position;
    for (const w of this.walls || []) {
      const n = new THREE.Vector3(0, 0, -1).applyQuaternion(w.g.quaternion), cut = cam.clone().sub(w.g.position).dot(n) > 0.2;
      if (!force && w.cut === cut) continue; w.cut = cut;
      if (w.open) { w.full.visible = false; w.stub.visible = true; for (const o of w.tall) o.visible = false; continue; }
      w.full.visible = !cut; w.stub.visible = cut; for (const o of w.tall) o.visible = !cut;
    }
  }
  relight(dt) {
    const want = this.world?.powered?.(this.b) ? 1 : 0, glow = this.daylight?.glow ?? 0;
    if (this.pw == null || dt == null) { this.pw = want; this.gl = glow; } else { const k = Math.min(1, dt * 1.5); this.pw += (want - this.pw) * k; this.gl += (glow - this.gl) * k; }
    const o = this.lit = roomLight(this.gl, this.pw, this.lit);
    this.hemi.color.setRGB(...o.sky); this.hemi.groundColor.setRGB(...o.ground); this.hemi.intensity = o.hemi; this.sun.color.setRGB(...o.key); this.sun.intensity = o.keyI; this.scene.background.setRGB(...o.bg);
    if (this.lamp) this.lamp.intensity = 2.0 * o.lamp;
  }
  // ---- 갈매미
  inside() { return this.world.units.filter(u => u.insideBuildingId === this.b.id); }
  ctx() {
    const w = this.world, b = this.b, k = this.kind;
    if (k === "cafe") return { kind: "cafe", bar: w.baristaIn?.(b) || null, queue: cafeQueueOf(w.units, b) };
    if (k === "market" || k === "bank") return { kind: k, bar: (k === "bank" ? w.bankerIn?.(b) : w.keeperIn?.(b)) || null, queue: dealQueueOf(w.units, b) };
    if (VISIT_KINDS.has(k)) return { kind: k, n: this.inside().filter(u => !u.sick).length, exhibits: this.exhibits || [], ate: ateOf(this.log?.of(b.id) || []) };   // 🎵 노래: 아프지 않은 갈매미가 둘 이상일 때만 · 🥐 빵: 이번에 들어와 실제로 산 갈매미만
    return { kind: "clinic", doc: w.doctorIn?.(b) || null };
  }
  sync() {
    const ev = this.log?.of(this.b.id) || []; this.life.sync(this.inside(), this.ctx(), ev); this.lastEv = ev.at(-1)?.id || 0;
    for (const [id, v] of this.gulls) if (!this.life.get(id)) { v.root?.parent?.remove(v.root); v.blanket?.parent?.remove(v.blanket); v.tag?.remove(); v.bub?.remove(); this.gulls.delete(id); }
    for (const [id, G] of this.life.g) {
      let v = this.gulls.get(id); const u = this.world.units.find(o => o.unitId === id);
      if (!v) { v = { id }; this.gulls.set(id, v); v.tag = pkEl("div", "pkTag"); v.ic = pkEl("span", "ic"); v.nm = pkEl("span", "nm"); v.tag.append(v.ic, v.nm); v.bub = pkEl("div", "emote"); v.bub.hidden = true; this.tags.append(v.tag, v.bub); }
      if (u && (!v.root || v.form !== formOf(u))) { const ch = this.chars?.get?.(formOf(u)); if (ch) this.useModel(v, ch, u); }
      if (v.root && !v.root.parent) { this.root.add(v.root); this.toon.sweep(v.root); }
      if (u) { v.wear ||= v.root ? ["scarf", "coat"].map(k => [k, v.root.getObjectByName("wear_" + k)]).filter(([, m]) => m) : null; for (const [k, m] of v.wear || []) m.visible = u.wear?.neck === k || u.wear?.body === k; }
    }
  }
  useModel(v, ch, u) {
    v.root?.parent?.remove(v.root); const root = SkeletonUtils.clone(ch.root), mixer = new THREE.AnimationMixer(root), acts = {};
    for (const [k, a] of Object.entries(ch.acts)) acts[k] = mixer.clipAction(a.getClip());
    for (const k of ["Jump", "Attack"]) if (acts[k]) { acts[k].setLoop(THREE.LoopOnce, 1); acts[k].clampWhenFinished = true; }
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    Object.assign(v, { root, mixer, acts, cur: null, form: formOf(u), wear: null, wings: null, lying: null, blanket: null, sipKey: null, sipCup: null });
  }
  play(v, key, seq = 0) { const a = v.acts?.[key] || v.acts?.Idle; if (!a) return; const k = v.acts[key] ? key : "Idle"; if (v.cur === k && (v.seq ?? 0) === seq) return; if (v.cur) v.acts[v.cur]?.fadeOut(0.25); a.reset().fadeIn(0.25).play(); v.cur = k; v.seq = seq; }
  placeGulls(dt) {
    const L = this.L; if (this.step) this.step.userData.seen = false;
    for (const [id, G] of this.life.g) {
      const v = this.gulls.get(id); if (!v?.root) continue; const r = v.root;
      v.wings ||= WING_BONES.map(n => r.getObjectByName(n)).filter(Boolean);
      if (G.pose === "bed" && !G.path && G.bed != null && G.bed >= 0) {          // 침대에 누움(집 방과 같은 자세 · 이불)
        const [bx, bz] = L.spots.beds[G.bed], c = this.cell(bx + 0.5, bz + 1), m = v.lying ||= measureLying(v), len = m.zMax - m.zMin;
        const top = Math.max(-0.8, PILLOW_END - SHOULDER * len), shift = top - m.zMin;
        r.position.set(c.x, 0.52, c.z + shift); r.rotation.set(-Math.PI / 2, 0, 0, "YXZ");
        for (const w of v.wings) w.scale.setScalar(m.wingScale ?? 0.55); this.play(v, "Idle"); setSip(v, null, 0); v.mixer.update(dt * 0.35);
        if (!v.blanket) { const z0 = Math.max(PILLOW_END - 0.03, Math.min(top + SHOULDER * len, m.wingZ + shift - 0.1)); v.blanket = makeBlanket(0x9fb7c9, { z0, zFeet: m.zMax + shift, peak: Math.max(0.04, m.yM - BLANKET_BASE + 0.03), halfW: m.xM, len }); }
        v.blanket.position.set(c.x, BLANKET_BASE, c.z); if (!v.blanket.parent) { this.root.add(v.blanket); this.toon.sweep(v.blanket); }
        v.head = new THREE.Vector3(c.x, Math.max(m.headY, m.yM) + 0.12, c.z + top + 0.18 * len); v.lie = true; continue;
      }
      if (v.lie) { v.lie = false; v.blanket?.parent?.remove(v.blanket); for (const w of v.wings) w.scale.setScalar(1); }
      const R = L.raise, onRaise = R && G.x > R.x && G.x < R.x + R.w && G.z > R.z && G.z < R.z + R.d;   // 🎵 무대 위
      const atPost = G.role === "staff" && !G.leaving && G.home && Math.hypot(G.x - G.home[0], G.z - G.home[1]) < 0.3, stepH = atPost ? staffStepH(L, G.home, G.height) : 0;   // 🧑‍🍳 작은 당번은 카운터 뒤 발판 위
      if (stepH > 0 || v.stepY > 0) { v.stepY = dt == null ? stepH : (v.stepY || 0) + (stepH - (v.stepY || 0)) * Math.min(1, dt * 8); if (Math.abs(v.stepY - stepH) < 0.005) v.stepY = stepH; }
      if (stepH > 0) { v.stepAt = [G.home, stepH]; this.staffStep(G.home, stepH); } else if (v.stepY > 0 && v.stepAt) this.staffStep(...v.stepAt);   // 내려오는 동안에도 발판은 남김(허공에 뜨지 않게)
      const y = G.pose === "chair" && !G.path ? 0.42 : G.pose === "sofa" && !G.path ? 0.36 : G.pose === "tub" && !G.path ? 0.02 : onRaise ? R.h : v.stepY > 0 ? v.stepY : 0;
      r.position.set(G.x - L.w / 2, y, G.z - L.d / 2); r.rotation.set(0, G.yaw, 0);
      this.play(v, G.anim, G.onceT > 0 ? G.animSeq : 0); setSip(v, G.sip); v.mixer.update(dt * (G.anim === "Walk" ? 1.6 : 1)); v.head = null;   // ☕ 컵을 받았으면 한 모금 클립을 겹침
    }
    if (this.step && !this.step.userData.seen) this.step.visible = false;
  }
  /** 🧑‍🍳 당번 발판(나무 상자 하나, 방마다 하나): 작은 당번이 제자리에 있을 때만 보임 */
  staffStep(home, h) {
    let s = this.step; if (!s || s.parent !== this.root) { s = this.step = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), pkMat(0xa8774a)); s.castShadow = true; s.receiveShadow = true; s.userData.noTalkOcc = true; this.root.add(s); this.toon?.sweep?.(s); }
    s.scale.set(0.62, h, 0.5); s.position.set(home[0] - this.L.w / 2, h / 2, home[1] - this.L.d / 2); s.visible = true; s.userData.seen = true;
  }
  /** 머리 아이콘(늘) + 말풍선(사건이 있을 때) */
  drawTags() {
    const W = innerWidth, H = innerHeight, p = this.tmp, list = [];
    for (const [id, G] of this.life.g) {
      const v = this.gulls.get(id); if (!v?.tag) continue;
      if (!v.root?.parent) { v.tag.hidden = true; v.bub.hidden = true; continue; }
      if (v.head) p.copy(v.head); else { v.root.getWorldPosition(p); p.y += (G.height || 0.9) + (G.anim === "Sit" ? 0.1 : 0.18); }
      p.project(this.camera); if (p.z > 1) { v.tag.hidden = true; v.bub.hidden = true; continue; }
      const icon = this.life.iconOf(G); if (v.ic.textContent !== icon) v.ic.textContent = icon; if (v.nm.textContent !== G.name) v.nm.textContent = G.name || "";
      v.tag.hidden = false; list.push({ v, G, sx: (p.x * 0.5 + 0.5) * W, sy: (-p.y * 0.5 + 0.5) * H, z: p.z });
    }
    // 겹치면 둘레 몇 자리만 찾아봄(위 두 칸 · 옆): 끝없이 위로 쌓으면 이름표가 갈매미에서 수백 px 떨어진 탑이 됨(폰에서 여럿이 줄 설 때).
    // 앞(가까운) 갈매미부터 자리를 잡고, 자리가 없으면 제자리(조금 겹침). 말풍선은 새것부터, 갈매미 둘레에 빈 곳이 없으면 이번 프레임엔 안 띄움(머리 판 「방금」 줄에 있음)
    list.sort((a, c) => a.z - c.z); const placed = this.doorRect ? [this.doorRect] : [], hits = (x, y, w, h) => placed.some(q => Math.abs(q.sx - x) < (q.w + w) / 2 + 2 && Math.abs(q.sy - y) < (q.h + h) / 2 + 1);
    const spot = (x, y, w, h, cands) => { for (const [dx, dy] of cands) if (x + dx - w / 2 >= 2 && x + dx + w / 2 <= W - 2 && !hits(x + dx, y + dy, w, h)) return [x + dx, y + dy]; return null; };   // 화면 밖으로 밀려 잘리는 자리는 건너뜀
    for (const o of list) {
      const w = o.v.tag.offsetWidth || 80, h = o.v.tag.offsetHeight || 24, sx = w * 0.55 + 2, sy = h + 2;
      o.sx = Math.min(W - w / 2 - 4, Math.max(w / 2 + 4, o.sx));                       // 화면 가장자리에서 잘리지 않게
      const at = spot(o.sx, o.sy, w, h, [[0, 0], [0, -sy], [-sx, 0], [sx, 0], [-sx, -sy], [sx, -sy], [0, -2 * sy]]) || [o.sx, o.sy];
      o.sx = at[0]; o.sy = at[1]; placed.push({ sx: o.sx, sy: o.sy, w, h });
      o.v.tag.style.left = `${o.sx}px`; o.v.tag.style.top = `${o.sy}px`; o.h = h;
    }
    const says = list.filter(o => o.G.sayT > 0 && o.G.say).sort((a, c) => c.G.sayT - a.G.sayT);
    for (const o of list) if (!(o.G.sayT > 0 && o.G.say)) o.v.bub.hidden = true;
    for (const o of says) {
      const { v, G } = o, say = G.say;
      if (v.bub.dataset.t !== say) { v.bub.dataset.t = say; v.bub.textContent = say; v.bub.className = "emote"; void v.bub.offsetWidth; v.bub.classList.add("pop"); }
      const bh = v.bub.offsetHeight || 30, bw = v.bub.offsetWidth || 100, base = o.sy - o.h - 2, cy = base - bh / 2 - 10, bx = bw * 0.5 + 4, x0 = Math.min(W - bw / 2 - 4, Math.max(bw / 2 + 4, o.sx));
      const at = spot(x0, cy, bw, bh, [[0, 0], [0, -(bh + 4)], [-bx, 0], [bx, 0], [-bx, -(bh + 4)], [bx, -(bh + 4)]]);
      if (!at) { v.bub.hidden = true; continue; }
      v.bub.hidden = false; v.bub.style.left = `${at[0]}px`; v.bub.style.top = `${at[1] + bh / 2 + 10}px`; v.bub.style.opacity = Math.min(1, G.sayT / 0.3).toFixed(2);
      placed.push({ sx: at[0], sy: at[1], w: bw, h: bh });
    }
  }
  // ---- 머리 판
  head() {
    const w = this.world, b = this.b, def = BUILDINGS[b.defId], inside = this.inside(), life = this.life;
    const K = this.kind, P = PEEK_STAFF[K];
    this.tEl.textContent = `${P.icon} ${def.name}`; const helping = w.shift?.bId === b.id; this.sEl.textContent = helping ? "옆에서 거드는 중" : "안을 들여다보는 중";
    const canHelp = !helping && !!this.canHelp?.(b); if (this.helpBtn.hidden === canHelp) this.helpBtn.hidden = !canHelp;
    const air = Math.round(w.air ?? w.airNow?.() ?? 15), pills = [["👥", `${inside.length}`, `안에 ${inside.length}마리`], ["🌡️", `${air}°C`, `바깥 ${air}도`]];
    if (K === "bakery" || K === "library" || K === "stage") pills.pop();          // 추위와 상관없는 곳: 기온 대신 이름이 잘리지 않게(폰 머리 판)
    if (K === "market" || K === "bank") { const q = dealQueueOf(w.units, b).length; pills.splice(1, 1, ["⏳", `${q}`, `줄 ${q}마리`]); }   // 창구 건물: 기온 대신 줄 선 수
    if (K === "museum" || K === "aquarium") { const n = (this.exhibits || []).length; pills.splice(1, 1, ["🐟", `${n}종`, `기증한 물고기 ${n}종`]); }   // 전시: 기온 대신 기증 종류 수
    const key = pills.map(p => p[1]).join("|"); if (this.pillKey !== key) { this.pillKey = key; this.pills.textContent = ""; for (const [i, t, lab] of pills) { const e = pkEl("span", "pkpill"); e.setAttribute("aria-label", lab); e.append(pkEl("span", "", i), pkEl("b", "", t)); this.pills.appendChild(e); } }
    const bar = P.of?.(w, b), barIn = P.in?.(w, b), job = P.job;
    const empty = !inside.length ? P.empty : "";
    const staff = !job ? P.note?.(w, b, inside, this) || "" : bar ? (barIn || bar.insideBuildingId === b.id ? "" : `${job} ${josa(bar.name, "은", "는")} ${P.away}`) : P.none;   // 3단계 들르는 곳: 일꾼 없음 → 한 줄 안내만
    const gs = [...life.g.values()].filter(G => !G.leaving), done = gs.filter(G => G.exitAfter).length;   // 볼일 마친 갈매미는 이름 대신 수만(머리 판이 길어지지 않게)
    const shown = gs.filter(G => !G.exitAfter).map(G => `${G.name} ${life.iconOf(G)} ${G.label}`).join(", ");
    const who = [shown, done ? `볼일 마친 ${done}마리가 나가는 중` : "", life.hidden > 0 ? `그 밖에 ${life.hidden}마리 더 있어요` : "", staff].filter(Boolean).join(". ");
    const last = (this.log?.of(b.id) || []).at(-1), now = last ? `방금 ${peekLine(last)}` : "";
    if (this.emptyEl.textContent !== empty) this.emptyEl.textContent = empty; if (this.whoEl.textContent !== who) this.whoEl.textContent = who; if (this.nowEl.textContent !== now) this.nowEl.textContent = now;
  }
  // ---- 카메라: 갈매미가 있는 곳에 맞춤(없으면 카운터·침대 둘레)
  fitPoints() {
    const L = this.L, pts = [], add = (x, z) => { for (const y of [0, 1.35]) pts.push(new THREE.Vector3(x - L.w / 2, y, z - L.d / 2)); };
    const gs = [...this.life.g.values()].filter(G => !G.leaving), P = this.portrait ? 0.45 : 0.6;   // 세로 폰: 갈매미 둘레만 좁게(방 폭에 맞추면 갈매미가 30~45px로 작음)
    for (const G of gs) { for (const p of [G.home || [G.x, G.z], [G.x, G.z], ...G.acts.slice(0, 1).filter(a => a.at).map(a => a.at)]) for (const [dx, dz] of [[-P, -P], [P, P]]) add(p[0] + dx, p[1] + dz); if (G.role === "bed" && G.home) for (const [dx, dz] of [[-0.6, -1.1], [0.6, 1.1]]) add(G.home[0] + dx, G.home[1] + dz); }   // 침대 앞뒤 끝까지   // 자리 · 지금 있는 곳 · 할 동작의 자리(약장·카운터 앞)까지(걸어가는 갈매미도 화면 안)
    if (!gs.length || (gs.length < 2 && !this.portrait)) for (const [x, z] of L.key) add(x, z);
    if (gs.length) { let mx = 0, mz = 0; for (const G of gs) { mx += G.x; mz += G.z; } mx /= gs.length; mz /= gs.length; for (const [dx, dz] of [[-1.7, -1.3], [1.7, 1.3]]) add(Math.min(L.w, Math.max(0, mx + dx)), Math.min(L.d, Math.max(0, mz + dz))); }   // 갈매미가 한곳에 모여도(탕·무대) 둘레 3 m쯤은 보이게(너무 가까이 붙지 않게)
    const [ex, ez] = peekDoorCell(L); if (!gs.length) for (const [dx, dz] of [[-0.9, -0.5], [0.5, 1.4]]) add(ex + 0.5 + dx, ez + 0.5 + dz);   // 빈 방: 문과 「밖으로」 글씨까지
    return pts;
  }
  fit(snap = false) {
    const W = innerWidth, H = innerHeight, a = W / H, portrait = a < 1, cam = this.camera; this.portrait = portrait;
    cam.fov = portrait ? PK_FOV_PORTRAIT : 38; cam.aspect = a; cam.clearViewOffset(); cam.updateProjectionMatrix(); this.lastAspect = a;
    const rects = [this.ui.querySelector(".pkhead")].filter(e => e && e.offsetParent !== null).map(e => e.getBoundingClientRect()).concat(this.extraRects?.() || []);   // 🙋 거들기 판(화면 아래)도 비켜 맞춤
    const free = roomFreeRect(W, H, rects), pad = Math.max(16, Math.min(W, H) * 0.05), pts = this.fitPoints();
    const c = new THREE.Vector3(); for (const p of pts) c.add(p); c.multiplyScalar(1 / Math.max(1, pts.length)); c.y = 0.5;
    const t = this.controls.target, dir = cam.position.clone().sub(t).normalize(); if (!(dir.lengthSq() > 0.5)) dir.set(0.4, 0.62, 0.68).normalize();
    let dist = 8, off = { x: 0, y: 0 }; const v = new THREE.Vector3();
    for (let k = 0; k < 12; k++) {
      cam.position.copy(c).addScaledVector(dir, dist); cam.lookAt(c); cam.updateMatrixWorld(true);
      if (off.x || off.y) cam.setViewOffset(W, H, -off.x, -off.y, W, H); else cam.clearViewOffset();
      const bx = { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 };
      for (const p of pts) { v.copy(p).project(cam); const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H; bx.left = Math.min(bx.left, sx); bx.right = Math.max(bx.right, sx); bx.top = Math.min(bx.top, sy); bx.bottom = Math.max(bx.bottom, sy); }
      const side = portrait ? 18 : 36; bx.top -= 34; bx.left -= side; bx.right += side;                                 // 머리 아이콘·말풍선 자리 · 이름표 반 폭(가장자리 갈매미 이름표가 잘리지 않게)
      const st = roomFitStep(bx, free, pad); off = { x: off.x + st.dx, y: off.y + st.dy }; dist = Math.min(24, Math.max(3.2, dist * st.scale));
      if (Math.abs(st.scale - 1) < 0.01 && Math.abs(st.dx) < 1 && Math.abs(st.dy) < 1) break;
    }
    this.dir = dir.clone(); this.goal = { c, dist, off }; cam.clearViewOffset();
    if (snap || !this.cur) this.cur = { c: c.clone(), dist, off: { ...off } };
    this.applyCam();
  }
  applyCam() {
    const cam = this.camera, cur = this.cur, t = this.controls.target, dir = this.dir;   // 맞출 때 쓴 보는 쪽 그대로(과녁이 옮겨 가도 각도가 안 바뀌게)
    t.copy(cur.c); cam.position.copy(cur.c).addScaledVector(dir, cur.dist);
    if (Math.abs(cur.off.x) > 0.5 || Math.abs(cur.off.y) > 0.5) cam.setViewOffset(innerWidth, innerHeight, -cur.off.x, -cur.off.y, innerWidth, innerHeight); else cam.clearViewOffset();
    cam.updateProjectionMatrix(); this.controls.minDistance = Math.min(3, cur.dist * 0.6); this.controls.maxDistance = Math.max(18, cur.dist * 1.6);
  }
  /** 문 「밖으로」를 누르면 나감 · 갈매미를 누르면 그 갈매미와 이야기(개편 R11) */
  tap(e) {
    const rc = this.touch.getBoundingClientRect(); this.ndc.set((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); this.ray.setFromCamera(this.ndc, this.camera);
    if (this.ray.intersectObjects(this.doorHits, false).some(h => h.object.visible)) { this.close(); return; }
    const id = this.gullAt(e); if (id != null) this.onTalk?.(id);
  }
  /** 누른 곳에서 가장 가까운 갈매미 id(화면 거리, 몸 가운데·누우면 머리, 머리 이름표도 셈). 없으면 null */
  gullAt(e) {
    const p = this.tmp, units = this.world.units; let best = null, bd = Infinity;
    for (const [id, G] of this.life.g) {
      const v = this.gulls.get(id); if (!v?.root?.parent || G.leaving) continue; const u = units.find(o => o.unitId === id); if (!u) continue;
      const pts = []; if (v.head) pts.push(v.head.clone()); else { v.root.getWorldPosition(p); pts.push(p.clone().setY(p.y + (G.height || 0.9) * 0.5), p.clone().setY(p.y + (G.height || 0.9) + 0.3)); }
      for (const q of pts) { q.project(this.camera); if (q.z > 1) continue; const d = Math.hypot((q.x * 0.5 + 0.5) * innerWidth - e.clientX, (-q.y * 0.5 + 0.5) * innerHeight - e.clientY); if (d < bd) { bd = d; best = id; } }
    }
    return bd <= PK_GULL_PICK ? best : null;
  }
  /** 이야기 시작: 앉았거나 누웠으면 그대로, 서 있으면 카메라 쪽으로 돎 */
  talkStart(id) {
    const v = this.gulls.get(id), G = this.life.get(id), u = this.world.units.find(o => o.unitId === id); if (!v?.root?.parent || !G || !u) return false;
    this.talk ||= new TalkFocus(this.camera, this.controls.target, this.talkOcc()); this.talk.onDone = () => { this.controls.enabled = true; this.userT = 0; if (this.isOpen) this.fit(true); };
    const p = new THREE.Vector3(); v.root.getWorldPosition(p); const lie = !!v.lie, still = lie || G.pose === "chair" || G.pose === "sofa" || G.pose === "tub";
    const dir = still && !lie ? new THREE.Vector3(Math.sin(G.yaw), 0, Math.cos(G.yaw)) : lie ? new THREE.Vector3(Math.sign(this.camera.position.x - p.x) || 1, 0, 0.35) : this.camera.position.clone().sub(p).setY(0);   // 누웠으면 침대 옆에서(발바닥 쪽 말고)
    this.talkId = id; this.controls.enabled = false; this.camera.clearViewOffset();
    const d = this.talk.start(p, lie ? G.height || u.height || 0.6 : modelH(v.root, G.height || u.height || 0.9), dir, { still: still && !lie, self: v.root, lie: lie && v.head ? v.head : null, cover: lie ? [v.blanket] : null });   // 누웠으면 베개 위 얼굴   // 판매대·벽·가구에 안 가리는 자리(시장 판매대 뒤 상인 — 사용자 화면 3)
    G.talk = true; G.talkYaw = still ? null : Math.atan2(d.x, d.z); return true;
  }
  /** 💬 이야기 카메라 가림 살피기: 이 방의 벽·붙박이·가구(갈매미는 뺌) */
  talkOcc() { const under = o => !!o.userData?.noTalkOcc;   // 다른 갈매미도 가리는 것으로 셈(이야기하는 갈매미만 self로 뺌 — 검토 화면 은행)
    const camOk = c => (this.walls || []).every(w => { const n = new THREE.Vector3(0, 0, -1).applyQuaternion(w.g.quaternion), d = n.x * (c.x - w.g.position.x) + n.z * (c.z - w.g.position.z); return d < -0.25 || d > 0.35; });   // 카메라가 벽 속이나 벽에 바짝 붙지 않게(벽 자르기 0.2 m 둘레)
    return { roots: () => [this.root], skip: under, camOk }; }
  talkEnd() { const G = this.talkId != null && this.life.get(this.talkId); if (G) { G.talk = false; G.talkYaw = null; } this.talkId = null; this.talk?.end(); }
  /** 시험·측정용: 보이는 갈매미의 화면 키(px) · 그리기 호출 */
  stats() {
    const out = [], p = new THREE.Vector3(), q = new THREE.Vector3();
    for (const [id, G] of this.life.g) { const v = this.gulls.get(id); if (!v?.root?.parent || v.lie) continue; v.root.getWorldPosition(p); q.copy(p); q.y += G.height || 0.9; p.project(this.camera); q.project(this.camera); out.push({ name: G.name, px: Math.round(Math.abs(p.y - q.y) * 0.5 * innerHeight) }); }
    return { gulls: out, calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles };
  }
  update(dt) {
    if (!this.isOpen) return;
    if (this.world.buildings.get(this.b.id) !== this.b || !this.world.isDone(this.b)) { this.close(); return; }   // 철거·업그레이드 공사가 시작되면 나옴
    const ev = this.log?.of(this.b.id) || [], fresh = (ev.at(-1)?.id || 0) !== this.lastEv;
    if ((this.syncT -= dt) <= 0 || fresh) { this.syncT = 0.5; this.sync(); this.head(); }
    this.life.step(dt, this.calm); this.placeGulls(dt);
    if (this.talk?.active) {                                                      // 💬 이야기 카메라(개편 R11): 그동안 저절로 맞추기는 쉼
      const tv = this.talkId != null && this.gulls.get(this.talkId); if (tv?.root?.parent) this.talk.follow(tv.root.getWorldPosition(this.tmp));
      this.talk.step(dt, this.calm); this.cutWalls(); this.relight(dt); this.animProps(dt); this.drawDoor(); this.drawTags(); return;
    }
    const key = [...this.life.g.values()].filter(G => !G.leaving).map(G => `${G.id}:${(G.home || []).slice(0, 2).join(",")}`).sort().join("|");
    if (this.userT > 0) this.userT -= dt;
    if (Math.abs(innerWidth / innerHeight - (this.lastAspect || 0)) > 0.01) { this.fitKey = key; this.fit(true); }
    else if ((key !== this.fitKey || (this.fitT -= dt) <= 0) && this.userT <= 0) { this.fitKey = key; this.fitT = 1; this.fit(); }   // 1초마다 다시 맞춤(걸어가는 갈매미 따라)
    if (this.goal && this.userT <= 0) {                                            // 부드럽게 따라감(손으로 만진 뒤 6초는 그대로)
      const k = Math.min(1, dt * (this.calm ? 8 : 2.5)), c = this.cur, g = this.goal; c.c.lerp(g.c, k); c.dist += (g.dist - c.dist) * k; c.off.x += (g.off.x - c.off.x) * k; c.off.y += (g.off.y - c.off.y) * k;
      if (c.c.distanceTo(g.c) > 0.002 || Math.abs(g.dist - c.dist) > 0.002) this.applyCam(); else this.controls.update();
    } else this.controls.update();
    this.cutWalls(); this.relight(dt); this.animProps(dt); this.drawDoor(); this.drawTags();
    this.sipSteam.update([...this.gulls.values()].filter(v => v.sipKey && v.root?.parent).map(v => ({ root: v.root, cup: v.sipCup ||= v.root.getObjectByName("sipCup"), k: steamOf(v), ph: String(v.id).charCodeAt(0) % 7 * 0.13 })), this.propT || 0);
  }
  /** 🐠 수조 물고기(기증한 것만) 헤엄 · ♨️ 김 오름 */
  animProps(dt) {
    const t = (this.propT = (this.propT || 0) + dt * (this.calm ? 0.4 : 1));
    for (const s of this.swim || []) { const k = (Math.sin(t * s.sp + s.ph) + 1) / 2, dir = Math.cos(t * s.sp + s.ph) >= 0 ? 1 : -1; s.m.position.set(s.x0 + (s.x1 - s.x0) * k, s.y + Math.sin(t * 1.3 + s.ph) * 0.04, s.z); s.m.rotation.y = dir > 0 ? 0 : Math.PI; }
    for (const s of this.steam || []) { const f = (t * 0.25 + s.ph) % 1; s.sp.position.set(s.x + Math.sin(t + s.ph * 6) * 0.08, 0.55 + f * 1.1, s.z); s.sp.scale.setScalar(0.45 + f * 0.6); s.sp.material.opacity = 0.45; s.sp.visible = true; s.sp.renderOrder = 3; s.sp.userData.f = f; }
  }
  /** 「🚪 밖으로」 단추: 문 위(벽이 잘렸으면 문 앞 낮게)에 띄우고 화면 안으로 붙임. 머리 판과 겹치면 그 아래로 */
  drawDoor() {
    const d = this.doorBtn; if (!d.isConnected) this.tags.appendChild(d); const g = this.doorG; this.doorRect = null; if (!g) { d.hidden = true; return; }
    const w = this.walls.find(x => x.g === g.g), p = this.tmp.set(g.along, w?.cut || w?.open ? 0.95 : 2.2, 0.2); g.g.localToWorld(p); p.project(this.camera);
    if (p.z > 1) { d.hidden = true; return; } d.hidden = false;
    const W = innerWidth, H = innerHeight, bw = d.offsetWidth || 110, bh = d.offsetHeight || 44, top = (this.ui.querySelector(".pkhead")?.getBoundingClientRect().bottom || 0) + bh + 6;
    const x = Math.min(W - bw / 2 - 8, Math.max(bw / 2 + 8, (p.x * 0.5 + 0.5) * W)), y = Math.min(H - 8, Math.max(top, (-p.y * 0.5 + 0.5) * H));
    d.style.left = `${x}px`; d.style.top = `${y}px`; this.doorRect = { sx: x, sy: y, w: bw, h: bh };   // 이름표·말풍선이 이 단추를 덮지 않게(drawTags가 피함)
  }
  get calm() { try { return (this.calmQ ??= matchMedia("(prefers-reduced-motion: reduce)")).matches; } catch { return false; } }
}

/** 섬에서 문 누르기(main.js): 다 지은 카페·병원의 문(모델 앞면 가운데, 문 앞 칸 쪽 끝)이 화면에서 누른 곳과 가까우면 그 건물.
 *  누르는 곳: 지름 44px 이상(문 폭 1.2 m를 화면에 비춘 크기가 더 크면 그만큼) */
export function doorPoint(b, toWorldX, toWorldZ) {
  const cx = b.cells.reduce((a, c) => a + c[0] + 0.5, 0) / b.cells.length, cz = b.cells.reduce((a, c) => a + c[1] + 0.5, 0) / b.cells.length;
  const dx = b.door.x + 0.5 - cx, dz = b.door.z + 0.5 - cz, ax = Math.abs(dx) > Math.abs(dz), sx = ax ? Math.sign(dx) : 0, sz = ax ? 0 : Math.sign(dz);
  return new THREE.Vector3(toWorldX(b.door.x + 0.5 - sx * 0.55), (b.elevation ?? 0) + 0.85, toWorldZ(b.door.z + 0.5 - sz * 0.55));
}
export const DOOR_HIT_PX = 22;                                                     // 반지름(지름 44px)
/** 문이 카메라 쪽을 보나(문 바깥 방향 · 카메라 쪽 > 0). 건물 뒤에 숨은 문은 누르기·안내에서 뺌(건물 몸통을 눌렀는데 안이 열리지 않게) */
export function doorFaces(b, camera) {
  const cx = b.cells.reduce((a, c) => a + c[0] + 0.5, 0) / b.cells.length, cz = b.cells.reduce((a, c) => a + c[1] + 0.5, 0) / b.cells.length;
  const dx = b.door.x + 0.5 - cx, dz = b.door.z + 0.5 - cz, ax = Math.abs(dx) > Math.abs(dz), nx = ax ? Math.sign(dx) : 0, nz = ax ? 0 : Math.sign(dz);
  const f = new THREE.Vector3(); camera.getWorldDirection(f); return nx * -f.x + nz * -f.z > 0.05;
}
export function doorHit(list, camera, rect, x, y, toWorldX, toWorldZ, blockers = null) {
  let best = null, bd = 1e9; const p = new THREE.Vector3(), q = new THREE.Vector3(), rt = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  for (const b of list) {
    if (!doorFaces(b, camera)) continue;
    const d0 = doorPoint(b, toWorldX, toWorldZ); if (blockers && doorHidden(b, d0, camera, blockers, toWorldX, toWorldZ)) continue;
    p.copy(d0).project(camera); if (p.z > 1 || p.z < -1) continue;
    q.copy(d0).addScaledVector(rt, 0.6).project(camera);
    const sx = rect.left + (p.x * 0.5 + 0.5) * rect.width, sy = rect.top + (-p.y * 0.5 + 0.5) * rect.height, half = Math.abs(q.x - p.x) * 0.5 * rect.width;
    const R = Math.max(DOOR_HIT_PX, half * 1.1), d = Math.hypot(x - sx, y - sy);
    if (d <= R && d < bd) { bd = d; best = { b, sx, sy, R }; }
  }
  return best;
}

/** 문이 다른 건물에 가려졌나: 카메라 → 문 선분이 다른 건물의 칸 상자(바닥 ~ catalog height)를 지나면 가려짐. blockers = 다 지은 건물 목록 */
const dhRay = new THREE.Ray(), dhBox = new THREE.Box3(), dhHit = new THREE.Vector3(), dhCam = new THREE.Vector3();
export function doorHidden(b, d0, camera, blockers, toWorldX, toWorldZ) {
  camera.getWorldPosition(dhCam); const len = dhCam.distanceTo(d0); dhRay.set(dhCam, dhHit.copy(d0).sub(dhCam).normalize());
  for (const o of blockers) {
    if (o === b || !o.cells?.length) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [cx, cz] of o.cells) { x0 = Math.min(x0, cx); x1 = Math.max(x1, cx + 1); z0 = Math.min(z0, cz); z1 = Math.max(z1, cz + 1); }
    const wa = toWorldX(x0), wb = toWorldX(x1), za = toWorldZ(z0), zb = toWorldZ(z1), y0 = o.elevation ?? 0, h = BUILDINGS[o.defId]?.height ?? 2;
    dhBox.min.set(Math.min(wa, wb) + 0.15, y0, Math.min(za, zb) + 0.15); dhBox.max.set(Math.max(wa, wb) - 0.15, y0 + h * 0.8, Math.max(za, zb) - 0.15);
    if (dhRay.intersectBox(dhBox, dhHit) && dhCam.distanceTo(dhHit) < len - 0.3) return true;
  }
  return false;
}

/** 건물 종류 → 들여다보기 종류(카페 · 병원 둘 다 clinic · 시장 · 은행) */
export const peekKindOf = defId => BUILDINGS[defId]?.clinic ? "clinic" : BUILDINGS[defId]?.bank ? "bank" : BUILDINGS[defId]?.market ? "market" : PEEK_VISIT_KIND[defId] || "cafe";
const PEEK_VISIT_KIND = { bakery: "bakery", library: "library", bathhouse: "bath", stage: "stage", museum: "museum", aquarium: "aquarium" };
const exNote = (w, b, inside, v) => (v.exhibits || []).length ? "" : "아직 기증한 물고기가 없어요. 희귀한 물고기를 처음 낚으면 여기 전시돼요";
/** 머리 판: 종류마다 아이콘 · 일꾼 이름 · 일꾼 찾기 · 빈 방 글 · 일꾼이 밖에 있을 때 · 일꾼이 없을 때(글에 가운뎃점·괄호 없음) */
const PEEK_STAFF = {
  cafe: { icon: "☕", job: "바리스타", of: (w, b) => w.baristaOf?.(b), in: (w, b) => w.baristaIn?.(b), empty: "지금은 아무도 없어요. 추운 날과 밤에 자주 들러요", away: "일하는 시간에 와요", none: "바리스타가 없어요. 건물 카드에서 정할 수 있어요" },
  clinic: { icon: "🏥", job: "당번 의사", of: (w, b) => w.doctorOf?.(b), in: (w, b) => w.doctorIn?.(b), empty: "지금은 누운 환자가 없어요. 감기에 걸린 갈매미가 쉬러 와요", away: "일하는 시간에 와요", none: "당번 의사가 없어요. 건물 카드에서 정할 수 있어요" },
  market: { icon: "🛒", job: "시장 당번", of: (w, b) => w.keeperOf?.(b), in: (w, b) => w.keeperIn?.(b), empty: "지금은 아무도 없어요. 집을 사러 오거나 당번이 있을 때 재료를 팔러 오면 판매대에 줄을 서요", away: "일하는 시간에 와요", none: "시장 당번이 없어요. 손님이 스스로 창구를 써요. 건물 카드에서 정할 수 있어요" },
  // 3단계 들르는 곳·수족관: 일꾼 없음(job 없음) → note 한 줄만
  bakery: { icon: "🥐", empty: "지금은 아무도 없어요. 갈매미가 들르면 빵을 한 조각 사 먹어요", note: () => `빵 한 조각 🪙${BREAD_PRICE}, 돈이 있고 배가 덜 찬 갈매미만 사요` },
  library: { icon: "📚", empty: "지금은 아무도 없어요. 갈매미가 들러 조용히 책을 읽어요" },
  bath: { icon: "♨️", empty: "지금은 아무도 없어요. 추운 날 몸을 녹이러 많이 와요", note: (w, b, inside) => inside.length ? "탕에 있으면 체온이 오르고 기운이 차올라요" : "" },
  stage: { icon: "🎵", empty: "지금은 아무도 없어요. 둘 이상 모이면 무대에서 노래해요", note: (w, b, inside) => inside.length === 1 ? "한 마리 더 오면 같이 노래해요" : "" },
  museum: { icon: "🖼️", empty: "지금은 아무도 없어요. 갈매미가 기증한 물고기를 구경하러 와요", note: exNote },
  aquarium: { icon: "🐠", empty: "지금은 아무도 없어요. 갈매미가 물고기를 보러 와요", note: exNote },
  bank: { icon: "🏦", job: "은행원", of: (w, b) => w.bankerOf?.(b), in: (w, b) => w.bankerIn?.(b), empty: "지금은 아무도 없어요. 재료와 소지품, 예금, 대출 손님이 오면 창구에 줄을 서요", away: "일하는 시간에 와요", none: "은행원이 없어요. 손님이 스스로 창구를 써요. 은행 앱에서 정할 수 있어요" },
};
