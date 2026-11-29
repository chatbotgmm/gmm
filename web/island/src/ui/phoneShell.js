// 갈매폰 껍데기(DOM 쪽, 얇게): 상태 막대 · 배경 화면 · 위젯 · 배지 · 머리 막대 · 홈 막대 · 앱 열기 확대 · 끌어 내려 닫기 · 설정 쪽 넘김.
// 규칙과 값은 순수 모듈(ui/phoneHome.js · ui/phoneKit.js)에서. hud.js는 몇 줄로 여기에 맡김(폰 개편 #46 P1·P3).
import { homeBadges, phoneBtnBadge, todOf, wallpaperOf, phoneClock, weatherShort, widgetOf, widgetHtml, dragCloses, APP_NAMES } from "./phoneHome.js";
import { appBarOf } from "./phoneKit.js";
import { tempChipOf, fmtNum } from "./hudParts.js";
import { BUILDINGS } from "../data/catalog.js";

const put = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
const setData = (el, k, v) => { if (!el) return; if (v == null || v === "") { if (k in el.dataset) delete el.dataset[k]; } else if (el.dataset[k] !== String(v)) el.dataset[k] = v; };
const calm = () => { const h = document.documentElement; return h.dataset.juice === "off" || h.dataset.motion === "reduce" || !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches; };

