// 🙋 옆에서 거들기 판(world/shift.js): 들여다보기 3D는 위에 그대로 두고 화면 아래에 띄우는 DOM 판 + 끝나면 결과 카드.
//  · 공통: 이름 · 남은 시간 줄(찌 당기기 --tug 줄처럼 줄어듦) · 그만하기. 가운데 "놀이 칸"만 판마다 다름.
//  · 🩺 숨결 맞추기: 누운 환자 고르기(이름 단추) + 숨결 방울(커졌다 작아짐) — 가장 클 때 톡. 환자가 없으면 침대 정리 톡.
//  · ♨️ 탕 온도 맞추기: 물 온도 줄 + 손님마다 좋아하는 구간 + 「🔥 불 지피기」 꾹 누르기 · 「🪣 찬물」 톡.
//  · ☕ 주문 맞추기: 주문한 손님 이름 + 말풍선 잔 그림 + 기다림 줄, 아래 잔 단추 셋(🍫 🍵 🥛) 톡. 손님이 없으면 「🧽 컵 닦기」 톡.
//  · 🥐 굽기 타이밍: 오븐 막대(아직 · 덜 익음 · 노릇 · 탐 칸) + 큰 「🥐 꺼내기」 단추 톡.
//  · PC: 스페이스 = 톡 또는 꾹 누르기(카페는 1 2 3 = 잔 셋, 스페이스 = 컵 닦기). 결과 카드는 Esc로 닫힘.
//  · 값은 바꾸지 않음: 손은 world.shiftAct로만 넘기고, 화면은 world.shift를 읽기만 함. 글에 가운뎃점·괄호 없음(아래 순수 함수는 시험이 확인).
import { SHIFT_KINDS, BATH_MIN, BATH_MAX, BATH_PREP_BAND, SHIFT_PAY_MIN, bathBand, inBand, payCap, DRINKS, DRINK_IDS, ORDER_SECS, BAKE_OK, BAKE_GOLD, BAKE_BURN, BAKE_LOST } from "../world/shift.js";
import { formOf } from "../world/evolve.js";
import { BOOKS, BOOK_IDS, BOOK_SECS, NOTE_FALL } from "../world/shift.js";
// 🏦📮 3단계 놀이 칸(ui/shiftPanelTask.js) · 결과 카드 한 줄(shift.js TASK_ROW)
import { TASK_PLAY, TASK_PRESS, TASK_TAP, taskShell, taskKey, taskCss, overlayUp } from "./shiftPanelTask.js";
import { TASK_ROW } from "../world/shift.js";

