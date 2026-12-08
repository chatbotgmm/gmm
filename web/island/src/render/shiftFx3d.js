// 🙋 거들기 판 3D 효과(들여다보기 안): 효과 통로(ui/shiftFxRules.js shiftFxBus)의 사건과 지금 판(world.shift)을 읽어 방 안에 덧그림. 판 효과(DOM)는 ui/shiftFx.js.
//  · 🩺 숨결: 누운 환자 머리 위 숨결 방울이 실제 숨(world.shiftBreath)에 맞춰 부풀고, 가장 클 때(BEAT_GOOD)는 금빛 — good이면 반짝 + 😌 → 💤
//  · ♨️ 온도: 탕 김이 물 온도에 따라 짙어지고 많아짐 · 좋아하는 구간 안 손님은 볼이 발그레 + ♨️💕 · 너무 뜨거우면 💦 땀방울
//  · ☕ 주문: 맞는 잔(받침 + 음료 그림 🍫🍵🥛)이 카운터(바리스타)에서 손님에게 반짝 꼬리를 남기며 미끄러져 가고, 닿으면 반짝 + 😋 · 틀리면 손님이 고개를 저음 + ❓
//  · 🥐 굽기: 오븐 창 불빛 + 오븐 위 불빛 후광이 막대에 맞춰 밝아지고(노릇한 칸에서 금빛으로 깜박) · 노릇하게 꺼내면 빵(🥐)이 진열대 위 공중까지 튀어 올라 김 + 반짝 · 타면 💨 + 회색 연기 뭉게(김 그림 돌려 씀)
//  · 그 밖의 판(새 미니게임): FX3D_KINDS에 없으면 기본 — good 손님 머리 위 반짝 · miss 물방울 · happy 하트. 판마다 바꾸려면 FX3D_KINDS[kind] = { judge(fx, d, at) { … } } 한 줄
//  · 성능: 입자는 JuPoints 하나(SFX_CAP.pts3d, 그리기 호출 1) · 그림(이모지 스프라이트) SFX_CAP.sprites · 김 SFX_CAP.steam · 잔·빵 3개씩 — 처음에 만들고 돌려 씀.
//    들여다보기를 닫으면(main.js가 닫힌 동안에도 update를 부름) 모두 숨기고 풀을 비운 뒤 방에서 떼어냄. 다른 건물·다시 열기도 비움(clear). 이모지 그림은 글자마다 한 번(최대 24장)
//  · 움직임 줄이기: 입자는 제자리에서 옅어지기만 · 그림은 떠오르지 않음 · 잔·빵은 날지 않고 그 자리에 · 고개 젓기 없음
//  · 갈매미 자리는 peek.js가 매 프레임 정함 → 이 층은 그 뒤(main.js 방 그리기 바로 전)에 돌고, 고개 젓기는 그 위에 더하기만
import * as THREE from "three";
import { shiftFxBus, FxPool, SFX_CAP, sfxMode, zoneOf } from "../ui/shiftFxRules.js";
import { BEAT_GOOD, BAKE_OK, BAKE_GOLD, BAKE_BURN, BAKE_LOST, bathBand, DRINKS } from "../world/shift.js";
import { formOf } from "../world/evolve.js";
import { JuPoints, juAtlas, JU_CELL } from "./juiceBurst.js";
import { UI_FONT_FAMILY } from "../ui/fontStack.js";

const FX_EMOJI_MAX = 24, FX_DEG = Math.PI / 180;
const FX_SMOKE = [0.55, 0.5, 0.47], FX_SMOKE2 = [0.7, 0.66, 0.62];   // 어두운 방에서도 보이게 밝은 회색
const _fxV = new THREE.Vector3(), _fxW = new THREE.Vector3();
const FX_CUP_COL = { cocoa: 0x8a5a3c, tea: 0xc9a85a, milk: 0xfff8ee };
const FX_SHAKE = 0.8, FX_CUP_S = 0.85, FX_CUP_HOLD = 0.7, FX_BREAD_S = 0.8, FX_BREAD_HOLD = 1.0;   // 잔·빵 나는 시간 · 닿은 뒤 머무는 시간(초)

