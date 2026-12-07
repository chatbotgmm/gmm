// 🙋 거들기 판 효과(DOM): 아래 판(ui/shiftPanel.js)과 결과 카드 위에 덧그리는 층. 규칙·사건은 ui/shiftFxRules.js, 3D는 render/shiftFx3d.js.
//  · 판(shiftPanel)은 고치지 않음: 프레임마다 world.shift를 ShiftFxWatch로 지켜보고(셈 칸 차이 → 사건), 사건을 shiftFxBus로 냄. 이 층은 그 사건을 받아 그림.
//  · 판정마다: 그림 팝(✨ 좋아요 · 👍 좋아 · 💦 아이고 — 판마다 SFX_POP_KIND) · 그 자리에서 튀는 입자 · 단추 눌림(스쿼시) · 소리
//  · 콤보: 판 오른쪽 위 숫자 배지가 커지고 색이 바뀜(comboTier) · 별 막대: 지금 점수로 별 칸이 차오름(판 안, 「그만하기」 줄 아래)
//  · 시간 막대 끝무렵: 막대가 맥박치고 마지막 5초는 째깍 소리
//  · 결과 카드: 별이 하나씩 떨어져 박힘 → 🪙가 금고(섬: 금고 칩, 들여다보기 안: 오른쪽 위 🏦 배지)로 날아감 → ♥가 손님 얼굴(3D)로 날아감
//  · 움직임 줄이기(sfxMode calm): 날거나 튀는 것 없이 제자리에서 나타났다 옅어짐. 효과 「끄기」도 같음
//  · 성능: DOM은 처음에 SFX_CAP만큼 만들어 돌려 씀(입자 24 · 팝 3 · 동전 6 · 하트 4). 모자라면 새 것을 건너뜀. Web Animations가 끝나면 숨김
//  · 판 바깥 영향 없음: 판이 없고 결과 카드도 없으면 숨고 아무것도 안 함. 월드 값은 읽기만
import { ShiftFxWatch, shiftFxBus, sfxMode, sfxCount, popOf, hurryOf, resultSteps, comboTier, COMBO_COL, FxPool, SFX_CAP } from "./shiftFxRules.js";
import { PREP_STARS, scoreRun } from "../world/shift.js";
import { JU_PAL, juCoinCount, juRamp } from "./juiceRules.js";
import { VF_FLY_MS, VF_COUNT_MS, countAt } from "./vaultFx.js";
import { juHaptic } from "./haptics.js";

