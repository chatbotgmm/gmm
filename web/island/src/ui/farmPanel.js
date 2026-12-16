// 🌱 밭 가꾸기 화면(world/farmHand.js): 섬 3D 위 밭 칸마다 큰 그림 단추 + 화면 아래 작은 띠 + 작물 고르기 줄.
//  · 판을 따로 띄우지 않고 섬 위 칸 그대로가 놀이판(설계 판단은 farmHand.js 머리 글). 칸 단추: 🌱 심기 · 💧 물주기 · 🐛 벌레 쫓기 · 🧅🥕🥬 거두기 · 🌿 자라는 중(둥근 줄, 누를 수 없음).
//  · 심기: 지금 고를 수 있는 작물이 하나뿐이면 바로 심고, 둘 이상이면 고르기 줄(작물마다 거둘 양 🧺 n개와 짧은 말).
//  · 단추 크기는 화면에 비친 칸 사이 거리로 정함(겹치지 않게 0.78배, 34~84px). 자리는 left·top(연출의 rotate·scale이 단추 가운데를 축으로 돌게). 카메라는 main.js가 밭이 화면에 들게 맞춤(폰 세로·가로·PC).
//  · 값은 바꾸지 않음: 손은 world.farmAct로만 넘기고, 화면은 world.farmHand · plots를 읽기만 함. 글에 가운뎃점·괄호 없음(순수 글은 farmHand.js, 시험이 확인).
//  · Esc: 작물 고르기 줄이 떠 있으면 그것만 닫고, 아니면 가꾸기 끝(onExit). 갈매폰·이야기·확인창이 떠 있으면 그쪽이 먼저(keys.js).
import { CROPS, CROP_IDS, openCrops, cropOf, cropOk, cropsFor, cropRestSay, plotHint, hintIcon, growFrac, handSay, toSay, giftIn, farmBookFor, ripeIn, waitSay, FARM_TITLE, FARM_HOW, FARM_BUG_SAY, FARM_GIFT_DAY } from "../world/farmHand.js";

const FP_CSS = `
#farmLayer { position: fixed; inset: 0; pointer-events: none; z-index: calc(var(--z-hud, 10) - 1); overflow: hidden; }
#farmLayer[hidden], #farmBar[hidden], #farmPick[hidden] { display: none !important; }
body.farming #coach { display: none !important; }   /* 처음 안내는 가꾸기가 끝난 뒤로(위쪽 줄 칸을 덮지 않게) */
#farmLayer .fp-mk { position: absolute; left: 0; top: 0; width: 60px; height: 60px; margin: 0; padding: 0; border: 3px solid #fff; border-radius: 50%; pointer-events: auto; touch-action: manipulation;
  display: flex; align-items: center; justify-content: center; font-size: 30px; line-height: 1; background: #fffaf2; box-shadow: 0 3px 10px rgba(0,0,0,.28); color: inherit; }
#farmLayer .fp-mk > b { font-weight: 400; pointer-events: none; }
#farmLayer .fp-mk[data-h="plant"] { background: #e6f6d5; }
#farmLayer .fp-mk[data-h="water"] { background: #d7ecff; animation: fpBob 1.1s ease-in-out infinite; }
#farmLayer .fp-mk[data-h="harvest"] { background: #ffe9b8; animation: fpBob .9s ease-in-out infinite; }
#farmLayer .fp-mk[data-h="bug"] { background: #ffd9d2; animation: fpWig .5s ease-in-out infinite; }
#farmLayer .fp-mk[data-h="grow"] { pointer-events: none; background: conic-gradient(#7cc45a var(--g, 0%), rgba(255,255,255,.75) 0); border-color: rgba(255,255,255,.85); opacity: .82; }
#farmLayer .fp-mk[data-h="grow"] > b { display: flex; align-items: center; justify-content: center; width: 74%; height: 74%; border-radius: 50%; background: #fffaf2; font-size: .8em; }
#farmLayer .fp-mk.sel { outline: 4px solid #f0a64a; }
#farmLayer .fp-mk.pop { animation: fpPop .35s ease-out; }
#farmLayer .fp-fx { position: absolute; left: 0; top: 0; pointer-events: none; font-size: 28px; font-weight: 800; white-space: nowrap; color: #3a2e24; text-shadow: 0 1px 0 #fff, 0 0 6px #fff; animation: fpUp 1s ease-out forwards; }
#farmLayer .fp-fx.big { font-size: 40px; animation: fpPull 1.1s cubic-bezier(.2,.8,.3,1) forwards; }
@keyframes fpBob { 0%, 100% { translate: 0 0; } 50% { translate: 0 -5px; } }
@keyframes fpWig { 0%, 100% { rotate: -8deg; } 50% { rotate: 8deg; } }
@keyframes fpPop { 0% { scale: 1; } 40% { scale: 1.3; } 100% { scale: 1; } }
@keyframes fpUp { 0% { opacity: 0; translate: -50% -30%; } 15% { opacity: 1; } 100% { opacity: 0; translate: -50% -160%; } }
@keyframes fpPull { 0% { opacity: 1; translate: -50% 0; scale: .6; } 35% { scale: 1.35; translate: -50% -90%; } 100% { opacity: 0; translate: -50% -220%; scale: 1; } }
#farmPick { position: fixed; left: 0; top: 0; z-index: calc(var(--z-toast, 60) + 1); display: flex; gap: 8px; padding: 8px; border-radius: 16px; background: #fffaf2; color: #3a2e24; box-shadow: 0 4px 16px rgba(0,0,0,.3); touch-action: manipulation; }
#farmPick button { min-width: 84px; min-height: 76px; padding: 6px 8px; border: 0; border-radius: 12px; background: #f3e9da; color: inherit; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 14px; font-weight: 700; }
#farmPick button b { font-size: 32px; line-height: 1; font-weight: 400; }
#farmPick button small { font-size: 12px; font-weight: 600; color: #6b5a4a; white-space: nowrap; }
#farmPick button i { font-style: normal; font-size: 12px; font-weight: 700; color: #4f7a34; white-space: nowrap; }
#farmPick button:disabled { opacity: .45; }
#farmBar { position: fixed; left: calc(var(--safe-l, 0px) + 8px); right: calc(var(--safe-r, 0px) + 8px); bottom: var(--info-b, calc(var(--safe-b, 0px) + 80px)); margin: 0 auto; max-width: 460px; z-index: var(--z-context, 20);
  display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 16px; background: color-mix(in srgb, #fffaf2 96%, transparent); color: #3a2e24; box-shadow: 0 2px 8px rgba(0,0,0,.2); }
#farmBar .fb-t { flex: none; font-weight: 800; font-size: 17px; white-space: nowrap; }
#farmBar .fb-mid { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
#farmBar .fb-say { font-size: 14px; font-weight: 700; word-break: keep-all; }
#farmBar .fb-chips { display: flex; flex-wrap: wrap; gap: 0 10px; font-size: 13px; color: #6b5a4a; white-space: nowrap; }
#farmBar button { flex: none; min-height: 44px; min-width: 44px; padding: 0 12px; border: 0; border-radius: 12px; font-weight: 700; font-size: 15px; background: #f3e9da; color: inherit; }
@media (orientation: landscape) and (max-height: 500px) {
  #farmBar { left: auto; margin: 0; width: min(340px, 44vw); bottom: calc(var(--safe-b, 0px) + 8px); }
}
`;

