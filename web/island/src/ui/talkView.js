// 💬 이야기 화면(개편 R11, 설계 3-10 · 시안 m15_vn): 섬(또는 방·들여다보기)은 그대로 그리고 카메라만 갈매미 앞으로, 둘레는 흐리게,
//  아래에 대사 상자(이름표 + 한 글자씩 나오는 말 + 고르기 2~4개). 글과 규칙은 world/talk.js, 정·취향·소문은 World.talkReply·talkClue·talkRumor.
//  · 카메라는 부르는 쪽(main.js)이 맡김: cam.start(u) · cam.end() — 끝나면 원래 시점으로 돌아감
//  · 📞 전화로 걸면 같은 대화를 통화로(통화 중 띠). 갈매미가 건물 안이면 카메라 대신 얼굴 판(framing), 자고 있으면 안 받음
//  · 읽는 판(overlayGate)을 붙잡아 그동안 마을 소식·전화 띠가 기다림
//  · 글자: 대사 16px 이상(폰), 그 밖 13px 이상 · 누르는 곳 44px 이상 · 가운뎃점·괄호 없음
import * as TK from "../world/talk.js";
import { BOND_STAGES, bondHearts, bondStage } from "../world/bond.js";
import { josa } from "../util.js";
import { kwSegs, kwCut, kwFill, kwDict } from "./talkKeys.js";