const SFX_CSS = `
#shiftFx { position: fixed; inset: 0; pointer-events: none; z-index: calc(var(--z-room, 15) + 4); overflow: hidden; }
#shiftFx[hidden] { display: none !important; }
#shiftFx > * { position: absolute; left: 0; top: 0; will-change: transform, opacity; }
#shiftFx [hidden] { display: none !important; }
#shiftFx .sfx-pop { display: flex; flex-direction: column; align-items: center; gap: 0; transform-origin: 50% 100%; white-space: nowrap; }
#shiftFx .sfx-pop b { font-size: 46px; line-height: 1; filter: drop-shadow(0 2px 2px rgba(60,40,20,.25)); }
#shiftFx .sfx-pop span { margin-top: 2px; padding: 2px 10px; border-radius: 999px; font-weight: 800; font-size: 15px; color: #3a2e24; background: var(--sfx-c, #fff3d6); box-shadow: 0 1px 3px rgba(40,30,20,.25); }
#shiftFx .sfx-p { font-size: 18px; line-height: 1; font-weight: 900; text-shadow: 0 1px 1px rgba(60,40,20,.25); }
#shiftFx .sfx-combo { display: flex; align-items: baseline; gap: 3px; padding: 2px 10px 3px; border-radius: 999px; background: var(--sfx-c, #e8b86b); border: 2px solid #fffaf2; box-shadow: 0 2px 6px rgba(40,30,20,.3); color: #4a2e18; transform-origin: 100% 100%; white-space: nowrap; }
#shiftFx .sfx-combo b { font-size: var(--sfx-fs, 20px); font-weight: 900; line-height: 1; color: #4a2e18; text-shadow: 0 1px 0 rgba(255,250,242,.6); }
#shiftFx .sfx-combo span { font-size: 12px; font-weight: 800; }
#shiftFx .sfx-coin, #shiftFx .sfx-heart, #shiftFx .sfx-st { font-size: 26px; line-height: 1; }
#shiftFx .sfx-heart { color: #f2a7b5; text-shadow: 0 1px 2px rgba(120,40,60,.35); }
#shiftFx .sfx-vault { display: flex; align-items: center; gap: 4px; padding: 4px 12px; border-radius: 999px; background: #fffaf2; box-shadow: 0 2px 6px rgba(40,30,20,.3); font-weight: 800; font-size: 16px; color: #3a2e24; transform-origin: 100% 0; }
#shiftPanel .sfx-meter { position: relative; height: 14px; margin: 2px 14px 4px 4px; border-radius: 999px; background: var(--c-surface-2, #efe6d8); }
#shiftPanel .sfx-meter > i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; border-radius: inherit; background: linear-gradient(90deg, #f6dcaa, #f2c46b); }
#shiftPanel .sfx-meter > span { position: absolute; top: 50%; transform: translate(-50%, -50%); font-size: 18px; line-height: 1; filter: grayscale(1); opacity: .45; transition: filter .2s, opacity .2s; }
#shiftPanel .sfx-meter > span.on { filter: none; opacity: 1; }
#shiftPanel .sfx-meter > span.lock { opacity: .18; }
#shiftPanel.sfx-hurry .sp-bar > i { background: #f08a6c; }
#shiftPanel.sfx-hurry:not(.sfx-calm) .sp-bar { animation: sfxPulse .42s ease-in-out infinite alternate; }
@keyframes sfxPulse { from { transform: scaleY(1); } to { transform: scaleY(1.7); box-shadow: 0 0 0 3px rgba(240,138,108,.35); } }
#shiftPanel .sp-stars .sfx-st { display: inline-block; }
#shiftPanel .sp-stars .sfx-st.off { filter: grayscale(1); opacity: .4; }
`;
const SFX_PCOL = { gold: JU_PAL.gold, sage: JU_PAL.sage, sky: JU_PAL.sky, dust: JU_PAL.dust, coral: JU_PAL.coral, cream: JU_PAL.cream, ochre: JU_PAL.ochre, rose: JU_PAL.rose, lilac: JU_PAL.lilac };
const SFX_POP_MS = 620;   // 판정 팝 머무는 시간(뒤 절반은 옅게 — 다음 판정 정보를 오래 가리지 않게)
/** 움직임 줄이기 기기 설정(한 번만 만들어 두고 .matches만 읽음) */
let sfxMql = null;
const sfxOsReduce = () => { try { sfxMql ||= globalThis.matchMedia?.("(prefers-reduced-motion: reduce)") || null; return !!sfxMql?.matches; } catch { return false; } };
const SFX_PART = { good: { ch: ["✦", "★", "✦"], col: ["gold", "ochre", "coral"], n: 9 }, ok: { ch: ["•", "✦"], col: ["sage", "cream"], n: 5 }, miss: { ch: ["💧"], col: ["sky"], n: 4, fall: true }, early: { ch: ["•"], col: ["dust"], n: 2 } };
const SFX_STAR_NOTES = [784, 988, 1319];
const SFX_COMBO_SND = new Set([3, 5, 8, 10, 15, 20, 30]);
const sfxRnd = (a, b) => a + Math.random() * (b - a);

