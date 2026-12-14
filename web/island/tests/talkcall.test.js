// 📞 내가 건 전화 = 통화 카드(사용자 요청: 「전화버튼을 누르면 이 화면으로 대화, 애들 가까이 보는 거 말고」)
//  · talkView가 전화 모드에서는 카메라를 맡지 않음(cam.start를 안 부름) · 걸려 온 전화와 같은 틀(#talkCall .cb-top · .cb-lines · .cb-acts)
//  · 대사·고르기·정 규칙은 같은 talkView(고르기 단추가 카드 단추 줄로) · 👋 만나러 가기(face)는 카메라를 그대로 씀
//  · 같은 CSS: index.html의 걸려 온 전화 규칙이 #talkCall에도 · main.js 전화 길은 카메라(islandCam)·따라가기를 안 건드림
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { TalkView, talkCamFor } from "../src/ui/talkView.js";

// ---- 아주 작은 가짜 DOM(talkView가 쓰는 것만)
function fakeDom() {
  const doc = {};
  const mk = tag => {
    const e = { tagName: String(tag).toUpperCase(), nodeType: 1, children: [], dataset: {}, attrs: {}, style: { setProperty() {}, removeProperty() {} }, hidden: false, className: "", id: "", _text: "", parent: null, ownerDocument: doc, scrollTop: 0, scrollHeight: 0,
      get textContent() { return this._text + this.children.map(c => c.textContent).join(""); },
      set textContent(v) { this.children = []; this._text = String(v); },
      get firstChild() { return this.children[0] || null; },
      get classList() { const el = this; const L = () => el.className.split(" ").filter(Boolean);
        return { contains: c => L().includes(c), add: c => { if (!L().includes(c)) el.className = [...L(), c].join(" "); }, remove: c => { el.className = L().filter(x => x !== c).join(" "); },
          toggle: (c, on) => { const has = L().includes(c); on = on === undefined ? !has : !!on; if (on && !has) el.className = [...L(), c].join(" "); if (!on && has) el.className = L().filter(x => x !== c).join(" "); return on; } }; },
      setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] ?? null; },
      append(...k) { for (const c of k) { c.parent = this; this.children.push(c); } }, appendChild(c) { this.append(c); return c; },
      replaceChildren(...k) { this.children = []; this._text = ""; this.append(...k); },
      remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); },
      contains(o) { for (let x = o; x; x = x.parent) if (x === this) return true; return false; },
      closest(sel) { for (let x = this; x; x = x.parent) if (x.matches?.(sel)) return x; return null; },
      matches(sel) { if (sel === "button") return this.tagName === "BUTTON"; if (sel === "button[data-ch]") return this.tagName === "BUTTON" && !!this.dataset.ch; if (sel.startsWith(".")) return this.classList.contains(sel.slice(1)); return false; },
      querySelectorAll(sel) { const out = []; const walk = n => { for (const c of n.children || []) { if (c.matches?.(sel)) out.push(c); walk(c); } }; walk(this); return out; },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      focus() { doc.activeElement = this; },
    };
    return e;
  };
  Object.assign(doc, { createElement: mk, createTextNode: t => ({ nodeType: 3, textContent: String(t), parent: null, remove() {} }), getElementById: () => null, activeElement: null });
  doc.head = mk("head"); doc.body = mk("body");
  return doc;
}
function withDom(fn) {
  const keep = {}, names = ["document", "addEventListener", "matchMedia", "requestAnimationFrame", "getComputedStyle", "innerHeight"];
  for (const n of names) keep[n] = globalThis[n];
  const doc = fakeDom();
  Object.assign(globalThis, { document: doc, addEventListener() {}, matchMedia: () => ({ matches: true }), requestAnimationFrame: f => f(), getComputedStyle: () => ({ display: "block" }), innerHeight: 844 });
  try { return fn(doc); } finally { for (const n of names) { if (keep[n] === undefined) delete globalThis[n]; else globalThis[n] = keep[n]; } }
}
const village = () => { const w = World.create(7, seededRandom(33)); w.setDay("2026-11-28"); return w; };
const camSpy = () => { const log = []; return { log, start: (...a) => log.push(["start", ...a]), end: () => log.push(["end"]) }; };

test("talkCamFor: 전화는 카메라 없음, 그 밖은 받은 카메라 그대로", () => {
  const cam = {}; assert.equal(talkCamFor("call", cam), null); assert.equal(talkCamFor("face", cam), cam); assert.equal(talkCamFor("face", null), null);
});

