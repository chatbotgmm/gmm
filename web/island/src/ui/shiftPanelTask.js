// 🙋 옆에서 거들기 3단계 놀이 칸(world/shift.js 아래 블록 · World shiftTask/stepShiftTask): 🏦 동전 세기 · 📮 편지 나누기.
//  ui/shiftPanel.js의 틀(이름 · 남은 시간 줄 · 그만하기 · 결과 카드)을 그대로 쓰고, 가운데 놀이 칸만 여기서 그림(shiftPanel.js에는 몇 줄 갈고리만).
//  · 🏦 동전 세기: 손님 이름 + 셀 금액 + 지금까지 모은 동전 + 기다림 줄, 아래 동전 단추 셋(🪙10 🪙5 🪙1) 톡. 넘치면 처음부터 다시(잠깐 잠김).
//  · 📮 편지 나누기: 받는 갈매미 이름 편지 + 기다림 줄, 아래 집 칸 셋(집 그림 + 사는 갈매미 이름) 톡. 칸을 나눌 집이 모자라면 「📮 우표 붙이기」 톡.
//  · PC: 1 2 3 = 단추 셋(동전 10 5 1 · 집 칸), 스페이스 = 우표 붙이기. 섬 화면 판(우체국)은 Esc = 그만하기(열린 창이 없을 때), 4~7 건설 키는 막음.
//  · 값은 바꾸지 않음: 손은 world.shiftAct로만, 화면은 world.shift를 읽기만. 글에 가운뎃점·괄호 없음(시험이 확인).
import { SHIFT_KINDS, COINS, COIN_SECS, LETTER_SECS } from "../world/shift.js";
import { KEY_OVERLAYS } from "./keys.js";
const TK_CSS = `
#shiftPanel .tk-ask { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 64px; flex-wrap: wrap; }
#shiftPanel .tk-card { font-size: 26px; font-weight: 800; line-height: 1.1; padding: 8px 14px; border-radius: 18px; background: #fff; box-shadow: var(--e-1, 0 2px 6px rgba(0,0,0,.15)); white-space: nowrap; }
#shiftPanel .tk-sum { font-weight: 700; font-size: var(--fs-body, 16px); white-space: nowrap; }
#shiftPanel .tk-btns { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
#shiftPanel .tk-btns button { min-height: 64px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 4px; font-size: 14px; line-height: 1.15; word-break: keep-all; }
#shiftPanel .tk-btns button b { font-size: 24px; line-height: 1; }
#shiftPanel .tk-btns.lock button { opacity: 0.45; }
@media (orientation: landscape) and (max-height: 500px) {
  #shiftPanel .tk-btns button { min-height: 48px; }
  #shiftPanel .tk-ask { min-height: 44px; }
  #shiftPanel .tk-card { font-size: 20px; padding: 4px 10px; }
}
`;
const tkEsc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---- 순수 글(시험: 가운뎃점·괄호 없음)
/** 🏦 동전을 낸 뒤 한마디(판정마다). add = 아직 모자람(말 없음) */
export const COIN_SAY = { add: "", over: "😅 앗 넘쳤어요. 처음부터 다시 세요", good: "😊 딱 맞아요, 고마워요 ♪", ok: "🙂 맞아요. 천천히 세도 괜찮아요" };
/** 📮 편지를 넣은 뒤 한마디(판정마다) */
export const LETTER_SAY = { good: "💌 쏙, 맞는 칸이에요", ok: "📮 조금 늦었지만 잘 넣었어요", wrong: "🤔 음, 다른 집 칸이에요. 다시 골라 줘요" };
export const STAMP_SAY = "📮 톡, 우표를 붙였어요";
/** 🏦 셀 금액 한 줄: 누가 얼마를. 일감이 없으면 다음 손님을 기다림 */
export const coinLine = (name, n) => n ? (name ? `${name}의 동전을 세어요` : "동전 묶음을 세어요") : "다음 손님을 기다려요";   // 금액은 옆 카드에(겹쳐 쓰지 않음)
/** 📮 편지 한 줄 */
export const letterLine = name => name ? `${name}에게` : "다음 편지를 기다려요";
/** 📮 집 칸 단추 글: 집 그림 + 사는 갈매미 이름(둘까지) */
export const slotLabel = s => `${s.names.slice(0, 2).join(" ")}${s.names.length > 2 ? ` 외 ${s.names.length - 2}` : ""}`;