export class ShiftFx {
  /** panel: ShiftPanel · sfx: 소리 · hud(): 금고 칩 통통(bumpVault) · faceOf(name): 들여다보기 안 그 손님 얼굴의 화면 자리 {x, y}(없으면 null) */
  constructor({ panel, sfx = null, hud = null, faceOf = null, bus = shiftFxBus } = {}) {
    Object.assign(this, { panel, sfx, hud, faceOf, bus });
    this.watch = new ShiftFxWatch(bus); this.mode = { on: true, calm: false }; this.press = null; this.combo = 0; this.comboT = 0; this.fill = 0; this.resQ = []; this.res = null; this.tickS = -1;
    this.pPool = new FxPool(SFX_CAP.dom); this.popPool = new FxPool(SFX_CAP.pops); this.coinPool = new FxPool(SFX_CAP.coins); this.heartPool = new FxPool(SFX_CAP.hearts);
    if (typeof document === "undefined") return;
    if (!document.getElementById("shiftFxCss")) { const st = document.createElement("style"); st.id = "shiftFxCss"; st.textContent = SFX_CSS; document.head.appendChild(st); }
    const root = this.root = document.createElement("div"); root.id = "shiftFx"; root.hidden = true; root.setAttribute("aria-hidden", "true"); document.body.appendChild(root);
    const mk = (cls, html = "") => { const e = document.createElement("div"); e.className = cls; e.hidden = true; e.innerHTML = html; root.appendChild(e); return e; };
    this.parts = Array.from({ length: SFX_CAP.dom }, () => mk("sfx-p"));
    this.pops = Array.from({ length: SFX_CAP.pops }, () => mk("sfx-pop", "<b></b><span></span>"));
    this.coinEls = Array.from({ length: SFX_CAP.coins }, () => mk("sfx-coin", "🪙"));
    this.heartEls = Array.from({ length: SFX_CAP.hearts }, () => mk("sfx-heart", "♥"));
    this.comboEl = mk("sfx-combo", "<b></b><span>콤보</span>"); this.vaultEl = mk("sfx-vault", "🏦 <b>+0</b>");
    // 단추 눌림: 판 단추를 누른 순간 찌그러졌다 튐(판 처리보다 먼저 — 잡기 단계). 누른 자리는 판정 팝 자리로 씀
    panel?.el?.addEventListener("pointerdown", e => {
      const t = e.target.closest?.("[data-sp]"); if (!t || e.button > 0) return; const sp = t.dataset.sp; if (sp === "stop" || sp === "close" || sp === "again" || sp === "pick") return;
      this.press = { el: t, at: performance.now() }; this.squash(t);
    }, true);
    bus.on((type, d) => this.on(type, d));
  }
  get calm() { return this.mode.calm; }
  readMode() { this.mode = sfxMode(document.documentElement.dataset, sfxOsReduce()); this.strong = document.documentElement.dataset.juice === "strong"; }
  sound(name, o = {}) { try { this.sfx?.play?.(name, { bus: "ui", pri: 2, rateVar: 0, volVar: 0.05, ...o }); } catch { /* 무시 */ } }
  chime(notes, gap = 0.07, vol = 0.12, family = "glass") { try { this.sfx?.chime?.(notes, gap, vol, { family, pri: 3 }); } catch { /* 무시 */ } }

