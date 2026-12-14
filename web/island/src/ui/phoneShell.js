// 갈매폰 껍데기(DOM 쪽, 얇게): 상태 막대 · 배경 화면 · 위젯 · 배지 · 머리 막대 · 홈 막대 · 앱 열기 확대 · 끌어 내려 닫기 · 설정 쪽 넘김.
// 규칙과 값은 순수 모듈(ui/phoneHome.js · ui/phoneKit.js)에서. hud.js는 몇 줄로 여기에 맡김(폰 개편 #46 P1·P3).
import { homeBadges, phoneBtnBadge, todOf, wallpaperOf, phoneClock, weatherShort, widgetOf, widgetHtml, APP_NAMES } from "./phoneHome.js";
import { zonesOf, inEdge, gestureOf, velocityOf, followOf, releaseDoes, CLOSE_MS } from "./phoneGesture.js";
import { appBarOf } from "./phoneKit.js";
import { tempChipOf, fmtNum } from "./hudParts.js";
import { BUILDINGS } from "../data/catalog.js";
import { vaultToneOf } from "../world/rate.js";

const put = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
const setData = (el, k, v) => { if (!el) return; if (v == null || v === "") { if (k in el.dataset) delete el.dataset[k]; } else if (el.dataset[k] !== String(v)) el.dataset[k] = v; };
const calm = () => { const h = document.documentElement; return h.dataset.juice === "off" || h.dataset.motion === "reduce" || (h.dataset.motion !== "full" && !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches); };   // 설정에서 「움직임 줄이기」를 끄면(full) 기기 설정보다 앞섬(bankCalm과 같음)

