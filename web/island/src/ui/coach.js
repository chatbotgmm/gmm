// 처음 안내: 첫 세션 3단계 말풍선(둘러보기 → 갈매미 누르기 → 집 한 채 짓기 · 건축가가 없으면 먼저 소환)과, 앱·상호작용을 처음 만날 때 한 번 뜨는 짧은 안내.
// 첫 밤 안내도 같은 말풍선: 기기 시계로 처음 밤이 됐을 때 목수가 있고 풍차가 없으면 한 번(🔨 풍차 놓기 지름길 — night, 알림 줄이 아님).
// 화면을 막지 않는 말풍선(버튼만 눌림)이고 저절로 닫히지 않음(「처음이에요」·「처음 안내 끝」은 몇 초 뒤 한 줄로 접히고 건설·방 화면에선 숨음 — coachRules.js). 상태는 이 기기에만(galmaemiman-hints) — 섬 저장과는 따로.
// 매 프레임 돌지 않음: 안내가 떠 있거나 기다릴 때만 0.4초마다 살핌(글자·자리는 바뀔 때만 고침).
import { BUILDINGS } from "../data/catalog.js";
import { coachQuiet } from "./overlayGate.js";
import { pickMoment, momentFolded, nightTipFits, coachTopic, coachDodge, builderFirst } from "./coachRules.js";

const COACH_KEY = "galmaemiman-hints";
/** 앱 페이지를 처음 열 때 위에 붙는 안내(2문장 이내, 도움말·화면에 있던 말을 줄여 씀) */
const COACH_APP_HINTS = {
  kiruk: "갈매미들이 스스로 찍어 올린 사진이에요. 얼굴을 누르면 그 갈매미가 고른 프로필 사진을 봐요. 🤍를 누르면 좋아요.",
  phone: "갈매미에게 전화를 거는 곳이에요. 📞을 누르면 바로 통화하고, 👤 연락처에서 이름을 누르면 자세히 봐요.",
  msg: "갈매미와 은행장이 부탁이나 소식을 메시지로 보내요. 말풍선 단추를 누르면 바로 그곳으로 가요.",
  dex: "낚은 물고기와 바닷가에서 건진 물건이 여기에 모여요. 그 계절에만 나오는 것도 있어요.",
  wish: "🎯 위 카드 단추를 누르면 바로 가요. 📋 부탁 3개를 다 들어주면 🏵️ 도장 1개.",
  bag: "👆 물건을 누르면 🎁 건네기, 🏚️ 저장고, 🏠 집에 놓기",
};
/** 옛 앱 안내를 본 기록 → 새 앱(같은 내용이 옮겨 간 것만: 소식 → 메시지, 꾸미기 → 배낭). 불러올 때 옮겨 적어 옛 기록이 깨지지 않게 */
export const COACH_HINT_ALIAS = { news: "msg", decor: "bag" };
/** 화면에서 처음 만나는 상호작용(말풍선으로) */
const COACH_MOMENT_HINTS = {
  room: { touch: "🛋️ 가구를 눌러 고르고, 놓을 자리를 눌러요. 끌면 방이 돌아가요. 다 꾸몄으면 🚪 나가기.", mouse: "🛋️ 가구를 눌러 고르고, 놓을 자리를 눌러요. R로 가구를 돌리고, 다 꾸몄으면 Esc." },
  tug: { touch: "❗ 입질이 오면 🎣 당기기!를 눌러요. 같이 당기면 귀한 물고기가 잘 걸려요.", mouse: "❗ 입질이 오면 스페이스나 🎣 당기기! 같이 당기면 귀한 물고기가 잘 걸려요." },
  gift: { touch: "🎁 좋아하는 걸 건네면 정이 들고, 아니면 조금 줄어요. 쓰다듬어 친해지면 좋아하는 걸 ♥로 알려 줘요.", mouse: "🎁 좋아하는 걸 건네면 정이 들고, 아니면 조금 줄어요. 쓰다듬어 친해지면 좋아하는 걸 ♥로 알려 줘요." },   // 호감도 관리: 아무거나 주면 정이 깎이므로 처음 안내에서 바로 알림
  // 첫 밤(night): 창·가로등은 풍차 전기가 있어야 켜짐. 지름길을 누르면 풍차를 고른 채 건설 모드
  night: { touch: "🌙 밤이 깜깜하죠? 풍차를 지으면 창과 가로등이 켜져요", mouse: "🌙 밤이 깜깜하죠? 풍차를 지으면 창과 가로등이 켜져요", title: "첫 밤", go: { label: "🔨 풍차 놓기", build: "windmill" } },
};
const isPower = defId => !!BUILDINGS[defId]?.power;
const COACH_STEPS = 3;