const SP_CSS = `
#shiftPanel { position: fixed; left: calc(var(--safe-l, 0px) + 8px); right: calc(var(--safe-r, 0px) + 8px); bottom: calc(var(--safe-b, 0px) + 8px); margin: 0 auto; max-width: calc(560*var(--u, 1px)); z-index: calc(var(--z-room, 15) + 2);
  display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 16px; background: color-mix(in srgb, var(--c-surface, #fffaf2) 96%, transparent); color: var(--c-ink, #3a2e24); box-shadow: var(--e-1, 0 2px 8px rgba(0,0,0,.2)); touch-action: none; user-select: none; -webkit-user-select: none; }
#shiftPanel[hidden] { display: none !important; }
#shiftPanel [hidden] { display: none !important; }
#shiftPanel .sp-top { display: flex; align-items: center; gap: 8px; }
#shiftPanel .sp-title { flex: none; font-weight: 800; font-size: var(--fs-title, 18px); white-space: nowrap; }
#shiftPanel .sp-bar { flex: 1 1 auto; height: 10px; border-radius: 999px; background: var(--c-surface-2, #efe6d8); overflow: hidden; }
#shiftPanel .sp-bar > i { display: block; height: 100%; width: 100%; background: #f0a64a; border-radius: inherit; }
#shiftPanel button { min-height: 44px; min-width: 44px; padding: 0 12px; border: 0; border-radius: 12px; font-weight: 700; font-size: var(--fs-body, 16px); background: var(--c-btn, #f3e9da); color: inherit; box-shadow: var(--e-1, none); }
#shiftPanel .sp-guide { font-size: var(--fs-sm, 14px); color: var(--c-ink-2, #6b5a4a); word-break: keep-all; }
#shiftPanel .sp-chips { display: flex; gap: 6px; flex-wrap: wrap; }
#shiftPanel .sp-chips button[aria-pressed="true"] { background: #ffd89a; }
#shiftPanel .sp-play { display: flex; align-items: center; justify-content: center; gap: 12px; min-height: 120px; }
#shiftPanel .sp-bubble { width: 120px; height: 120px; border-radius: 50%; position: relative; background: transparent; box-shadow: none; padding: 0; }
#shiftPanel .sp-bubble > i { position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fff, #bfe3ff 55%, #8cc6f0); transform: scale(.4); }
#shiftPanel .sp-bubble > b { position: absolute; inset: 6px; border-radius: 50%; border: 3px dashed rgba(70,120,170,.55); pointer-events: none; }
#shiftPanel .sp-say { min-height: 1.4em; font-weight: 700; text-align: center; word-break: keep-all; }
#shiftPanel .sp-thermo { position: relative; width: 100%; height: 34px; border-radius: 10px; background: linear-gradient(90deg, #9ccaf0, #f6e3b4 50%, #f08a5d); }
#shiftPanel .sp-band { position: absolute; top: 3px; bottom: 3px; border-radius: 8px; border: 2px solid rgba(60,40,20,.55); background: rgba(255,255,255,.25); display: flex; align-items: center; justify-content: center; overflow: hidden; font-size: 11px; font-weight: 700; line-height: 1; white-space: nowrap; color: #3a2e24; }
#shiftPanel .sp-water { position: absolute; top: -4px; bottom: -4px; width: 6px; margin-left: -3px; border-radius: 3px; background: #3a2e24; }
#shiftPanel .sp-who { display: flex; gap: 6px 12px; flex-wrap: wrap; font-size: var(--fs-sm, 14px); }
#shiftPanel .sp-btns { display: flex; gap: 8px; justify-content: center; }
#shiftPanel .sp-heat { min-width: 160px; min-height: 64px; font-size: 18px; background: #ffcf9a; }
#shiftPanel .sp-heat.on { background: #ff9f5a; }
#shiftPanel .sp-res { display: flex; flex-direction: column; gap: 6px; align-items: stretch; text-align: center; }
#shiftPanel .sp-stars { font-size: 30px; letter-spacing: 4px; }
/* 섬 화면의 결과 카드: 🔨·📱 줄 위로(--info-b, index.html) */
#shiftPanel.sp-island { bottom: var(--info-b, calc(var(--safe-b, 0px) + 80px)); }
/* 폰 가로처럼 높이가 짧은 화면: 판을 오른쪽 칸으로 옮기고 줄임 — 머리 판과 3D 방을 덜 가리게. 거드는 동안 머리 판은 남은 폭만 쓰고 갈매미 목록 줄은 숨김 */
@media (orientation: landscape) and (max-height: 500px) {
  #shiftPanel { left: auto; margin: 0; width: min(340px, 44vw); max-height: calc(100vh - var(--safe-t, 0px) - var(--safe-b, 0px) - 16px); overflow-y: auto; gap: 6px; padding: 8px; }
  #shiftPanel .sp-guide { display: none; }
  #shiftPanel .sp-play { min-height: 80px; }
  #shiftPanel .sp-bubble { width: 80px; height: 80px; }
  #shiftPanel .sp-heat { min-width: 120px; min-height: 48px; }
  #shiftPanel .sp-cups button, #shiftPanel .sp-big { min-height: 48px; }
  #shiftPanel .sp-order { min-height: 44px; }
  body.shifting #peek .pkhead { max-width: calc(100% - min(340px, 44vw) - 24px); }
  body.shifting #peek .pkwho { display: none; }
}
#shiftPanel .sp-order { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 64px; }
#shiftPanel .sp-cup { font-size: 34px; line-height: 1; padding: 8px 14px; border-radius: 18px; background: #fff; box-shadow: var(--e-1, 0 2px 6px rgba(0,0,0,.15)); }
#shiftPanel .sp-wait { width: 100%; height: 6px; border-radius: 999px; background: var(--c-surface-2, #efe6d8); overflow: hidden; }
#shiftPanel .sp-wait > i { display: block; height: 100%; width: 100%; background: #8cc6f0; border-radius: inherit; }
#shiftPanel .sp-cups { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
#shiftPanel .sp-cups button { min-height: 64px; font-size: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 4px; }
#shiftPanel .sp-cups button b { font-size: 26px; line-height: 1; }
#shiftPanel .sp-cups.lock button { opacity: 0.45; }
#shiftPanel .sp-big { width: 100%; min-height: 64px; font-size: 18px; background: #ffcf9a; }
#shiftPanel .sp-oven { position: relative; width: 100%; height: 34px; border-radius: 10px; overflow: hidden; background: #efe6d8; }
#shiftPanel .sp-oven > span { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; color: #3a2e24; white-space: nowrap; overflow: hidden; }
#shiftPanel .sp-oven > i { position: absolute; top: -2px; bottom: -2px; width: 6px; margin-left: -3px; border-radius: 3px; background: #3a2e24; }
#shiftPanel .sp-res ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; font-size: var(--fs-sm, 14px); }
`;
const spEsc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---- 순수 글(시험: 가운뎃점·괄호 없음)
export const BEAT_SAY = { good: "😌 후우, 숨이 편안해졌어요", ok: "🙂 음, 조금 편해요", miss: "😪 음냐, 괜찮아요 ♪", wait: "" };
/** ☕ 잔을 낸 뒤 손님 한마디(판정마다) */
export const CUP_SAY = { good: "😊 이거예요, 고마워요 ♪", ok: "🙂 기다린 보람이 있어요", wrong: "🤔 음, 다른 잔이에요. 다시 골라 줘요" };
/** ☕ 주문 한 줄: 누가 무엇을. 주문이 없으면 다음 손님을 기다림 */
export const orderLine = (name, drink) => drink && DRINKS[drink] ? `${name} ${DRINKS[drink].name} 주세요` : "다음 주문을 기다려요";
/** 🥐 꺼낸 뒤 한마디(판정마다). lost = 그냥 두어 탄 판 */
export const BAKE_SAY = { good: "🥐 노릇노릇 잘 구워졌어요", ok: "🍞 조금 하얗지만 맛있어요", burnt: "💨 앗 조금 탔어요. 다음 판은 잘 될 거예요", wait: "⏳ 아직 반죽이에요. 노릇할 때 꺼내요", lost: "💨 깜빡 탔어요. 새 판을 넣었어요" };
export const starText = n => "⭐".repeat(Math.max(0, Math.min(3, n | 0))) + "☆".repeat(3 - Math.max(0, Math.min(3, n | 0)));
export const shiftTitle = kind => SHIFT_KINDS[kind] ? `${SHIFT_KINDS[kind].icon} ${SHIFT_KINDS[kind].name}` : "";
/** 안내 한 줄: 손님이 있으면 하는 법, 없으면 준비하기 */
export const shiftGuide = (kind, n) => !SHIFT_KINDS[kind] ? "" : n ? SHIFT_KINDS[kind].how : SHIFT_KINDS[kind].prep;
/** 목욕탕 손님 한 줄: 좋아하는 구간 안이면 하아, 차가우면 덜덜, 뜨거우면 후 */
export const bathMood = (T, band) => T < band[0] ? "🥶 조금 미지근해요" : T > band[1] ? "😵 앗 뜨거워요" : "♨️ 하아~";
/** 결과 카드 HTML. canAgain: 「한 판 더」를 보일지(들여다보기 판은 들여다보기 안일 때, 📮 섬 판은 섬 화면일 때) */
export function resultHtml(r, { canAgain = false, P = 1 } = {}) {
  if (!r) return "";
  const k = SHIFT_KINDS[r.kind] || { icon: "🙋", name: "거들기", guest: "손님" }, rows = [];
  rows.push(r.guests ? `${k.guest} ${r.guests}마리를 거들었어요` : "손님이 없어서 준비를 해 뒀어요");
  if (r.made > 0) rows.push(r.kind === "bakery" ? `🥐 빵 ${r.made}판을 구웠어요` : `☕ 주문 ${r.made}잔을 맞게 냈어요`);
  if (r.count > 0 && COUNT_ROW3A[r.kind]) rows.push(COUNT_ROW3A[r.kind](r.count));   // 📚 · 🎭
  if (r.tasks > 0 && TASK_ROW[r.kind]) rows.push(TASK_ROW[r.kind](r.tasks));
  if (r.short) rows.push(`${SHIFT_PAY_MIN}초 넘게 거들면 수고비를 받아요`);
  else if (r.economy) rows.push(r.coins > 0 ? `🪙 ${r.coins} 금고에 들어왔어요` : "오늘 수고비는 다 받았어요");
  if (r.economy && !r.short && r.coins > 0 && r.full) rows.push(`오늘 수고비는 🪙 ${payCap(P)}까지예요`);
  for (const b of r.bonds || []) rows.push(b.amt > 0 ? `♥ ${spEsc(b.name)} 정이 올랐어요` : `♥ ${spEsc(b.name)} 오늘 정은 가득 찼어요`);
  return `<div class="sp-res" role="status"><b class="sp-title">${spEsc(`${k.icon} ${k.name}`)}</b><div class="sp-stars" aria-label="별 ${r.stars}개">${starText(r.stars)}</div>`
    + `<b class="sp-say">${spEsc(r.say)}</b><ul>${rows.map(t => `<li>${t}</li>`).join("")}</ul>`
    + `<div class="sp-btns">${canAgain ? `<button type="button" data-sp="again">🙋 한 판 더</button>` : ""}<button type="button" data-sp="close">닫기</button></div></div>`;
}