/** 띠의 칩 글: 오늘 거둔 수 · 다음 선물까지(상한을 채우면 다 받음) · 기다리는 글(wait, 있으면 맨 앞). 가운뎃점·괄호 없음 */
export function farmChips(book, wait = "") {
  const left = giftIn(book), n = book?.n || 0;
  return [...(wait ? [wait] : []), `🧺 오늘 ${n}번 거둠`, (book?.gifts || 0) >= FARM_GIFT_DAY ? "🎁 오늘 선물 다 받았어요" : `🎁 ${left}번 더 거두면 선물`];
}
/** 가장 먼저 다 자랄 칸의 기다리는 글(자라는 칸이 없으면 ""): plots 가꾸는 밭 칸, grow 계절·비 빠르기 */
export function farmWait(plots, grow = 1, season = null) {
  let best = null, bs = Infinity; for (const p of plots || []) { const s = p.stage === "growing" ? ripeIn(p, grow) : Infinity; if (s < bs) { bs = s; best = p; } }
  return best ? waitSay(CROPS[cropOf(best, season)].icon, bs) : "";
}
/** 작물 단추 하나의 글: 이름 + 짧은 말(쉬는 계절이면 쉬어요) + 거둘 양(plan 있으면 🧺 n개) */
export const cropBtnText = (id, season, plan = null) => ({ icon: CROPS[id].icon, name: CROPS[id].name, say: cropOk(id, season) ? CROPS[id].say : cropRestSay(season), n: plan?.n ?? null });
/** 단추 크기(px): 화면에 비친 칸 사이 가장 짧은 거리의 0.78배, 34~84 */
export const markSize = gap => Math.max(34, Math.min(84, Math.round((Number.isFinite(gap) ? gap : 84) * 0.78)));