/** 판 틀 + 놀이 칸 HTML(shiftPanel.buildPlay가 이것으로 바꿔 끼움) */
export function taskShell(run) {
  const k = SHIFT_KINDS[run.kind], title = `${k.icon} ${k.name}`;
  const play = run.kind === "bank"
    ? `<div class="tk-ask"><span class="tk-card">🪙</span><b class="tk-who"></b><span class="tk-sum"></span></div><div class="sp-wait" aria-hidden="true"><i></i></div>`
      + `<div class="tk-btns">${COINS.map(c => `<button type="button" data-sp="coin" data-id="${c}" aria-label="동전 ${c}"><b>🪙${c}</b>동전</button>`).join("")}</div>`
    : `<div class="tk-ask"><span class="tk-card">💌</span><b class="tk-who"></b></div><div class="sp-wait" aria-hidden="true"><i></i></div>`
      + `<div class="tk-btns"></div><button type="button" class="sp-big" data-sp="stamp" hidden>📮 우표 붙이기</button>`;
  return `<div class="sp-top"><b class="sp-title">${tkEsc(title)}</b><div class="sp-bar" aria-hidden="true"><i></i></div><button type="button" data-sp="stop">그만하기</button></div>`
    + `<div class="sp-guide"></div>${play}<div class="sp-say" aria-live="polite"></div>`;
}
/** 누른 순간 판정하는 단추(shiftPanel TAP에 더함) */
export const TASK_TAP = ["coin", "slot", "stamp"];
const tkChime = (p, judge) => p.sfx?.chime?.(judge === "good" ? [659, 880] : judge === "ok" ? [587] : judge === "add" ? [523 + 40 * Math.min(6, p.world?.shift?.task?.taps || 0)] : [392, 330], judge === "add" ? 0.04 : 0.06, 0.05);
/** 손(shiftPanel.press가 넘김) */
export const TASK_PRESS = {
  coin: (p, w, id) => { const r = w.shiftAct("coin", +id); if (!r || r.judge === "lock") return; if (COIN_SAY[r.judge]) p.say(COIN_SAY[r.judge]); tkChime(p, r.judge); },
  slot: (p, w, id) => { const r = w.shiftAct("slot", +id); if (!r || r.judge === "lock") return; p.say(LETTER_SAY[r.judge]); tkChime(p, r.judge === "wrong" ? "x" : r.judge); },
  stamp: (p, w) => { if (w.shiftAct("prep")) { p.say(STAMP_SAY); p.sfx?.chime?.([523], 0.05, 0.05); } },
};
/** 위에 뜬 창(갈매폰·확인창·편지·이야기)이 있나: 있으면 판 키를 받지 않고 keys.js가 창부터 닫게 둠 */
export const overlayUp = () => typeof document !== "undefined" && KEY_OVERLAYS.some(id => { const el = document.getElementById(id); return el && !el.hidden; });
/** 키(shiftPanel keydown이 먼저 부름). 받았으면 true(막지 않고 넘길 키도 true를 돌려 아래 기본 처리를 건너뜀)
 *  섬 화면 판(우체국): 숫자 1~7은 건설 도구 키라 판 동안 늘 막음(1 2 3 = 칸 셋) · Esc는 열린 창이 없을 때만 그만하기 · 스페이스는 우표 붙일 때만 막고 그 밖엔 화면 돌리기로 넘김 */
