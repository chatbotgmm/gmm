// 🏦 갈매폰 은행 앱 DOM(얇게, 폰 개편 #46 P4·P8). HTML은 ui/bankApp.js, 찍기 연출 규칙은 ui/mintMoment.js. hud.js는 몇 줄로 여기에 맡김.
//  · 칸 고르기(data-bktab) · 「은행 앞」 보러 가기(data-bkfront) · 찍기 아래 판(data-mint: open|step|go|close, 판은 기기 안 #phoneSheet)
//  · 찍은 뒤: 잔액 숫자를 세며 올림(그동안 5Hz 다시 그리기를 쉼) · 첫 찍기면 동전 셋이 카드로 떨어짐. 섬 쪽 연출은 main.js(monPrint) → render/mintFx.js
import { bankApp2Html, mintSheetHtml } from "./bankApp.js";
import { mintPlan, mintFirstToday, mintCountAt } from "./mintMoment.js";
import { fmtNum } from "./hudParts.js";
import { VIEW } from "./viewPrefs.js";
import { rateText, RATE_STEP } from "../world/rate.js";

/** 효과 끄기·움직임 줄이기(설정 또는 기기)면 true */
export const bankCalm = () => { const h = document.documentElement; return h.dataset.juice === "off" || h.dataset.motion === "reduce" || (h.dataset.motion !== "full" && !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches); };