/** 목록이 맨 위인가: t에서 sb까지 스크롤된 칸이 하나도 없음 */
const listAtTop = (t, sb) => { for (let e = t; e && e !== sb.parentElement; e = e.parentElement) if (e.scrollTop > 0) return false; return true; };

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
    // ⚙️ 설정 갈래 줄 → 그 쪽(hud.showSetTab이 판을 고르고, 여기선 목록 ↔ 쪽만)
    this.phone.querySelector(".stabs")?.addEventListener("click", e => { const t = e.target.closest?.("[data-stab]"); if (t) this.openSub(t.dataset.stab); });
    this.initDrag();
  }
  /** 화면 하나 고름(hud.openApp 끝에서): 홈 · 앱 */
  onApp(app, from) {
    if (app !== "settings" || this.appWas !== "settings") this.closeSub();
    if (this.card.style.transform && this.phone.hidden === false) { clearTimeout(this.cT); this.card.style.transform = ""; this.card.style.transition = ""; this.phone.style.backgroundColor = ""; }   // 닫히는 중에 다시 열면 제자리
    const scr = app == null ? "home" : "app";
    setData(this.card, "screen", scr); setData(this.card, "app", app ?? "home");
    this.el.homeBar.setAttribute("aria-label", scr === "home" ? "갈매폰 닫기" : "홈 화면으로");
    this.drawBar();
    this.zoom(scr === "app" ? this.zoomFrom : null); this.zoomFrom = null;
    if (app === "log") this.bellSeen = this.bellKey();
    this.appWas = app; this.tick(true);
  }
  /** 머리 막대: ‹ 이전 이름 + 제목. 갈매미 상세는 hud가 이름을 제목에 씀(여기선 뒤로 글만) · 대화방은 ‹ 메시지 + 대화방 이름 */
  drawBar() {
    const h = this.hud, app = h.app, detail = app === "phone" && h.gullSel != null, thread = app === "msg" && h.msgThread != null, kprof = app === "kiruk" && h.krSel != null;
    const bar = appBarOf(app, { from: h.appFrom, sub: this.sub, title: thread ? h.msgTitle || null : kprof ? h.krTitle || null : null }), back = detail ? "연락처" : thread ? APP_NAMES.msg : kprof ? APP_NAMES.kiruk : bar.back;
    put(this.el.back, back ? `‹ ${back}` : "‹"); if (this.el.back.hidden !== !back) this.el.back.hidden = !back;
    this.el.back.setAttribute("aria-label", back ? `뒤로, ${back}` : "뒤로");
    if (!detail) put(this.el.title, bar.title || "갈매폰");
  }
  /** 아이콘 자리에서 화면 가득(주스 묶음 juZoom · 움직임을 줄이면 CSS가 투명도만) */
  zoom(r) {
    const s = this.sbody; s.classList.remove("pz-in", "pz-back"); clearTimeout(this.zT);
    if (!r || !r.width) { if (calm()) this.playIn("pz-in"); return; }   // 움직임 줄이기 · 효과 끄기: 시작점이 없어도 화면 바꾸기는 120 ms 투명도
    const b = s.getBoundingClientRect();
    s.style.setProperty("--zx", `${Math.round(r.left + r.width / 2 - (b.left + b.width / 2))}px`);
    s.style.setProperty("--zy", `${Math.round(r.top + r.height / 2 - (b.top + b.height / 2))}px`);
    void s.offsetWidth; s.classList.add("pz-in"); this.zT = setTimeout(() => s.classList.remove("pz-in"), 400);
  }
  // ---- ⚙️ 설정: 목록 ↔ 갈래 쪽
  openSub(t) { this.sub = t; setData(this.card, "sub", t); this.sbody.scrollTop = 0; this.drawBar(); }
  closeSub() { this.sub = null; setData(this.card, "sub", null); }
  /** ‹ 뒤로 · Esc 한 단계를 여기서 처리했으면 true(설정 쪽 → 설정 목록) */
  back() {
    if (this.hud.app === "settings" && this.sub) { this.closeSub(); this.sbody.scrollTop = 0; this.drawBar(); return true; }
    return false;
  }
  /** 닫힘(hud.closePhone): 끌어 내려 닫았으면 끈 자리 그대로 사라지게(CSS 투명도) 두었다가 뒤에 되돌림 */
  onClose() {
    this.closeSub(); const c = this.card, p = this.phone; clearTimeout(this.cT);
    if (c.style.transform || p.style.backgroundColor) this.cT = setTimeout(() => { if (p.hidden) { c.style.transform = ""; c.style.transition = ""; p.style.backgroundColor = ""; } }, CLOSE_MS + 40);
    this.sbody.style.transform = "";
  }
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
    const eco = !!w.economy, look = eco && w.vaultFace ? w.vaultFace() : null, tone = look ? vaultToneOf(look.key) : null;   // 낱말·색은 위 칸·은행 앱 잔액 카드와 같은 경고 얼굴(World.vaultFace)
    put(this.el.vault, eco ? `🏦 ${fmtNum(w.bank?.vault ?? 0)}` : `🪙 ${fmtNum(w.res?.coins ?? 0)}`); setData(this.el.vault, "tone", tone === "ok" ? null : tone);
    this.el.vault.setAttribute("aria-label", `내 금고 ${fmtNum(eco ? w.bank?.vault ?? 0 : w.res?.coins ?? 0)}${look ? `, ${look.text}` : ""}, 누르면 은행`);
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
  // ---- 몸짓(규칙은 ui/phoneGesture.js): 위쪽(손잡이 둘레 · 상태 막대 · 머리 막대 · 다 보이는 홈의 빈 곳)을 끌어 내리면 닫기 ·
  //      홈 막대를 밀어 올리면 홈 · 왼쪽 가장자리에서 오른쪽으로 밀면 뒤로. 슬라이더·SVG·나눔 단추에서 시작한 끌기는 무시
  //      움직임 줄이기 · 효과 끄기: 손가락을 따라가지 않고 놓을 때 바로(닫기·화면 바꾸기는 CSS가 120 ms 투명도)
  canBack() { return this.hud.app != null; }
  /** 뒤로 한 단계(‹ 단추 · 가장자리 밀기): hud.phoneBackStep + 돌아온 화면이 왼쪽에서 들어옴(움직임 줄이기면 투명도) */
  goBack() { this.hud.phoneBackStep(); if (!this.phone.hidden) this.playIn("pz-back"); }
  playIn(cls) { const s = this.sbody; s.classList.remove("pz-in", "pz-back"); clearTimeout(this.zT); void s.offsetWidth; s.classList.add(cls); this.zT = setTimeout(() => s.classList.remove(cls), 400); }
  initDrag() {
    const card = this.card, sb = this.sbody; let d = null;
    const atOf = e => {
      const t = e.target; if (!(t instanceof Element) || t.closest("input, select, textarea, svg, .seg, details[open] .tbl")) return null;
      const r = card.getBoundingClientRect(), left = r.left + card.clientLeft;
      // 위쪽: 상태 막대 · 머리 막대 · 목록이 맨 위일 때의 화면 안(홈은 빈 곳만, 은행 찍기 판처럼 안에 뜬 판은 빼고). 목록이 내려가 있으면 아래로 끌기는 스크롤
      const top = !!t.closest(".pstat, .head") || (!!t.closest(".sbody") && !t.closest(".k-sheet") && listAtTop(t, sb) && (this.hud.app != null || (!!t.closest("#pageHome") && !t.closest("button"))));
      return { top, edge: inEdge(e.clientX, left), homeBar: !!t.closest("#phoneHomeBar") };
    };
    const paint = (kind, f) => {
      const tgt = kind === "close" ? card : sb; tgt.style.transition = "none"; tgt.style.transform = f ? `translate(${f.x}px, ${f.y}px)` : "";
      if (kind === "close") this.phone.style.backgroundColor = f ? `rgba(20,30,40,${Math.max(0, 0.3 * (1 - f.y / innerHeight)).toFixed(3)})` : "";
    };
    const downs = new Set();   // 화면에 닿은 손가락들: 두 손가락(벌리기 · 오므리기)이면 몸짓 아님
    for (const k of ["pointerup", "pointercancel"]) addEventListener(k, e => downs.delete(e.pointerId), true);   // 뗀 곳이 폰 밖이거나 누른 단추가 다시 그려져 없어져도 잊지 않게
    card.addEventListener("pointerdown", e => {
      downs.add(e.pointerId);
      if (downs.size > 1) { if (d?.kind) paint(d.kind, null); d = null; return; }   // 둘째 손가락이 닿으면 하던 끌기도 그만(제자리)
      if (e.button > 0) return; const at = atOf(e); if (!at) return; const zones = zonesOf(at, this.canBack()); if (!zones.size) { d = null; return; }
      const now = performance.now(); d = { id: e.pointerId, x0: e.clientX, y0: e.clientY, zones, kind: null, dx: 0, dy: 0, vx: 0, vy: 0, hist: [[now, e.clientX, e.clientY]] };
    });
    card.addEventListener("pointermove", e => {
      if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x0, dy = e.clientY - d.y0, now = performance.now();
      d.hist.push([now, e.clientX, e.clientY]); while (d.hist.length > 2 && now - d.hist[0][0] > 100) d.hist.shift();
      if (!d.kind) { const k = gestureOf(d.zones, dx, dy); if (k === "wait") return; if (!k) { d = null; return; } d.kind = k; try { card.setPointerCapture(e.pointerId); } catch { /* 이미 뗌 */ } }
      d.dx = dx; d.dy = dy; Object.assign(d, velocityOf(d.hist, now));
      const f = followOf(d.kind, dx, dy, calm()); if (f) paint(d.kind, f);
    });
    const end = e => {
      downs.delete(e.pointerId);
      if (!d || e.pointerId !== d.id) return; const was = d; d = null; if (!was.kind) return;
      this.dragged = true; setTimeout(() => { this.dragged = false; }, 0);
      Object.assign(was, velocityOf(was.hist, performance.now()));   // 놓는 순간의 속도: 빠르게 끌다 멈추고 놓으면 「빠름」이 아님(실제 폰처럼)
      const r = card.getBoundingClientRect(), does = e.type === "pointerup" && releaseDoes(was.kind, was, { w: card.clientWidth || r.width, h: r.height });
      const tgt = was.kind === "close" ? card : sb, moved = !!tgt.style.transform;
      if (was.kind === "close" && does) { tgt.style.transition = ""; this.hud.closePhone(); return; }   // 닫힘: 끈 자리에서 투명도로 사라짐(onClose가 나중에 자리를 되돌림)
      if (moved && !calm()) { tgt.style.transition = "transform 200ms var(--ju-sheet, ease-out)"; tgt.style.transform = ""; if (was.kind === "close") this.phone.style.backgroundColor = ""; setTimeout(() => { tgt.style.transition = ""; }, 220); }
      else paint(was.kind, null);
      if (!does) return;
      if (was.kind === "back") { sb.style.transition = ""; sb.style.transform = ""; this.goBack(); }
      else if (was.kind === "home" && this.hud.app != null) this.hud.openApp(null);
    };
    card.addEventListener("pointerup", end); card.addEventListener("pointercancel", end);
    // 터치: 화면 안은 touch-action pan-y라 맨 위에서 아래로 끌면 브라우저가 스크롤로 가져가 pointercancel → 그 끌기만 touchmove를 막아 몸짓으로 둠(목록이 내려가 있거나 위로 끌면 그대로 스크롤)
    sb.addEventListener("touchmove", e => {
      if (!d || !d.zones.has("close") || !e.cancelable || e.touches.length !== 1) return; const tc = e.touches[0], dx = tc.clientX - d.x0, dy = tc.clientY - d.y0;
      if (d.kind === "close" || (d.kind == null && dy > 0 && dy >= Math.abs(dx))) e.preventDefault();
    }, { passive: false });
    card.addEventListener("click", e => { if (this.dragged) { e.stopPropagation(); e.preventDefault(); } }, true);   // 끌고 뗀 자리의 단추가 눌리지 않게(홈 막대 밀기 뒤의 누르기 포함)
  }
}