export function taskKey(p, e) {
  const run = p.world?.shift; if (!run || !SHIFT_KINDS[run.kind] || !TASK_PLAY[run.kind]) return false;
  if (overlayUp()) return false;
  const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  const island = SHIFT_KINDS[run.kind].island && !document.body.classList.contains("inpeek");
  if (e.code === "Escape" && island) { stop(); p.press("stop"); return true; }
  const d = /^(?:Digit|Numpad)([1-7])$/.exec(e.code), n = d ? +d[1] : 0;
  if (n >= 1 && n <= 3) { stop(); if (e.repeat) return true; const i = n - 1; if (run.kind === "bank") p.press("coin", String(COINS[i])); else if (run.slots?.[i]) p.press("slot", String(i)); return true; }
  if (n && island) { stop(); return true; }
  if (e.code === "Space") {
    const stamp = run.kind === "post" && !run.slots?.length;
    if (island && !stamp) return true;
    stop(); if (!e.repeat && stamp) p.press("stamp"); return true;
  }
  return false;
}
/** 매 프레임 놀이 칸(shiftPanel.stepPlay가 넘김): 남은 시간 줄 · 안내 · 말 지우기 · 일감 */
export const TASK_PLAY = {
  bank: (p, run, gs, dt) => { tkCommon(p, run, gs.length, dt);
    const o = run.task, u = o?.id != null ? p.world.units.find(x => x.unitId === o.id) : null, key = `${o ? `${o.id}|${o.target}` : "-"}`;
    if (key !== p.key) { p.key = key; p.el.querySelector(".tk-card").textContent = o ? `🪙 ${o.target}` : "🪙"; p.el.querySelector(".tk-who").textContent = coinLine(o ? u?.name || (o.id != null ? "손님" : "") : "", o?.target); }
    tkSet(p, ".tk-sum", o ? `모은 동전 🪙 ${o.sum}` : "");
    p.el.querySelector(".tk-btns").classList.toggle("lock", run.t < (run.lock || 0));
    tkWait(p, o, COIN_SECS, run);
  },
  post: (p, run, gs, dt) => { tkCommon(p, run, run.slots?.length ? 1 : 0, dt);
    const slots = run.slots || [], none = !slots.length, o = run.task;
    const sk = slots.map(s => s.key).join("|");
    if (sk !== p.slotKey) { p.slotKey = sk; const box = p.el.querySelector(".tk-btns"); box.hidden = none; p.el.querySelector(".sp-big").hidden = !none; p.el.querySelector(".sp-wait").hidden = none;
      box.innerHTML = slots.map((s, i) => `<button type="button" data-sp="slot" data-id="${i}" aria-label="${tkEsc(slotLabel(s))} 칸"><b>${s.icon}</b>${tkEsc(slotLabel(s))}</button>`).join(""); }
    const key = none ? `prep|${run.prep}` : o ? `${o.slot}|${o.name}|${run.taskN}` : "-";
    if (key !== p.key) { p.key = key; p.el.querySelector(".tk-card").textContent = none ? "📮" : o ? "💌" : "📭"; p.el.querySelector(".tk-who").textContent = none ? `우표 ${run.prep}장 붙였어요` : letterLine(o?.name); }
    p.el.querySelector(".tk-btns").classList.toggle("lock", run.t < (run.lock || 0));
    tkWait(p, o, LETTER_SECS, run);
  },
};
function tkCommon(p, run, n, dt) {
  p.bar.style.width = `${Math.max(0, 100 * (1 - run.t / run.secs)).toFixed(1)}%`;
  const k = SHIFT_KINDS[run.kind], g = n ? k.how : k.prep; if (p.guide.textContent !== g) p.guide.textContent = g;
  if ((p.sayT -= dt) <= 0 && p.sayT > -1) { p.sayT = -1; const s = p.el.querySelector(".sp-say"); if (s) s.textContent = ""; }
}
function tkSet(p, sel, t) { const e = p.el.querySelector(sel); if (e && e.textContent !== t) e.textContent = t; }
function tkWait(p, o, secs, run) { const i = p.el.querySelector(".sp-wait > i"); if (i) i.style.width = `${o ? Math.max(0, 100 * (1 - (run.t - o.t0) / secs)).toFixed(1) : 0}%`; }
/** 판 CSS(한 번만) */
export function taskCss() { if (typeof document === "undefined" || document.getElementById("shiftTaskCss")) return; const st = document.createElement("style"); st.id = "shiftTaskCss"; st.textContent = TK_CSS; document.head.appendChild(st); }