export class ShiftPanel {
  constructor({ sfx = null } = {}) {
    this.sfx = sfx; this.mode = null; this.res = null; this.sel = null; this.key = ""; this.sayT = 0;
    if (!document.getElementById("shiftCss")) { const st = document.createElement("style"); st.id = "shiftCss"; st.textContent = SP_CSS; document.head.appendChild(st); }
    if (!document.getElementById("shiftCss3a")) { const st = document.createElement("style"); st.id = "shiftCss3a"; st.textContent = SP3A_CSS; document.head.appendChild(st); }
    const el = this.el = document.createElement("div"); el.id = "shiftPanel"; el.hidden = true; el.setAttribute("role", "region"); el.setAttribute("aria-label", "옆에서 거들기");
    document.body.appendChild(el);
    // 숨결 톡·침대 정리는 누른 순간(pointerdown)에 판정 — click은 손을 뗄 때라 박자가 늦음. 그 뒤 오는 click(detail > 0)은 건너뜀, 키보드 Enter의 click(detail 0)은 받음
    const TAP = new Set(["beat", "prep", "cup", "bake"]);
    for (const a of SP3A_TAPS) TAP.add(a);   // 📚 칸 · 🎭 톡
    for (const a of TASK_TAP) TAP.add(a); taskCss();
    el.addEventListener("click", e => { const t = e.target.closest?.("[data-sp]"); if (!t) return; t.blur?.(); if (TAP.has(t.dataset.sp) && e.detail > 0) return; this.press(t.dataset.sp, t.dataset.id, e); });   // 누른 단추에 포커스가 남으면 스페이스가 한 번 더 누름
    el.addEventListener("pointerdown", e => {
      const t = e.target.closest?.("[data-sp]"); if (!t || e.button > 0) return;
      if (t.dataset.sp === "heat") { e.preventDefault(); t.setPointerCapture?.(e.pointerId); this.heat(true); }
      else if (TAP.has(t.dataset.sp)) { e.preventDefault(); this.press(t.dataset.sp, t.dataset.id, e); }
    });
    for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(n, e => { if (e.target.closest?.("[data-sp=heat]")) this.heat(false); });
    addEventListener("keydown", e => {
      if (this.el.hidden || e.target?.closest?.("input, textarea")) return;
      // stopImmediatePropagation: 같은 window의 keys.js(Esc → 폰 메뉴 · Space 단축키)가 함께 돌지 않게. 들여다보기 안의 Esc는 peek.js가 먼저 받아 여기까지 오지 않음(카드는 섬에 남음)
      if (this.mode === "res" && e.code === "Escape" && !document.body.classList.contains("inpeek") && !overlayUp()) { e.preventDefault(); e.stopImmediatePropagation(); this.closeResult(); return; }
      if (sp3aKey(this, e)) return;   // 📚 1 2 3 · 🎭 스페이스
      if (this.mode === "play" && taskKey(this, e)) return;   // 🏦📮 1 2 3 · 스페이스 · 섬 판 Esc
      const cupKey = /^Digit[1-3]$/.test(e.code) && this.world?.shift?.kind === "cafe";   // ☕ 1 2 3 = 잔 셋
      if (this.mode !== "play" || (e.code !== "Space" && !cupKey)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
      const run = this.world?.shift; if (!run) return;
      if (cupKey) this.press("cup", DRINK_IDS[+e.code.slice(5) - 1]);
      else if (run.kind === "bath") this.heat(true); else if (run.kind === "bakery") this.press("bake"); else if (run.kind === "cafe") this.press("prep");
      else this.press(this.sel ? "beat" : "prep", this.sel);
    }, true);
    addEventListener("keyup", e => { if (e.code === "Space" && this.mode === "play" && this.world?.shift?.kind === "bath") this.heat(false); }, true);
  }
  /** 화면 아래에서 차지하는 자리(들여다보기 카메라가 비켜 맞춤) */
  rects() { return this.el.hidden ? [] : [this.el.getBoundingClientRect()]; }
  heat(on) { if (this.world?.shift?.kind === "bath") { this.world.shiftAct("heat", on); this.el.querySelector(".sp-heat")?.classList.toggle("on", !!on); } }
  press(act, id) {
    const w = this.world; if (!w) return;
    if (sp3aPress(this, act, id)) return;   // 📚 칸 · 🎭 톡
    if (act === "stop") { this.heat(false); w.shiftEnd("stop"); return; }
    if (act === "close") { this.closeResult(); return; }
    if (act === "again") { this.onAgain?.(); return; }
    if (act === "pick") { this.sel = id; this.key = ""; return; }
    if (TASK_PRESS[act]) { TASK_PRESS[act](this, w, id); return; }
    if (act === "beat") { const r = w.shiftAct("beat", id); if (r && r.judge !== "wait") { this.say(BEAT_SAY[r.judge]); this.sfx?.chime?.(r.judge === "good" ? [659, 880] : r.judge === "ok" ? [587] : [392], 0.06, 0.06); } return; }
    if (act === "prep") { if (w.shiftAct("prep")) { this.say(w.shift?.kind === "cafe" ? "🧽 뽀득, 컵이 반짝여요" : "🛏️ 톡톡, 침대가 반듯해졌어요"); this.sfx?.chime?.([523], 0.05, 0.05); } return; }
    if (act === "cup") { const r = w.shiftAct("cup", id); if (r && r.judge !== "lock") { this.say(CUP_SAY[r.judge]); this.sfx?.chime?.(r.judge === "good" ? [659, 880] : r.judge === "ok" ? [587] : [392], 0.06, 0.06); } return; }
    if (act === "bake") { const r = w.shiftAct("bake"); if (r && !(r.judge === "wait" && w.shift?.ovenGap > 0)) { this.say(BAKE_SAY[r.judge]); if (r.judge !== "wait") this.sfx?.chime?.(r.judge === "good" ? [659, 880] : r.judge === "ok" ? [587] : [392, 330], 0.06, 0.06); } return; }
    if (act === "cold") { if (w.shiftAct("cold")) this.sfx?.chime?.([440, 392], 0.05, 0.05); }
  }
  say(t) { const s = this.el.querySelector(".sp-say"); if (s) s.textContent = t; this.sayT = 1.6; }
  closeResult() { this.res = null; this.mode = null; this.el.hidden = true; this.el.textContent = ""; this.el.classList.remove("sp-island"); }
  /** 매 프레임: 판이 있으면 놀이 칸, 막 끝났으면 결과 카드. world가 바뀌면 닫음 */
  update(world, dt, inPeek) {
    if (world !== this.world) { if (this.world) this.closeResult(); this.world = world; this.seen = world?.shiftResult || null; }
    document.body.classList.toggle("shifting", !!world?.shift);
    const run = world?.shift;
    if (run) { if (this.mode !== "play" || this.runRef !== run) this.buildPlay(run); this.stepPlay(run, dt); return; }
    const r = world?.shiftResult;
    if (r && r !== this.seen) { this.seen = r; this.res = r; this.mode = "res"; this.el.hidden = false; this.el.innerHTML = resultHtml(r, { canAgain: SHIFT_KINDS[r.kind]?.island ? !inPeek : inPeek, P: world.monOn?.() ? world.bank.mon.P || 1 : 1 }); this.resPeek = inPeek; this.resAt = performance.now(); this.el.classList.toggle("sp-island", !inPeek); return; }
    if (this.mode === "play") { this.mode = null; this.el.hidden = true; this.el.textContent = ""; }
    if (this.mode === "res" && !this.resPeek && inPeek && SHIFT_KINDS[this.res?.kind]?.island) { this.resPeek = true; this.el.querySelector("[data-sp=again]")?.remove(); this.el.classList.remove("sp-island"); }   // 📮 섬 판 카드가 떠 있는데 들여다보기에 들어가면 「한 판 더」는 뺌
    if (this.mode === "res" && this.resPeek && !inPeek) { this.resPeek = false; this.el.querySelector("[data-sp=again]")?.remove(); this.el.classList.add("sp-island"); this.resAt = performance.now(); }   // 들여다보기를 나왔으면 「한 판 더」는 뺌 · 🔨·📱 줄 위로
    if (this.mode === "res" && !inPeek && performance.now() - this.resAt >= SP_RES_AUTO * 1000) this.closeResult();   // 섬에 남은 결과 카드는 잠시 뒤 저절로 닫힘(섬을 가리지 않게, 실제 시간)
  }
  buildPlay(run) {
    this.el.classList.remove("sp-island"); this.mode = "play"; this.runRef = run; this.sel = null; this.key = ""; this.lost = run.lost || 0; this.el.hidden = false;
    const bath = run.kind === "bath";
    const ovenSeg = (a, b, bg, t) => `<span style="left:${(100 * a / BAKE_LOST).toFixed(1)}%;width:${(100 * (b - a) / BAKE_LOST).toFixed(1)}%;background:${bg}">${t}</span>`;
    if (SP3A[run.kind]) {   // 📚 · 🎭: 공통 머리 줄 · 안내 · 한마디는 1·2단계와 같은 모양
      this.el.innerHTML = `<div class="sp-top"><b class="sp-title">${spEsc(shiftTitle(run.kind))}</b><div class="sp-bar" aria-hidden="true"><i></i></div><button type="button" data-sp="stop">그만하기</button></div>`
        + `<div class="sp-guide"></div>${SP3A[run.kind].html()}<div class="sp-say" aria-live="polite"></div>`;
      this.bar = this.el.querySelector(".sp-bar > i"); this.guide = this.el.querySelector(".sp-guide"); this.late3a = run.late || 0; this.hitT3a = 0; return;
    }
    this.el.innerHTML = `<div class="sp-top"><b class="sp-title">${spEsc(shiftTitle(run.kind))}</b><div class="sp-bar" aria-hidden="true"><i></i></div><button type="button" data-sp="stop">그만하기</button></div>`
      + `<div class="sp-guide"></div>`
      + (run.kind === "cafe" ? `<div class="sp-order"><span class="sp-cup" aria-hidden="true">💭</span><b class="sp-who"></b></div><div class="sp-wait" aria-hidden="true"><i></i></div>`
        + `<div class="sp-cups">${DRINK_IDS.map(d => `<button type="button" data-sp="cup" data-id="${d}" aria-label="${DRINKS[d].name}"><b>${DRINKS[d].icon}</b>${DRINKS[d].name}</button>`).join("")}</div>`
        + `<button type="button" class="sp-big" data-sp="prep" hidden>🧽 컵 닦기</button>`
      : run.kind === "bakery" ? `<div class="sp-oven" aria-hidden="true">${ovenSeg(0, BAKE_OK, "#f3ead8", "반죽")}${ovenSeg(BAKE_OK, BAKE_GOLD, "#f6dcaa", "덜 익음")}${ovenSeg(BAKE_GOLD, BAKE_BURN, "#e9a94f", "노릇")}${ovenSeg(BAKE_BURN, BAKE_LOST, "#8a5a36", "탐")}<i></i></div>`
        + `<div class="sp-who"></div><button type="button" class="sp-big" data-sp="bake">🥐 꺼내기</button>`
      : bath ? `<div class="sp-thermo" aria-hidden="true"><div class="sp-bands"></div><i class="sp-water"></i></div><div class="sp-who"></div>`
        + `<div class="sp-btns"><button type="button" class="sp-heat" data-sp="heat">🔥 불 지피기</button><button type="button" data-sp="cold">🪣 찬물</button></div>`
        : `<div class="sp-chips"></div><div class="sp-play"><button type="button" class="sp-bubble" data-sp="beat" aria-label="숨결 방울 누르기"><i></i><b></b></button></div>`)
      + `<div class="sp-say" aria-live="polite"></div>`;
    if (TASK_PLAY[run.kind]) { this.el.innerHTML = taskShell(run); this.slotKey = null; this.el.classList.toggle("sp-island", !!SHIFT_KINDS[run.kind].island); }   // 📮 섬 판은 🔨·📱 줄 위로
    this.bar = this.el.querySelector(".sp-bar > i"); this.guide = this.el.querySelector(".sp-guide");
  }
  stepPlay(run, dt) {
    const w = this.world, gs = w.shiftGuests(run);
    if (TASK_PLAY[run.kind]) { TASK_PLAY[run.kind](this, run, gs, dt); return; }
    this.bar.style.width = `${Math.max(0, 100 * (1 - run.t / run.secs)).toFixed(1)}%`;
    const g = shiftGuide(run.kind, gs.length); if (this.guide.textContent !== g) this.guide.textContent = g;
    if ((this.sayT -= dt) <= 0 && this.sayT > -1) { this.sayT = -1; const s = this.el.querySelector(".sp-say"); if (s) s.textContent = ""; }
    if (SP3A[run.kind]) { SP3A[run.kind].step(this, run, gs, dt); return; }   // 📚 · 🎭
    if (run.kind === "clinic") this.stepClinic(run, gs); else if (run.kind === "cafe") this.stepCafe(run, gs); else if (run.kind === "bakery") this.stepBakery(run, gs); else this.stepBath(run, gs);
  }
  stepCafe(run, gs) {
    const o = run.order, u = o && gs.find(x => x.unitId === o.id), none = !gs.length;
    const key = `${none}|${o?.id}|${o?.drink}`;
    if (key !== this.key) {
      this.key = key;
      this.el.querySelector(".sp-cups").hidden = none; this.el.querySelector(".sp-big").hidden = !none; this.el.querySelector(".sp-wait").hidden = none;
      this.el.querySelector(".sp-cup").textContent = none ? "🧽" : u ? DRINKS[o.drink].icon : "💭";
      this.el.querySelector(".sp-order .sp-who").textContent = none ? "반짝반짝 컵 닦기" : orderLine(u?.name, u && o.drink);
    }
    this.el.querySelector(".sp-cups").classList.toggle("lock", run.t < (run.cupLock || 0));   // 틀린 뒤 잠깐 잠김
    this.el.querySelector(".sp-wait > i").style.width = `${o ? Math.max(0, 100 * (1 - (run.t - o.t0) / ORDER_SECS)).toFixed(1) : 0}%`;
  }
  stepBakery(run, gs) {
    if ((run.lost || 0) !== (this.lost || 0)) { this.lost = run.lost; this.say(BAKE_SAY.lost); }
    this.el.querySelector(".sp-oven > i").style.left = `${(100 * Math.min(run.oven, BAKE_LOST) / BAKE_LOST).toFixed(1)}%`;
    const who = gs.length ? `${gs.slice(0, 4).map(u => spEsc(u.name)).join(" ")} 빵 냄새를 맡고 있어요` : `🥐 ${run.good + run.ok}판 구웠어요`;
    const box = this.el.querySelector(".sp-who"); if (box.dataset.h !== who) { box.dataset.h = who; box.innerHTML = who; }
  }
  stepClinic(run, gs) {
    if (!gs.some(u => u.unitId === this.sel)) this.sel = gs[0]?.unitId ?? null;
    const key = gs.map(u => u.unitId).join("|") + "#" + this.sel;
    if (key !== this.key) {
      this.key = key; const chips = this.el.querySelector(".sp-chips"), bub = this.el.querySelector(".sp-bubble");
      chips.innerHTML = gs.length > 1 ? gs.map(u => `<button type="button" data-sp="pick" data-id="${spEsc(u.unitId)}" aria-pressed="${u.unitId === this.sel}">🤧 ${spEsc(u.name)}</button>`).join("") : "";
      bub.dataset.sp = this.sel ? "beat" : "prep"; bub.dataset.id = this.sel ?? ""; bub.setAttribute("aria-label", this.sel ? "숨결 방울 누르기" : "침대 정리하기");
      bub.querySelector("i").style.background = this.sel ? "" : "radial-gradient(circle at 35% 35%, #fff, #f3e2c4 60%, #d9bf94)";
    }
    const u = gs.find(o => o.unitId === this.sel), size = u ? spClamp(this.world.shiftBreath(u)) : 0.75;
    this.el.querySelector(".sp-bubble > i").style.transform = `scale(${(0.4 + 0.6 * size).toFixed(3)})`;
  }
  stepBath(run, gs) {
    const pos = T => `${(100 * (T - BATH_MIN) / (BATH_MAX - BATH_MIN)).toFixed(1)}%`;
    const bands = gs.length ? gs.map(u => ({ u, band: bathBand(formOf(u)) })) : [{ u: null, band: BATH_PREP_BAND }];
    const key = bands.map(b => `${b.u?.unitId}:${b.band}`).join("|");
    // 띠마다 누구 구간인지 이름을 작게(같은 구간 손님은 한 띠에 함께). 손님이 없으면 「준비」
    if (key !== this.key) { this.key = key; const by = new Map(); for (const b of bands) { const s = b.band.join("-"); if (!by.has(s)) by.set(s, []); by.get(s).push(b.u ? b.u.name : "준비"); } this.el.querySelector(".sp-bands").innerHTML = [...by].map(([s, names]) => { const [lo, hi] = s.split("-").map(Number); return `<span class="sp-band" style="left:${pos(lo)};width:${(100 * (hi - lo) / (BATH_MAX - BATH_MIN)).toFixed(1)}%">${spEsc(names.join(" "))}</span>`; }).join(""); }
    this.el.querySelector(".sp-water").style.left = pos(run.water);
    const who = gs.length ? gs.map(u => `<span>${spEsc(u.name)} ${bathMood(run.water, bathBand(formOf(u)))}</span>`).join("") : `<span>${inBand(run.water, BATH_PREP_BAND) ? "♨️ 알맞게 데워졌어요" : run.water < BATH_PREP_BAND[0] ? "🫧 조금 더 데워요" : "💨 조금 식혀요"}</span>`;
    const box = this.el.querySelector(".sp-who"); if (box.dataset.h !== who) { box.dataset.h = who; box.innerHTML = who; }
  }
}
const SP_RES_AUTO = 12;   // 섬 화면 결과 카드가 저절로 닫히기까지(초)
const spClamp = x => Math.max(0, Math.min(1, x || 0));

// ---- 3단계 갈래 가: 📚 책 제자리 꽂기 · 🎭 박자 맞추기(world/shift.js 3단계 갈래 가). 판 클래스에는 들머리 한 줄씩만 두고 여기 모아 둠
//  · 📚: 수레 위 책 한 권(책 색 그림 + 무늬 + 누가 반납했나) + 기다림 줄, 아래 책장 칸 단추 셋 톡. PC 1 2 3 = 칸 셋.
//  · 🎭: 세로 음표 줄 하나(음표가 위에서 내려와 아래 판정 줄에 닿음) + 큰 「🎵 톡」 단추. 줄을 눌러도 톡. PC 스페이스 = 톡.
//  · 폰 가로: 판이 오른쪽 칸으로 줄어드는 1·2단계 규칙 그대로(아래 SP3A_CSS의 가로 칸은 줄 높이·단추만 줄임).
const SP3A_CSS = `
#shiftPanel .sp-cart { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 64px; }
#shiftPanel .sp-book { font-size: 34px; line-height: 1; padding: 6px 12px; border-radius: 14px; background: #fff; box-shadow: var(--e-1, 0 2px 6px rgba(0,0,0,.15)); white-space: nowrap; }
#shiftPanel .sp-book small { font-size: 20px; margin-left: 2px; }
#shiftPanel .sp-shelves { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
#shiftPanel .sp-shelves button { min-height: 64px; font-size: 15px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 4px; }
#shiftPanel .sp-shelves button b { font-size: 24px; line-height: 1; white-space: nowrap; }
#shiftPanel .sp-shelves.lock button { opacity: 0.45; }
#shiftPanel .sp-lane { position: relative; width: 100%; height: 130px; border-radius: 12px; overflow: hidden; background: linear-gradient(#3b3350, #6a4f7a); padding: 0; box-shadow: none; }
#shiftPanel .sp-lane > i { position: absolute; left: 0; right: 0; bottom: 18px; height: 4px; background: #ffd89a; border-radius: 2px; }
#shiftPanel .sp-lane > b { position: absolute; left: 50%; width: 40px; height: 40px; margin: -20px 0 0 -20px; display: flex; align-items: center; justify-content: center; font-size: 26px; line-height: 1; pointer-events: none; }
#shiftPanel .sp-lane > em { position: absolute; right: 8px; top: 6px; font-style: normal; font-size: 13px; font-weight: 800; color: #ffd89a; }
#shiftPanel .sp-lane.hit > i { background: #fff; box-shadow: 0 0 10px #ffd89a; }
@media (orientation: landscape) and (max-height: 500px) {
  #shiftPanel .sp-lane { height: 90px; }
  #shiftPanel .sp-shelves button { min-height: 48px; }
  #shiftPanel .sp-cart { min-height: 44px; }
  #shiftPanel .sp-book { font-size: 26px; }
}
/* 폰 세로: 공연장 판이 문 「🚪 밖으로」 글씨를 가리지 않게 음표 줄을 낮춤(검토 3번). 음표 위치는 줄 높이(clientHeight)에 맞춰 셈 */
@media (orientation: portrait) and (max-width: 600px) {
  #shiftPanel .sp-lane { height: 96px; }
  #shiftPanel .sp-lane + .sp-big { min-height: 52px; }
}
`;
/** 📚 칸을 고른 뒤 한마디(판정마다) */
export const SHELF_SAY = { good: "📖 쏙, 제자리에 꽂았어요", ok: "📚 조금 늦었지만 제자리예요", wrong: "🤫 쉿, 다른 칸이에요. 다시 골라 줘요", late: "📚 이 책은 나중에 꽂아요" };
/** 📚 수레 한 줄: 누가 반납한 무슨 책. 손님이 없으면 수레에 쌓인 책 */
export const bookLine = (name, book) => !BOOKS[book] ? "다음 책을 기다려요" : name ? `${name} ${BOOKS[book].name} 다 읽었어요` : `수레에 쌓인 ${BOOKS[book].name}`;
/** 🎭 톡 한마디(판정마다) */
export const NOTE_SAY = { good: "🎵 딱 맞았어요", ok: "🎶 조금 어긋났어요", empty: "🎼 음표가 줄에 닿을 때 눌러요" };
/** 🎭 무대 한 줄: 노래하는 손님이 있으면 이름, 없으면 혼자 연습 */
export const stageLine = names => names.length ? `🎤 ${names.slice(0, 4).join(" ")} 노래하고 있어요` : "🎤 혼자 박자를 연습해요";
/** 결과 카드 셈 한 줄(판마다) */
export const COUNT_ROW3A = { library: n => `📚 책 ${n}권을 제자리에 꽂았어요`, stage: n => `🎵 음표 ${n}개를 맞혔어요` };
/** 단추 이름(pointerdown에 판정 — 1·2단계 TAP과 같음) */
const SP3A_TAPS = ["shelf", "note"];

const SP3A = {
  library: {
    html: () => `<div class="sp-cart"><span class="sp-book" aria-hidden="true">🛒</span><b class="sp-who"></b></div><div class="sp-wait" aria-hidden="true"><i></i></div>`
      + `<div class="sp-shelves">${BOOK_IDS.map(k => `<button type="button" data-sp="shelf" data-id="${k}" aria-label="${BOOKS[k].name} 칸"><b>${BOOKS[k].icon}${BOOKS[k].mark}</b>${BOOKS[k].name}</button>`).join("")}</div>`,
    step(p, run, gs) {
      if (p.late3a != null && run.late > p.late3a) p.say(SHELF_SAY.late); p.late3a = run.late;   // 기다림이 끝난 책 = 나중에 꽂을 책
      const bk = run.book, u = bk?.id && gs.find(x => x.unitId === bk.id), key = `${bk?.id}|${bk?.kind}|${bk?.t0}`;
      if (key !== p.key) {
        p.key = key;
        p.el.querySelector(".sp-book").innerHTML = bk ? `${BOOKS[bk.kind].icon}<small>${BOOKS[bk.kind].mark}</small>` : "🛒";
        p.el.querySelector(".sp-cart .sp-who").textContent = bk ? bookLine(bk.id ? (u?.name || p.world.units.find(x => x.unitId === bk.id)?.name || "") : "", bk.kind) : "다음 책을 기다려요";
      }
      p.el.querySelector(".sp-shelves").classList.toggle("lock", run.t < (run.shelfLock || 0));
      p.el.querySelector(".sp-wait > i").style.width = `${bk ? Math.max(0, 100 * (1 - (run.t - bk.t0) / BOOK_SECS)).toFixed(1) : 0}%`;
    },
  },
  stage: {
    html: () => `<div class="sp-who"></div><button type="button" class="sp-lane" data-sp="note" aria-label="음표 줄 톡"><i></i><em></em></button><button type="button" class="sp-big" data-sp="note">🎵 톡</button>`,
    step(p, run, gs, dt) {
      const lane = p.el.querySelector(".sp-lane"), H = lane.clientHeight || 130, lineY = H - 20;
      // 보이는 음표: 다음 음표부터 NOTE_FALL초 안에 줄에 닿을 것들. 위(y 0)에서 줄(lineY)까지 내려옴
      const want = []; for (let i = run.ni; i < run.notes.length && run.notes[i] - run.t <= NOTE_FALL; i++) want.push(run.notes[i]);
      while (lane.querySelectorAll("b").length < want.length) { const b = document.createElement("b"); b.textContent = "🎵"; lane.appendChild(b); }
      lane.querySelectorAll("b").forEach((b, i) => { const at = want[i]; b.hidden = at == null; if (at != null) b.style.top = `${(lineY * (1 - (at - run.t) / NOTE_FALL)).toFixed(1)}px`; });
      const combo = run.combo >= 2 ? `연속 ${run.combo}` : ""; const em = lane.querySelector("em"); if (em.textContent !== combo) em.textContent = combo;
      if ((p.hitT3a -= dt || 0) <= 0) lane.classList.remove("hit");
      const who = stageLine(gs.map(u => spEsc(u.name))), box = p.el.querySelector(".sp-who"); if (box.dataset.h !== who) { box.dataset.h = who; box.innerHTML = who; }
    },
  },
};
/** 판 클래스 press의 들머리: 3단계 갈래 가 손이면 처리하고 true */
function sp3aPress(p, act, id) {
  const w = p.world;
  if (act === "shelf") { const r = w.shiftAct("shelf", id); if (r && r.judge !== "lock") { p.say(SHELF_SAY[r.judge]); p.sfx?.chime?.(r.judge === "good" ? [659, 880] : r.judge === "ok" ? [587] : [392], 0.06, 0.06); } return true; }
  if (act === "note") {
    const r = w.shiftAct("note"); if (!r) return true; p.say(NOTE_SAY[r.judge]);
    if (r.judge !== "empty") { p.el.querySelector(".sp-lane")?.classList.add("hit"); p.hitT3a = 0.12; p.sfx?.chime?.(r.judge === "good" ? [784] : [659], 0.05, 0.05); }
    return true;
  }
  return false;
}
/** 판 클래스 keydown의 들머리: 📚 1 2 3 = 칸 셋 · 🎭 스페이스 = 톡. 처리했으면 true */
function sp3aKey(p, e) {
  const run = p.world?.shift; if (p.mode !== "play" || !run || !SP3A[run.kind]) return false;
  const shelf = run.kind === "library" && /^Digit[1-3]$/.test(e.code), note = run.kind === "stage" && e.code === "Space";
  if (!shelf && !note) return false;
  e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return true;
  if (shelf) sp3aPress(p, "shelf", BOOK_IDS[+e.code.slice(5) - 1]); else sp3aPress(p, "note");
  return true;
}