export class CoachMarks {
  constructor(hud) {
    this.hud = hud; this.state = { coach: 0, seen: {} };
    try { const j = JSON.parse(localStorage.getItem(COACH_KEY) || "null"); if (j && typeof j === "object") { if (j.coach !== undefined) this.state.coach = j.coach; if (j.seen && typeof j.seen === "object") this.state.seen = j.seen; }
      for (const [o, n] of Object.entries(COACH_HINT_ALIAS)) if (this.state.seen[o] && !this.state.seen[n]) this.state.seen[n] = this.state.seen[o]; } catch { /* 저장을 못 쓰는 곳: 처음처럼 */ }
    this.step = 0; this.wait = null; this.moments = []; this.momentAt = {}; this.momentKeep = {}; this.timer = 0; this.key = null; this.hi = null; this.done = false;
    const box = this.box = document.createElement("div"); box.id = "coach"; box.hidden = true; box.setAttribute("role", "region"); box.setAttribute("aria-label", "처음 안내");
    box.innerHTML = `<div class="ctop"><span class="cstep"></span><span class="cdots" aria-hidden="true"></span><button class="cexp ghost" type="button" hidden>펼치기</button><button class="cskip ghost" type="button">건너뛰기</button></div><div class="cmain"><p class="ctext" aria-live="polite"></p><button class="cgo go" type="button" hidden></button><button class="cok go" type="button">알겠어요</button></div>`;
    document.body.append(box);
    this.stepEl = box.querySelector(".cstep"); this.dots = box.querySelector(".cdots"); this.text = box.querySelector(".ctext"); this.skipBtn = box.querySelector(".cskip"); this.okBtn = box.querySelector(".cok"); this.expBtn = box.querySelector(".cexp"); this.goBtn = box.querySelector(".cgo");
    this.expBtn.onclick = () => { if (this.shown === "done") this.doneKeep = true; else if (this.momentK) this.momentKeep[this.momentK] = 1; this.key = null; this.tick(); };   // 접힌 안내를 다시 펼침(그 안내는 더 안 접음)
    this.skipBtn.onclick = () => this.finish("skip");
    this.goBtn.onclick = () => {                                                  // 안내의 지름길(첫 밤: 🔨 풍차 놓기): 안내를 닫고 그 건물을 고른 채 건설 모드
      const k = this.momentK, go = k && COACH_MOMENT_HINTS[k]?.go; if (!go) return;
      this.moments = this.moments.filter(x => x !== k); this.key = null; this.tick();
      this.hud.closePhone?.(); this.hud.tools?.setMode("build", go.build);
    };
    this.okBtn.onclick = () => { if (this.shown === "moment" && this.momentK) { this.moments = this.moments.filter(k => k !== this.momentK); } else if (this.done) { this.done = false; this.step = 0; this.doneAt = null; this.doneKeep = false; } this.key = null; this.tick(); };
    // ① 둘러보기: 화면(캔버스)을 끌거나 휠·키로 옮기면 넘어감. 갈매미를 누르는 짧은 탭(조금 움직임)은 세지 않음
    let down = null;
    addEventListener("pointerdown", e => { down = this.step === 1 && e.target?.tagName === "CANVAS" ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; }, true);
    addEventListener("pointermove", e => { if (!down || e.pointerId !== down.id) return; if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 36) { down = null; this.advance(1); } }, true);
    addEventListener("pointerup", () => { down = null; }, true);
    addEventListener("wheel", e => { if (this.step === 1 && e.target?.tagName === "CANVAS") this.advance(1); }, { capture: true, passive: true });
    addEventListener("keydown", e => { if (this.step === 1 && /^(Key[WASDQE]|Arrow(Up|Down|Left|Right))$/.test(e.code) && e.target?.tagName !== "INPUT") this.advance(1); }, true);
    addEventListener("resize", () => { this.key = null; });
  }
  save() { try { localStorage.setItem(COACH_KEY, JSON.stringify(this.state)); } catch { /* 무시 */ } }
  /** 처음 안내 시작. fresh = 새 섬(저장 없이 시작), force = 도움말의 「처음 안내 다시 보기」. 이미 끝냈거나 건너뛰었으면 다시 안 함 */
  start({ fresh = false, force = false } = {}) {
    const c = this.state.coach;
    if (force) this.state.coach = 0;
    else if (c === "done" || c === "skip" || (!fresh && !c)) return;              // 이어 하는 섬에서는 하던 단계가 있을 때만 이어서
    this.step = Math.min(COACH_STEPS, Math.max(1, (+this.state.coach || 0) + 1)); this.done = false;
    this.wait = { since: 0, force }; this.houses = null; this.save(); this.run();
  }
  /** 앱 페이지를 처음 열 때(갈매폰 openApp이 부름): 페이지 맨 위에 한 번 안내 카드 */
  appHint(app, page) {
    const t = COACH_APP_HINTS[app]; if (!t || !page || this.state.seen[app] || page.querySelector(".fhint")) return;
    const card = document.createElement("div"); card.className = "fhint"; card.setAttribute("role", "note");
    const p = document.createElement("p"); p.textContent = t; const ok = document.createElement("button"); ok.type = "button"; ok.className = "go"; ok.textContent = "알겠어요";
    ok.onclick = () => { this.state.seen[app] = 1; this.save(); card.remove(); };
    card.append(p, ok); page.prepend(card);
  }
  /** 첫 밤 안내: main.js가 밤(world.isNight, 기기 시계)인 동안 부름(3초에 한 번만 살핌). 목수가 있고 풍차가 하나도 없으면 대기열에 넣음.
   *  본 것으로 적는 때는 실제로 화면에 뜬 때(tick) — 건설 모드·불러오는 화면에 가려 못 본 채 지나가지 않게 */
  night(w) {
    if (this.state.seen.night || this.moments.includes("night")) return;
    const now = performance.now(); if (now - (this.nightAt || 0) < 3000) return; this.nightAt = now;
    if (!nightTipFits(w, isPower)) return;
    this.moments.push("night"); this.key = null; this.run();
  }
  /** 상호작용을 처음 만났을 때(방 · 입질 · 선물): 말풍선으로 한 번 */
  moment(kind) {
    if (!COACH_MOMENT_HINTS[kind] || this.state.seen[kind] || this.moments.includes(kind)) return;
    this.state.seen[kind] = 1; this.save(); this.moments.push(kind); this.key = null; this.run();
  }
  finish(how) {
    this.state.coach = how; this.save(); this.step = 0; this.wait = null; this.done = false; this.key = null; this.tick();
  }
  advance(n) {
    if (this.step !== n) return;
    this.state.coach = n; if (n >= COACH_STEPS) { this.state.coach = "done"; this.step = 0; this.done = true; this.doneAt = null; this.doneKeep = false; } else this.step = n + 1;
    this.save(); this.key = null; this.hud.sfx?.chime?.([784, 988], 0.06, 0.1); this.tick();
  }
  run() { if (!this.timer) this.timer = setInterval(() => this.tick(), 400); this.tick(); }
  houseCount() { let n = 0; for (const b of this.hud.world?.buildings?.values?.() || []) if (BUILDINGS[b.defId]?.house) n++; return n; }
  /** 지금 가려야 하나: 불러오는 화면 · 편지 · 확인창 · 갈매폰이 떠 있으면 말풍선은 잠깐 숨김(방 안에서는 방 안내만) */
  blocked() {
    const $ = id => document.getElementById(id);
    return !$("loading")?.hidden || !$("letter")?.hidden || !$("ask")?.hidden || !this.hud.phone?.hidden;
  }
  /** 0.4초마다: 단계 넘김 살피기 + 보일 글·자리 정하기(바뀐 때만 DOM을 고침) */
  tick() {
    const h = this.hud, inRoom = document.body.classList.contains("inroom"), editMode = document.body.dataset.mode === "edit";
    if (inRoom && !document.body.classList.contains("inpeek")) this.moment("room");   // 🚪 카페·병원 들여다보기(inpeek)는 꾸미는 방이 아님 → 가구 안내 없음
    let want = null;                                                              // { kind, text, stepNo, target, fold }
    const blocked = this.blocked(), quiet = coachQuiet(h.gate, performance.now());   // quiet: 읽는 카드·판이 열려 있음(overlayGate.js) → 단계·첫 밤·끝 안내는 닫힌 뒤로(방·낚시·선물처럼 방금 만난 것의 안내는 그대로)
    if (!inRoom) this.moments = this.moments.filter(k => k !== "room");          // 방을 이미 나왔으면 방 안내는 안 보여 줌
    if (this.moments.includes("night") && (!nightTipFits(h.world, isPower) || (!this.state.seen.night && !h.world?.isNight)))   // 풍차를 놓았거나, 못 본 채 아침이 됐으면 거둠(다음 밤에 다시)
      this.moments = this.moments.filter(k => k !== "night");
    this.momentK = null;
    if (!blocked && this.moments.length) {
      const k = pickMoment(quiet ? this.moments.filter(x => x !== "night") : this.moments, { inRoom, editMode, stepping: !!this.step });   // 선물·입질·첫 밤 안내는 둘러보기에서만(건설 모드·방 안이면 기다림)
      if (k) { const m = COACH_MOMENT_HINTS[k], now = performance.now(); this.momentK = k; this.momentAt[k] ??= now;
        if (k === "night" && !this.state.seen.night) { this.state.seen.night = 1; this.save(); }   // 화면에 뜬 첫 밤 안내: 다시는 안 띄움
        want = { kind: "moment", text: m[document.documentElement.dataset.input === "touch" ? "touch" : "mouse"], title: m.title, go: m.go, fold: momentFolded(this.momentAt[k], now, !!this.momentKeep[k]) }; }
    }
    if (!want && this.step && !blocked && !inRoom) {
      // 편지·처음 알림이 지나간 뒤 시작: 알림이 비거나 8초가 지나면
      if (this.wait) { const now = performance.now(); if (!this.wait.since) this.wait.since = now;
        if (this.wait.force || (!h.toastCur && !h.toastQ?.length) || now - this.wait.since > 8000) this.wait = null; }
      if (!this.wait) {
        if (this.step === 2 && h.follow) { this.advance(2); return; }
        if (this.step === 3) { const n = this.houseCount(); if (this.houses == null || this.housesWorld !== h.world) { this.houses = n; this.housesWorld = h.world; } else if (n > this.houses) { this.advance(3); return; } }
        if (!quiet) want = this.stepView();
      }
    }
    if (!want && this.done && !blocked && !inRoom) { const now = performance.now(); this.doneAt ??= now;   // 「처음 안내 끝」도 몇 초 뒤 한 줄로 접음(화면 위를 오래 가리지 않게)
      want = { kind: "done", text: "🔨 첫 공사 시작! 🪵 나무가 오면 망치질해요. ❓ 도움말은 📱 ⚙️ 설정에", fold: momentFolded(this.doneAt, now, !!this.doneKeep) }; }
    this.show(want);
    if (!want && !this.step && !this.done && !this.moments.length && this.timer) { clearInterval(this.timer); this.timer = 0; }
  }
  stepView() {
    const h = this.hud, tools = h.tools, touch = document.documentElement.dataset.input === "touch";
    if (this.step === 1) return { kind: "step", stepNo: 1, text: touch ? "👆 화면을 한 손가락으로 끌어 마을을 둘러봐요. 두 손가락으로 벌리면 가까이 봐요." : "🖱️ 화면을 끌어 마을을 둘러봐요. 휠로 가까이 보고, WASD로도 옮겨요." };
    if (this.step === 2) return { kind: "step", stepNo: 2, text: h.world?.units?.length ? "🐦 갈매미를 눌러 봐요. 따라가며 무얼 하는지 볼 수 있어요." : "🐦 아직 갈매미가 없어요. 📱 → 📞 전화 → 🥚 새 갈매미로 불러서 눌러 봐요." };
    // 첫 갈매미는 목수라 집을 지을 건축가가 아직 없으면 소환부터(구제 규칙으로 집이 없어도 옴 · coachRules.js builderFirst). 건축가가 오면 아래 짓기 안내로
    if (builderFirst(h.world)) return { kind: "step", stepNo: 3, text: "🔨 집은 건축가가 지어요. 📱 → 📞 전화 → 🥚 새 갈매미로 한 마리 더 불러요." };
    if (tools.mode === "view") return { kind: "step", stepNo: 3, text: "🔨 이제 집을 한 채 지어 봐요. 「🔨 건설」을 눌러요.", target: "#editBtn" };
    if (tools.mode !== "build") return { kind: "step", stepNo: 3, text: "🏠 「짓기」를 골라요.", target: '#tools [data-mode="build"]' };
    if (tools.plan && !tools.following) return { kind: "step", stepNo: 3, text: "🔨 「건설」을 누르면 갈매미들이 지어요.", target: "#cfBuild" };   // 마우스로 고스트가 따라오는 동안은 먼저 땅을 눌러 정하게(정하지 않고 곧장 🔨로 가면 짓지 않고 먼저 누르라고 알림)
    return { kind: "step", stepNo: 3, text: touch ? "🏠 집을 고르고 지을 땅을 톡 눌러요." : "🏠 집을 고르고 지을 땅을 눌러요. R로 돌릴 수 있어요." };
  }
  show(want) {
    const box = this.box;
    const key = want ? `${want.kind}|${want.stepNo || ""}|${want.text}|${want.go?.label || ""}|${want.target || ""}|${want.fold ? 1 : 0}|${document.documentElement.dataset.form}|${document.body.dataset.mode}` : "";
    if (key === this.key) { if (want) this.place(); return; }                     // 자리는 매번(알림이 뜨고 사라짐 · 0.4초마다 몇 군데만 잼)
    this.key = key;
    this.shown = want?.kind || null;
    const hiEl = want?.target ? document.querySelector(want.target) : null;
    if (this.hi !== hiEl) { this.hi?.classList.remove("coach-hi"); hiEl?.classList.add("coach-hi"); this.hi = hiEl; }
    if (!want) { box.hidden = true; return; }
    this.stepEl.textContent = want.kind === "step" ? `처음 안내 ${want.stepNo}/${COACH_STEPS}` : want.fold ? coachTopic(want.kind === "done" ? "done" : this.momentK, want.text) : want.kind === "done" ? "처음 안내 끝" : want.title || "처음이에요";   // 접힌 알약은 주제로(「🎁 선물 안내」) · 펼치면 안내 제목(첫 밤)
    this.dots.textContent = want.kind === "step" ? Array.from({ length: COACH_STEPS }, (_, i) => i < want.stepNo ? "●" : "○").join("") : "";
    this.text.textContent = want.text;
    this.skipBtn.hidden = want.kind !== "step"; this.okBtn.hidden = want.kind === "step";
    this.okBtn.textContent = want.kind === "done" ? "좋아요" : "알겠어요";
    this.goBtn.hidden = !want.go; this.goBtn.textContent = want.go?.label || "";   // 지름길(첫 밤: 🔨 풍차 놓기)은 접혀도 보임
    box.classList.toggle("cfold", !!want.fold); this.expBtn.hidden = !want.fold;   // 접힘: 「🎁 선물 안내 · 펼치기 · 알겠어요」 한 줄
    box.dataset.kind = want.kind; box.hidden = false; this.place();
  }
  /** 위쪽 가운데(가로는 CSS: 건설 레일만큼 비킴): 칩·알림·미니맵·방 머리줄 밑으로(가로로 겹치는 것만 피함) */
  place() {
    const box = this.box; box.style.left = "";                                   // 기본 자리(가운데)에서 재고, 끝에 정한 자리로(같은 프레임이라 깜빡이지 않음)
    const b = box.getBoundingClientRect(); let top = 0;
    for (const sel of ["#chips", "#msg", "#callBand", "#minimap", "#homeBtn", "#room .rhead", "#tools", "#ebar", "#sub"]) {
      const e = document.querySelector(sel); if (!e || e.hidden || !e.getClientRects().length) continue;
      const q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2 || q.top > innerHeight * 0.45) continue;   // 아래쪽에 있는 것은 상관없음
      if (q.right > b.left && q.left < b.right) top = Math.max(top, q.bottom);
    }
    top = Math.max(8, Math.min(top + 8, innerHeight - b.height - 8));            // 위가 꽉 차면 화면 안에 들어오는 데까지만 내림(화면 밖으로 안 나감)
    const px = `${Math.round(top)}px`; if (box.style.top !== px) box.style.top = px;
    // 내려온 말풍선이 아래 왼쪽 카드(따라가기 카드 등)와 겹치면 그 오른쪽으로 비킴(자리가 있을 때만)
    let left = ""; const bottom = top + b.height;
    for (const sel of ["#info", "#bondBar", "#tugBtn", "#editBtn"]) {
      const e = document.querySelector(sel); if (!e || e.hidden || !e.getClientRects().length) continue;
      const q = e.getBoundingClientRect(); if (q.width < 2 || q.top >= bottom || q.bottom <= top || q.right <= b.left || q.left >= b.right) continue;
      if (q.right + 8 + b.width > innerWidth - 8) continue;
      const nl = q.right + 8, hit = ["#minimap", "#phoneBtn", "#homeBtn"].some(t => { const o = document.querySelector(t); if (!o || o.hidden || !o.getClientRects().length) return false;
        const r = o.getBoundingClientRect(); return r.left < nl + b.width && r.right > nl && r.top < bottom && r.bottom > top; });   // 🏝️ 전체 보기 단추도 덮지 않음
      if (!hit) left = `${Math.round(nl + b.width / 2)}px`;
    }
    box.style.left = left;
    // 그래도 🎣 당기기 버튼을 덮으면(작은 세로 폰, 입질은 1~2초뿐) 그 위로 올림: 눌러야 할 버튼이 가려지는 것보다 위쪽 미니맵을 잠깐 덮는 게 나음
    if (!left) { let lim = Infinity;
      for (const sel of ["#tugBtn"]) { const e = document.querySelector(sel); if (!e || e.hidden || !e.getClientRects().length) continue;
        const q = e.getBoundingClientRect(); if (q.width >= 2 && q.top < bottom && q.bottom > top && q.right > b.left && q.left < b.right) lim = Math.min(lim, q.top); }
      if (lim < Infinity) { const up = `${Math.round(Math.max(8, lim - b.height - 8))}px`; if (box.style.top !== up) box.style.top = up; } }
    // 따라가기 카드·선물 판·건물 카드를 가리면: 접힌 알약은 잠깐 숨김(비키면 다시 보임), 펼친 안내는 위쪽 칩·알림·🏝️ 전체 보기를 덮지 않는 데까지만 올림(자리가 없으면 제자리) — 가독성 개편 #31
    const avoid = ["#info", "#giftPick", "#houseCard"].map(sel => { const e = document.querySelector(sel); return e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null; });
    const block = ["#chips", "#msg", "#callBand", "#minimap", "#homeBtn"].map(sel => { const e = document.querySelector(sel); return e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null; });
    const r = box.getBoundingClientRect(), d = coachDodge(r, avoid, box.classList.contains("cfold"), 8, block);
    if (Math.round(d.top) !== Math.round(r.top)) box.style.top = `${Math.round(d.top)}px`;
    if (box.classList.contains("cout") !== d.hide) box.classList.toggle("cout", d.hide);
  }
}
