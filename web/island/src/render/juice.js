// 게임 주스 감독: 손맛(찌그러짐·떨어짐·기울임)·파편·땅 고리·소리·진동·줌 펀치를 한 곳에서. 규칙·숫자는 ui/juiceRules.js, 곡선은 ui/juiceEase.js.
//  · 실제 시간(performance.now, 한 프레임 0.1초 상한)으로 움직임 — ⏩ 배속에 빨라지지 않고 느린 기기에서 늘어지지 않음
//  · 월드는 읽기만: world 사건은 juBind가 링 큐에 쌓기만 하고, 합치기·예산·처방은 update가 프레임에 한 번. 월드 난수·emit·몸짓 값은 안 씀
//  · 한 물체에 주인 하나: 갈매미 g.scale·건물 holder.scale은 주스 몫. g.position·rotation은 UnitViews.sync가 매 프레임 새로 정하므로 그 뒤에 더하기만,
//    건물 holder.position.y는 떨어지는 동안만(끝나면 제자리). 옮기기 미리보기 중인 건물(v.home)은 안 건드림
//  · 들기·누르기는 unitControl.press·held를 엿봄(폴링), 땅 착지는 fuss.onLand 하나로(land), 건물·물에 놓기는 폴링으로
//  · 카메라: preRender에서 camera.zoom만 잠깐 바꾸고 postRender에서 되돌림(「강하게」 흔들기만 setViewOffset + #overlay 같은 px)
//  · 쉬면 비용 0: 살아 있는 파편·연출이 없으면 풀은 숨기고 update는 몇 줄만 봄
import * as THREE from "three";
import { JU_LEVEL, JU_RECIPES, JU_EVENTS, juRecipe, juCam, juRate, juCombo, juRamp, juFatigue, JuQueue, juBind, juTierOf, juCellsBox, juCoinCount } from "../ui/juiceRules.js";
import { juCurveAt, juSquash, JU_EASE } from "../ui/juiceEase.js";
import { juHaptic } from "../ui/haptics.js";
import { JuPoints, JuRings, juAtlas, juColor } from "./juiceBurst.js";
import { toWorldX, toWorldZ } from "../config.js";
import { BUILDINGS } from "../data/catalog.js";
import { defOf } from "../world/sizedDef.js";
import { LONG_MS, DRAG_PX } from "../systems/unitControl.js";
import { POKE_COMBO_GAP } from "../units/poke.js";
import { followZoomLen } from "../systems/camAssist.js";

const JU_POKE_NOTES = { poke: [784, 988], sleep: [392, 330], groggy: [392, 330], forced: [330, 294, 262], rouse: [523, 659, 784], banned: [330], sulkStart: [440, 349, 294], zoom: [659, 880, 1175] };   // main.js POKE_SFX와 같은 음(나무 소리 + 오음 음계로 오름)
const JU_HELD_TIPS = 3, JU_HELD_KEY = "galmaemiman-juice-held";             // 「들었어요」 안내는 처음 3번만(이 기기에만 셈, 저장에는 안 넣음)
const JU_DEG = Math.PI / 180;
const JU_EVENTS_H = { ...JU_EVENTS, buildingRemoved: b => { const r = juCellsBox(b); r.push(BUILDINGS[b.defId]?.height ?? 2); return r; } };   // 철거: 칸 가운데·큰 변 + 높이(먼지 구름을 건물 부피만큼)
const _juB = new THREE.Box3(), _juR = new THREE.Ray(), _juO = new THREE.Vector3();
const _juV = new THREE.Vector3(), _juS = new THREE.Sphere(), _juF = new THREE.Frustum(), _juM = new THREE.Matrix4(), _juQ = new THREE.Quaternion(), _juA = new THREE.Vector3(), _juP = new THREE.Vector3(), _juSc = new THREE.Vector3(), _juSq = { sy: 1, sxz: 1 };