const TALK_CSS = `
#talk { position: fixed; inset: 0; z-index: 35; display: flex; flex-direction: column; justify-content: flex-end; pointer-events: auto; touch-action: manipulation; }
#talk[hidden], #talk [hidden] { display: none !important; }
body.talking #info, body.talking .pkHint, body.talking #houseCard, body.talking #room, body.talking #peek, body.talking .peekTags, body.talking .roomBubbles, body.talking #gateBadge, body.talking #homeBtn, body.talking #sparkEdge, body.talking #editBtn, body.talking #phoneBtn, body.talking .camPill, body.talking #gridChip, body.talking #minimap { visibility: hidden; }   /* 이야기하는 동안 따라가기 카드·건물 카드·방 꾸미기 판·들여다보기 머리·이름표·기다리는 소식 표시는 숨김(대사 상자·정 알약과 겹치지 않게) */
body.talking #goalLine { display: none !important; }   /* 위 카드를 마을 칩 두 줄로 줄여 그 밑에 정 알약(시안 m15) */
#talk .tk-dim { position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(255,246,230,0) 62%, rgba(255,246,230,.22) 100%); transition: opacity .3s; }   /* 가장자리를 어둡게 덮지 않음(사용자: 공포게임 같다). 아래 대화창 뒤만 살짝 밝게 */
#talk.call .tk-dim { background: linear-gradient(to bottom, rgba(232,244,255,0) 55%, rgba(232,244,255,.28) 100%); }
#talk.frame .tk-dim { background: rgba(255,246,230,.55); }
#talk .tk-top { position: absolute; left: var(--safe-l); right: var(--safe-r); top: var(--tk-top, var(--safe-t)); display: flex; align-items: center; gap: var(--s-2); }
#talk .tk-bond { display: inline-flex; align-items: center; gap: calc(4*var(--u)); min-height: 44px; padding: 0 calc(14*var(--u)); border-radius: var(--r-pill); background: rgba(255,250,242,.94); box-shadow: var(--e-1); font-size: max(13px, var(--fs-body)); font-weight: 700; color: #8a3b2a; }
#talk .tk-callb { display: inline-flex; align-items: center; gap: calc(6*var(--u)); min-height: 44px; padding: 0 calc(14*var(--u)); border-radius: var(--r-pill); background: #2e7d4f; color: #fff; font-size: max(13px, var(--fs-body)); font-weight: 700; box-shadow: var(--e-1); }
#talk .tk-x { margin-left: auto; min-height: 44px; min-width: 44px; padding: 0 calc(16*var(--u)); border-radius: var(--r-pill); border: 0; background: rgba(255,250,242,.96); color: #a8520f; font-weight: 800; font-size: max(13px, var(--fs-body)); box-shadow: var(--e-1); }
#talk .tk-face { position: absolute; left: 50%; top: 30%; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: var(--s-2); color: #fff; text-align: center; pointer-events: none; }
#talk .tk-face .ic { display: grid; place-items: center; width: calc(132*var(--u)); height: calc(132*var(--u)); border-radius: 50%; background: radial-gradient(circle at 50% 40%, #fffaf2, #f4ead9); box-shadow: 0 0 0 calc(6*var(--u)) rgba(255,255,255,.35), var(--e-3); font-size: calc(64*var(--u)); line-height: 1; }
#talk .tk-face b { font-size: max(16px, var(--fs-h)); text-shadow: 0 1px 3px rgba(0,0,0,.5); }
#talk .tk-face span { font-size: max(13px, var(--fs-body)); text-shadow: 0 1px 3px rgba(0,0,0,.5); }
#talk .tk-wrap { position: relative; width: min(100% - 2*var(--s-3), calc(720*var(--u))); margin: 0 auto calc(var(--safe-b) + var(--s-2)); display: flex; flex-direction: column; gap: var(--s-2); }
#talk .tk-box { position: relative; padding: calc(30*var(--u)) calc(20*var(--u)) calc(14*var(--u)); border-radius: calc(22*var(--u)); background: #fffaf2; box-shadow: var(--e-3); cursor: pointer; }
#talk .tk-name { position: absolute; left: calc(18*var(--u)); top: 0; transform: translateY(-50%); display: inline-flex; align-items: center; gap: calc(6*var(--u)); padding: calc(6*var(--u)) calc(16*var(--u)); border-radius: calc(14*var(--u)); background: #a8520f; color: #fff; font-weight: 800; font-size: max(16px, var(--fs-title)); white-space: nowrap; max-width: calc(100% - 36*var(--u)); overflow: hidden; text-overflow: ellipsis; }
#talk .tk-name small { font-weight: 700; font-size: max(13px, var(--fs-sm)); opacity: .92; }
#talk .tk-text { min-height: 3em; margin: 0; font-size: max(16px, calc(18*var(--u))); line-height: 1.6; color: #2f3a44; word-break: keep-all; overflow-wrap: anywhere; }
#talk .tk-text.nar { color: #5c6772; font-size: max(16px, calc(16*var(--u))); }
#talk .tk-text .kw { font-weight: 800; color: var(--c-kw, #8f450c); }   /* 핵심 낱말: 굵게 + 강조색(크림 바탕 대비 4.5:1 넘게) */
#talk .tk-next { display: block; text-align: right; font-size: max(13px, var(--fs-sm)); color: #5c6772; margin-top: calc(2*var(--u)); }
#talk .tk-ch { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-2); }
#talk .tk-ch button { min-height: max(48px, calc(52*var(--u))); padding: calc(8*var(--u)) calc(12*var(--u)); border-radius: calc(18*var(--u)); border: 0; background: #fffaf2; color: #2f3a44; font-weight: 800; font-size: max(16px, var(--fs-title)); box-shadow: var(--e-2); white-space: normal; word-break: keep-all; line-height: 1.3; }
#talk .tk-ch button.pri { background: #a8520f; color: #fff; }
#talk .tk-ch button:focus-visible, #talk .tk-x:focus-visible, #talk .tk-box:focus-visible { outline: 3px solid var(--c-focus, #1b5fd1); outline-offset: 2px; }
@media (min-width: 900px) and (min-height: 560px) { #talk .tk-ch { grid-template-columns: repeat(4, 1fr); } }
@media (prefers-reduced-motion: reduce) { #talk .tk-dim { transition: none; } }
`;
const tkEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** 🎁·👂 뒤 하던 얘기로: 처음엔 여는 말을 한 번 더, 두 번째부터는 돌아오는 말만(같은 말 되풀이 안 함) */
const tkBack = k => { const L = k.backed ? [TK.backLine(k.c, k.topic, k.backed)] : TK.backLines(k.c, k.topic); k.backed = (k.backed | 0) + 1; return L; };