/** 판마다 판정 3D(없으면 기본) */
export const FX3D_KINDS = {
  clinic: { judge(fx, d, at) {
    const b = fx.bubbles.get(d.id), bp = b ? b.m.position.clone() : at, top = bp && bp.clone(); if (top && b) { const k = b.m.scale.x + 0.22; top.x += fx.rx * k / 0.3; top.z += fx.rz * k / 0.3; top.y -= 0.12; } else if (top) top.y += 0.4;   // 그림은 방울 오른쪽 옆(위는 머리판 글에 가림 · 아래는 이름표)
    if (d.grade === "good") { if (b) b.flash = 0.45; fx.burst("star", 12, bp, 0.3); fx.sprite("😌", top, { life: 1.1, s: 0.52 }); fx.sprite("💤", top, { life: 1.6, delay: 0.7, dx: 0.2, s: 0.5 }); }
    else if (d.grade === "ok") { if (b) b.flash = 0.2; fx.burst("star", 5, bp, 0.2); fx.sprite("🙂", top, { life: 0.9, s: 0.48 }); }
    else if (d.grade === "miss") { if (b) b.wob = 0.5; fx.sprite("💦", top, { life: 0.8, dx: 0.15, s: 0.48 }); fx.burst("drop", 5, bp, 0.15); }
  } },
  bath: { judge(fx, d, at) {
    if (d.grade === "good") { fx.sprite("♨️", at, { life: 1.2 }); fx.burst("heart", 3, at, 0.15); }
    else if (d.grade === "miss") { fx.sprite("💦", at, { life: 0.9, dx: 0.16 }); fx.burst("drop", 6, at, 0.2); }
  } },
  cafe: { judge(fx, d, at) {
    if (d.grade === "good" || d.grade === "ok") fx.slideCup(d, at);
    else if (d.src === "wrong") { fx.shake(d.id); fx.sprite("❓", at, { life: 1.1, s: 0.56, up: 0.35 }); fx.burst("drop", 4, at, 0.15); }
    else if (d.src === "late") { fx.sprite("⌛", at, { life: 1.2, s: 0.56, up: 0.35 }); fx.burst("puff", 3, at, 0.2); }
  } },
  bakery: { judge(fx, d) {
    const o = fx.ovenTop(); if (!o) return;
    if (d.grade === "good" || d.grade === "ok") fx.popBread(d.grade === "good");
    else if (d.src === "burnt" || d.src === "lost") { fx.smoke(o, 12); fx.puff(o, 5); fx.sprite("💨", o, { life: 1.3, s: 0.62, rise: 0.25 }); fx.popBread(false, true); }
    else fx.burst("puff", 2, o, 0.15);
  } },
};