test("📞 전화 모드: 카메라를 안 움직이고 통화 카드(#talkCall)에 말 줄 · 고르기 · 끊기", () => withDom(doc => {
  const w = village(), u = w.units.find(o => !o.insideBuildingId) || w.units[0]; u.state = "Idle"; u.insideBuildingId = null;
  const tv = new TalkView({ getWorld: () => w, gate: { hold() {}, release() {} } }), cam = camSpy();
  let closed = null; tv.onClose = k => { closed = k; };
  assert.ok(tv.open(u, { mode: "call", cam }));
  try {
    assert.deepEqual(cam.log, [], "카메라 start를 안 부름");
    assert.equal(tv.cur.cam, null);
    assert.equal(tv.cc.id, "talkCall"); assert.equal(tv.cc.hidden, false, "통화 카드가 보임");
    assert.ok(tv.el.classList.contains("card") && tv.el.classList.contains("call"));
    assert.equal(tv.el.getAttribute("aria-modal"), "false", "섬을 가리는 판이 아님");
    assert.equal(tv.ccName.textContent, u.name);
    assert.match(tv.ccTime.textContent, /^📞 통화 중 0:0\d$/);
    for (const c of ["cb-top", "cb-face", "cb-name", "cb-topic", "cb-lines", "cb-acts"]) assert.ok(tv.cc.querySelector("." + c), `걸려 온 전화와 같은 틀: .${c}`);
    assert.equal(tv.ccLines.children.length, 1, "첫 말 줄 카드");
    assert.ok(tv.ccLines.children[0].textContent.length > 0);
    // 말을 넘기다 보면 고르기가 카드 단추 줄로
    for (let i = 0; i < 12 && !tv.cur.choosing; i++) tv.advance();
    assert.ok(tv.cur.choosing, "고르기까지 옴");
    const chs = tv.choiceBtns(); assert.ok(chs.length >= 2, "고르기 단추");
    assert.ok(chs.every(b => tv.ccActs.contains(b)), "고르기는 통화 카드 단추 줄 안");
    assert.ok(tv.ccActs.querySelector(".cb-end"), "📵 끊기 단추");
    assert.equal(tv.ch.hidden, true, "가까이 보기 고르기 줄은 안 씀");
    assert.ok(tv.ccLines.children.length <= 6, "말 줄은 최근 6줄까지");
    tv.ccActs.querySelector(".cb-end").dataset.tc === "end" && tv.close();
    assert.deepEqual(cam.log, [], "끝나도 카메라를 안 건드림");
    assert.equal(closed?.mode, "call"); assert.equal(tv.cc.hidden, true);
  } finally { tv.close(true); }
}));

test("👋 만나러 가기(face)는 지금처럼 카메라를 맡기고 통화 카드는 숨김", () => withDom(() => {
  const w = village(), u = w.units[0]; u.insideBuildingId = null;
  const tv = new TalkView({ getWorld: () => w, gate: { hold() {}, release() {} } }), cam = camSpy();
  assert.ok(tv.open(u, { mode: "face", cam }));
  try {
    assert.equal(cam.log[0]?.[0], "start", "카메라가 갈매미 앞으로");
    assert.equal(tv.cc.hidden, true); assert.ok(!tv.el.classList.contains("card"));
    assert.equal(tv.text, tv.boxText, "말은 아래 대사 상자에");
  } finally { tv.close(true); }
  assert.equal(cam.log.at(-1)[0], "end", "닫으면 카메라를 되돌림");
}));

test("같은 CSS · main.js 전화 길", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8"), main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  for (const sel of ["", " .cb-top", " .cb-face", " .cb-lines p", " .cb-acts", " .cb-end"]) assert.ok(html.includes(`:is(#callBand, #talkCall)${sel} {`), `걸려 온 전화 규칙을 같이 씀:${sel || " 틀"}`);
  const fn = main.slice(main.indexOf("function startTalk("), main.indexOf("function stepTalkWait("));
  const callPart = fn.slice(fn.indexOf('if (mode === "call") {'), fn.indexOf("const open = "));
  assert.ok(callPart.length > 0, "전화 길이 따로 있음");
  assert.match(callPart, /talkView\.open\(u, \{ mode: "call", cam: null/);
  assert.doesNotMatch(callPart, /islandCam|setFollow|leaveRoom|roomView\.open|openPeek/, "카메라 · 따라가기 · 방 열기를 안 함");
  assert.match(callPart, /if \(hud\.callCur\) hud\.callEnd\(true\)/, "걸려 온 전화 띠와 안 겹침");
});

test("방 · 들여다보기를 나가도 📞 통화 카드는 끊지 않음(장소와 상관없는 통화) · 통화 카드는 섬 단추를 숨기지 않음(talkcall)", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const exits = main.split("\n").filter(l => /^(roomView|peekView)\.onExit = /.test(l));
  assert.equal(exits.length, 2);
  for (const l of exits) assert.match(l, /talkView\.cur\?\.mode !== "call" && talkView\.cur\?\.u\?\.insideBuildingId != null/);
  const tv = readFileSync(new URL("../src/ui/talkView.js", import.meta.url), "utf8");
  assert.match(tv, /body\.talking:not\(\.talkcall\) #editBtn/);
  assert.match(tv, /classList\.toggle\("talkcall", card\)/);
  assert.match(tv, /classList\.remove\("talking", "talkcall"\)/);
});

test("👂 소식 줄만 그 소식의 갈매미 이름을 sure로(rumorSure) · 같은 갈매미에게 다시 걸어도 talkHold가 풀리지 않게 앞 이야기를 먼저 닫음", async () => {
  const { rumorSure } = await import("../src/ui/talkView.js");
  const w = { units: [{ unitId: "u1", name: "파도" }, { unitId: "u2", name: "바람" }, { unitId: "u3", name: "보리" }] };
  assert.deepEqual(rumorSure(w, "sick:u1"), ["파도"]);
  assert.deepEqual(rumorSure(w, "pair:u1+u2"), ["파도", "바람"]);
  assert.deepEqual(rumorSure(w, "site:b7"), []);
  assert.deepEqual(rumorSure(w, ""), []);
  const tv = readFileSync(new URL("../src/ui/talkView.js", import.meta.url), "utf8");
  assert.match(tv, /fl\.sure = rumorSure\(w, r\.fact\.key\)/);
  assert.doesNotMatch(tv, /line\?\.tag === "rumor"/, "이어 주는 말 · 조용하다는 말에는 sure를 주지 않음");
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const body = main.slice(main.indexOf("function startTalk("), main.indexOf("const hold = () =>", main.indexOf("function startTalk(")));
  assert.match(body, /if \(talkView\.isOpen\) talkView\.close\(true\);/);
});