export class FarmPanel {
  constructor({ sfx } = {}) {
    this.sfx = sfx; this.bId = null; this.marks = []; this.pickI = -1; this.sayT = 0; this.chipKey = "";
    if (!document.getElementById("farmCss")) { const st = document.createElement("style"); st.id = "farmCss"; st.textContent = FP_CSS; document.head.append(st); }
    this.layer = document.createElement("div"); this.layer.id = "farmLayer"; this.layer.hidden = true;
    this.bar = document.createElement("div"); this.bar.id = "farmBar"; this.bar.hidden = true; this.bar.setAttribute("role", "region"); this.bar.setAttribute("aria-label", "밭 가꾸기");
    this.bar.innerHTML = `<span class="fb-t">${FARM_TITLE}</span><div class="fb-mid"><span class="fb-say" aria-live="polite">${FARM_HOW}</span><span class="fb-chips"></span></div><button type="button" class="fb-x" data-kbd="Esc">그만하기</button>`;
    this.pick = document.createElement("div"); this.pick.id = "farmPick"; this.pick.hidden = true; this.pick.setAttribute("role", "group"); this.pick.setAttribute("aria-label", "무엇을 심을까요");
    document.body.append(this.layer, this.pick, this.bar);
    this.bar.querySelector(".fb-x").addEventListener("click", () => this.onExit?.());
    this.layer.addEventListener("click", e => { const m = e.target.closest?.(".fp-mk"); if (m) this.tapMark(+m.dataset.i); });
    this.onBug = null;   // main.js: 벌레가 붙으면 한마디(world "farmBug")
    this.pick.addEventListener("click", e => { const c = e.target.closest?.("button[data-crop]"); if (c && !c.disabled) this.plant(c.dataset.crop); });
    // 메뉴·카메라로 새지 않게(누름을 단추가 받음)
    for (const el of [this.pick, this.bar]) el.addEventListener("pointerdown", e => e.stopPropagation());
    this.layer.addEventListener("pointerdown", e => { if (e.target.closest?.(".fp-mk")) e.stopPropagation(); });
    addEventListener("keydown", e => {
      if (!this.isOpen || e.code !== "Escape" || ["phone", "talk", "ask", "letter", "cloudAsk"].some(id => { const el = document.getElementById(id); return el && !el.hidden; })) return;
      e.preventDefault(); e.stopImmediatePropagation(); if (!this.pick.hidden) this.closePick(); else this.onExit?.();
    }, true);
  }
  get isOpen() { return this.bId != null; }
  /** 가꾸기 화면 열기: 그 밭 칸마다 단추 */
  open(world, b) {
    this.w = world; this.bId = b.id; this.plots = world.fieldPlots(b); this.closePick(); this.chipKey = "";
    this.layer.replaceChildren(); this.marks = this.plots.map((p, i) => { const m = document.createElement("button"); m.type = "button"; m.className = "fp-mk"; m.dataset.i = i; m.innerHTML = "<b></b>"; this.layer.append(m); return { el: m, p, h: "", ic: "" }; });
    this.layer.hidden = false; this.bar.hidden = false; document.body.classList.add("farming"); this.say(FARM_HOW, 0);
  }
  close() {
    this.bId = null; this.closePick(); this.layer.hidden = true; this.bar.hidden = true; this.layer.replaceChildren(); this.marks = []; document.body.classList.remove("farming");
  }
  closePick() { this.pick.hidden = true; this.pickI = -1; for (const m of this.marks) m.el.classList.remove("sel"); }
  say(t, secs = 2.4) { const s = this.bar.querySelector(".fb-say"); if (s.textContent !== t) s.textContent = t; this.sayT = secs; }
  /** 칸 단추 누름: 심기는 작물 고르기 줄, 물·거두기는 바로 */
  tapMark(i) {
    const mk = this.marks[i], w = this.w; if (!mk || !w?.farmHand) return;
    const h = plotHint(mk.p);
    if (h === "plant") {
      if (this.pickI === i) { this.closePick(); return; }
      const ok = cropsFor(w.season, w.skyp?.seeds); if (ok.length === 1) { this.closePick(); this.act(i, "plant", ok[0]); return; }   // 고를 것이 하나면 바로 심음(두 번 누르지 않게)
      this.openPick(i); return;
    }
    this.closePick();
    if (h === "water" || h === "harvest" || h === "bug") this.act(i, h);
  }
  openPick(i) {
    const season = this.w.season, b = this.w.buildings.get(this.bId); this.pickI = i;
    this.pick.innerHTML = openCrops(this.w.skyp?.seeds).map(id => { const ok = cropOk(id, season), t = cropBtnText(id, season, ok && b ? this.w.farmCropPlan(b, id) : null);
      return `<button type="button" data-crop="${id}"${ok ? "" : " disabled"}><b>${t.icon}</b>${t.name}${t.n ? `<i>🧺 ${t.n}개</i>` : ""}<small>${t.say}</small></button>`; }).join("");
    this.pick.hidden = false; for (const m of this.marks) m.el.classList.toggle("sel", m === this.marks[i]); this.placePick();
    this.sfx?.play?.("click");
  }
  /** 고르기 줄을 고른 칸 단추 위에(위가 좁으면 아래) — 화면 밖으로 안 나가게 */
  placePick() {
    const mk = this.marks[this.pickI]; if (!mk || this.pick.hidden) return;
    const W = innerWidth, H = innerHeight, pw = this.pick.offsetWidth || 200, ph = this.pick.offsetHeight || 90, s = mk.size || 60;
    let x = mk.x - pw / 2, y = mk.y - s / 2 - ph - 10; if (y < 8) y = mk.y + s / 2 + 10;
    x = Math.max(8, Math.min(W - pw - 8, x)); y = Math.max(8, Math.min(H - ph - 8, y));
    this.pick.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  plant(crop) { const i = this.pickI; this.closePick(); if (i >= 0) this.act(i, "plant", crop); }
  /** 손 하나 → world.farmAct, 그리고 연출(튀는 그림 · 소리 · 한마디) */
  act(i, act, crop = null) {
    const mk = this.marks[i], r = this.w.farmAct(mk.p, act, crop);
    if (!r.ok) { this.say(`🙂 ${r.why}`); this.sfx?.play?.("no"); return r; }
    mk.el.classList.remove("pop"); void mk.el.offsetWidth; mk.el.classList.add("pop");
    if (act === "plant") { this.fx(mk, CROPS[crop].icon); this.sfx?.play?.("thud", { vol: 0.6 }); }
    else if (act === "water") { this.fx(mk, "💦"); this.sfx?.splash?.(null, 0.8); }
    else if (act === "bug") { this.fx(mk, "🐛💨"); this.sfx?.play?.("pop", { vol: 0.5 }); }
    else { this.fx(mk, `${CROPS[r.crop].icon} ${r.n}`, true); this.sfx?.play?.("pop"); this.sfx?.chime?.([659, 880], 0.06, 0.08); }
    this.say(handSay(act, { ...r, to: act === "harvest" ? toSay(r.to, r.farmer) : null }));
    return r;
  }
  fx(mk, text, big = false) {
    const el = document.createElement("div"); el.className = big ? "fp-fx big" : "fp-fx"; el.textContent = text;
    el.style.left = `${Math.round(mk.x)}px`; el.style.top = `${Math.round(mk.y - (mk.size || 60) / 2)}px`; this.layer.append(el); setTimeout(() => el.remove(), 1200);
  }
  /** 매 프레임: proj(gx, gz) → { x, y, ok } 화면 자리. 단추 자리·크기·그림 · 띠 칩 */
  update(world, dt, proj) {
    if (!this.isOpen) return;
    if (!world.farmHand || world.farmHand.bId !== this.bId) { this.onExit?.(); return; }
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.say(FARM_HOW, 0);
    const pts = this.marks.map(m => proj(m.p.x + 0.5, m.p.z + 0.5));
    let gap = Infinity; for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) if (pts[a].ok && pts[b].ok) gap = Math.min(gap, Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y));
    const size = markSize(gap);
    this.marks.forEach((m, i) => {
      const q = pts[i]; m.x = q.x; m.y = q.y; m.size = size;
      const h = plotHint(m.p), ic = hintIcon(m.p, world.season), el = m.el;
      if (m.h !== h) { if (h === "bug" && m.h) this.say(FARM_BUG_SAY); m.h = h; el.dataset.h = h; el.setAttribute("aria-label", { plant: "심기", water: "물주기", harvest: "거두기", bug: "벌레 쫓기", grow: "자라는 중" }[h] || ""); el.tabIndex = h === "grow" ? -1 : 0; if (h !== "plant" && this.pickI === i) this.closePick(); }
      if (m.ic !== ic) { m.ic = ic; el.firstChild.textContent = ic; }
      if (h === "grow") el.style.setProperty("--g", `${Math.round(growFrac(m.p) * 100)}%`);
      el.hidden = !q.ok;
      const s = h === "grow" ? Math.round(size * 0.6) : size; m.size = s;   // 🌿 자라는 칸은 작게(작물 모델이 보이게) — 누를 칸만 크게
      el.style.width = el.style.height = `${s}px`; el.style.fontSize = `${Math.round(s * 0.52)}px`;
      el.style.left = `${Math.round(q.x - s / 2)}px`; el.style.top = `${Math.round(q.y - s / 2)}px`;   // 자리는 left·top으로(transform을 쓰면 흔들기·톡 연출의 rotate·scale이 자리까지 돌리고 키워 단추가 튐)
    });
    this.placePick();
    const book = farmBookFor(world.farmBook, world.petKey()), chips = farmChips(book, farmWait(this.plots, world.fx?.grow ?? 1, world.season)), key = chips.join("|");
    if (key !== this.chipKey) { this.chipKey = key; this.bar.querySelector(".fb-chips").innerHTML = chips.map(c => `<span>${c}</span>`).join(""); }
  }
}