export class ShiftFx3d {
  constructor({ peek, renderer, bus = shiftFxBus }) {
    this.peek = peek; this.renderer = renderer; this.bus = bus; this.g = null; this.lastAt = 0; this.mode = { on: true, calm: false }; this.t = 0;
    this.sprites = []; this.spPool = new FxPool(SFX_CAP.sprites); this.emoji = new Map(); this.bubbles = new Map(); this.cups = []; this.breads = []; this.shakes = new Map(); this.heat = new Map(); this.later = [];
    bus.on((type, d) => { try { this.onEvent(type, d); } catch (e) { console.warn("거들기 3D 효과 실패(계속 진행):", e?.message || e); } });
  }
  get calm() { return this.mode.calm; }
  /** 처음 쓸 때 한 번: 묶음 · 입자 · 그림 · 김 · 방울 · 잔 · 빵 · 오븐 불빛 */
  ensure() {
    const scene = this.peek.scene;
    if (!this.g) {
      const g = this.g = new THREE.Group(); g.name = "shiftFx3d";
      this.points = new JuPoints(SFX_CAP.pts3d, this.tex = juAtlas()); this.points.obj.renderOrder = 9; g.add(this.points.obj);
      for (let i = 0; i < SFX_CAP.sprites; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false })); sp.visible = false; sp.renderOrder = 11; sp.userData.noToon = true; g.add(sp); this.sprites.push({ sp, t: 0, life: 1, delay: 0, x: 0, y: 0, z: 0, s: 0.42, rise: 0.5, on: false }); }
      this.puffTex = fxPuffTex(); this.blushTex = fxBlushTex();
      const sm = new THREE.SpriteMaterial({ map: this.puffTex, transparent: true, depthWrite: false, opacity: 0.4 });
      this.steam = Array.from({ length: SFX_CAP.steam }, (_, i) => { const sp = new THREE.Sprite(sm.clone()); sp.visible = false; sp.renderOrder = 3; sp.userData.noToon = true; g.add(sp); return { sp, ph: i / SFX_CAP.steam, a: i * 2.399 }; });
      this.bubGeo = new THREE.SphereGeometry(1, 18, 12);
      // 잔: 몇 px짜리 흰 원기둥은 안 보였음 → 2배 넘게 키우고 받침 · 음료 색 발광 · 위에 음료 그림(🍫🍵🥛)
      this.cupGeo = new THREE.CylinderGeometry(0.15, 0.115, 0.24, 14); this.saucerGeo = new THREE.CylinderGeometry(0.23, 0.2, 0.035, 16); this.breadGeo = new THREE.CapsuleGeometry(0.12, 0.28, 3, 10);
      this.saucerMat = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.5 });
      const label = () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false })); sp.renderOrder = 11; sp.userData.noToon = true; sp.visible = false; return sp; };
      for (let i = 0; i < SFX_CAP.cups; i++) {
        const m = new THREE.Mesh(this.cupGeo, new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.5, emissive: 0x000000 })); m.visible = false;
        const sa = new THREE.Mesh(this.saucerGeo, this.saucerMat); sa.position.y = -0.12; m.add(sa);
        const lb = label(); lb.position.y = 0.36; lb.scale.setScalar(0.34); m.add(lb); g.add(m); this.cups.push({ m, lb, on: false });
      }
      for (let i = 0; i < SFX_CAP.breads; i++) {
        const m = new THREE.Mesh(this.breadGeo, new THREE.MeshStandardMaterial({ color: 0xe0a050, roughness: 0.8, emissive: 0x000000 })); m.visible = false; m.rotation.z = Math.PI / 2; g.add(m);
        const lb = label(); g.add(lb); this.breads.push({ m, lb, on: false });
      }
      // 오븐 위 불빛 후광(진열대 유리장에 가려도 보이게 오븐 위쪽에 띄움)
      this.haloMat = new THREE.SpriteMaterial({ map: this.puffTex, color: 0xffa040, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
      this.halos = [0, 1].map(() => { const sp = new THREE.Sprite(this.haloMat); sp.visible = false; sp.renderOrder = 6; sp.userData.noToon = true; g.add(sp); return sp; });
      this.ovenLight = new THREE.PointLight(0xffa040, 0, 3.2, 1.6); this.ovenLight.visible = false; g.add(this.ovenLight);
      this.ovenMat = new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      this.ovenGlass = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.37), this.ovenMat); m.visible = false; m.renderOrder = 5; m.userData.noToon = true; g.add(m); return m; });
    }
    if (this.g.parent !== scene) scene.add(this.g);
  }
  readMode() { try { this.mql ||= globalThis.matchMedia?.("(prefers-reduced-motion: reduce)") || null; } catch { /* 무시 */ } this.mode = sfxMode(document.documentElement.dataset, !!this.mql?.matches); }
  /** 다 숨기고 풀을 비움(들여다보기를 닫음 · 다른 건물 · 새 판) */
  clear() {
    if (!this.g) return;
    this.points.clear(); for (const s of this.sprites) { s.on = false; s.sp.visible = false; } this.spPool.clear();
    for (const s of this.steam) { s.sp.visible = false; s.k = 0; } for (const b of this.bubbles.values()) this.dropBubble(b); this.bubbles.clear();
    for (const c of this.cups) { c.on = false; c.hit = false; c.m.visible = false; } for (const c of this.breads) { c.on = false; c.hit = false; c.m.visible = false; c.lb.visible = false; }
    for (const h of this.halos) h.visible = false;
    for (const b of this.blush?.values?.() || []) b.sp.visible = false;
    this.ovenLight.visible = false; for (const m of this.ovenGlass) m.visible = false; this.shakes.clear(); this.heat.clear(); this.later.length = 0;
  }
  /** 다 버림(시험·페이지 정리용) */
  dispose() {
    if (!this.g) return; this.clear(); this.g.parent?.remove(this.g);
    this.points.dispose(); this.tex.dispose(); this.puffTex.dispose(); this.blushTex.dispose(); for (const t of this.emoji.values()) t.dispose(); this.emoji.clear();
    for (const s of this.sprites) s.sp.material.dispose(); for (const s of this.steam) s.sp.material.dispose(); for (const b of this.blush?.values?.() || []) { b.sp.material.dispose(); } this.blush?.clear?.();
    this.bubGeo.dispose(); this.cupGeo.dispose(); this.saucerGeo.dispose(); this.saucerMat.dispose(); this.breadGeo.dispose(); for (const c of [...this.cups, ...this.breads]) { c.m.material.dispose(); c.lb.material.dispose(); } this.ovenMat.dispose(); this.haloMat.dispose(); for (const m of this.ovenGlass) m.geometry.dispose();
    this.g = null; this.sprites = []; this.steam = []; this.cups = []; this.breads = [];
  }
  /** 살아 있는 효과 수(시험·측정용) */
  stats() { return { points: this.points?.slots.alive || 0, sprites: this.spPool.alive, puffs: this.steam.filter(s => s.k > 0).length, bubbles: this.bubbles.size, cups: this.cups.filter(c => c.on).length, breads: this.breads.filter(c => c.on).length, emoji: this.emoji.size }; }

  // ---- 자리
  ok() { return !!this.g && this.peek.isOpen; }
  cell(x, z, y = 0) { const L = this.peek.L; return _fxW.set(x - L.w / 2, y, z - L.d / 2).clone(); }
  /** 이 갈매미 머리 위(누웠으면 베개 위 얼굴). 없으면 null */
  headOf(id, out = new THREE.Vector3()) {
    const v = id != null && this.peek.gulls.get(id); if (!v?.root?.parent) return null;
    if (v.head) return out.copy(v.head);
    const G = this.peek.life?.get?.(id); v.root.getWorldPosition(out); out.y += (G?.height || 0.9) + 0.12; return out;
  }
  /** 손님 이름 → 화면 자리 { x, y, id }(결과 카드 ♥가 날아갈 곳). 들여다보기가 닫혔거나 없으면 null */
  faceOf(name) {
    const P = this.peek; if (!P.isOpen || !P.life) return null;
    for (const [id, G] of P.life.g) if (G.name === name && !G.leaving) { const h = this.headOf(id); if (!h) return null; h.project(P.camera); if (h.z > 1) return null; return { x: (h.x * 0.5 + 0.5) * innerWidth, y: (-h.y * 0.5 + 0.5) * innerHeight, id }; }
    return null;
  }
  /** 판마다 손님이 없을 때 쓰는 자리(오븐 앞 · 카운터 앞 · 탕 가운데 · 카메라가 맞추는 곳) */
  anchorOf(kind) {
    const L = this.peek.L; if (!L) return null;
    if (kind === "bakery") return this.ovenAt();
    if (kind === "cafe" && L.spots?.serve) return this.cell(L.spots.serve[0], L.spots.serve[1], 1.1);
    if (kind === "bath") { const s = L.fixtures.find(f => f.k === "steam"); if (s) return this.cell(s.x, s.z, 0.9); }
    if (kind === "clinic" && L.spots?.beds?.[0]) return this.cell(L.spots.beds[0][0] + 0.5, L.spots.beds[0][1] + 1, 1.0);
    const k = L.key || [[L.w / 2, L.d / 2], [L.w / 2, L.d / 2]]; return this.cell((k[0][0] + k[1][0]) / 2, (k[0][1] + k[1][1]) / 2, 1.0);
  }
  /** 🥐 오븐 창 앞(빵집 가구 oven 중 첫째) */
  ovenAt() {
    const L = this.peek.L, o = L?.furniture?.find(f => f.id === "oven"); if (!o) return null;
    const p = this.cell(o.x + 0.5, o.z + 0.5, 0.42); p.z += 0.37; return p;
  }
  /** 🥐 오븐 앞 위(진열대 유리장 높이 0.92보다 위 — 그림·연기·빵이 가리지 않게 여기서 나옴) */
  ovenTop() {   // 방 안쪽·화면 오른쪽으로 조금 — 화면 위쪽 머리판 글·「밖으로」 단추 밑에 숨지 않게
    const p = this.ovenAt(); if (!p) return p; const e = this.peek.camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1;
    p.y = 1.0; p.z += 0.4; p.x += e[0] / l * 0.45; p.z += e[2] / l * 0.45; return p;
  }

  // ---- 그리기 조각
  burst(style, n, at, rad = 0.2) { if (!at || !this.mode.on) return; const k = this.calm ? Math.ceil(n * 0.5) : n; this.points.burst(style, k, at.x, at.y, at.z, { rad, calm: this.calm }); }
  smoke(at, n) {
    if (!at || !this.mode.on) return; const P = this.points;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, c = i % 2 ? FX_SMOKE : FX_SMOKE2, up = this.calm ? 0 : 0.4 + Math.random() * 0.5;
      P.spawn(at.x + Math.cos(a) * 0.1, at.y + 0.05, at.z + Math.sin(a) * 0.1, this.calm ? 0 : Math.cos(a) * 0.2, up, this.calm ? 0 : Math.sin(a) * 0.2 + 0.1, 0.9 + Math.random() * 0.5, 0.18, 0.5, 0.55, c, JU_CELL.puff, Math.random() * 6, 0.5, 0, 1.6, 0, 1e5); }
  }
  emojiTex(ch) {
    let t = this.emoji.get(ch); if (t) return t;
    if (this.emoji.size >= FX_EMOJI_MAX) { const [k, old] = this.emoji.entries().next().value; old.dispose(); this.emoji.delete(k); }
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
    x.font = `100px ${UI_FONT_FAMILY}`; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "rgba(60,40,20,.35)"; x.shadowBlur = 6; x.fillText(ch, 64, 70);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.emoji.set(ch, t); return t;
  }
  /** 이모지 그림 하나(머리 위에서 톡 나타나 떠오르며 옅어짐). 가득 차면 건너뜀 */
  sprite(ch, at, { life = 1, delay = 0, dx = 0, s = 0.42, rise = 0.45, up = 0 } = {}) {
    if (!at) return; const i = this.spPool.alloc(); if (i < 0) return; const S = this.sprites[i];
    S.sp.material.map = this.emojiTex(ch); S.sp.material.needsUpdate = true;
    Object.assign(S, { on: true, t: -delay, life, x: at.x + dx, y: at.y + 0.18 + up, z: at.z, s, rise: this.calm ? 0 : rise }); S.sp.visible = false;
  }
  /** 뭉게 연기·김 한 덩이씩(김 그림 풀을 돌려 씀 — ♨️ 판이 아닐 때만 비어 있음). col: 회색 연기 · 흰 김 */
  puff(at, n, col = 0xa39a92) {
    if (!at || !this.mode.on) return;
    for (const s of this.steam) { if (n <= 0) break; if (s.k > 0 || s.sp.visible) continue; n--; s.k = 1; s.life = 1.2 + Math.random() * 0.6; s.sp.material.color.setHex(col);
      s.p0 = at.clone().add(_fxW.set((Math.random() - 0.5) * 0.25, Math.random() * 0.1, (Math.random() - 0.5) * 0.2)); s.sp.position.copy(s.p0); s.sp.visible = true; }
  }
  /** ☕ 잔이 카운터(바리스타 자리)에서 손님에게 미끄러져 감. 닿으면 반짝 + 😋(good) · 🙂(ok) */
  slideCup(d, at) {
    const L = this.peek.L, c = this.cups.find(o => !o.on); if (!c || !at) return;
    const st = L.spots?.staff?.[0] || L.spots?.serve || [L.w / 2, 1], from = this.cell(st[0], 1.5, 0.85), to = at.clone(); to.y -= 0.3;
    const col = FX_CUP_COL[this.drink] ?? 0xfff8ee; c.m.material.color.setHex(col); c.m.material.emissive.setHex(col).multiplyScalar(0.35);
    c.lb.material.map = this.emojiTex(DRINKS[this.drink]?.icon || "☕"); c.lb.material.needsUpdate = true; c.lb.visible = true;
    Object.assign(c, { on: true, hit: false, t: this.calm ? 0.99 : 0, trail: 0, from, to, good: d.grade === "good", id: d.id }); c.m.visible = true; c.m.position.copy(from); c.m.scale.setScalar(1);
  }
  /** 🥐 빵이 오븐에서 튀어나와 진열대 쪽으로 톡(gold = 노릇 · burnt = 탄 빵) */
  popBread(gold, burnt = false) {
    const o = this.ovenTop(), b = this.breads.find(q => !q.on); if (!o || !b) return;
    b.m.material.color.setHex(burnt ? 0x4a3226 : gold ? 0xd98c3a : 0xf1d7a6); b.m.material.emissive.setHex(gold ? 0x5a3000 : 0x000000);
    // 진열대 유리장 위(높이 0.92 넘게)에 내려앉음 — 유리장 안 빵 그림 사이에 묻히지 않게
    const L = this.peek.L, sv = L.spots?.serve || [o.x + L.w / 2, 1.5], to = burnt ? o.clone().add(_fxW.set(0.25, -0.55, 0.45)) : this.cell(sv[0] + (Math.random() - 0.5) * 0.5, 1.4, 1.08);
    b.lb.visible = false; if (!burnt) { b.lb.material.map = this.emojiTex(gold ? "🥐" : "🍞"); b.lb.material.needsUpdate = true; }
    Object.assign(b, { on: true, hit: false, t: this.calm ? 0.99 : 0, from: o.clone(), to, gold, burnt }); b.m.visible = true; b.m.position.copy(o);
    if (!burnt) { this.burst("puff", gold ? 5 : 3, o, 0.12); this.puff(o, gold ? 3 : 2, 0xffffff); if (gold) this.burst("star", 12, o, 0.2); }
  }
  /** 고개 젓기(☕ 틀린 잔): peek가 정한 몸 방향 위에 더하기만 */
  shake(id) { if (id != null && !this.calm) this.shakes.set(id, FX_SHAKE); }
  dropBubble(b) { b.m.parent?.remove(b.m); b.m.material.dispose(); }

  // ---- 사건
  onEvent(type, d) {
    if (type === "start") { if (this.ok()) this.clear(); return; }
    if (!this.ok() || !this.mine(d)) return;
    if (type === "judge") {
      const at = this.headOf(d.id) || this.anchorOf(d.kind); if (d.kind === "cafe") this.drink = this.peek.world?.shift?.order?.drink ?? this.lastDrink;
      const k = FX3D_KINDS[d.kind];
      if (k?.judge) k.judge(this, d, at);
      else if (d.grade === "good") { this.burst("star", 10, at, 0.3); this.sprite("✨", at, { life: 1 }); }
      else if (d.grade === "ok") this.burst("star", 4, at, 0.2);
      else if (d.grade === "miss") { this.burst("drop", 5, at, 0.2); this.sprite("💦", at, { life: 0.8 }); }
      return;
    }
    if (type === "happy") { const at = this.headOf(d.id); if (at) { this.burst("heart", 4, at, 0.15); this.sprite("💗", at, { life: 1.2, delay: 0.3, dx: -0.15, s: 0.34 }); } return; }
    if (type === "heartHit") { let id = d.id; if (id == null && d.name) for (const [k, G] of this.peek.life?.g || []) if (G.name === d.name) id = k; const at = this.headOf(id); if (at) { this.burst("heart", 6, at, 0.2); this.sprite("💖", at, { life: 1.1, s: 0.38 }); } return; }
    if (type === "zone" && d.state === "in") { const at = this.headOf(d.id); if (at) this.burst("heart", 2, at, 0.1); }
  }
  /** 이 사건이 지금 들여다보는 건물의 판인가(결과·하트는 판이 끝난 뒤에도) */
  mine(d) { const run = this.peek.world?.shift; return !run || run.bId === this.peek.b?.id || d?.kind == null; }

  // ---- 매 프레임(main.js: 방 화면에서 peek.update 다음)
  update(world, dt) {
    const P = this.peek, now = performance.now();
    if (!P.isOpen) { if (this.g?.parent) { this.clear(); this.g.parent.remove(this.g); } return; }
    this.ensure(); this.readMode();
    if (now - this.lastAt > 400 || this.b !== P.b) { this.clear(); this.b = P.b; }   // 다시 열었거나 다른 건물: 남은 것 없이
    this.lastAt = now; this.t += dt;
    const run = world?.shift && world.shift.bId === P.b?.id ? world.shift : null;
    if (run?.kind === "cafe" && run.order) this.lastDrink = run.order.drink;
    this.stepClinic(world, run, dt); this.stepBath(world, run, dt); this.stepBakery(run, dt);
    this.stepPuffs(dt); this.stepCups(dt); this.stepBreads(dt); this.stepShakes(dt); this.stepSprites(dt);
    const u = this.points.mat.uniforms, pr = this.renderer?.getPixelRatio?.() || 1, cam = P.camera;
    u.uScale.value = (this.renderer?.domElement?.height || innerHeight) / (2 * Math.tan(cam.fov * FX_DEG / 2)); u.uMinPx.value = 4 * pr; u.uMaxPx.value = 56 * pr;
    const e = cam.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1; this.points.wx = e[0] / l; this.points.wz = e[2] / l;
    this.points.update(Math.min(0.1, dt));
  }
  /** 🩺 숨결 방울: 환자마다 하나(머리 위). 크기 = 지금 숨, 가장 클 때 금빛(지금 누르면 좋아요). good이면 하얗게 번쩍 */
  stepClinic(world, run, dt) {
    const want = new Set(), ce = this.peek.camera.matrixWorld.elements, cl = Math.hypot(ce[0], ce[2]) || 1, rx = this.rx = ce[0] / cl * 0.3, rz = this.rz = ce[2] / cl * 0.3;   // 카메라 오른쪽 0.3
    if (run?.kind === "clinic") for (const u of world.shiftGuests(run)) {
      const h = this.headOf(u.unitId, _fxV); if (!h) continue; want.add(u.unitId);
      let b = this.bubbles.get(u.unitId);
      if (!b) { if (this.bubbles.size >= 4) continue; const m = new THREE.Mesh(this.bubGeo, new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.55, depthWrite: false })); m.renderOrder = 7; m.userData.noToon = true; this.g.add(m); b = { m, flash: 0, wob: 0 }; this.bubbles.set(u.unitId, b); }
      const size = Math.max(0, Math.min(1, world.shiftBreath(u))), top = size >= BEAT_GOOD;
      b.flash = Math.max(0, b.flash - dt); b.wob = Math.max(0, b.wob - dt);
      const r = (0.07 + 0.17 * size) * (1 + b.flash * 0.9) * (1 + Math.sin(this.t * 40) * b.wob * 0.15);
      b.m.position.set(h.x + rx, h.y + 0.45 + r, h.z + rz); b.m.scale.setScalar(r);   // 머리 위 이름표·감정 칩과 겹치지 않게 위·옆으로 비킴
      b.m.material.color.setHex(b.flash > 0 ? 0xffffff : top ? 0xffe08a : 0xbfe3ff); b.m.material.opacity = b.flash > 0 ? 0.9 : top ? 0.8 : 0.5;
    }
    for (const [id, b] of this.bubbles) if (!want.has(id)) { this.dropBubble(b); this.bubbles.delete(id); }
  }
  /** ♨️ 김(물 온도로 짙기·수) · 손님 볼 발그레(구간 안) · 💦(너무 뜨거움) */
  stepBath(world, run, dt) {
    const on = run?.kind === "bath", L = this.peek.L, f = on ? L.fixtures.find(x => x.k === "steam") : null;
    if (!f) { for (const s of this.steam) if (!(s.k > 0)) s.sp.visible = false; for (const b of this.blush?.values?.() || []) b.sp.visible = false; return; }
    const heat = Math.max(0, Math.min(1, (run.water - 34) / 14)), n = Math.round(1 + heat * (this.steam.length - 1)), c = this.cell(f.x, f.z), t = this.t * (this.calm ? 0 : 1);
    this.steam.forEach((s, i) => {
      const vis = i < n; s.sp.visible = vis; s.k = 0; if (!vis) return; s.sp.material.color.setHex(0xffffff); const k = (t * (0.18 + heat * 0.25) + s.ph) % 1, rr = f.r * (0.25 + 0.55 * ((i * 0.37) % 1));
      s.sp.position.set(c.x + Math.sin(s.a) * rr + Math.sin(t + i) * 0.06, 0.5 + k * (0.9 + heat * 0.8), c.z + Math.cos(s.a) * rr);
      s.sp.scale.setScalar(0.5 + heat * 0.7 + k * 0.6); s.sp.material.opacity = (0.12 + heat * 0.5) * Math.sin(Math.PI * k);
    });
    this.blush ||= new Map(); const seen = new Set();
    const gs = world.shiftGuests(run);
    for (const u of gs) {
      const h = this.headOf(u.unitId, _fxV); if (!h) continue; const z = zoneOf(run.water, bathBand(formOf(u))); seen.add(u.unitId);
      let b = this.blush.get(u.unitId); if (!b) { if (this.blush.size >= 6) continue; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.blushTex, transparent: true, depthWrite: false, depthTest: false })); sp.renderOrder = 8; sp.userData.noToon = true; this.g.add(sp); b = { sp, a: 0, tick: 0 }; this.blush.set(u.unitId, b); }
      b.a += ((z === "in" ? 1 : 0) - b.a) * Math.min(1, dt * 3); b.sp.visible = b.a > 0.02;
      _fxW.copy(this.peek.camera.position).sub(h).normalize().multiplyScalar(0.12); b.sp.position.set(h.x + _fxW.x, h.y - 0.2, h.z + _fxW.z); b.sp.scale.set(0.42, 0.2, 1); b.sp.material.opacity = 0.75 * b.a;
      if ((b.tick -= dt) <= 0) {
        if (z === "in") { b.tick = 2.4; this.sprite(Math.random() < 0.5 ? "♨️" : "💕", h, { life: 1.2, s: 0.3, dx: (Math.random() - 0.5) * 0.3 }); }
        else if (z === "hot") { b.tick = 1.1; this.sprite("💦", h, { life: 0.8, s: 0.28, dx: 0.16, rise: -0.25 }); this.burst("drop", 3, h, 0.12); }
        else b.tick = 0.5;
      }
    }
    for (const [id, b] of this.blush) if (!seen.has(id)) { b.sp.visible = false; b.a = 0; }
  }
  /** 🥐 오븐 창 불빛: 반죽(어두운 주황) → 덜 익음 → 노릇(금빛 깜박) → 탐(붉고 어둡게 + 연기) */
  stepBakery(run, dt) {
    const on = run?.kind === "bakery", o = on ? this.ovenAt() : null; this.ovenLight.visible = !!o; for (const m of this.ovenGlass) m.visible = !!o; for (const h of this.halos) h.visible = !!o; if (!o) return;
    const L = this.peek.L, ovens = L.furniture.filter(f => f.id === "oven").slice(0, 2);
    ovens.forEach((f, i) => { const p = this.cell(f.x + 0.5, f.z + 0.5, 0.42); this.ovenGlass[i].position.set(p.x, 0.42, p.z + 0.37); this.halos[i].position.set(p.x, 1.1, p.z + 0.2); });
    for (let i = ovens.length; i < 2; i++) { this.ovenGlass[i].visible = false; this.halos[i].visible = false; }
    const x = run.ovenGap > 0 ? 0 : run.oven, pulse = this.calm ? 1 : 0.75 + 0.25 * Math.sin(this.t * 14);
    let col, k;
    if (x < BAKE_OK) { col = 0xff8a30; k = 0.15 + 0.35 * x / BAKE_OK; }
    else if (x < BAKE_GOLD) { col = 0xffa040; k = 0.5 + 0.3 * (x - BAKE_OK) / (BAKE_GOLD - BAKE_OK); }
    else if (x <= BAKE_BURN) { col = 0xffd060; k = 1.0 * pulse; }
    else { col = 0xc04020; k = 0.45 * (1 - Math.min(1, (x - BAKE_BURN) / (BAKE_LOST - BAKE_BURN)) * 0.5); if ((this.smokeT = (this.smokeT || 0) - dt) <= 0) { this.smokeT = 0.3; const top = this.ovenTop(); this.smoke(top, 2); this.puff(top, 1); } }
    this.ovenLight.color.setHex(col); this.ovenLight.intensity = 3 * k; this.ovenLight.position.set(o.x, 0.6, o.z + 0.3);
    this.ovenMat.color.setHex(col); this.ovenMat.opacity = Math.min(1, 0.25 + 0.75 * k);
    this.haloMat.color.setHex(col); this.haloMat.opacity = Math.min(0.9, 0.15 + 0.75 * k); for (const h of this.halos) h.scale.setScalar(0.7 + 0.9 * k);   // 노릇할 때 크고 밝게 깜박
  }
  stepCups(dt) {
    for (const c of this.cups) {
      if (!c.on) continue; c.t = Math.min(1, c.t + dt / FX_CUP_S); const e = 1 - (1 - c.t) ** 3;
      c.m.position.lerpVectors(c.from, c.to, e); c.m.position.y += Math.sin(Math.PI * e) * 0.22;
      if (!c.hit && !this.calm && (c.trail -= dt) <= 0) { c.trail = 0.05; this.burst("star", 1, c.m.position, 0.04); }   // 지나간 자리 반짝 꼬리
      if (c.t >= 1 && !c.hit) { c.hit = true; c.hold = FX_CUP_HOLD; const at = c.to.clone(); at.y += 0.3; this.burst("star", c.good ? 14 : 6, at, 0.3); this.sprite(c.good ? "😋" : "🙂", this.headOf(c.id) || at, { life: 1.3, s: 0.58, up: 0.35 }); }
      if (c.hit) { if (!this.calm) c.m.scale.setScalar(1 + 0.25 * Math.max(0, c.hold - FX_CUP_HOLD + 0.25) * 4); if ((c.hold -= dt) <= 0) { c.on = false; c.hit = false; c.m.visible = false; c.lb.visible = false; } }
    }
  }
  stepBreads(dt) {
    for (const b of this.breads) {
      if (!b.on) continue; b.t = Math.min(1, b.t + dt / (b.burnt ? 0.5 : FX_BREAD_S)); const e = b.t;
      // 노릇한 빵은 진열대 위 공중(≈1.5)까지 크게 튀어 오름 · 탄 빵은 톡 떨어짐
      b.m.position.lerpVectors(b.from, b.to, e); b.m.position.y += Math.sin(Math.PI * e) * (b.burnt ? 0.15 : 0.55); b.m.rotation.x = this.calm ? 0 : e * 6.283;
      b.m.scale.setScalar(this.calm ? 1 : 0.6 + 0.4 * Math.min(1, e * 3));
      if (!b.burnt) { b.lb.visible = true; b.lb.position.set(b.m.position.x, b.m.position.y + 0.3, b.m.position.z); b.lb.scale.setScalar(b.gold ? 0.42 : 0.34); b.lb.material.opacity = b.hit ? Math.min(1, b.hold * 2) : 1; }
      if (b.t >= 1 && !b.hit) { b.hit = true; b.hold = FX_BREAD_HOLD; if (!b.burnt) { this.burst("puff", 4, b.to, 0.1); this.puff(b.to, 2, 0xffffff); if (b.gold) { this.burst("star", 10, b.to, 0.2); this.sprite("✨", b.to, { life: 1, s: 0.42, up: 0.25 }); } } else { this.smoke(b.to, 6); this.puff(b.to, 2); } }
      if (b.hit && (b.hold -= dt) <= 0) { b.on = false; b.hit = false; b.m.visible = false; b.lb.visible = false; }
    }
  }
  /** 연기·김 뭉게: 떠오르며 커지고 옅어짐(움직임 줄이기면 제자리에서 옅어지기만) */
  stepPuffs(dt) {
    for (const s of this.steam) {
      if (!(s.k > 0)) continue; s.k -= dt / s.life; if (s.k <= 0) { s.k = 0; s.sp.visible = false; continue; }
      const f = 1 - s.k; s.sp.visible = true; s.sp.position.set(s.p0.x + (this.calm ? 0 : Math.sin(f * 4 + s.a) * 0.08), s.p0.y + (this.calm ? 0 : f * 0.9), s.p0.z);
      s.sp.scale.setScalar(0.45 + (this.calm ? 0.35 : f * 1.0)); s.sp.material.opacity = 0.9 * Math.sin(Math.PI * Math.min(1, f * 1.2 + 0.08));
    }
  }
  stepShakes(dt) {
    for (const [id, left] of this.shakes) {
      const v = this.peek.gulls.get(id), k = left - dt; if (k <= 0 || !v?.root || v.lie) { this.shakes.delete(id); continue; }
      this.shakes.set(id, k); v.root.rotation.y += Math.sin((FX_SHAKE - k) * 26) * 0.55 * (k / FX_SHAKE);
    }
  }
  stepSprites(dt) {
    for (let i = 0; i < this.sprites.length; i++) {
      const S = this.sprites[i]; if (!S.on) continue; S.t += dt;
      if (S.t < 0) { S.sp.visible = false; continue; }
      if (S.t >= S.life) { S.on = false; S.sp.visible = false; this.spPool.free(i); continue; }
      const f = S.t / S.life, pop = this.calm ? 1 : f < 0.15 ? 0.4 + f / 0.15 * 0.8 : f < 0.3 ? 1.2 - (f - 0.15) / 0.15 * 0.2 : 1;
      S.sp.visible = true; S.sp.position.set(S.x, S.y + S.rise * f, S.z); S.sp.scale.setScalar(S.s * pop); S.sp.material.opacity = Math.min(1, (1 - f) * 2.2);
    }
  }
}
/** 김 한 조각(둥근 흰 그라데이션) */
function fxPuffTex() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, "rgba(255,255,255,0.95)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
/** 발그레한 두 볼(분홍 둥근 점 둘) */
function fxBlushTex() {
  const c = document.createElement("canvas"); c.width = 128; c.height = 64; const x = c.getContext("2d");
  for (const cx of [30, 98]) { const gr = x.createRadialGradient(cx, 32, 1, cx, 32, 26); gr.addColorStop(0, "rgba(255,120,150,0.95)"); gr.addColorStop(1, "rgba(255,120,150,0)"); x.fillStyle = gr; x.fillRect(cx - 30, 0, 60, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