export class TalkView {
  /** opts: { getWorld, gate, sfx, onStatus, onOpen, onClose } */
  constructor(opts) {
    Object.assign(this, opts); this.cur = null;
    if (!document.getElementById("talkCss")) { const st = tkEl("style"); st.id = "talkCss"; st.textContent = TALK_CSS; document.head.appendChild(st); }
    const L = this.el = tkEl("div"); L.id = "talk"; L.hidden = true; L.setAttribute("role", "dialog"); L.setAttribute("aria-modal", "true"); L.setAttribute("aria-label", "갈매미와 이야기");
    this.dim = tkEl("div", "tk-dim");
    const top = tkEl("div", "tk-top"); this.bondEl = tkEl("span", "tk-bond"); this.callEl = tkEl("span", "tk-callb"); this.x = tkEl("button", "tk-x", "✕ 닫기"); this.x.type = "button"; this.x.setAttribute("aria-label", "이야기 끝내기");
    top.append(this.bondEl, this.callEl, this.x);
    this.face = tkEl("div", "tk-face"); this.faceIc = tkEl("span", "ic"); this.faceIc.setAttribute("aria-hidden", "true"); this.faceName = tkEl("b"); this.faceSub = tkEl("span"); this.face.append(this.faceIc, this.faceName, this.faceSub);
    const wrap = tkEl("div", "tk-wrap"); this.box = tkEl("div", "tk-box"); this.box.tabIndex = 0; this.box.setAttribute("role", "button"); this.box.setAttribute("aria-label", "다음 말");
    this.nameEl = tkEl("div", "tk-name"); this.text = tkEl("p", "tk-text"); this.text.setAttribute("aria-live", "polite"); this.next = tkEl("span", "tk-next", "▼ 눌러서 다음");
    this.box.append(this.nameEl, this.text, this.next); this.ch = tkEl("div", "tk-ch"); this.ch.setAttribute("role", "group"); this.ch.setAttribute("aria-label", "대답 고르기");
    wrap.append(this.box, this.ch); L.append(this.dim, top, this.face, wrap); document.body.appendChild(L);
    this.x.onclick = () => this.close();
    this.box.onclick = () => this.advance(); this.dim.onclick = () => this.advance();
    this.ch.onclick = e => { const b = e.target.closest?.("button[data-ch]"); if (b) this.choose(b.dataset.ch); };
    addEventListener("keydown", e => { if (!this.cur) return;   // Esc·기기 뒤로는 keys.js가 「열린 창」 #talk로 받아 close()(같은 창에서 먼저 닫으면 Esc가 따라가기 그만·메뉴로 새므로 여기선 안 받음)
      if ((e.key === "Enter" || e.key === " ") && e.target === this.box) { e.preventDefault(); this.advance(); return; }   // 대사 상자에 초점: 다음 말(keys.js가 창 뒤로 키를 막기 전에 여기서)
      const n = +e.key; if (n >= 1 && n <= 4 && this.ch.children[n - 1] && !this.ch.hidden) { e.preventDefault(); this.ch.children[n - 1].click(); } }, true);
  }
  get isOpen() { return !!this.cur; }
  /** 이야기 시작. mode: "face"(마주 보기) | "call"(📞 내가 건 전화) | "room"·"peek"(집 방·들여다보기 안). cam = { start(u), end() } 또는 null(얼굴 판), where = 얼굴 판 아래 글 */
  open(u, { mode = "face", cam = null, where = "" } = {}) {
    const w = this.getWorld(); if (!u || !w?.units?.includes(u)) return false;
    if (this.cur) this.close(true);
    const day = w.petKey?.() ?? "", n = w.talkBegin?.(u) ?? 0, c = TK.talkCtx(w, u, { mode, day });
    const topic = TK.planTalk(w, u, c, n);                                        // 이번 이야기의 이야깃거리와 대본 하나(최근 대본은 피함): 여는 말 · 대꾸 둘 · 답하는 말 · 마무리가 모두 같은 얘기
    this.cur = { u, c, n, mode, cam, topic, picked: new Set(), q: TK.openLines(c, n, topic), t0: performance.now(), log: [] };
    const L = this.el; L.classList.toggle("call", mode === "call"); L.classList.toggle("frame", !cam); L.hidden = false; document.body.classList.add("talking");
    { const nav = document.getElementById("topNav") || document.getElementById("chips"), r = nav && !nav.closest("[hidden]") && getComputedStyle(nav).display !== "none" ? nav.getBoundingClientRect() : null;   // 위 마을 칩 바로 밑에 정 알약과 닫기(칩과 겹치지 않게, 시안 m15 — R11 검토)
      if (r && r.height > 0 && r.bottom < innerHeight * 0.4) L.style.setProperty("--tk-top", `${Math.round(r.bottom + 8)}px`); else L.style.removeProperty("--tk-top"); }
    this.face.hidden = !!cam; this.faceIc.textContent = c.asleep ? "💤" : c.jobIcon; this.faceName.textContent = u.name; this.faceSub.textContent = where;
    this.callEl.hidden = mode !== "call"; this.drawTop();
    this.nameEl.replaceChildren(document.createTextNode(`${u.name} `), tkEl("small", "", `${c.jobIcon} ${c.job || ""}`.trim()));
    this.gate?.hold("talk"); this.onOpen?.(this.cur);
    if (cam && !c.asleep) cam.start(u); else if (cam && c.asleep) cam.start(u, { asleep: true });
    this.sfx?.chime?.(mode === "call" ? [784, 988] : [660, 880], 0.09, 0.05);
    this.ch.hidden = true; this.nextLine();
    clearInterval(this.tickT); this.tickT = setInterval(() => this.drawTop(), 500);
    setTimeout(() => { if (this.cur) this.box.focus({ preventScroll: true }); }, 30);
    return true;
  }
  drawTop() {
    const k = this.cur; if (!k) return; const s = bondStage(k.u.bond);
    const t = `${bondHearts(k.u.bond)} ${BOND_STAGES[s].name}`; if (this.bondEl.textContent !== t) { this.bondEl.textContent = t; this.bondEl.setAttribute("aria-label", `정 ${BOND_STAGES[s].name}`); }
    if (k.mode === "call") { const ct = `📞 통화 중 ${mmss((performance.now() - k.t0) / 1000)}`; if (this.callEl.textContent !== ct) this.callEl.textContent = ct; }
  }
  /** 다음 줄(없으면 고르기). 한 글자씩: 누르면 바로 다 보임 */
  nextLine() {
    const k = this.cur; if (!k) return;
    const line = k.q.shift();
    if (!line) { this.showChoices(); return; }
    k.log.push(line.t); this.ch.hidden = true; this.next.hidden = false;
    this.text.classList.toggle("nar", !!line.nar); this.type(line.t);
    k.after = line.end ? "end" : null; this.next.textContent = line.end ? "▼ 눌러서 닫기" : "▼ 눌러서 다음";
  }
  /** 한 글자씩. 핵심 낱말(갈매미 이름 · 건물 · 물건 · 🪙 금액 …)은 굵게 + 강조색(ui/talkKeys.js, 한 줄에 2개까지) */
  type(s) {
    clearInterval(this.typeT); const calm = matchMedia?.("(prefers-reduced-motion: reduce)").matches, segs = kwSegs(s, kwDict(this.getWorld())), n = segs.reduce((a, g) => a + [...g.t].length, 0);
    this.full = segs;
    if (calm) { kwFill(this.text, segs); this.typing = false; return; }
    let i = 0; this.typing = true; this.text.textContent = "";
    this.typeT = setInterval(() => { i++; kwFill(this.text, kwCut(segs, i)); if (i >= n) { clearInterval(this.typeT); this.typing = false; } }, TK.TYPE_MS);
  }
  advance() {
    const k = this.cur; if (!k) return;
    if (this.typing) { clearInterval(this.typeT); this.typing = false; kwFill(this.text, this.full || []); return; }
    if (k.after === "end") { this.close(); return; }
    if (!this.ch.hidden) return;                                                    // 고르기가 떠 있으면 고르기로만
    this.nextLine();
  }
  showChoices() {
    const k = this.cur; if (!k) return; const w = this.getWorld();
    const list = TK.choicesFor(k.c, w.talkFlags?.(k.u) || TK.talkDay(k.u, k.c.day), k.picked, { topic: k.topic });
    if (!list.length) { if (k.c.asleep) { k.after = "end"; this.next.hidden = false; this.next.textContent = "▼ 눌러서 닫기"; return; } k.q.push({ t: TK.byeLine(k.c), end: true }); this.nextLine(); return; }
    this.next.hidden = true; this.ch.hidden = false;
    this.ch.replaceChildren(...list.map((o, i) => { const b = tkEl("button", i === 0 && !k.picked.size ? "pri" : "", `${o.icon} ${o.label}`); b.type = "button"; b.dataset.ch = o.id; return b; }));
    requestAnimationFrame(() => this.ch.firstChild?.focus?.({ preventScroll: true }));
  }
  choose(id) {
    const k = this.cur; if (!k) return; const w = this.getWorld(), u = k.u, c = k.c, out = [];
    if (id === "warm" || id === "play") {
      k.picked.add("bond"); const r = w.talkReply?.(u, id), rl = TK.replyLines(c, id, k.topic); out.push(...rl.lines);   // 고른 대꾸에 같은 얘기로 답하고 마무리
      if (r?.bond) out.push({ t: `♥ ${josa(u.name, "과", "와")} 정이 조금 깊어졌어요${rl.liked ? ". 이 대답을 좋아했어요" : ""}`, nar: true });
      else if (r) out.push({ t: "오늘은 이야기로 이미 정이 올랐어요. 내일 또 와요", nar: true });
    } else if (id === "clue") {
      k.picked.add("clue"); const r = w.talkClue?.(u); out.push(...TK.clueLines(c, r?.clue));   // 「아, 좋아하는 거? 음…」으로 이어서
      if (r?.clue) out.push({ t: `🎁 알게 된 취향: ${r.clue.name}, ${r.clue.tier === 2 ? "좋아해요" : r.clue.tier === 0 ? "별로래요" : "보통이에요"}. 선물 판에 보여요`, nar: true });
      if (!k.picked.has("bond")) out.push(...tkBack(k));                           // 아직 대꾸 전이면 하던 얘기로 돌아와 여는 말을 다시(두 번째부터는 돌아오는 말만)
    } else if (id === "rumor") {
      k.picked.add("rumor"); const r = w.talkRumor?.(u); out.push(...TK.rumorLines(c, r?.fact));
      if (!k.picked.has("bond")) out.push(...tkBack(k));
    } else if (id === "bye") { out.push({ t: TK.byeLine(c), end: true }); }
    this.sfx?.chime?.([523, 659], 0.06, 0.04);
    k.q.push(...out); this.nextLine(); this.drawTop();
  }
  /** 끝내기: 카메라를 되돌리고 판을 놓음 */
  close(quick = false) {
    const k = this.cur; if (!k) return; this.cur = null;
    clearInterval(this.typeT); clearInterval(this.tickT); this.typing = false;
    this.el.hidden = true; document.body.classList.remove("talking"); this.gate?.release("talk");
    try { k.cam?.end?.(quick); } finally { this.onClose?.(k); }
  }
}