export class PhoneShell {
  constructor(hud) {
    this.hud = hud; const $ = id => document.getElementById(id);
    this.phone = $("phone"); this.card = this.phone.querySelector(".card"); this.sbody = this.phone.querySelector(".sbody");
    this.el = { time: $("psTime"), wx: $("psWx"), vault: $("psVault"), bell: $("psBell"), widget: $("phoneWidget"), back: $("phoneBack"), title: $("phoneTitle"), homeBar: $("phoneHomeBar") };
    this.el.dot = this.el.bell.querySelector(".ps-dot");
    this.sub = null; this.zoomFrom = null; this.wpKey = null; this.wpAt = -1e9; this.bellSeen = null; this.dragged = false;
    this.el.vault.onclick = () => { hud.bankTab = "vault"; hud.openApp("bank"); };
    this.el.bell.onclick = () => hud.openApp("log");
    this.el.widget.onclick = () => hud.openApp("wish");
    // 홈 막대: 앱에서는 홈으로, 홈에서는 닫기(섬으로 돌아감)
    this.el.homeBar.onclick = () => { if (hud.app == null) hud.closePhone(); else hud.openApp(null); };
    // 앱 아이콘을 누른 자리(확대 시작점): 단추 onclick(hud)보다 먼저 듣도록 잡는 단계에서
    this.phone.querySelector(".apps").addEventListener("click", e => { const b = e.target.closest?.("button[data-app]"); this.zoomFrom = b ? b.querySelector("span")?.getBoundingClientRect() || null : null; }, true);
    // ⚙ 설정 갈래 줄 → 그 쪽(hud.showSetTab이 판을 고르고, 여기선 목록 ↔ 쪽만)
    this.phone.querySelector(".stabs")?.addEventListener("click", e => { const t = e.target.closest?.("[data-stab]"); if (t) this.openSub(t.dataset.stab); });
    this.initDrag();
  }
  /** 화면 하나 고름(hud.openApp 끝에서): 홈 · 앱 · 제어 센터 */
  onApp(app, from) {
    if (app !== "settings" || this.appWas !== "settings") this.closeSub();
    const scr = app == null ? "home" : app === "menu" ? "menu" : "app";
    setData(this.card, "screen", scr); setData(this.card, "app", app ?? "home");
    this.el.homeBar.setAttribute("aria-label", scr === "home" ? "갈매폰 닫기" : "홈 화면으로");
    this.drawBar();
    this.zoom(scr === "app" ? this.zoomFrom : null); this.zoomFrom = null;
    if (app === "log") this.bellSeen = this.bellKey();
    this.appWas = app; this.tick(true);
  }
  /** 머리 막대: ‹ 이전 이름 + 제목. 갈매미 상세는 hud가 이름을 제목에 씀(여기선 뒤로 글만) */
  drawBar() {
    const h = this.hud, app = h.app, detail = app === "gulls" && h.gullSel != null;
    const bar = appBarOf(app, { from: h.appFrom, sub: this.sub }), back = detail ? APP_NAMES.gulls : bar.back;
    put(this.el.back, back ? `‹ ${back}` : "‹"); if (this.el.back.hidden !== !back) this.el.back.hidden = !back;
    this.el.back.setAttribute("aria-label", back ? `뒤로, ${back}` : "뒤로");
    if (!detail) put(this.el.title, bar.title || "갈매폰");
  }
  /** 아이콘 자리에서 화면 가득(주스 묶음 juZoom · 움직임을 줄이면 CSS가 투명도만) */
  zoom(r) {
    const s = this.sbody; s.classList.remove("pz-in"); clearTimeout(this.zT);
    if (!r || !r.width) return;
    const b = s.getBoundingClientRect();
    s.style.setProperty("--zx", `${Math.round(r.left + r.width / 2 - (b.left + b.width / 2))}px`);
    s.style.setProperty("--zy", `${Math.round(r.top + r.height / 2 - (b.top + b.height / 2))}px`);
    void s.offsetWidth; s.classList.add("pz-in"); this.zT = setTimeout(() => s.classList.remove("pz-in"), 400);
  }
  // ---- ⚙ 설정: 목록 ↔ 갈래 쪽
  openSub(t) { this.sub = t; setData(this.card, "sub", t); this.sbody.scrollTop = 0; this.drawBar(); }
  closeSub() { this.sub = null; setData(this.card, "sub", null); }
  /** ‹ 뒤로 · Esc 한 단계를 여기서 처리했으면 true(설정 쪽 → 설정 목록) */
  back() {
    if (this.hud.app === "settings" && this.sub) { this.closeSub(); this.sbody.scrollTop = 0; this.drawBar(); return true; }
    return false;
  }
  onClose() { this.closeSub(); this.card.style.transform = ""; this.phone.style.backgroundColor = ""; }
  bellKey() { const n = this.hud.noteLog || []; return `${n.length}|${n[0]?.at ?? ""}`; }
  /** 5Hz(hud.update) · 열 때: 상태 막대 · 배경(1분에 한 번 · 때나 계절이 바뀌면) · 위젯 · 머리 막대 */
  tick(force = false) {
    const h = this.hud, w = h.world; if (!w) return;
    const key = this.bellKey(); if (this.bellSeen == null) this.bellSeen = key;
    if (this.phone.hidden) return;
    if (h.app === "log") this.bellSeen = key;
    const dot = key !== this.bellSeen && (h.noteLog?.length || 0) > 0; if (this.el.dot.hidden === dot) this.el.dot.hidden = !dot;
    this.el.bell.setAttribute("aria-label", dot ? "지난 알림, 새 알림 있음" : "지난 알림");
    put(this.el.time, phoneClock(h.timeLabel?.()));
    put(this.el.wx, `${weatherShort(h.weatherLabel?.(), !!w.isNight)} ${tempChipOf(w.air, "portrait").text}`.trim());
    const eco = !!w.economy, tone = eco && w.vaultState ? w.vaultState() : null;
    put(this.el.vault, eco ? `🏦 ${fmtNum(w.bank?.vault ?? 0)}` : `🪙 ${fmtNum(w.res?.coins ?? 0)}`); setData(this.el.vault, "tone", tone === "ok" ? null : tone);
    this.el.vault.setAttribute("aria-label", `내 금고 ${fmtNum(eco ? w.bank?.vault ?? 0 : w.res?.coins ?? 0)}${tone === "empty" ? ", 바닥" : tone === "low" ? ", 얼마 안 남음" : ""}, 누르면 은행`);
    const now = performance.now();
    if (force || now - this.wpAt > 60000) { this.wpAt = now; this.drawWall(); }
    if (h.app == null) { const html = widgetHtml(widgetOf(w, h.goal, { isHouse: b => !!BUILDINGS[b.defId]?.house, isDone: b => (w.isDone ? w.isDone(b) : true) }));
      if (html !== this.widgetNow) { this.widgetNow = html; this.el.widget.innerHTML = html; }
      setData(this.card, "fit", this.sbody.scrollHeight <= this.sbody.clientHeight + 1 ? "1" : null); }   // 홈이 다 보이면 빈 곳 끌기를 브라우저 스크롤이 가져가지 않게(CSS touch-action)
    this.drawBar();
  }
  drawWall() {
    const w = this.hud.world, d = this.hud.today?.() || new Date(), wp = wallpaperOf(w.season, todOf(d.getHours() + d.getMinutes() / 60, !!w.isNight));
    if (wp.key === this.wpKey) return; this.wpKey = wp.key;
    const st = this.phone.style;
    for (const [k, v] of [["--wp-top", wp.top], ["--wp-mid", wp.mid], ["--wp-bot", wp.bot], ["--wp-sea", wp.sea], ["--wp-ink", wp.ink], ["--wp-label", wp.label]]) st.setProperty(k, v);
    setData(this.card, "tod", wp.tod); setData(this.card, "season", wp.season); setData(this.card, "label", wp.label === "#ffffff" ? "light" : "dark");
  }
  /** 홈 아이콘 배지 + 📱 버튼(바뀔 때만 손댐: hud.drawBadges가 열쇠로 거름) */
  drawBadges(s) {
    const btns = this.hud.appBtns || {}, all = homeBadges(s), vis = {};
    for (const [id, b] of Object.entries(btns)) {
      const bd = !b.hidden ? all[id] : null, span = b.firstElementChild; if (bd) vis[id] = bd;
      setData(b, "badge", bd?.kind); setData(span, "count", bd?.kind === "count" ? bd.text : null);
      const say = !bd ? "" : bd.kind === "count" ? (bd.text === "!" ? ", 살펴볼 일 있음" : `, ${bd.text}개`) : bd.kind === "dot" ? ", 새 소식" : ", 새 앱";
      b.setAttribute("aria-label", `${APP_NAMES[id] || id}${say}`);
    }
    const pb = phoneBtnBadge(vis), pbtn = this.hud.phoneBtn, cnt = pbtn.querySelector(".badge-count"), dot = pbtn.querySelector(".dot");
    cnt.hidden = !pb.count; put(cnt, pb.text); dot.hidden = !pb.dot;
    pbtn.setAttribute("aria-label", `갈매폰${pb.count ? `, 할 수 있는 일 ${pb.text}개` : ""}${pb.dot ? ", 새 소식" : ""}`);
  }
  // ---- 끌어 내려 닫기: 손잡이 둘레 · 상태 막대 · 머리 막대 · 홈 빈 곳(목록 안에서는 맨 위일 때만). 슬라이더·SVG에서 시작한 끌기는 무시
  initDrag() {
    const card = this.card; let d = null;
    const grabbable = e => {
      const t = e.target; if (!(t instanceof Element) || t.closest("input, select, textarea, svg, .seg, details[open] .tbl")) return false;
      if (t.closest(".pstat, .head")) return true;
      if (this.hud.app == null && this.sbody.scrollTop <= 0 && t.closest("#pageHome") && !t.closest("button")) return true;
      return false;
    };
    card.addEventListener("pointerdown", e => { if (e.button > 0 || !grabbable(e)) return; d = { id: e.pointerId, y0: e.clientY, x0: e.clientX, t0: performance.now(), on: false, dy: 0, vy: 0, hist: [[performance.now(), e.clientY]] }; });
    card.addEventListener("pointermove", e => {
      if (!d || e.pointerId !== d.id) return; const dy = e.clientY - d.y0, dx = e.clientX - d.x0, now = performance.now();
      if (!d.on) { if (Math.abs(dy) < 10 || Math.abs(dx) > Math.abs(dy) || dy < 0) { if (Math.abs(dx) > 16 || dy < -10) d = null; return; } d.on = true; try { card.setPointerCapture(e.pointerId); } catch { /* 이미 뗌 */ } }
      // 놓을 때 속도: 마지막 두 점만 보면 이벤트가 몰려 올 때(1 ms 사이) 느린 끌기도 「빠름」이 됨 → 최근 100 ms 창에서 셈(창이 짧으면 16 ms로 봄)
      (d.hist ||= []).push([now, e.clientY]); while (d.hist.length > 2 && now - d.hist[0][0] > 100) d.hist.shift();
      d.vy = (e.clientY - d.hist[0][1]) / Math.max(16, now - d.hist[0][0]); d.dy = Math.max(0, dy);
      if (!calm()) { card.style.transition = "none"; card.style.transform = `translateY(${d.dy}px)`; this.phone.style.backgroundColor = `rgba(20,30,40,${Math.max(0, 0.3 * (1 - d.dy / innerHeight)).toFixed(3)})`; }
    });
    const end = e => {
      if (!d || e.pointerId !== d.id) return; const was = d; d = null; if (!was.on) return;
      this.dragged = true; setTimeout(() => { this.dragged = false; }, 0);
      const close = dragCloses(was.dy, was.vy, card.getBoundingClientRect().height);
      if (close || calm()) { card.style.transition = ""; if (close) this.hud.closePhone(); else card.style.transform = ""; this.phone.style.backgroundColor = ""; return; }
      card.style.transition = "transform 200ms var(--ju-sheet, ease-out)"; card.style.transform = ""; this.phone.style.backgroundColor = "";
      setTimeout(() => { card.style.transition = ""; }, 220);
    };
    card.addEventListener("pointerup", end); card.addEventListener("pointercancel", end);
    card.addEventListener("click", e => { if (this.dragged) { e.stopPropagation(); e.preventDefault(); } }, true);   // 끌고 뗀 자리의 단추가 눌리지 않게
  }
}