/** 알 모양(아래가 원점, 높이 0.42 m — 기본 시점 30 m에서도 보이게): 위로 갈수록 살짝 좁은 구 */
function juEggGeo() {
  const g = new THREE.SphereGeometry(0.5, 18, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - 0.16 * (y + 0.5); p.setXYZ(i, p.getX(i) * 0.31 * k, (y + 0.5) * 0.42, p.getZ(i) * 0.31 * k); }
  g.computeVertexNormals(); return g;
}
function juEggTex() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#fff3d6"; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? "rgba(201,169,138,.55)" : "rgba(232,184,107,.5)"; g.beginPath(); g.arc(Math.random() * 64, 8 + Math.random() * 48, 1 + Math.random() * 2.4, 0, 6.283); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Juice {
  constructor({ scene, camera, renderer, sfx, quality, overlay }) {
    Object.assign(this, { scene, camera, renderer, sfx, quality, overlay }); this.shadows = quality;   // shadows: 그림자 지도 다시 그리기(kickShadow) — 시험이 quality를 바꿔 끼워도 그대로
    if (sfx) sfx.defer = k => this.claim(k);                                      // 플레이어가 누른 소환: main.js hookSounds의 소환 종(unitAdded)은 미루고 알이 깨질 때 summon(true)
    this.q = new JuQueue(64); this.rate = juRate(); this.combo = juCombo(POKE_COMBO_GAP * 1000, 7); this.fatigue = juFatigue(); this.petCombo = juCombo(3000, 7); this.coinRuns = juCombo(1200, 2);
    this.level = 1; this.calm = false; this.levelKey = ""; this.mode = ""; this.R = {};
    this.units = new Map(); this.blds = new Map(); this.later = []; this.eggs = []; this.expects = [];
    this.busyUntil = 0; this.animating = false; this.last = 0; this.t = 0; this.now = 0; this.timeScale = 1; this.pPress = null; this.pHeld = null; this.charge = -1;
    this.punch = null; this.shake = null; this.zoomSet = false;
    try { this.heldTips = +localStorage.getItem(JU_HELD_KEY) || 0; } catch { this.heldTips = 0; }
    this.down = new Set();                                                         // 눌려 있는 손가락·마우스(카메라 금지 조건). 첫 손가락이 새로 닿으면 남은 것은 버림(놓친 pointerup 때문에 쌓이지 않게)
    if (typeof addEventListener === "function") {
      addEventListener("pointerdown", e => { if (e.isPrimary) this.down.clear(); this.down.add(e.pointerId); }, { capture: true, passive: true });
      const up = e => { this.down.delete(e.pointerId); }; addEventListener("pointerup", up, { capture: true, passive: true }); addEventListener("pointercancel", up, { capture: true, passive: true });
      addEventListener("blur", () => this.down.clear());
    }
  }
  get on() { return this.level > 0; }
  get busy() { return this.t < this.busyUntil; }

  // ---------------------------------------------------------------- 연결
  /** 섬을 만들거나 불러올 때(hookSounds 다음): 풀을 이 섬 뿌리로 옮기고 사건을 구독. refs: { buildingViews, unitViews, lifeViews, ui: () => ({ unitControl, tools, hud }), ready: () => bool } */
  mount(world, root, refs) {
    this.unbind?.(); this.world = world; this.root = root; this.refs = refs; this.hooked = false;
    this.clearAll(); this.syncLevel(true);
    this.ensureEgg(); root.add(this.points.obj, this.rings.obj, this.eggMesh);
    for (const o of [this.points.obj, this.rings.obj, this.eggMesh]) this.precompile(o);   // 처음 쓰는 순간 셰이더를 만드느라 멈칫하지 않게(알 흔들림이 한 프레임에 지나가던 것)
    this.unbind = juBind(world, (key, id, x, z, s, h) => this.push(key, id, x, z, s, h), JU_EVENTS_H);
    refs.lifeViews.muted = i => !!refs.unitViews.views[i]?.juHidden;               // 알 단계: 말풍선 숨김(이름표는 nameTags가 v.juHidden을 봄)
    this.ensureFx();                                                                // DOM 동전 풀(🪙 글꼴을 한 번 그려 둠)
  }
  /** 리스너 → 큐(쌓기만). 소환 기대는 그 자리에서 맞춤(소환 사건은 소환 단추를 누른 그 호출 안에서 바로 오므로) */
  push(key, id, x, z, s = 0, h = 0) {
    if (key === "unitAdded" && this.take("summon")) key = "egg";
    else if (key === "buildingRemoved") key = this.take("demolish", id) ? "demolish" : "unbuild";   // 🧹로 철거한 것만 무너지는 소리(↶ 되돌리기·↔ 옮기기는 아님 — 옮기기는 buildingRemoved를 안 냄)
    this.q.push(key, id, x, z, this.t, s, h);
  }
  /** 다음 사건을 「플레이어가 한 일」로 기대(소환 → 알 깨기). id가 있으면 그 물체만, ms 안에만 */
  expect(kind, id = null, ms = 10000) { const now = this.t; this.expects = this.expects.filter(e => e.until > now); this.expects.push({ kind, id, until: now + ms }); }
  take(kind, id = null) { const now = this.t, i = this.expects.findIndex(e => e.kind === kind && e.until > now && (e.id == null || e.id === id)); if (i < 0) return false; this.expects.splice(i, 1); return true; }
  /** 주스가 그 소리를 대신 낼지(main.js hookSounds가 물어봄): 켜져 있고 기대가 있으면 true */
  claim(kind) { const now = this.t; return this.on && this.expects.some(e => e.kind === kind && e.until > now); }
  /** 손맛이 대신하는 즉시 글을 지울지(효과가 켜져 있을 때만). held: 처음 3번은 보여 줌 */
  quiet(kind) {
    if (!this.on) return false;
    if (kind === "held") { if (this.heldTips >= JU_HELD_TIPS) return true; this.heldTips++; try { localStorage.setItem(JU_HELD_KEY, String(this.heldTips)); } catch { /* 무시 */ } return false; }
    return kind === "follow" || kind === "moved" || kind === "summon" || kind === "build" || kind === "demolish" || kind === "pet";
  }
  ui() { return this.refs?.ui?.() || {}; }
  hook() {
    const { unitControl: uc, tools } = this.ui(); if (!uc || !tools) return;
    uc.quiet = k => this.quiet(k); tools.quiet = k => this.quiet(k); tools.juExpect = (k, id) => this.expect(k, id, 3000); this.hooked = true;   // juExpect: 🧹 철거 확인(tools.askDemolish)
  }

  // ---------------------------------------------------------------- 세기·화질
  /** html[data-juice] · data-motion · 기기 움직임 줄이기를 보고 바뀌었으면 처방 표를 다시 풂 */
  syncLevel(force = false) {
    const now = performance.now(); if (!force && now - (this.levelAt || 0) < 250) return; this.levelAt = now;
    const root = document.documentElement; let os = false; try { this.mq ||= matchMedia("(prefers-reduced-motion: reduce)"); os = this.mq.matches; } catch { /* 무시 */ }
    const name = Object.hasOwn(JU_LEVEL, root.dataset.juice) ? root.dataset.juice : "normal", calm = os || root.dataset.motion === "reduce", mode = this.quality?.mode || "medium";
    const key = name + "|" + calm + "|" + mode; if (!force && key === this.levelKey) return;
    const wasOn = this.on; this.levelKey = key; this.level = JU_LEVEL[name]; this.calm = calm;
    if (mode !== this.mode) this.setQuality(mode);
    this.R = {}; for (const k of Object.keys(JU_RECIPES)) this.R[k] = juRecipe(k, { level: this.level, calm, tier: mode });
    if (this.refs?.buildingViews) this.refs.buildingViews.juice = this.on;          // 비계 사라짐·완공 솟음 빠르게(views.js)
    if (wasOn && !this.on) this.clearAll();
  }
  /** 숨긴 물체의 셰이더를 미리 만들어 둠(three는 보이는 것만 compile하므로 잠깐 보이게) */
  precompile(o) { if (!o || !this.renderer?.compile) return; const vis = o.visible; try { o.visible = true; this.renderer.compile(o, this.camera, this.scene); } catch { /* 다음에 그릴 때 만듦 */ } o.visible = vis; }
  ensureEgg() {
    if (this.eggMesh) return; const m = new THREE.MeshLambertMaterial({ color: 0xffffff, map: juEggTex() }); m.userData.noToon = true;
    m.emissive.set(0xfff3d6); m.emissiveIntensity = 0.28;   // 건물 그늘에서도 회색 돌이 아니라 따뜻한 알로 읽히게(살짝 스스로 빛남)
    const M = this.eggMesh = new THREE.InstancedMesh(juEggGeo(), m, 3); M.frustumCulled = false; M.name = "juiceEgg"; M.visible = false; M.count = 0; M.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  setQuality(mode) {
    this.mode = mode; const T = this.T = juTierOf(mode);
    if (this.points && this.points.cap === T.points && this.rings.cap === T.rings) return;
    if (this.points) { this.points.obj.removeFromParent(); this.rings.obj.removeFromParent(); this.points.dispose(); this.rings.dispose(); }
    this.tex ||= juAtlas(); this.points = new JuPoints(T.points, this.tex); this.rings = new JuRings(T.rings); this.charge = -1;
    if (this.root) { this.root.add(this.points.obj, this.rings.obj); this.precompile(this.points.obj); this.precompile(this.rings.obj); }
  }
  /** 진행 중인 연출을 모두 비우고 몸·건물을 제자리로 */
  clearAll() {
    for (const st of this.units.values()) this.restoreUnit(st);
    for (const st of this.blds.values()) this.restoreBld(st);
    this.units.clear(); this.blds.clear(); this.later.length = 0; this.eggs.length = 0; this.q.clear();
    this.points?.clear(); this.rings?.clear(); this.charge = -1; this.pPress = null; this.pHeld = null; this.punch = null; this.shake = null; this.busyUntil = 0;
    if (this.eggMesh) this.eggMesh.visible = false;
  }

  // ---------------------------------------------------------------- 매 프레임(updateConstruction 다음 · 방 안에서는 안 부름)
  update() { try { this.frame(); } catch (e) { this.q.clear(); this.oops(e); } }
  /** 주스 잘못이 섬 그리기·손잡이를 막지 않게: 연출만 건너뛰고 5초에 한 번 경고(frameBody 가운데에서 던지면 그 프레임은 그리지 못함) */
  oops(e) { const t = performance.now(); if (t - (this.oopsAt ?? -1e9) > 5000) { this.oopsAt = t; try { console.warn("주스 연출 실패(효과만 건너뜀):", e?.message || e); } catch { /* 무시 */ } } }
  frame() {
    const real = performance.now(), dt = (this.last ? Math.min(0.1, Math.max(0, (real - this.last) / 1000)) : 0.016) * this.timeScale; this.last = real;
    const now = this.now = this.t += dt * 1000;                                    // 주스 시계: 실제 프레임 간격(0.1초 상한)의 합 — 배속과 상관없고, 시험은 timeScale로 느리게 볼 수 있음
    this.syncLevel(this.quality && this.quality.mode !== this.mode);
    this.animating = false;
    if (!this.on && this.world && this.refs?.ready?.()) { this.offFrame(now); return; }
    if (!this.on || !this.world || !this.refs?.ready?.()) { this.q.clear(); return; }
    if (!this.hooked) this.hook();
    this.camera.updateMatrixWorld(); _juM.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); _juF.setFromProjectionMatrix(_juM);
    this.domino = 0; let r; while ((r = this.q.shift())) this.event(r, now - r.t);
    this.pollInput(now, dt);
    if (this.later.length) for (let i = 0; i < this.later.length; i++) { const l = this.later[i]; if (l.at <= now) { this.later.splice(i--, 1); try { l.fn(); } catch (e) { console.warn("주스 연출 실패(계속 진행):", e?.message || e); } } }
    if (this.eggs.length) this.stepEggs(now);
    for (const st of this.units.values()) this.stepUnit(st, now, dt);
    for (const st of this.blds.values()) this.stepBld(st, now);
    if (this.points) {
      const pr = this.renderer.getPixelRatio(), u = this.points.mat.uniforms, fog = this.scene.fog;
      u.uScale.value = this.renderer.domElement.height / (2 * Math.tan(this.camera.fov * JU_DEG / 2)) / Math.max(1e-3, this.camera.zoom);
      u.uMinPx.value = 6 * pr; u.uMaxPx.value = this.T.px * pr;                     // 화면 6 px 이상 · 화질 상한 이하(폰 1.5~2배 화면에서도)
      if (fog) { u.uFogNear.value = fog.near; u.uFogFar.value = fog.far; }
      if (this.points.slots.alive) { const e = this.camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1; this.points.wx = e[0] / l; this.points.wz = e[2] / l; }   // 화면 오른쪽(땅 위)
      this.points.update(dt); this.rings.update(dt);
    }
  }
  later_(ms, fn) { if (this.later.length > 64) this.later.shift(); this.later.push({ at: this.t + ms, fn }); }
  /** 카메라 금지 조건까지 본 펀치 %(없으면 null). ownFollow: 주스가 데려간 따라가기(소환 알)는 「따라가는 중 반」에서 뺌 */
  camPct(key, onScreen = true, ownFollow = false) {
    const { unitControl: uc, tools } = this.ui(), q = this.quality;
    if (q && q.ema > 25) return null;                                              // 느린 기기: 펀치 끔
    return juCam(JU_RECIPES[key]?.cam, { level: this.level, calm: this.calm, tier: this.mode, onScreen, following: !!uc?.follow && !ownFollow,
      touching: this.down.size > 0 || !!uc?.press || !!uc?.held, buildMode: !!tools && tools.mode !== "view", room: document.body.classList.contains("inroom") });
  }
  /** 파편 수: 처방 × 피로 × 느린 기기 반 */
  count(n, k = 1) { const q = this.quality, m = q && q.ema > 22 ? 0.5 : 1; return Math.round(n * k * m); }
  /** 화면 안(반지름 rad 구) · 화면 중심에서 화질 거리 안 */
  seen(x, y, z, rad = 1) {
    _juS.center.set(x, y, z); _juS.radius = rad; if (!_juF.intersectsSphere(_juS)) return false;
    const t = this.camera.position; return Math.hypot(x - t.x, y - t.y, z - t.z) < this.T.dist + 30;
  }
  /** 땅 고리 하나. 움직임 줄이기면 퍼지지 않고 제 크기에서 옅어지기만 */
  ring(x, y, z, r0, r1, ms, fade, col, a, thick, hold = 0) { if (this.calm) r0 = r1 * 0.92; return this.rings.spawn(x, y, z, r0, r1, ms, fade, col, a, thick, hold); }
  sound(name, opts) { try { this.sfx?.play(name, opts); } catch { /* 소리 실패는 무시 */ } }
  /** 효과 끔: 움직임·화면 연출은 없이 손으로 한 일의 소리만 냄(들기 whoop · 못 놓음 bonk · 🧹 철거 무너짐 — 내려놓기 쿵은 land_). 소리 끔·크기 설정만 따름(효과음 검토 D5) */
  offFrame(now) {
    if (!this.hooked) this.hook();                                                   // 🧹 철거 기대(tools.juExpect)가 효과 끔에서도 이어지게
    let r; while ((r = this.q.shift())) if (r.key === "demolish") this.removeSound(toWorldX(r.x), toWorldZ(r.z), 1);
    if (this.later.length) for (let i = 0; i < this.later.length; i++) { const l = this.later[i]; if (l.at <= now) { this.later.splice(i--, 1); try { l.fn(); } catch { /* 무시 */ } } }
    const { unitControl: uc } = this.ui(), h = uc?.held || null; if (h === this.pHeld) return;
    const p = this.pHeld; this.pHeld = h;
    if (p && uc && this.world.units.includes(p) && !p.insideBuildingId && !p.swimming) { const d = uc.lastDrop;
      if (d && d.u === p && !d.ok && performance.now() - d.t < 300) { this.offFail = { id: p.unitId, t: now }; this.sound("bonk", { pos: { x: toWorldX(p.x), z: toWorldZ(p.z) }, vol: 1 }); } }
    if (h) this.sound("whoop", { pos: { x: toWorldX(h.x), z: toWorldZ(h.z) }, vol: 1, rateVar: 0.06 });
  }
  haptic(kind, opt) { juHaptic(kind, opt); }
  doPunch(pct) { if (!pct || !this.rate("punch", this.now)) return; this.punch = { t0: this.now, pct }; }
  /** 「강하게」 흔들기: 처방이 미리 풀린 값이라 손가락·건설 모드·방 안은 여기서 다시 봄(카메라 금지 조건 — 짓기 확정·🧹 철거는 건설 모드라 흔들지 않음) */
  doShake(tr) {
    if (!(tr > 0)) return; const { unitControl: uc, tools } = this.ui();
    if (this.down.size > 0 || uc?.press || uc?.held || (tools && tools.mode !== "view") || document.body.classList.contains("inroom") || this.quality?.ema > 25) return;   // 느린 기기: 펀치처럼 끔
    this.shake = { t0: this.now, tr };
  }

  // ---------------------------------------------------------------- 사건
  event(r, age) {
    const key = r.key, id = r.id;
    if (key === "buildingAdded") this.onPlace(id, false, age);
    else if (key === "buildingMoved") this.onPlace(id, true, age);
    else if (key === "buildingDone") this.onDone(id);
    else if (key === "buildingProgress") this.onHammer(id);
    else if (key === "demolish" || key === "unbuild") this.onRemove(key, r.x, r.z, r.s, r.h);
    else if (key === "egg") this.onEgg(id, true);
    else if (key === "unitAdded") this.onArrive(id);
  }
  unitById(id) { return this.world.units.find(u => u.unitId === id) || null; }
  viewOf(u) { const i = this.world.units.indexOf(u); return i >= 0 ? this.refs.unitViews.views[i] || null : null; }
  ust(u) {
    let st = this.units.get(u.unitId);
    if (!st) this.units.set(u.unitId, st = { u, v: null, sq: null, sqT0: 0, sqK: 1, loopA: 0, dyFrom: 0, dyT0: 0, dyMs: 0, tilt: 0, tiltV: 0, tiltT: 0, trem: 0,
      held: false, lastY: 0, lastX: 0, lastZ: 0, vx: 0, vz: 0, ox: 0, oz: 0, rx: 0, rz: 0, hidden: false, rev: 0, freeze: 0, landAt: 0, landed: null, fail: 0, blob0: 0, touched: false, wig: null });
    st.u = u; return st;
  }
  bst(id, v) {
    let st = this.blds.get(id);
    if (!st || st.v !== v) { if (st) this.restoreBld(st); this.blds.set(id, st = { id, v, baseY: v.holder.position.y, sq: null, sqT0: 0, dropFrom: 0, dropT0: 0, dropMs: 0, pop: null, placedAt: 0 }); }
    return st;
  }
  playSq(st, rec, now, k = 1) { if (!rec?.sq) return; st.sq = rec.sq; st.sqT0 = now; st.sqK = k; }
  /** 갈매미·건물 찌그러짐을 지금 시작(나중에 부르는 연출은 상태를 다시 찾음 — 그사이 쉬어서 빠졌어도 됨) */
  sqU(u, rec, k = 1) { if (u && this.world.units.includes(u)) this.playSq(this.ust(u), rec, this.t, k); }
  sqB(id, v, rec) { if (this.refs.buildingViews.views.get(id) === v && !v.home) this.playSq(this.bst(id, v), rec, this.t); }

  // ---- 3 짓기 확정 쿵(↔ 옮기기 포함 · 다리는 40 ms 도미노 8칸까지)
  onPlace(id, moved, age) {
    const b = this.world.buildings.get(id), v = this.refs.buildingViews.views.get(id), rec = this.R.place; if (!b || !v || !rec || v.home) return;
    const def = defOf(b), hp = v.holder.position, foot = Math.max(def.footprint.w, def.footprint.d);
    if (!this.seen(hp.x, hp.y + 0.5, hp.z, foot)) return;
    const bridge = !!def.bridge, idx = bridge ? this.domino++ : 0; if (bridge && idx >= 8) { this.later_(8 * 40, () => this.dust(b, v, def, 0.5)); return; }
    const st = this.bst(id, v), k = idx ? 1 : this.fatigue(moved ? "move" : "place", this.now), delay = Math.max(0, idx * 40 - age);
    st.placedAt = this.now; const instant = !moved && b.hits >= b.need;
    if (!def.field && rec.drop) { st.dropFrom = rec.drop.dy; st.dropT0 = this.now + delay; st.dropMs = rec.drop.ms; v.holder.position.y = st.baseY + st.dropFrom; }
    const impact = (rec.drop ? rec.drop.ms : 0) + delay;
    this.later_(impact, () => {
      if (this.refs.buildingViews.views.get(id) !== v) return;
      if (!def.field) this.sqB(id, v, rec);
      this.dust(b, v, def, (moved ? 0.6 : 1) * k);
      if (!idx) { this.sound("thud", { pos: { x: hp.x, z: hp.z }, vol: 0.8 * (0.6 + 0.4 * k), rateVar: 0.06 }); this.haptic("thud", { hand: true, k }); }   // 0.8: 놓는 소리(place) 180 ms 뒤 둘째 박 — 폰 스피커에서도 들리게(합성 thud에 중음 겹)
      else this.sound("thud", { pos: { x: hp.x, z: hp.z }, vol: 0.55, rateVar: 0.06, rate: 1 + idx * 0.04 });
      this.doShake(rec.shake);
      if (instant) this.donePop(b, v, def, false, true);                          // 놓자마자 다 지어짐: 쿵과 완공을 한 번에
    });
  }
  /** 짓기 쿵의 먼지: 발자국 둘레 먼지 + 흙 조각 + 고리 */
  dust(b, v, def, k = 1) {
    const rec = this.R.place, hp = v.holder.position, w = b.rot % 2 ? def.footprint.d : def.footprint.w, d = b.rot % 2 ? def.footprint.w : def.footprint.d, foot = Math.max(w, d) / 2;
    if (!this.rate("dust", this.t)) return;
    const gy = (this.blds.get(b.id)?.baseY ?? hp.y) + 0.03;
    if (rec.ring) this.ring(hp.x, gy, hp.z, foot * rec.ring.r0k, foot * 1.15, rec.ring.ms, rec.ring.fade, rec.ring.col, rec.ring.a, rec.ring.thick);
    for (const bu of rec.bursts) this.points.burst(bu.kind, this.count(bu.n, k), hp.x, hp.y, hp.z, bu.at === "edge" ? { edge: { w, d, rot: 0 }, calm: this.calm } : { rad: foot * 0.8, calm: this.calm });
  }

  // ---- 4 완공: 솟음이 끝난 뒤(shown ≥ 0.97) 팝 + 금빛 고리 + 별 + twinkle · 펀치·진동은 플레이어가 놓은 건물이 화면 안일 때만
  onDone(id) {
    const b = this.world.buildings.get(id), v = this.refs.buildingViews.views.get(id); if (!b || !v || v.home) return;
    const def = defOf(b), hp = v.holder.position; if (!this.seen(hp.x, hp.y + 1, hp.z, Math.max(def.footprint.w, def.footprint.d))) return;
    const st = this.bst(id, v); if (this.now - st.placedAt < 500) return;          // 방금 놓은 즉시 완공은 쿵에서 같이 냄
    st.pop = { t0: this.now, player: !b.order };
    this.busyUntil = Math.max(this.busyUntil, this.now + (this.R.done?.busy || 900));
  }
  donePop(b, v, def, player, merged = false) {
    const rec = this.R.done; if (!rec) return; const st = this.bst(b.id, v), hp = v.holder.position, k = merged ? 1 : this.fatigue("done", this.now);
    if (!merged) this.playSq(st, rec, this.now);
    const w = b.rot % 2 ? def.footprint.d : def.footprint.w, d = b.rot % 2 ? def.footprint.w : def.footprint.d, foot = Math.max(w, d) / 2, top = hp.y + Math.max(0.8, (v.height || 2) - 0.35);
    if (rec.ring) this.ring(hp.x, st.baseY + 0.03, hp.z, foot * rec.ring.r0k, foot * rec.ring.k + 0.3, rec.ring.ms, rec.ring.fade, rec.ring.col, rec.ring.a, rec.ring.thick);
    for (const bu of rec.bursts) {
      if (bu.kind === "star" && !this.rate("star", this.now)) continue;
      if (bu.at === "edge") { if (!merged) this.points.burst(bu.kind, this.count(bu.n, k), hp.x, hp.y, hp.z, { edge: { w, d, rot: 0 }, calm: this.calm }); }
      else this.points.burst(bu.kind, this.count(bu.n, k), hp.x, top * 0.75 + hp.y * 0.25, hp.z, { rad: foot * 0.6, ymax: top + 1.6, calm: this.calm });
    }
    this.sound("twinkle", { pos: { x: hp.x, z: hp.z }, vol: 0.9 * (0.5 + 0.5 * k), rate: 2 ** ((Math.random() * 30 - 15) / 1200), rateVar: 0 });
    if (player && !merged) { this.doPunch(this.camPct("done", true)); this.haptic("success", { k }); }
    const bd = v.badge; if (bd && !this.calm) { bd.classList.remove("juPop"); void bd.offsetWidth; bd.classList.add("juPop"); this.later_(320, () => bd.classList.remove("juPop")); }   // 배지(🪧 매물 값)가 1.2 → 1로 톡
  }

  // ---- 7 🧹 철거: 건물은 바로 떼고(views.remove 그대로), 그 자리에 발자국만 한 먼지 구름으로 가림 · 무너지는 소리는 🧹 확인(expect)일 때만, 아니면 작은 whoosh + 먼지 3
  removeSound(x, z, k) {
    this.sound("crumble", { pos: { x, z }, vol: 0.6 + 0.4 * k }); this.sound("creak", { pos: { x, z }, vol: 0.5 * (0.6 + 0.4 * k), rate: 0.7 });
    this.later_(220, () => this.sound("thud", { pos: { x, z }, vol: 0.6 + 0.4 * k, rateVar: 0.06 }));
  }
  onRemove(kind, gx, gz, size, h) {
    const x = toWorldX(gx), z = toWorldZ(gz), sh = this.world.standHeight(gx, gz), y = Number.isFinite(sh) ? Math.max(sh, -0.18) : 0, foot = Math.max(1, size) / 2, ht = Math.max(1, h || 2);
    const seen = this.seen(x, y + ht / 2, z, foot + ht / 2);
    if (kind === "unbuild") {
      const rec = this.R.unbuild; this.sound("whoosh", { pos: { x, z }, vol: 1 }); this.shadows?.kickShadow?.();
      if (seen && rec && this.rate("dust", this.now)) for (const bu of rec.bursts) this.points.burst(bu.kind, this.count(bu.n), x, y, z, { edge: { w: size, d: size, rot: 0 }, calm: this.calm });
      return;
    }
    this.shadows?.kickShadow?.();                                                   // 그림자 지도도 지금 다시(사라진 건물 그림자가 남지 않게)
    const rec = this.R.demolish, k = this.fatigue("demolish", this.now); if (!rec) return;
    this.removeSound(x, z, k);
    this.haptic("thud", { hand: true, k }); this.doShake(rec.shake);
    if (!seen) return;
    if (rec.ring) this.ring(x, y + 0.03, z, foot * rec.ring.r0k, foot * rec.ring.k + 0.3, rec.ring.ms, rec.ring.fade, rec.ring.col, rec.ring.a, rec.ring.thick);
    for (const bu of rec.bursts) {
      const n = this.count(bu.n, k);
      if (bu.kind === "cloud") {                                                     // 60 %는 건물이 서 있던 부피 안에서(사라지는 프레임을 가림), 나머지는 발자국 둘레 땅에서
        const inner = Math.ceil(n * 0.6); this.points.burst("cloud", inner, x, y, z, { rad: foot * 0.6, vol: ht * 0.7, calm: this.calm });
        this.points.burst("cloud", n - inner, x, y, z, { edge: { w: size, d: size, rot: 0 }, calm: this.calm });
      } else this.points.burst(bu.kind, n, x, y + 0.2, z, { rad: foot * 0.7, calm: this.calm });
    }
  }

  // ---- 10 🔨 망치질: 톱밥 + 작은 불꽃(배경 단계 — 화면 중심 20 m 안·화면 안·초당 4번, ⏩ ×2·×3이면 소리만). 망치 음 오르기는 main.js hookSounds가
  onHammer(id) {
    if ((this.ui().hud?.edition?.speed || 1) > 1) return;
    const b = this.world.buildings.get(id), v = this.refs.buildingViews.views.get(id), rec = this.R.saw; if (!b || !v || v.home || !rec || !b.door) return;
    const hp = v.holder.position, dx = toWorldX(b.door.x + 0.5), dz = toWorldZ(b.door.z + 0.5), x = dx + (hp.x - dx) * 0.35, z = dz + (hp.z - dz) * 0.35, y = (this.blds.get(id)?.baseY ?? hp.y) + 0.45;   // 문에서 건물 쪽으로 조금(망치가 닿는 벽)
    const tg = this.sfx?.listener?.target; if (tg && Math.hypot(x - tg.x, z - tg.z) > 20) return;
    if (!this.seen(x, y, z, 0.6) || !this.rate("saw", this.now)) return;
    for (const bu of rec.bursts) this.points.burst(bu.kind, this.count(bu.n), x, y, z, { rad: 0.25, ymax: y + 1.2, calm: this.calm });
  }

  // ---- 6 ♥ 쓰다듬기(main.js hud.onPet이 부름): 몸 출렁 + 부비 기울임 + 하트 + pat 진동 + 나무 종(3초 안에 이어 쓰다듬으면 오음 음계로) + 천 소리.
  //      쉬는 중이면 고개 저음 + 작은 bonk(글은 하나만). 삐친 중이면 등 돌린 그대로(기울임 없음) 하트 2개. 소리를 냈으면 true
  pet(u, r, sulk = false) { try { return this.pet_(u, r, sulk); } catch (e) { this.oops(e); return false; } }
  pet_(u, r, sulk) {
    if (!this.on || !u || !r || !this.world?.units.includes(u)) return false;
    const st = this.ust(u), now = this.t, x = toWorldX(u.x), z = toWorldZ(u.z);
    if (!r.ok) {
      if (r.reason !== "cool") return false;
      const rec = this.R.petNo; if (rec?.wig) st.wig = { t0: now, ms: rec.wig.ms, amp: rec.wig.deg * JU_DEG, n: rec.wig.n };
      this.sound("bonk", { pos: { x, z }, vol: 0.6 }); return true;
    }
    const rec = this.R.pet, k = this.fatigue("pet", now), n = this.petCombo("pet", now), h = Math.max(0.6, u.height ?? 0.8 * (u.scale || 1));
    this.playSq(st, rec, now);
    if (rec.wig && !sulk) st.wig = { t0: now + 60, ms: rec.wig.ms, amp: rec.wig.deg * JU_DEG, n: rec.wig.n };
    if (this.rate("heart", now)) {                                                 // 하트는 머리 양옆에서(가운데는 이름표·말풍선 자리라 가려짐) 번갈아 떠오름
      const e = this.camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1, rx = e[0] / l, rz = e[2] / l, w = 0.3 + 0.12 * Math.sqrt(u.scale || 1);
      for (const bu of rec.bursts) { const n = sulk ? Math.min(2, bu.n) : this.count(bu.n, k); for (let j = 0; j < n; j++) { const sd = (j % 2 ? 1 : -1) * (w + 0.06 * (j >> 1));
        this.points.burst(bu.kind, 1, x + rx * sd, u.y + h * (0.7 + 0.08 * (j >> 1)), z + rz * sd, { rad: 0.05, ymax: u.y + h * 1.55, calm: this.calm }); } }
    }
    try { this.sfx?.chime([880, 1047].map(f => f * juRamp(n)), 0.06, 0.1 * (0.6 + 0.4 * k), { family: "wood", cents: 15, pri: 2 }); } catch { /* 무시 */ }
    this.sound("paint", { pos: { x, z }, vol: 0.25, rate: 1.3 });
    this.haptic("pat", { hand: true, k });
    return true;
  }

  // ---- 6-1 💔 좋아하지 않는 선물(main.js hud.onGift가 부름 — world.on 줄에서는 주스를 부르지 않음): 쓰다듬기 쉬는 중과 같은 고개 저음(petNo).
  //      꺼리는 것(strong)이면 작은 bonk도 — 정이 준 걸 말풍선만 보고 놓치지 않게. 소리를 냈으면 true
  giftNo(u, strong = false) { try { return this.giftNo_(u, strong); } catch (e) { this.oops(e); return false; } }
  giftNo_(u, strong) {
    if (!this.on || !u || !this.world?.units.includes(u)) return false;
    const st = this.ust(u), rec = this.R.petNo; if (rec?.wig) st.wig = { t0: this.t, ms: rec.wig.ms, amp: rec.wig.deg * JU_DEG, n: rec.wig.n };
    if (!strong) return false;
    this.sound("bonk", { pos: { x: toWorldX(u.x), z: toWorldZ(u.z) }, vol: 0.6 }); return true;
  }

  // ---- 8 🪙 동전 연속(rewardView.flyNumber가 부름): +N은 그 자리에서 톡 커졌다 작아지고, 동전 k개(금액 1~7개, DOM 풀)가 45 ms씩 엇갈려 520 ms 곡선으로 금고 칩에.
  //      닿을 때마다 plink(오음 음계로 한 칸씩, 1.2초 안 다음 +N은 한두 칸 높게 시작) + 칩 톡(1.12 → 1) + onHit(i, k)로 숫자를 n/k씩. 마지막은 tap 진동(손이 닿은 지 2초 안일 때만).
  //      끄기·움직임 줄이기·풀이 모자라면 false(부른 쪽이 예전대로 — 움직임 줄이기는 숫자만)
  coins(numEl, toEl, amount, onHit) { try { return this.coins_(numEl, toEl, amount, onHit); } catch (e) { this.oops(e); return false; } }
  coins_(numEl, toEl, amount, onHit) {
    if (!this.on || this.calm || !toEl || !numEl?.animate || typeof document === "undefined") return false;
    const fx = this.ensureFx(), free = this.coinEls.filter(c => !c.busy); let k = Math.min(free.length, juCoinCount(amount, { tier: this.mode, level: this.level }));
    if (!(k > 0)) return false;
    const nr = numEl.getBoundingClientRect(), tr = toEl.getBoundingClientRect(), now = this.t, vol = this.fatigue("coin", now), run = this.coinRuns("coin", now);   // run: 1.2초 안에 이어진 +N이면 한두 칸 높게 시작(잇달아 들어와도 꼭대기 음에 머물지 않음)
    const fx0 = nr.left + nr.width / 2, fy0 = nr.top + nr.height * 0.4, tx = tr.left + tr.width / 2, ty = tr.top + tr.height / 2, LAUNCH = 620, GAP = 45, MS = 520;
    numEl.animate([{ transform: "translate(0, 24px) scale(.4)", opacity: 0 }, { transform: "scale(1.2)", opacity: 1, offset: 0.15 }, { transform: "scale(1)", opacity: 1, offset: 0.4 },
      { transform: "scale(1)", opacity: 1, offset: 0.62 }, { transform: "scale(.2)", opacity: 0 }], { duration: 1000, easing: "ease-out", fill: "both" });
    fx.hidden = false; let done = 0;
    for (let i = 0; i < k; i++) {
      const c = free[i], el = c.el; c.busy = true;
      const sx = fx0 + (Math.random() - 0.5) * 24, sy = fy0 + (Math.random() - 0.5) * 16, side = (i % 2 ? 1 : -1) * (24 + Math.random() * 12);   // 옆으로 ±30 px 곡선(번갈아)
      const mx = (sx + tx) / 2, my = (sy + ty) / 2, L = Math.hypot(tx - sx, ty - sy) || 1, cx = mx + (-(ty - sy) / L) * side, cy = my + ((tx - sx) / L) * side - 30;
      const kf = []; for (let j = 0; j <= 8; j++) { const t = j / 8, p = JU_EASE.inOutSine(t), q = 1 - p, x = q * q * sx + 2 * q * p * cx + p * p * tx, y = q * q * sy + 2 * q * p * cy + p * p * ty;
        kf.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(t < 0.12 ? 0.5 + t / 0.12 * 0.6 : 1.1 - 0.4 * t).toFixed(3)})`, opacity: t < 0.08 ? t / 0.08 : 1, offset: t }); }
      el.hidden = false;
      const a = el.animate(kf, { duration: MS, delay: LAUNCH + i * GAP, easing: "linear", fill: "both" });
      const hit = () => {
        if (!c.busy) return; c.busy = false; el.hidden = true; a.cancel?.();
        const step = Math.min(7, run + done), last = ++done >= k;                  // 한 번의 +N 안에서 동전마다 한 칸씩 오름
        if (this.rate("plink", this.t)) this.sound("plink", { f: 1319 * juRamp(step), vol: 0.9 * vol, rateVar: 0, volVar: 0.08, bus: "ui", pri: 3 });
        toEl.classList.remove("juTap"); void toEl.offsetWidth; toEl.classList.add("juTap");
        try { onHit?.(i, k, last); } catch (e) { console.warn("동전 날기 실패(계속 진행):", e?.message || e); }
        if (last) { this.haptic("tap", { k: vol }); if (!this.coinEls.some(o => o.busy)) fx.hidden = true; }
      };
      a.onfinish = hit; a.oncancel = () => { if (c.busy) hit(); };
    }
    return true;
  }
  /** DOM 동전 풀(#juiceFx — 쉴 때는 숨김): 8개를 미리 만들어 transform·opacity만 바꿈. 🪙 글꼴은 처음 한 번 그려 둠(첫 동전이 늦게 뜨지 않게) */
  ensureFx() {
    if (this.fx) return this.fx;
    const fx = this.fx = document.getElementById("juiceFx") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "juiceFx" })); fx.setAttribute("aria-hidden", "true");
    this.coinEls = []; for (let i = 0; i < 8; i++) { const el = document.createElement("i"); el.className = "juCoin"; el.textContent = "🪙"; fx.appendChild(el); this.coinEls.push({ el, busy: false }); }
    fx.classList.add("warm"); requestAnimationFrame?.(() => requestAnimationFrame(() => { fx.classList.remove("warm"); if (!this.coinEls.some(o => o.busy)) { fx.hidden = true; for (const o of this.coinEls) o.el.hidden = true; } }));
    return fx;
  }

  // ---- 5 🥚 소환: 알 흔들림 2번(450 ms) → 1.15배 → 깨짐(껍데기·별·pop) → 갈매미 0 → 1 스프링 + 펀치 · 시트가 열려 있으면 닫힐 때까지(최대 10초)
  onEgg(id, player) {
    const u = this.unitById(id); if (!u) return; const st = this.ust(u);
    st.hidden = true; st.egg = { phase: "wait", tq: this.now, player, t0: 0 };
    this.eggs.push(st);
    const { hud } = this.ui(), info = this.world.summonInfo();
    if (hud?.phone && !hud.phone.hidden && !info.can) this.later_(300, () => { if (!hud.phone.hidden) hud.closePhone(); });   // 이번 소환으로 마지막 집 자리를 채웠을 때만 시트를 내림
    else if (hud?.phone && !hud.phone.hidden) { this.sound("tick", { f: 1568, vol: 1, rateVar: 0 }); this.later_(110, () => this.sound("tick", { f: 1760, vol: 1, rateVar: 0 })); this.haptic("tick", { hand: true }); }   // 자리가 남음: 시트 안에서 톡톡
  }
  onArrive(id) {                                                                    // 기대하지 않은 새 갈매미(famous 손님 정착 등): 먼지 + 폴짝
    const u = this.unitById(id); if (!u) return; const x = toWorldX(u.x), z = toWorldZ(u.z);
    if (!this.seen(x, u.y + 0.4, z)) return; const st = this.ust(u), rec = this.R.arrive;
    this.playSq(st, rec, this.now); for (const bu of rec.bursts) this.points.burst(bu.kind, this.count(bu.n), x, u.y, z, { rad: 0.3, calm: this.calm });
  }
  phoneOpen() { const { hud } = this.ui(); return !!hud?.phone && !hud.phone.hidden; }
  stepEggs(now) {
    const wait = this.phoneOpen(); let lastStart = -1e15, lead = null;
    for (const st of this.eggs) if (st.egg.phase !== "wait") lastStart = Math.max(lastStart, st.egg.t0);
    for (const st of this.eggs) {
      const e = st.egg;
      if (e.phase === "wait") {
        if (!this.world.units.includes(st.u)) { e.phase = "done"; continue; }
        if (wait && now - e.tq < 10000) continue;
        if (wait) { st.hidden = false; this.sfx?.summon(true); e.phase = "done"; continue; }   // 10초 안에 안 닫힘: 소리만
        e.show = now; e.t0 = Math.max(now, lastStart + 200); lastStart = e.t0; e.phase = this.calm ? "calm" : "wobble"; e.fresh = true; if (e.player) lead = st;
      }
    }
    if (lead && this.followEgg(lead.u)) for (const st of this.eggs) if (st.egg.fresh) st.egg.t0 += 450;   // 카메라가 다가가는 동안(약 0.45초)은 알이 가만히 있다가 흔들림
    let anyEgg = false;
    for (const st of this.eggs) {
      const e = st.egg, u = st.u; if (e.phase === "done" || e.phase === "wait") continue;
      if (now < e.show) continue; if (e.x == null) { e.x = toWorldX(u.x); e.z = toWorldZ(u.z); e.y = u.y; }   // 알은 처음 보이는 자리에 둠
      if (e.phase === "wobble") anyEgg = true;
      if (now < e.t0) continue; if (e.fresh) { e.fresh = false; e.t0 = now; }          // 흔들림 시계는 처음 흔드는 프레임부터(느린 프레임에 흔들림을 건너뛰지 않게)
      const t = now - e.t0;
      if (e.phase === "calm") { st.hidden = false; st.rev = now; st.revCalm = true; this.sfx?.summon(true); e.phase = "done"; continue; }
      if (e.phase === "wobble") {
        const tk = e.ticks || 0, peak = Math.floor(t / 112.5); if (peak > tk && peak <= 4) { e.ticks = peak; this.sound("tick", { f: peak % 2 ? 1568 : 1760, vol: 1, rateVar: 0, pos: { x: e.x, z: e.z } }); if (peak % 2) this.haptic("tick", { hand: true }); }
        if (t >= 510) { e.phase = "done"; this.crack(st); }
      }
    }
    this.eggs = this.eggs.filter(st => { if (st.egg.phase !== "done") return true; st.egg = null; return false; });
    this.drawEggs(now, anyEgg);
  }
  followEgg(u) {
    const { unitControl: uc, tools, hud } = this.ui(); if (!uc || !tools || tools.mode !== "view" || document.body.classList.contains("inroom") || this.down.size > 0 || uc.held) return false;
    const turn = this.eggTurn(u, uc); if (turn) for (let k = 0; k < Math.abs(turn); k++) hud?.onViewTurn?.(Math.sign(turn));   // 알이 건물(대개 은행) 뒤에 가리면 90°씩 돌려 보이는 쪽에서
    uc.followClose(u); if (this.calm && uc.zoom) uc.snapTo?.(u);                     // 움직임 줄이기(기기 설정 포함 — 설정이 「full」이어도): 미끄러지지 않고 바로
    return true;
  }
  /** 다가간 뒤 카메라 자리에서 알이 건물 상자에 가리는지 보고, 가리지 않는 90° 돌림 수(0 · +1 · −1 · +2)를 고름. 가까운 비스듬히(돌리기 단추가 있는 시점)에서만 */
  eggTurn(u, uc) {
    const { hud } = this.ui(); if (!hud?.onViewTurn || !uc.controls || document.documentElement.dataset.cam === "free") return 0;
    const t = uc.controls.target, c = this.camera.position, ox = c.x - t.x, oy = c.y - t.y, oz = c.z - t.z, len = Math.hypot(ox, oy, oz) || 1, L = followZoomLen(len) ?? len, k = L / len;
    const px = toWorldX(u.x), py = u.y + 0.25, pz = toWorldZ(u.z), yaw = Math.atan2(ox, oz), h = Math.hypot(ox, oz) * k, y = oy * k;
    const blocked = d => { const a = yaw + d * Math.PI / 2; _juO.set(Math.sin(a) * h, y, Math.cos(a) * h).normalize(); _juR.set(_juV.set(px, py, pz), _juO);
      for (const v of this.refs.buildingViews.views.values()) {
        const b = v.building, def = defOf(b), hp = v.holder.position; if (!def || def.field || Math.hypot(hp.x - px, hp.z - pz) > L + 4) continue;
        const w = (b.rot % 2 ? def.footprint.d : def.footprint.w) * 0.42, dd = (b.rot % 2 ? def.footprint.w : def.footprint.d) * 0.42;   // 모델은 발자국보다 작음(0.84배 상자)
        _juB.min.set(hp.x - w, hp.y, hp.z - dd); _juB.max.set(hp.x + w, hp.y + Math.max(0.6, (v.height || 2) - 0.6), hp.z + dd);
        if (_juB.containsPoint(_juV)) continue; const hit = _juR.intersectBox(_juB, _juA); if (hit && hit.distanceTo(_juV) < L) return true;
      }
      return false; };
    if (!blocked(0)) return 0;
    for (const d of [1, -1, 2]) if (!blocked(d)) return d;
    return 0;
  }
  crack(st) {
    const u = st.u, rec = this.R.crack, e = st.egg, x = e?.x ?? toWorldX(u.x), z = e?.z ?? toWorldZ(u.z), y = e?.y ?? u.y;   // 껍데기는 알 자리에서(갈매미는 그사이 걸었어도 제 자리에서 나타남)
    st.hidden = false; st.rev = this.now; st.revCalm = false;
    if (rec.ring) this.ring(x, y + 0.03, z, rec.ring.r0, rec.ring.r1, rec.ring.ms, rec.ring.fade, rec.ring.col, rec.ring.a, rec.ring.thick);
    const h = Math.max(0.6, u.height ?? 0.8);
    for (const bu of rec.bursts) this.points.burst(bu.kind, this.count(bu.n), x, y + 0.15, z, { rad: 0.15, ymax: y + h * 1.5, calm: this.calm, speed: bu.kind === "star" ? 0.8 : 1 });
    this.sfx?.summon(true); this.sound("pop", { pos: { x, z }, vol: 1 }); this.later_(80, () => this.sound("twinkle", { pos: { x, z }, vol: 0.9 }));
    if (st.egg.player) this.doPunch(this.camPct("crack", this.seen(x, y + 0.4, z), true));   // 따라가기는 알이 데려간 것이고 깨질 때는 이미 닿아 있음 → 반으로 줄이지 않음(1.5 %)
    this.haptic("success", {});
    this.busyUntil = Math.max(this.busyUntil, this.now + (rec.busy || 1600) - 510);
  }
  drawEggs(now, any) {
    if (!any) { if (this.eggMesh) this.eggMesh.visible = false; return; }
    this.ensureEgg();
    const M = this.eggMesh, cam = this.camera.position; let n = 0;
    for (const st of this.eggs) {
      const e = st.egg; if (e.phase !== "wobble" || n >= 3 || e.x == null) continue; const t = Math.max(0, now - e.t0);
      const x = e.x, z = e.z, y = e.y;
      const A = (4 + 6 * JU_EASE.outQuad(t / 450)) * JU_DEG, ang = t < 450 ? A * Math.sin(2 * Math.PI * 2 * t / 450) : 0, s = t < 450 ? 1 : 1 + 0.15 * JU_EASE.outQuad((t - 450) / 60);
      _juA.set(cam.x - x, 0, cam.z - z).normalize(); _juQ.setFromAxisAngle(_juA, ang); _juSc.set(s, s, s);
      M.setMatrixAt(n++, _juM.compose(_juP.set(x, y, z), _juQ, _juSc));
    }
    M.count = n; M.instanceMatrix.needsUpdate = true; M.visible = n > 0;
  }

  // ---- 1 들기·매달림·놓기 · 2 누르는 순간 움찔·충전 고리
  pollInput(now, dt) {
    const { unitControl: uc } = this.ui(); if (!uc) return;
    const p = uc.press, h = uc.held;
    if (p !== this.pPress) {
      if (p?.unit && !h) { const st = this.ust(p.unit); this.playSq(st, this.R.flinch, now); }   // 손가락이 닿은 그 프레임에 움찔
      this.pPress = p; this.endCharge(false);
    }
    if (p && !h) {
      const tgt = p.unit || (p.near && Math.hypot((p.lx ?? p.x) - p.x, (p.ly ?? p.y) - p.y) <= DRAG_PX ? p.near : null), el = performance.now() - (p.t0 ?? performance.now());   // 실제 시간(길게 누르기 타이머와 같은 시계)
      if (tgt && el >= 120 && el < LONG_MS + 200 && !tgt.insideBuildingId) this.chargeOn(tgt, el);
      else this.endCharge(false);
    }
    if (h !== this.pHeld) {
      if (this.pHeld) this.onRelease(this.pHeld, uc);
      if (h) this.onLift(h);
      this.pHeld = h;
    }
  }
  chargeOn(u, el) {
    const st = this.ust(u); st.trem = el;
    if (this.calm) return;
    if (this.charge < 0) { this.charge = this.rings.hold("cream"); this.chargeU = u; }
    const x = toWorldX(u.x), z = toWorldZ(u.z), r = 0.36 + 0.12 * Math.sqrt(u.scale || 1);
    this.rings.set(this.charge, x, u.y + 0.03, z, r, 0.72 * Math.min(1, (el - 120) / 80), Math.min(1, (el - 120) / (LONG_MS - 120)), 0.22);
  }
  endCharge(lifted) {
    if (this.charge < 0) return; const s = this.rings.st[this.charge];
    if (lifted && s.on) this.ring(s.x, s.y, s.z, s.r, s.r * 1.6, 200, 200, "cream", 0.7, 0.18);   // 들리는 순간 고리가 톡 퍼지며 사라짐
    this.rings.free(this.charge); this.charge = -1; this.chargeU = null;
  }
  onLift(u) {
    this.endCharge(true); const st = this.ust(u), rec = this.R.lift; st.held = true; st.trem = 0; st.landed = null;
    this.playSq(st, rec, this.now);
    this.sound("whoop", { pos: { x: toWorldX(u.x), z: toWorldZ(u.z) }, vol: 1, rateVar: 0.06 }); this.haptic("lift", { hand: true, legacy: 12 });
  }
  onRelease(u, uc) {
    const st = this.ust(u); st.held = false; st.tiltV = 0; st.dyMs = 0; st.rx = st.rz = 0;
    if (!this.world.units.includes(u) || u.insideBuildingId) return;              // 건물에 들어감: J3
    const x = toWorldX(u.x), z = toWorldZ(u.z);
    if (u.swimming) { const rec = this.R.splash; for (const bu of rec.bursts) this.points.burst(bu.kind, this.count(bu.n), x, -0.15, z, { rad: 0.2, calm: this.calm });
      this.ring(x, -0.16, z, rec.ring.r0, rec.ring.r1, rec.ring.ms, rec.ring.fade, rec.ring.col, rec.ring.a, rec.ring.thick); this.sfx?.splash({ x, z }, 0.7); return; }
    const d = uc.lastDrop;
    if (d && d.u === u && !d.ok && performance.now() - d.t < 300) {                         // 못 놓음: 제자리 통통 + bonk + warn
      st.fail = this.now; this.playSq(st, this.R.landFail, this.now); this.sound("bonk", { pos: { x, z }, vol: 1 }); this.haptic("warn", { hand: true }); return;
    }
    const rec = this.R.land, far = Math.hypot(x - st.lastX, z - st.lastZ) > 1.5, dy = st.lastY - u.y;
    st.rx = far ? 0 : st.lastX - x; st.rz = far ? 0 : st.lastZ - z; st.ox = st.oz = 0;    // 놓기 직전 보이던 자리에서 이어서
    if (rec.fall && !far && dy > 0.02) { st.dyFrom = dy; st.dyT0 = this.now; st.dyMs = rec.fall.ms; st.landAt = this.now + rec.fall.ms;
      this.later_(rec.fall.ms, () => { const s2 = this.units.get(u.unitId); if (s2?.landed) this.impact(s2); }); }
    else st.landAt = 0;
  }
  /** fuss.onLand(u, shook)가 부름(땅에 내려앉음 — 건물·헤엄은 오지 않음). 떨어지는 중이면 닿는 순간에, 아니면 바로 */
  land(u, surface, shook) { try { this.land_(u, surface, shook); } catch (e) { this.oops(e); } }
  land_(u, surface, shook) {
    if (!u) return;
    if (!this.on) { const f = this.offFail; if (f && f.id === u.unitId && this.now - f.t < 400) return;   // 효과 끔: 쿵 소리만(못 놓은 것은 bonk가 대신)
      this.sound("thud", { pos: { x: toWorldX(u.x), z: toWorldZ(u.z) }, vol: (surface ? 0.2 : 0.35) / 0.3, rateVar: 0.08 }); return; }
    const st = this.ust(u);
    if (this.now - st.fail < 400) return;                                          // 못 놓은 것(제자리로 돌아감)은 통통이 대신함
    st.landed = { surface, shook: !!shook };
    if (!(st.landAt > this.now)) this.impact(st);
  }
  impact(st) {
    const u = st.u, rec = this.R.land, l = st.landed || { surface: null, shook: false }; st.landed = null; if (!rec || !this.world.units.includes(u)) return;
    const x = toWorldX(u.x), z = toWorldZ(u.z), k = this.fatigue("land", this.now);
    this.playSq(st, rec, this.now, l.shook ? 1.3 : 1); st.freeze = this.now + rec.freeze;
    if (rec.ring) this.ring(x, u.y + 0.03, z, rec.ring.r0, rec.ring.r1 * Math.sqrt(u.scale || 1), rec.ring.ms, rec.ring.fade, rec.ring.col, rec.ring.a, rec.ring.thick);
    const col = l.surface === "snow" ? "cream" : l.surface === "sand" ? "ochre" : null;
    for (const bu of rec.bursts) this.points.burst(bu.kind, this.count(bu.n, k), x, u.y, z, { rad: 0.25, col, calm: this.calm });
    this.sound("thud", { pos: { x, z }, vol: (l.surface ? 0.2 : 0.35) / 0.3 * (0.6 + 0.4 * k), rateVar: 0.08 }); this.haptic("thud", { hand: true, k });
    this.doShake(rec.shake * k);                                                    // 되풀이하면 흔들기도 피로만큼 작게
  }

  // ---- 2 톡·연타(main.js onPoke가 부름): act에 맞춘 폴짝(hop·flee만 늘임), 처음 고르면 발밑 고리, 나무 소리 오음 음계, 5번째 별 + pop. 소리를 냈으면 true
  poke(u, r, first) { try { return this.poke_(u, r, first); } catch (e) { this.oops(e); return false; } }
  poke_(u, r, first) {
    if (!this.on || !u || !r) return false;
    const st = this.ust(u), now = this.t, x = toWorldX(u.x), z = toWorldZ(u.z);
    if (r.kind === "banned") {                                                      // 찌르기 금지 중: 연타 음계를 안 올림 · 살짝 움츠림 · 소리는 1초에 한 번(poke.js quiet)
      if (!(st.sq && now - st.sqT0 < 300)) this.playSq(st, this.R.sulk, now);
      if (first) { const s = this.R.select.ring; this.ring(x, u.y + 0.03, z, s.r0 * Math.sqrt(u.scale || 1), s.r1 * Math.sqrt(u.scale || 1), s.ms, s.fade, s.col, s.a, s.thick, s.hold); }   // 처음 고른 탭이면 발밑 고리(금지 중이어도)
      if (!r.quiet) try { this.sfx?.chime(JU_POKE_NOTES.banned, 0.05, 0.05, { family: "wood", cents: 10, pri: 1 }); } catch { /* 무시 */ }
      return true;
    }
    const n = this.combo(u.unitId, now);
    if (r.kind === "poke" && (r.act === "hop" || r.act === "flee")) {               // Jump 동작(1.29초)에 맞춤: 웅크림 꼭대기 0.19 · 이륙 0.26 · 착지 0.74(엉덩이 높이를 잰 값)
      const len = (u.clip?.Jump?.len ?? 1.29) * 1000; this.later_(Math.max(0, len * 0.19 - 70), () => this.sqU(u, this.R.hop)); this.later_(len * 0.74 - 70, () => this.sqU(u, this.R.flinch)); }
    else if (r.kind === "sulkStart") {                                              // "그만 찔러!": 발 쿵쿵 + 고개 홱홱 + 콧김 먼지(자는 갈매미는 몸만 움찔)
      const rec = this.R.ban || this.R.sulk; this.playSq(st, rec, now);
      if (!r.asleep && rec.wig) st.wig = { t0: now + 40, ms: rec.wig.ms, amp: rec.wig.deg * JU_DEG, n: rec.wig.n };
      if (!r.asleep && rec.bursts) { const h = Math.max(0.6, u.height ?? 0.8 * (u.scale || 1)); for (const bu of rec.bursts) this.points.burst(bu.kind, this.count(bu.n), x, u.y + h * 0.75, z, { rad: 0.18, calm: this.calm }); }
      this.haptic("warn", { hand: true });
    }
    else if (r.kind !== "zoom" && !(st.sq && now - st.sqT0 < 300)) this.playSq(st, this.R.flinch, now);   // 둘레 탭(누를 때 움찔이 없었음)
    else if (r.kind === "zoom") {
      const rec = this.R.combo5; this.playSq(st, this.R.hop, now);
      if (this.rate("star", now)) for (const bu of rec.bursts) this.points.burst(bu.kind, this.count(bu.n), x, u.y + 0.3, z, { rad: 0.25, ymax: u.y + Math.max(0.6, u.height ?? 0.8) * 1.5, calm: this.calm });
      this.sound("pop", { pos: { x, z }, vol: 0.9 }); this.later_(60, () => this.sound("twinkle", { pos: { x, z }, vol: 0.8 })); this.haptic("pop", { hand: true });
    }
    if (first) { const s = this.R.select.ring; this.ring(x, u.y + 0.03, z, s.r0 * Math.sqrt(u.scale || 1), s.r1 * Math.sqrt(u.scale || 1), s.ms, s.fade, s.col, s.a, s.thick, s.hold); }
    const notes = JU_POKE_NOTES[r.kind] || JU_POKE_NOTES.poke, up = r.kind === "poke" ? juRamp(n) : 1;
    if (r.kind !== "poke") this.combo = juCombo(POKE_COMBO_GAP * 1000, 7);           // 뛰어놀기·삐침으로 연타가 끝나면 음계도 처음부터(다음 연타가 다시 오르며 쌓이게 — 꼭대기에 머물지 않음)
    try { this.sfx?.chime(notes.map(f => f * up), 0.07, 0.08, { family: "wood", cents: 15, pri: 2 }); } catch { /* 무시 */ }
    return true;
  }

  // ---------------------------------------------------------------- 몸·건물에 적용
  stepUnit(st, now, dt) {
    const u = st.u, v = st.v = this.viewOf(u); if (!v || !v.g) { if (!this.world.units.includes(u)) this.units.delete(u.unitId); return; }
    const g = v.g; let a = 0, active = false;
    if (st.sq) { const ms = now - st.sqT0; if (ms >= st.sq.end) st.sq = null; else { a += juCurveAt(st.sq, ms) * st.sqK; active = true; } }
    // 들려 있음: 숨쉬기 · 끄는 속도만큼 옆으로 기울임(스프링) · 발밑 원판은 땅에
    let tiltTarget = 0;
    if (st.held) {
      active = true; const T = (now % 100000) / 1000; if (!this.calm) a += 0.02 * Math.sin(2 * Math.PI * 2.2 * T);
      // 든 갈매미를 손가락 아래 땅(내려놓일 자리) 바로 위에 띄움: 그림자가 그 자리에 있고, 놓으면 곧장 아래로 떨어짐(예전엔 발이 손끝에 붙어 놓을 때 깊이만 바뀌어 순간이동처럼 보였음)
      const hg = this.ui().unitControl?.heldGoal, ok = !this.calm && hg?.at, k = Math.min(1, dt * 14);
      st.ox += ((ok ? hg.at.x - hg.x : 0) - st.ox) * k; st.oz += ((ok ? hg.at.z - hg.z : 0) - st.oz) * k;
      const x = g.position.x + st.ox, z = g.position.z + st.oz; if (st.lastT) { const k = Math.min(1, dt * 12); st.vx += ((x - st.lastX) / Math.max(dt, 1e-3) - st.vx) * k; st.vz += ((z - st.lastZ) / Math.max(dt, 1e-3) - st.vz) * k; }
      st.lastX = x; st.lastZ = z; st.lastY = g.position.y; st.lastT = now;
      const h = g.rotation.y, side = st.vx * Math.cos(h) - st.vz * Math.sin(h);
      tiltTarget = this.calm ? 0 : Math.max(-10 * JU_DEG, Math.min(10 * JU_DEG, -0.02 * side));
    } else { st.lastT = 0; st.vx = st.vz = 0; }
    if (!this.calm) { const K = 120, c = 2 * 0.6 * Math.sqrt(K); st.tiltV += (K * (tiltTarget - st.tilt) - c * st.tiltV) * dt; st.tilt += st.tiltV * dt; } else st.tilt = 0;
    let tilt = st.tilt;
    if (st.trem >= 120 && !st.held && this.pPress && (this.pPress.unit === u || this.pPress.near === u) && !this.calm) {   // 길게 누르는 동안 몸 떨림 ±1.5° → ±3°(14 Hz)
      const f = Math.min(1, (st.trem - 120) / (LONG_MS - 120)); tilt += (1.5 + 1.5 * JU_EASE.outQuad(f)) * JU_DEG * Math.sin(2 * Math.PI * 14 * now / 1000); active = true;
    } else st.trem = 0;
    if (st.wig) { const f = (now - st.wig.t0) / st.wig.ms; if (f >= 1) st.wig = null; else if (f >= 0) { tilt += st.wig.amp * Math.sin(2 * Math.PI * st.wig.n * f) * (1 - f); active = true; } else active = true; }   // 부비부비·고개 저음(옆으로 흔들기, 끝으로 갈수록 작게)
    if (Math.abs(st.tilt) > 1e-4 || Math.abs(st.tiltV) > 1e-3) active = true;
    // 화면 떨어짐(놓은 뒤): 높이는 중력처럼(inQuad), 옆으로 어긋난 만큼은 빨리 맞춤(outQuad)
    let dy = 0, ox = st.held ? st.ox : 0, oz = st.held ? st.oz : 0;
    if (st.dyMs) { const f = (now - st.dyT0) / st.dyMs; if (f >= 1) st.dyMs = 0; else { dy = st.dyFrom * (1 - JU_EASE.inQuad(f)); const r = 1 - JU_EASE.outQuad(f); ox += st.rx * r; oz += st.rz * r; active = true; } }
    // 알에서 나옴: 0 → 1(outBack 1.6, 260 ms) → 가라앉는 떨림 300 ms · 움직임 줄이기면 200 ms에 그냥 커짐
    let s = 1; if (st.hidden) { s = 0; active = true; }
    else if (st.rev) { const t = now - st.rev; if (st.revCalm) { s = Math.min(1, t / 200); if (t >= 200) st.rev = 0; } else if (t < 260) s = JU_EASE.outBack(t / 260, 1.6); else if (t < 560) s = 1 + 0.05 * Math.exp(-(t - 260) / 90) * Math.sin((t - 260) / 300 * Math.PI * 4); else st.rev = 0; active = true; }
    v.juHidden = st.hidden; v.juFreeze = now < st.freeze;
    juSquash(a, _juSq); g.scale.set(_juSq.sxz * s, _juSq.sy * s, _juSq.sxz * s);
    g.position.x += ox; g.position.y += dy; g.position.z += oz; g.rotation.z += tilt;
    // 발밑 원판: 들었거나 떨어지는 중이면 땅에 붙인 채(0.75배)
    const blob = v.blob; if (blob) {
      if (!st.blob0) st.blob0 = blob.scale.x;
      if ((st.held || dy > 0) && s > 0.01) { const gy = this.world.standHeight(u.x + ox, u.z + oz), gyy = Number.isFinite(gy) ? Math.max(gy, -0.18) : g.position.y; blob.position.y = (gyy + 0.02 - g.position.y) / (_juSq.sy * s); blob.scale.setScalar(st.blob0 * (st.held ? 0.75 : 1) / (_juSq.sxz * s)); st.blobMoved = true; }
      else if (st.blobMoved) { blob.position.y = 0.02; blob.scale.setScalar(st.blob0); st.blobMoved = false; }
    }
    if (!active && !st.held && !st.blobMoved && !(st.freeze > now) && !st.egg) { this.restoreUnit(st); this.units.delete(u.unitId); }
  }
  restoreUnit(st) {
    const v = st.v || (this.world && this.viewOf(st.u)); if (!v?.g) return;
    v.g.scale.set(1, 1, 1); v.juHidden = false; v.juFreeze = false;
    if (v.blob && st.blob0) { v.blob.position.y = 0.02; v.blob.scale.setScalar(st.blob0); }
  }
  stepBld(st, now) {
    const v = st.v; if (this.refs.buildingViews.views.get(st.id) !== v || v.home) { this.restoreBld(st); this.blds.delete(st.id); return; }
    const H = v.holder; let a = 0, active = false;
    if (st.pop) {                                                                    // 완공 팝: 솟음이 거의 끝난 뒤
      if ((v.shown ?? 1) >= 0.97) { const b = this.world.buildings.get(st.id), p = st.pop; st.pop = null; if (b) this.donePop(b, v, defOf(b), p.player); }
      else if (now - st.pop.t0 > 2500) st.pop = null;
      active = true;
    }
    if (st.sq) { const ms = now - st.sqT0; if (ms >= st.sq.end) st.sq = null; else { a = juCurveAt(st.sq, ms) * st.sqK; active = true; if (Math.abs(a) >= 0.03 || ms < 400) this.animating = true; } }
    let dy = 0; if (st.dropMs) { const f = (now - st.dropT0) / st.dropMs; if (f >= 1) st.dropMs = 0; else { dy = f < 0 ? st.dropFrom : st.dropFrom * (1 - JU_EASE.inQuad(f)); active = true; this.animating = true; } }
    juSquash(a, _juSq); H.scale.set(_juSq.sxz, _juSq.sy, _juSq.sxz); H.position.y = st.baseY + dy;
    if (active && (dy > 0 || Math.abs(a) > 0.004)) this.shadows?.kickShadow?.();     // 건물이 떨어지거나 찌그러지는 동안(≤ 0.7초)은 그림자 지도도 매 프레임 — 늦으면 지붕에 제 그림자 얼룩이 짐
    if (!active) { this.restoreBld(st); this.blds.delete(st.id); }
  }
  restoreBld(st) { const v = st.v; if (!v?.holder) return; v.holder.scale.set(1, 1, 1); if (v.home) v.home.pos.y = st.baseY; else v.holder.position.y = st.baseY; }   // ↔ 옮기기 미리보기 중(v.home)이면 돌아갈 자리의 높이만 바로잡음(떨어지는 도중에 들면 0.35 m 뜬 채 남던 것 · 찌그러진 채 남던 것)

  // ---------------------------------------------------------------- 카메라(그리기 바로 앞뒤)
  preRender() { try { this.preRender_(); } catch (e) { this.punch = this.shake = null; this.oops(e); } }
  preRender_() {
    const c = this.camera, now = this.t;
    if (this.punch) {
      const t = now - this.punch.t0, f = t < 60 ? JU_EASE.outQuad(t / 60) : 1 - JU_EASE.outBack((t - 60) / 250);
      if (t >= 310 || !this.on) this.punch = null; else { c.zoom = 1 + this.punch.pct / 100 * f; c.updateProjectionMatrix(); this.zoomSet = true; }
    }
    if (this.shake) {
      const t = now - this.shake.t0; if (t >= 300 || !this.on) { this.shake = null; if (this.overlay) this.overlay.style.transform = ""; }
      else { const W = this.renderer.domElement.clientWidth || innerWidth, H = this.renderer.domElement.clientHeight || innerHeight, tr = this.shake.tr * (1 - t / 300), m = tr * tr * 0.006 / 0.09 * Math.min(W, H);
        const ox = m * Math.sin(t * 0.09), oy = m * Math.cos(t * 0.11); c.setViewOffset(W, H, ox, oy, W, H); this.viewOff = true; if (this.overlay) this.overlay.style.transform = `translate(${(-ox).toFixed(1)}px, ${(-oy).toFixed(1)}px)`; }
    }
  }
  postRender() {
    const c = this.camera;
    if (this.viewOff) { c.clearViewOffset(); this.viewOff = false; }
    if (this.zoomSet) { c.zoom = 1; c.updateProjectionMatrix(); this.zoomSet = false; }
  }
}