export class BankPhone {
  constructor(hud) {
    this.hud = hud; this.body = document.getElementById("bankBody"); this.sheet = document.getElementById("phoneSheet");
    this.htmlNow = null; this.sheetNow = null; this.sheetOn = false; this.hint = false; this.busyUntil = 0; this.raf = 0;
    this.sheet.addEventListener("click", e => this.sheetClick(e));
  }
  /** hud.refreshApp(5Hz · 열 때): 바뀐 때만 씀. 숫자를 세는 동안은 쉼 */
  render(force = false) {
    const h = this.hud, w = h.world; if (!w) return;
    if (!force && performance.now() < this.busyUntil) return;
    const html = bankApp2Html(w, { tab: h.bankTab, adv: VIEW.adv, more: (k, t, x, o) => h.more(k, t, x, o), hint: this.hint, pstep: h.printStep });
    if (force || html !== this.htmlNow) { this.htmlNow = html; this.body.innerHTML = html; }
    this.drawSheet();
  }
  drawSheet() {
    if (!this.sheetOn) { if (!this.sheet.hidden) { this.sheet.hidden = true; this.sheet.textContent = ""; this.sheetNow = null; } return; }
    const html = mintSheetHtml(this.hud.world, { step: this.hud.printStep, easy: !VIEW.adv });
    if (!html) { this.closeSheet(); return; }
    if (html !== this.sheetNow) { this.sheetNow = html; this.sheet.innerHTML = html; }
    if (this.sheet.hidden) { this.sheet.hidden = false; this.sheet.querySelector(".k-sheet")?.focus?.({ preventScroll: true }); }   // 판 자체에 초점(읽기 프로그램이 제목부터, 손가락 화면엔 테두리 없음)
  }
  openSheet(step = null) { if (step) this.hud.printStep = step; this.sheetOn = true; this.drawSheet(); }
  closeSheet() { this.sheetOn = false; this.drawSheet(); }
  /** ‹ 뒤로 · Esc: 판이 열려 있으면 판만 닫음 */
  back() { if (!this.sheetOn) return false; this.closeSheet(); return true; }
  /** 다른 앱으로 가거나 폰을 닫을 때 */
  leave() { this.closeSheet(); this.hint = false; cancelAnimationFrame(this.raf); this.busyUntil = 0; }
  /** 섬에서 다 지은 은행을 누름(main.js): 폰을 열고 처음부터 은행 앱. 처음 한 번만 「은행 건물을 누르면 여기로 와요」 띠 */
  openFromBuilding() {
    const h = this.hud, seen = h.coach?.state?.seen;
    h.bankTab = "vault"; if (h.phone.hidden) h.openPhone();
    h.openApp("bank");
    if (seen && !seen.bankTap) { seen.bankTap = 1; h.coach.save?.(); this.hint = true; this.render(true); }
  }
  /** 은행 앱 본문 누름(hud.bankClick이 먼저 부름). 처리했으면 true */
  click(e) {
    const h = this.hud, t = e.target.closest?.("[data-bktab],[data-mint],[data-bkfront],[data-banker],[data-rate]"); if (!t || t.disabled) return false;
    if (t.dataset.rate) { this.rateClick(t.dataset.rate, t.dataset.v); return true; }   // 🏛️ 기준금리 ▼▲ · 은행장 자동(개편 R4)
    if (t.dataset.banker != null) {                                                   // 🏦 은행원 정하기(world/counter.js)
      const w = h.world, bk = w?.bankB?.(), id = t.dataset.banker, u = id ? w.units.find(o => String(o.unitId) === id) : null; if (!bk) return true;
      const r = w.setBanker(bk.id, u ? u.unitId : null);
      if (!r.ok) { h.sfx?.no?.(); h.status(r.reason, { kind: "warn" }); return true; }
      h.status(u ? `${u.name}${/[가-힣]$/.test(u.name) && (u.name.at(-1).charCodeAt(0) - 0xac00) % 28 ? "이" : "가"} 은행원이 됐어요. 일하는 시간에 창구에서 받아요` : "은행원을 비웠어요. 손님은 스스로 창구를 써요", { kind: "good" });
      this.render(true); return true;
    }
    if (t.dataset.bktab) { h.bankTab = t.dataset.bktab; if (h.sbody) h.sbody.scrollTop = 0; this.render(true); return true; }
    if (t.dataset.mint === "open") { this.openSheet(); return true; }
    if (t.dataset.bkfront) { const b = h.world?.bankB?.(); h.closePhone(); if (b) h.onGoto?.(b); return true; }   // 카메라를 은행으로(보던 각도 그대로) + 은행은 카드가 없어 카드는 안 뜸
    return false;
  }
  /** 🏛️ 기준금리 단추: down|up = 0.5%p(다음 마을 날부터, 은행장 자동은 꺼짐) · auto = 은행장 자동 켜기(v 1)·끄기(v 0) */
  rateClick(act, v) {
    const h = this.hud, w = h.world, mi = w?.monInfo?.(); if (!mi) return;
    if (act === "auto") { w.setRateAuto(v === "1"); h.status(v === "1" ? "🏛️ 은행장이 물가를 보고 기준금리를 정해요" : "✋ 이제 기준금리는 내가 정해요", { kind: "info" }); }
    else { const to = (mi.next ?? mi.rate) + (act === "up" ? RATE_STEP : -RATE_STEP);   // 판에 보이는 다음 날 금리(은행장 예정 포함)에서 한 칸
      if (w.setRate(to)) { h.status(`🏛️ 기준금리 ${rateText(w.monInfo().rate)}, 다음 마을 날부터 들어요`, { kind: "info" }); } }
    this.render(true);
  }
  sheetClick(e) {
    const t = e.target.closest?.("[data-mint]"); if (!t || t.disabled) return;
    const act = t.dataset.mint;
    if (act === "close") this.closeSheet();
    else if (act === "step") { this.hud.printStep = +t.dataset.v; this.drawSheet(); }
    else if (act === "go") this.mint(+t.dataset.v);
  }
  /** 찍기: World.print → 판 닫기 → 알림 한 줄 → 폰 안 연출(숫자 세기·동전 떨어짐) */
  mint(n) {
    const h = this.hud, w = h.world; if (!w || !n) return;
    const from = Math.floor(w.bank?.vault ?? 0), got = w.print(n);
    if (!got) { h.status("🖨️ 지금은 긴급 발행을 쓸 수 없어요", { kind: "warn" }); this.drawSheet(); return; }
    this.closeSheet();
    h.status(VIEW.adv ? `🖨️ 긴급 발행 🪙${got}. 다음 날 물가가 조금 올라요` : `🖨️ 동전 🪙${got}을 찍어 금고에 넣었어요`, { kind: "good" });
    h.sfx?.play?.("coins", { vol: 0.6 });
    const plan = mintPlan({ n: got, first: mintFirstToday({ n: got, today: w.bank?.mon?.printed }), calm: bankCalm() });
    this.render(true); this.playIn(from, Math.floor(w.bank?.vault ?? 0), plan);
  }
  /** 폰 안 연출: 잔액 숫자 세기 + 카드로 떨어지는 동전(plan.drop개) */
  playIn(from, to, plan) {
    const num = this.body.querySelector(".bk2-num"), card = this.body.querySelector(".bk2-card"); if (!num || !plan.count) return;
    cancelAnimationFrame(this.raf); const t0 = performance.now(); this.busyUntil = t0 + plan.count + 60;
    num.textContent = fmtNum(from); card?.classList.add("bk2-minting");
    const step = now => { const k = (now - t0) / plan.count; num.textContent = fmtNum(mintCountAt(from, to, k));
      if (k < 1) this.raf = requestAnimationFrame(step); else { num.textContent = fmtNum(to); card?.classList.remove("bk2-minting"); } };
    this.raf = requestAnimationFrame(step);
    for (let i = 0; i < plan.drop && card; i++) { const c = document.createElement("i"); c.className = "bk2-drop"; c.textContent = "🪙"; c.setAttribute("aria-hidden", "true"); c.style.setProperty("--i", i); card.appendChild(c); setTimeout(() => c.remove(), 900 + i * 90); }
  }
}