  // ---- 사건 받기
  on(type, d) {
    if (!this.root) return;
    if (type === "start") { this.combo = 0; this.comboEl.hidden = true; this.fill = 0; this.resQ = []; this.res = null; this.tickS = -1; return; }
    if (type === "judge") return this.judge(d);
    if (type === "combo") return this.showCombo(d.n);
    if (type === "star") { const m = this.panel?.el?.querySelector(`.sfx-meter > span[data-s="${d.n}"]`); if (m) { m.classList.add("on"); if (!this.calm) m.animate?.([{ transform: "translate(-50%,-50%) scale(1)" }, { transform: "translate(-50%,-50%) scale(1.9)" }, { transform: "translate(-50%,-50%) scale(1)" }], { duration: 420, easing: "ease-out" }); const r = m.getBoundingClientRect(); this.burst(r.left + r.width / 2, r.top + r.height / 2, "good", 6); } this.chime([SFX_STAR_NOTES[(d.n - 1) % 3], SFX_STAR_NOTES[(d.n - 1) % 3] * 1.5], 0.06, 0.1); return; }
    if (type === "zone") { if (d.state === "hot") this.sound("whoosh", { vol: 0.35 }); return; }
    if (type === "end") { this.res = d.res; this.resQ = null; return; }
  }
  /** 판정 하나: 그림 팝 + 입자 + 소리(+ 키보드로 눌렀으면 그 단추도 찌그러짐) */
  judge(d) {
    const at = this.anchor(d), pop = popOf(d.kind, d.grade, d.src);
    if (at.el && !(this.press && performance.now() - this.press.at < 250 && this.press.el === at.el) && d.src !== "zone" && d.src !== "hot" && d.src !== "late" && d.src !== "lost") this.squash(at.el);
    this.popAt(at.x, this.popY(at.y), pop);
    this.burst(at.x, at.y, d.grade);
    if (d.grade === "good") { this.sound("pop", { rate: juRamp(Math.min(7, this.watch.combo)), vol: 0.8 }); try { juHaptic("pop", { hand: true }); } catch { /* 무시 */ } }
    else if (d.grade === "ok") this.sound("plink", { vol: 0.7, f: 988 });
    else if (d.grade === "miss") { this.sound("bonk", { vol: 0.45 }); if (this.combo >= 2) this.comboBreak(); }
    else this.sound("tick", { vol: 0.5, f: 880 });
  }
  /** 팝·입자 자리: 방금 누른 단추 · 판마다 놀이 칸(키보드 · 저절로 난 판정) */
  anchor(d) {
    const el = this.panel?.el; if (!el) return { x: innerWidth / 2, y: innerHeight * 0.7, el: null };
    let t = this.press && performance.now() - this.press.at < 400 ? this.press.el : null;
    if (!t || !t.isConnected) {
      const k = d.kind;
      t = d.src === "late" ? el.querySelector(".sp-order") : d.src === "lost" ? el.querySelector(".sp-oven") : k === "bath" ? el.querySelector(".sp-thermo") : k === "clinic" ? el.querySelector(".sp-bubble") : k === "cafe" ? el.querySelector(".sp-cups:not([hidden]) button, .sp-big:not([hidden])") : el.querySelector(".sp-big, .sp-play, .sp-btns button");
      if (k === "bath" && t) { const w = el.querySelector(".sp-water"); if (w) t = w; }
    }
    t ||= el; const r = t.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + Math.min(r.height * 0.35, 30), el: t === el ? null : t };
  }
  /** 팝 높이: 판 윗변 바로 위(판 바깥, 3D 쪽). 판이 없으면 판정 자리 */
  popY(y) { const r = this.panel?.el?.getBoundingClientRect?.(); return r && r.height > 0 && !this.panel.el.hidden ? Math.max(70, r.top - 4) : y; }
  squash(t) {
    if (this.calm || !t?.animate) return;
    t.animate([{ transform: "scale(1)" }, { transform: "scale(1.08, .84)", offset: 0.3 }, { transform: "scale(.95, 1.07)", offset: 0.62 }, { transform: "scale(1)" }], { duration: 280, easing: "ease-out" });
  }
  popAt(x, y, pop) {
    const i = this.popPool.alloc(); if (i < 0) return; const e = this.pops[i];
    e.querySelector("b").textContent = pop.icon; const s = e.querySelector("span"); s.textContent = pop.text; e.style.setProperty("--sfx-c", SFX_PCOL[pop.col] || JU_PAL.cream);
    // 오른쪽 위 콤보 배지와 겹치지 않게 판 오른쪽 끝에서 130px 안쪽까지만
    const pr = this.panel?.el?.getBoundingClientRect?.(), xr = pr && pr.width > 0 ? Math.min(innerWidth - 60, pr.right - 130) : innerWidth - 60;
    x = Math.max(60, Math.min(Math.max(60, xr), x)); e.hidden = false;
    const base = `translate(${x.toFixed(0)}px, ${(y - 6).toFixed(0)}px) translate(-50%, -100%)`;
    const kf = this.calm ? [{ transform: base, opacity: 0 }, { transform: base, opacity: 1, offset: 0.12 }, { transform: base, opacity: 1, offset: 0.5 }, { transform: base, opacity: 0.5, offset: 0.75 }, { transform: base, opacity: 0 }]
      : [{ transform: `${base} scale(.3)`, opacity: 0 }, { transform: `${base} scale(1.28)`, opacity: 1, offset: 0.16 }, { transform: `${base} scale(.94)`, opacity: 1, offset: 0.3 }, { transform: `${base} scale(1)`, opacity: 1, offset: 0.5 }, { transform: `${base} translateY(-14px) scale(1)`, opacity: 0.5, offset: 0.75 }, { transform: `${base} translateY(-30px) scale(1)`, opacity: 0 }];
    const done = () => { e.hidden = true; this.popPool.free(i); };
    if (!e.animate) { done(); return; } const a = e.animate(kf, { duration: SFX_POP_MS, easing: "ease-out", fill: "both" }); a.onfinish = done; a.oncancel = done;
  }
  /** 입자 n개를 (x, y)에서: good = 금빛 별 사방으로, ok = 연두 점 조금, miss = 물방울이 떨어짐. 움직임 줄이기면 없음 */
  burst(x, y, grade, n0 = null) {
    const P = SFX_PART[grade] || SFX_PART.ok, n = sfxCount(n0 ?? P.n, this.mode, SFX_CAP.dom, this.strong);
    for (let k = 0; k < n; k++) {
      const i = this.pPool.alloc(); if (i < 0) return; const e = this.parts[i];
      e.textContent = P.ch[k % P.ch.length]; e.style.color = SFX_PCOL[P.col[k % P.col.length]]; e.hidden = false;
      const a = P.fall ? sfxRnd(-2.4, -0.7) : sfxRnd(0, Math.PI * 2), d = P.fall ? sfxRnd(20, 44) : sfxRnd(36, 84), dx = Math.cos(a) * d, dy = (P.fall ? -Math.sin(a) * d * 0.4 : Math.sin(a) * d) - (P.fall ? 0 : 14), sc = sfxRnd(0.7, 1.25);
      const p0 = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%)`;
      const an = e.animate([{ transform: `${p0} scale(.4)`, opacity: 1 }, { transform: `${p0} translate(${(dx * 0.75).toFixed(0)}px, ${(dy * 0.75 - 10).toFixed(0)}px) scale(${sc.toFixed(2)})`, opacity: 1, offset: 0.45 },
        { transform: `${p0} translate(${dx.toFixed(0)}px, ${(dy + (P.fall ? 46 : 22)).toFixed(0)}px) scale(${(sc * 0.6).toFixed(2)}) rotate(${sfxRnd(-90, 90).toFixed(0)}deg)`, opacity: 0 }], { duration: sfxRnd(560, 820), easing: "cubic-bezier(.2,.7,.4,1)", fill: "both" });
      const done = () => { e.hidden = true; this.pPool.free(i); }; an.onfinish = done; an.oncancel = done;
    }
  }
  showCombo(n) {
    this.combo = n; this.comboT = 2.6; const e = this.comboEl, tier = comboTier(n);
    e.querySelector("b").textContent = `×${n}`; e.style.setProperty("--sfx-c", SFX_PCOL[COMBO_COL[tier]]); e.style.setProperty("--sfx-fs", `${18 + tier * 5}px`); e.hidden = false; this.placeCombo();
    if (!this.calm) { const p0 = e.style.transform; e.animate?.([{ transform: `${p0} scale(1)` }, { transform: `${p0} scale(${1.35 + tier * 0.1})` }, { transform: `${p0} scale(1)` }], { duration: 300, easing: "ease-out" }); }
    if (SFX_COMBO_SND.has(n)) { this.sound("twinkle", { vol: 0.55, rate: juRamp(Math.min(7, tier + 1)) }); const r = e.getBoundingClientRect(); this.burst(r.left + r.width / 2, r.top + r.height / 2, "good", 4 + tier * 2); }
  }
  comboBreak() { const e = this.comboEl; this.combo = 0; this.comboT = 0; if (this.calm || !e.animate) { e.hidden = true; return; } const a = e.animate([{ opacity: 1, transform: e.style.transform }, { opacity: 0, transform: `${e.style.transform} translateY(14px) rotate(-12deg)` }], { duration: 380, easing: "ease-in" }); a.onfinish = () => { e.hidden = true; }; }
  placeCombo() { const r = this.panel?.el?.getBoundingClientRect(); if (!r || !r.width) return; this.comboEl.style.transform = `translate(${(r.right - 6).toFixed(0)}px, ${(r.top - 6).toFixed(0)}px) translate(-100%, -100%)`; }

  // ---- 매 프레임(main.js, shiftPanel.update 다음)
  update(world, dt, inPeek) {
    if (!this.root) return; this.readMode();
    this.watch.step(world, dt);
    const p = this.panel, run = world?.shift, el = p?.el;
    const busy = !!(run || (p?.mode === "res" && !el.hidden) || this.popPool.alive || this.pPool.alive || this.coinPool.alive || this.heartPool.alive || this.vaultT > 0);
    if (this.root.hidden === busy) this.root.hidden = !busy;
    if (!busy && !this.res && !this.resQ) { el?.classList.remove("sfx-hurry", "sfx-calm"); this.comboEl.hidden = true; return; }   // 쉬는 중: 할 일 없음
    if (run && p.mode === "play") this.stepPlay(world, run, dt, el);
    else { el?.classList.remove("sfx-hurry", "sfx-calm"); if (!run) { this.comboEl.hidden = true; } }
    if (this.res && p?.mode === "res" && p.res === this.res && !el.hidden) this.stepResult(world, inPeek);
    else if (p?.mode !== "res") { this.res = null; this.resQ = null; }
    if (this.vaultT > 0 && (this.vaultT -= dt) <= 0) this.vaultEl.hidden = true;
  }
  stepPlay(world, run, dt, el) {
    // 별 막대(판 안 「그만하기」 줄 아래): 판을 다시 그리면(buildPlay) 사라지므로 없으면 다시 붙임
    let m = el.querySelector(".sfx-meter");
    if (!m) { m = document.createElement("div"); m.className = "sfx-meter"; m.setAttribute("aria-hidden", "true"); m.innerHTML = `<i></i>${[[1, 25], [2, 50], [3, 80]].map(([n, at]) => `<span data-s="${n}" style="left:${at}%">⭐</span>`).join("")}`; el.querySelector(".sp-top")?.after(m); this.fill = 0; }
    const sc = scoreRun(run), lock = !sc.guests;
    this.fill += (sc.score - this.fill) * Math.min(1, dt * (this.calm ? 30 : 6));
    m.firstChild.style.width = `${(100 * this.fill).toFixed(1)}%`;
    for (const s of m.querySelectorAll("span")) { const n = +s.dataset.s; s.classList.toggle("on", sc.stars >= n); s.classList.toggle("lock", lock && n > PREP_STARS); }
    // 시간 막대 맥박 · 마지막 5초 째깍
    const h = hurryOf(run.t, run.secs); el.classList.toggle("sfx-hurry", h > 0); el.classList.toggle("sfx-calm", this.calm);
    const left = Math.ceil(run.secs - run.t); if (left <= 5 && left > 0 && left !== this.tickS) { this.tickS = left; this.sound("tick", { vol: 0.55, f: left <= 2 ? 1760 : 1319 }); }
    if (this.combo >= 2) { this.placeCombo(); if ((this.comboT -= dt) <= 0) { this.combo = 0; this.comboEl.hidden = true; } }
  }
  // ---- 결과 카드: 별 → 동전 → 하트(resultSteps 차례, 실제 시간)
  stepResult(world, inPeek) {
    const el = this.panel.el, now = performance.now();
    if (!this.resQ) {
      this.resQ = resultSteps(this.res, this.mode).map(s => ({ ...s, t: now + s.at })); this.resInPeek = inPeek;
      const box = el.querySelector(".sp-stars");
      if (box) { box.innerHTML = [0, 1, 2].map(i => `<span class="sfx-st${i < this.res.stars ? "" : " off"}" data-i="${i}">${i < this.res.stars ? "⭐" : "☆"}</span>`).join(""); if (!this.calm) for (const s of box.children) s.style.opacity = "0"; }
      if (!this.calm) el.animate?.([{ transform: "translateY(18px) scale(.94)", opacity: 0.4 }, { transform: "translateY(-3px) scale(1.02)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], { duration: 360, easing: "ease-out" });
    }
    while (this.resQ.length && this.resQ[0].t <= now) { const s = this.resQ.shift(); try { this.resStep(s, el, world, inPeek); } catch (e) { console.warn("결과 효과 실패(계속 진행):", e?.message || e); } }
  }
  resStep(s, el, world, inPeek) {
    if (s.type === "star") {
      const e = el.querySelector(`.sp-stars .sfx-st[data-i="${s.i}"]`); if (!e) return; e.style.opacity = "";
      if (this.calm || !e.animate) { if (s.on) this.chime([SFX_STAR_NOTES[s.i]], 0.06, 0.12, "bell"); return; }
      if (!s.on) { e.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 0.4, transform: "scale(1)" }], { duration: 260, easing: "ease-out" }); this.sound("tick", { vol: 0.35, f: 660 }); return; }
      e.animate([{ transform: "translateY(-80px) scale(2.1) rotate(-25deg)", opacity: 0 }, { transform: "translateY(0) scale(1.1) rotate(0)", opacity: 1, offset: 0.55 }, { transform: "scale(1.35, .72)", offset: 0.7 }, { transform: "scale(.9, 1.15)", offset: 0.85 }, { transform: "none", opacity: 1 }], { duration: 480, easing: "ease-in" })
        .onfinish = () => { const r = e.getBoundingClientRect(); this.burst(r.left + r.width / 2, r.top + r.height / 2, "good", 7); };
      setTimeout(() => this.chime([SFX_STAR_NOTES[s.i], SFX_STAR_NOTES[s.i] * 1.25], 0.05, 0.13, "bell"), 260);
      return;
    }
    const rowOf = re => [...el.querySelectorAll(".sp-res li")].find(li => re.test(li.textContent)) || el.querySelector(".sp-stars") || el;
    if (s.type === "coin") return this.coinsFly(rowOf(/🪙/), s.n, world, inPeek);
    if (s.type === "heart") return this.heartFly(rowOf(new RegExp(`♥ ${s.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`)), s.name);
  }
  /** 🪙 n → 금고: 섬이면 금고 칩(#chipVault, 닿으면 통통), 들여다보기 안이면 오른쪽 위 🏦 배지(+n까지 숫자가 오름) */
  coinsFly(fromEl, amount, world, inPeek) {
    const chip = document.getElementById("chipVault"), cr = chip?.getBoundingClientRect(), useChip = !inPeek && cr && cr.width > 0 && cr.height > 0;
    let to;
    if (useChip) to = { x: cr.left + cr.width / 2, y: cr.top + cr.height / 2 };
    else { const v = this.vaultEl; v.querySelector("b").textContent = "+0"; v.hidden = false; v.style.transform = `translate(${innerWidth - 12}px, ${(document.querySelector("#peek .pkhead")?.getBoundingClientRect().bottom ?? 8) + 10}px) translate(-100%, 0)`; const r = v.getBoundingClientRect(); to = { x: r.left + r.width * 0.3, y: r.top + r.height / 2 }; this.vaultT = 2.4; }
    const fr = fromEl.getBoundingClientRect(), x0 = fr.left + Math.min(fr.width / 2, 60), y0 = fr.top + fr.height / 2;
    const k = this.calm ? 0 : Math.min(SFX_CAP.coins, juCoinCount(amount, { tier: "medium", level: this.strong ? 1.5 : 1 }));
    const hit = (last) => {
      if (useChip) { try { this.hud?.()?.bumpVault?.(); } catch { /* 무시 */ } }
      else { const v = this.vaultEl, t0 = performance.now(), b = v.querySelector("b"); const tick = () => { const f = Math.min(1, (performance.now() - t0) / VF_COUNT_MS); b.textContent = `+${countAt(0, amount, f)}`; if (f < 1 && !v.hidden) requestAnimationFrame(tick); }; tick(); if (!this.calm) { const p0 = v.style.transform; v.animate?.([{ transform: `${p0} scale(1)` }, { transform: `${p0} scale(1.25)` }, { transform: `${p0} scale(1)` }], { duration: 260 }); } }
      if (last) this.sound("coins", { vol: 0.8, bus: "ui", pri: 3 });
    };
    if (!k) { hit(true); return; }
    for (let j = 0; j < k; j++) {
      const i = this.coinPool.alloc(); if (i < 0) break; const e = this.coinEls[i]; e.hidden = false;
      const sx = x0 + sfxRnd(-14, 14), sy = y0 + sfxRnd(-8, 8), cx = (sx + to.x) / 2 + sfxRnd(-40, 40), cy = Math.min(sy, to.y) - sfxRnd(40, 90), kf = [];
      for (let q = 0; q <= 8; q++) { const t = q / 8, u = 1 - t, x = u * u * sx + 2 * u * t * cx + t * t * to.x, y = u * u * sy + 2 * u * t * cy + t * t * to.y; kf.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(t < 0.15 ? 0.5 + t * 4 : 1.1 - 0.45 * t).toFixed(2)})`, opacity: t > 0.95 ? 0 : 1, offset: t }); }
      const a = e.animate(kf, { duration: VF_FLY_MS + 150, delay: j * 70, easing: "ease-in-out", fill: "both" }), last = j === k - 1;
      const done = () => { if (e.hidden) return; e.hidden = true; this.coinPool.free(i); this.sound("plink", { f: 1319 * juRamp(j), vol: 0.6, pri: 3 }); hit(last); };
      a.onfinish = done; a.oncancel = done;
    }
  }
  /** ♥ → 손님 얼굴(들여다보기 안 3D 자리). 얼굴을 못 찾으면 위로 떠오르며 옅어짐. 닿으면 3D 하트(heartHit 사건) */
  heartFly(fromEl, name) {
    const face = this.faceOf?.(name), fr = fromEl.getBoundingClientRect(), x0 = fr.left + 30, y0 = fr.top + fr.height / 2;
    const hit = () => { this.bus.emit("heartHit", { name, id: face?.id ?? null }); this.chime([988, 1319], 0.06, 0.09, "soft"); };
    const i = this.calm ? -1 : this.heartPool.alloc(); if (i < 0) { hit(); return; }
    const e = this.heartEls[i], to = face || { x: x0 + sfxRnd(-20, 20), y: y0 - 110 }; e.hidden = false;
    const cx = (x0 + to.x) / 2 + sfxRnd(-60, 60), cy = Math.min(y0, to.y) - 60, kf = [];
    for (let q = 0; q <= 8; q++) { const t = q / 8, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * to.x, y = u * u * y0 + 2 * u * t * cy + t * t * to.y; kf.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(0.6 + Math.sin(t * Math.PI) * 0.8).toFixed(2)})`, opacity: face ? 1 : 1 - t * t, offset: t }); }
    const a = e.animate(kf, { duration: 900, easing: "ease-in-out", fill: "both" });
    const done = () => { if (e.hidden) return; e.hidden = true; this.heartPool.free(i); hit(); }; a.onfinish = done; a.oncancel = done;
  }
}
