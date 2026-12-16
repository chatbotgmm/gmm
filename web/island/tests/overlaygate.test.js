// 알림 미루기(ui/overlayGate.js · 사용자 결정 「알림 미루기」): 읽는 카드·판이 열려 있으면 저절로 오는 알림은 닫힌 뒤 차례로. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as G from "../src/ui/overlayGate.js";
import * as R from "../src/ui/rewardFx.js";

const src = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
/** 판을 손으로 여닫는 시험용 판 */
const panel = () => { let open = null; const g = G.makeOverlayGate({ probe: () => open }); return { g, set: v => { open = v; } }; };

test("isBusy: probe가 알려 준 판 이름 · hold/release는 화면과 따로 붙잡음", () => {
  const { g, set } = panel();
  assert.equal(g.isBusy(), null);
  set("card"); assert.equal(g.isBusy(), "card");
  set(null); g.hold("cinema"); assert.equal(g.isBusy(), "cinema");
  g.release("cinema"); assert.equal(g.isBusy(), null);
});

test("whenFree: 판이 없으면 바로, 있으면 맡겼다가 닫히고 잠깐 뒤 하나씩 온 차례로 · 같은 key는 하나로 묶어 셈", () => {
  const { g, set } = panel(), ran = [];
  assert.equal(g.whenFree(n => ran.push(["a", n]), { key: "a", now: 1000 }), "now");
  set("card"); g.tick(1100);
  assert.equal(g.whenFree(n => ran.push(["b", n]), { key: "b", now: 1200 }), "held");
  g.whenFree(n => ran.push(["c", n]), { key: "c", now: 1300 });
  g.whenFree(n => ran.push(["b", n]), { key: "b", now: 1400 });             // 같은 것 한 번 더 → ×2
  assert.equal(g.waiting.length, 2);
  g.tick(5000); assert.deepEqual(ran, [["a", 1]], "열려 있는 동안은 아무것도 안 함");
  set(null); g.tick(6000); assert.deepEqual(ran, [["a", 1]], "닫힌 바로 그때는 아직(잠깐 쉼)");
  g.tick(6000 + G.GATE_CALM_MS); assert.deepEqual(ran, [["a", 1], ["b", 2]], "한꺼번에가 아니라 하나만");
  g.tick(6000 + G.GATE_CALM_MS + 100); assert.equal(ran.length, 2, "틈(GATE_GAP_MS) 안에는 다음 것을 안 꺼냄");
  g.tick(6000 + G.GATE_CALM_MS + G.GATE_GAP_MS); assert.deepEqual(ran.at(-1), ["c", 1]);
  assert.equal(g.waiting.length, 0);
});

test("whenFree: 기다리는 것이 남아 있으면 판이 닫혀도 새 것은 줄 뒤로(앞지르지 않음)", () => {
  const { g, set } = panel(), ran = [];
  set("phone"); g.tick(0); g.whenFree(() => ran.push(1), { now: 0 }); set(null); g.tick(10);
  assert.equal(g.whenFree(() => ran.push(2), { now: 20 }), "held");
  g.tick(10 + G.GATE_CALM_MS); g.tick(10 + G.GATE_CALM_MS + G.GATE_GAP_MS);
  assert.deepEqual(ran, [1, 2]);
});

test("ready: 판이 닫히고 GATE_CALM_MS 지나야 기다리던 것을 꺼냄", () => {
  const { g, set } = panel();
  assert.equal(g.ready(0), true, "처음부터 판이 없으면 바로");
  set("card"); g.tick(100); assert.equal(g.ready(200), false);
  set(null); g.tick(300); assert.equal(g.ready(300), false); assert.equal(g.ready(300 + G.GATE_CALM_MS), true);
});

test("fresh · freshIn: 방금 누른 것의 대답(아무 데나 / 판 안 단추)", () => {
  const { g } = panel();
  assert.equal(g.fresh(0), false);
  g.tap(1000); assert.equal(g.fresh(1500), true); assert.equal(g.freshIn(1500), false, "판 밖을 누른 것(카드를 연 누름)은 판 안 대답이 아님");
  assert.equal(g.fresh(1000 + G.GATE_TAP_MS), false);
  g.tap(4000, true); assert.equal(g.freshIn(4100), true); assert.equal(g.freshIn(4000 + G.GATE_TAP_MS), false);
});

test("badge: 판이 GATE_BADGE_MS 넘게 열려 있고 기다리는 것이 있을 때만 🔔 n", () => {
  const { g, set } = panel(); let q = 0; g.count("toast", () => q);
  set("card"); g.tick(0);
  q = 3; assert.equal(g.badge(G.GATE_BADGE_MS - 1).show, false, "20초 전에는 안 보임");
  assert.deepEqual(g.badge(G.GATE_BADGE_MS), { show: true, n: 3 });
  q = 0; assert.equal(g.badge(G.GATE_BADGE_MS + 10).show, false, "기다리는 것이 없으면 안 보임");
  q = 2; set(null); g.tick(G.GATE_BADGE_MS + 20); assert.equal(g.badge(G.GATE_BADGE_MS + 30).show, false, "닫히면 바로 사라짐");
  assert.equal(G.GATE_BADGE_MS, 20000);
});

test("queueToast: 평소엔 3개까지(오래된 것부터 버림) · 판이 열린 동안은 8개까지 · 같은 글은 어디 있든 ×n", () => {
  const q = [], it = (text, kind = "info") => ({ text, kind, q: true, n: 1 });
  for (const t of ["a", "b", "c", "d"]) G.queueToast(q, it(t));
  assert.deepEqual(q.map(x => x.text), ["b", "c", "d"]);
  const h = []; for (const t of ["a", "b", "c", "d", "e"]) G.queueToast(h, it(t), { held: true });
  G.queueToast(h, it("b"), { held: true });
  assert.deepEqual(h.map(x => x.text), ["a", "b", "c", "d", "e"], "같은 글은 새 줄이 아니라 묶음");
  assert.equal(h[1].n, 2);
  for (let i = 0; i < 10; i++) G.queueToast(h, it(`x${i}`), { held: true });
  assert.equal(h.length, G.GATE_MAX);
  assert.equal(h.at(-1).text, "x9", "새 것은 남고 오래된 것부터 버림");
});

test("queueToast: 주의(warn·error)는 넘쳐도 버리지 않음", () => {
  const q = [{ text: "금고가 비었어요", kind: "warn", q: true, n: 1 }];
  for (let i = 0; i < 12; i++) G.queueToast(q, { text: `소식${i}`, kind: "good", q: true, n: 1 }, { held: true });
  assert.ok(q.some(x => x.kind === "warn"));
  assert.equal(q.length, G.GATE_MAX);
});

test("queueToast: 대상이 다른 같은 글은 묶되 누르면 갈 곳은 지움", () => {
  const q = [{ text: "추워해요", kind: "info", q: true, n: 1, at: { u: 1 } }];
  G.queueToast(q, { text: "추워해요", kind: "info", q: true, n: 1, at: { u: 2 } }, { held: true });
  assert.equal(q[0].n, 2); assert.equal(q[0].at, null);
});

test("requeueToast: 판이 열릴 때 보이던 마을 소식은 맨 앞으로(바로 알림은 안 되돌림)", () => {
  const q = [{ text: "b", q: true }];
  assert.equal(G.requeueToast(q, { text: "a", q: true }), true); assert.deepEqual(q.map(x => x.text), ["a", "b"]);
  assert.equal(G.requeueToast(q, { text: "누른 대답", q: false }), false); assert.equal(q.length, 2);
});

test("badgeSpot: 열린 카드와 겹치지 않는 첫 후보 · 자리가 없으면 null", () => {
  const card = { left: 12, top: 110, right: 378, bottom: 780 }, chips = { left: 45, top: 18, right: 330, bottom: 50 };
  const a = { left: 45, top: 58, right: 105, bottom: 86 }, b = { left: 320, top: 58, right: 380, bottom: 86 };
  assert.equal(G.badgeSpot([a, b], [card, chips]), a);
  const low = { left: 45, top: 100, right: 105, bottom: 130 };
  assert.equal(G.badgeSpot([low, b], [card]), b, "카드와 겹치면 다음 후보");
  assert.equal(G.badgeSpot([low], [card]), null);
  assert.equal(G.badgeSpot([{ left: -5, top: 0, right: 40, bottom: 20 }], [], { left: 0, top: 0, right: 390, bottom: 844 }), null, "화면 밖은 안 됨");
});

// ---- 보상 대기열(rewardFx makeRewardQueue)과 같이: 띠는 미루고 큰 카드는 그대로
const med = (key, extra = {}) => ({ tier: "medium", icon: "🥇", title: key, line: "", key, ...extra });
const big = key => ({ tier: "big", icon: "⭐", title: key, line: "", key });

test("보상: quiet(판 열림)이면 띠는 기다리고 큰 카드는 바로", () => {
  const q = R.makeRewardQueue();
  q.push(med("대구 금메달"), 0); q.push(big("★2"), 0);
  let s = q.step(10, { quiet: true }); assert.equal(s.show?.key, "★2", "큰 카드는 판 위에도");
  s = q.step(10 + R.RF_BIG_MS + 1000, { quiet: true }); assert.equal(s.show, null, "띠는 기다림");
  assert.equal(q.q.length, 1);
  s = q.step(20000, { quiet: false }); assert.equal(s.show?.key, "대구 금메달", "닫히면 보임");
});

test("보상: 방금 판 안 단추를 누른 대답(now)은 quiet이어도 보임", () => {
  const q = R.makeRewardQueue();
  q.push(med("정이 들었어요", { now: true }), 0);
  assert.equal(q.step(10, { quiet: true }).show?.key, "정이 들었어요");
});

test("보상: requeue = 보이던 띠를 맨 앞으로 되돌림(큰 카드는 안 됨) · 닫힌 뒤 온 차례로 하나씩", () => {
  const q = R.makeRewardQueue();
  q.push(med("a"), 0); q.push(med("b"), 0);
  q.step(0); assert.equal(q.cur.key, "a");
  assert.equal(q.requeue()?.key, "a"); assert.equal(q.cur, null); assert.deepEqual(q.q.map(x => x.key), ["a", "b"]);
  assert.equal(q.step(100, { quiet: true }).show, null);
  const order = []; let t = 1000;
  for (let i = 0; i < 40 && order.length < 2; i++, t += 200) { const s = q.step(t); if (s.show) order.push(s.show.key); }
  assert.deepEqual(order, ["a", "b"], "한 번에 하나, 온 차례");
  const q2 = R.makeRewardQueue(); q2.push(big("★"), 0); q2.step(0); assert.equal(q2.requeue(), null);
});

test("보상: roomy(판 열림)면 띠가 두 배까지 기다림 · 같은 것은 묶음(×n)", () => {
  const q = R.makeRewardQueue(); q.roomy = true;
  for (let i = 0; i < 10; i++) q.push(med(`m${i}`), 0);
  assert.equal(q.q.length, 10, "넘쳐 버리지 않음");
  q.push(med("m3"), 0); assert.equal(q.q.find(x => x.key === "m3").count, 2);
  const q2 = R.makeRewardQueue(); for (let i = 0; i < 10; i++) q2.push(med(`m${i}`), 0);
  assert.equal(q2.q.length, R.RF_MAX_Q, "평소 상한은 그대로");
});

test("보상: 예전 hold(건설 모드·방)는 그대로 — 큰 카드는 건너뛰고 띠만", () => {
  const q = R.makeRewardQueue(); q.push(big("★"), 0); q.push(med("m"), 0);
  assert.equal(q.step(0, { hold: true }).show.key, "m");
  const q2 = R.makeRewardQueue(); q2.push(big("★"), 0); q2.push(med("m"), 0);
  assert.equal(q2.step(0, { hold: true, quiet: true }).show, null, "둘 다면 아무것도 안 꺼냄");
});

// ---- 화면 연결(소스 검사)
test("연결: 알림 줄·보상 띠·처음 안내가 모두 같은 판(hud.gate)을 봄", () => {
  const hud = src("src/ui/hud.js"), rv = src("src/ui/rewardView.js"), co = src("src/ui/coach.js");
  assert.match(hud, /makeOverlayGate\(\{ probe: \(\) => this\.readingSurface\(\) \}\)/);
  for (const id of ["houseCard", "letter", "ask", "cloudAsk", "loading"]) assert.ok(hud.includes(`"${id}"`), id);
  assert.match(hud, /readingSurface\(\) \{[\s\S]*this\.phone[\s\S]*inroom[\s\S]*giftPick[\s\S]*mini[\s\S]*"edit"/);
  assert.match(hud, /toastNext\(\) \{ if \(this\.toastCur \|\| \(this\.gate && !this\.gate\.ready/, "판이 열려 있으면 다음 소식을 안 꺼냄");
  assert.match(hud, /requeueToast\(this\.toastQ, this\.toastCur\)/, "열릴 때 보이던 소식은 되돌림");
  assert.match(hud, /this\.gate\?\.isBusy\(\) && !this\.gate\.fresh\(now\) && document\.body\.dataset\.mode !== "edit"/, "누른 지 오래인 바로 알림만 미룸");
  assert.match(rv, /this\.queue\.step\(now, \{ hold: wait, quiet \}\)/);
  assert.match(rv, /freshIn\(performance\.now\(\)\)\) r = \{ \.\.\.r, now: true \}/);
  assert.match(co, /quiet = coachQuiet\(h\.gate, performance\.now\(\)\)/);
  assert.match(co, /if \(!quiet\) want = this\.stepView\(\)/);
});

test("가독성: 🔔 표는 작은 글(13/15px 토큰) · 누를 수 없음 · 움직임 줄이기면 튐 없음 · 새 글에 가운뎃점·괄호 없음", () => {
  const html = src("index.html"), i = html.indexOf("#gateBadge {"), r = html.slice(i, html.indexOf("}", i));
  assert.ok(i > 0); assert.match(r, /font-size: var\(--fs-sm\)/); assert.match(r, /pointer-events: none/);
  assert.match(html, /html\[data-motion="reduce"\] #gateBadge \{ animation: none; \}/);
  assert.match(html, /prefers-reduced-motion: reduce\) \{ html:not\(\[data-motion="full"\]\) #gateBadge \{ animation: none; \}/);
  assert.match(html, /--fs-sm: calc\(13\*var\(--u\)\)/); assert.match(html, /--fs-sm: calc\(15\*var\(--u\)\)/);
  for (const t of [G.badgeText(3), G.badgeLabel(3)]) { assert.ok(!/[·()]/.test(t), t); }
  assert.equal(G.badgeText(3), "🔔 3");
});

test("닫힌 뒤 갈래마다 늦춤(GATE_STAGGER): 알림 줄 → 보상 띠 → 처음 안내 차례로", () => {
  const { g, set } = panel(); set("card"); g.tick(0); set(null); g.tick(1000);
  const t0 = 1000 + G.GATE_CALM_MS;
  assert.equal(g.ready(t0, G.GATE_STAGGER.toast), true);
  assert.equal(g.ready(t0, G.GATE_STAGGER.reward), false);
  assert.equal(g.ready(t0 + G.GATE_STAGGER.reward, G.GATE_STAGGER.reward), true);
  assert.equal(g.ready(t0 + G.GATE_STAGGER.reward, G.GATE_STAGGER.coach), false);
  assert.ok(G.GATE_STAGGER.toast < G.GATE_STAGGER.reward && G.GATE_STAGGER.reward < G.GATE_STAGGER.coach);
  const src2 = readFileSync(new URL("../src/ui/rewardView.js", import.meta.url), "utf8");
  assert.match(src2, /this\.gate\.ready\(now, GATE_STAGGER\.reward\)/);
});

test("닫히자마자 묻는 ready도 방금 닫힌 때를 앎(tick을 기다리지 않음)", () => {
  const { g, set } = panel(); set("card"); g.tick(0);
  set(null); assert.equal(g.ready(5000), false, "tick 전에 물어도 바로 꺼내지 않음");
  assert.equal(g.ready(5000 + G.GATE_CALM_MS), true);
});

test("처음 안내는 닫힌 뒤 첫 보상 띠가 다 지나간 다음에(말풍선이 띠를 덮지 않게)", () => {
  assert.ok(G.GATE_STAGGER.coach >= G.GATE_STAGGER.reward + R.RF_MEDIUM_MS);
});

test("tapKind: 판이 열려 있으면 단추·섬 누름만 「방금 누른 것」(카드 글을 읽으며 누른 것은 아님)", () => {
  assert.deepEqual(G.tapKind(null, {}), { inPanel: false }, "판이 없으면 어디를 눌러도 셈");
  assert.deepEqual(G.tapKind("card", { button: true }), { inPanel: true });
  assert.deepEqual(G.tapKind("card", { canvas: true }), { inPanel: false }, "넓은 화면에서 카드를 연 채 섬을 누름");
  assert.equal(G.tapKind("card", {}), null, "카드 글을 끌어 읽은 누름은 안 셈 → 그 사이 저절로 온 바로 알림(변신 시작 등)은 미룸");
  const hud = src("src/ui/hud.js");
  assert.match(hud, /tapKind\(!!g\.isBusy\(\), \{ button: .*canvas: t\?\.tagName === "CANVAS" \}\); if \(k\) g\.tap\(performance\.now\(\), k\.inPanel\)/);
});

test("닫힌 뒤 아직 다 못 꺼낸 것은 다음 알림이 와도 버리지 않음(알림 줄 · 보상 띠)", () => {
  const it = (text, kind = "info") => ({ text, kind, q: true, n: 1 });
  const q = []; for (let i = 0; i < 7; i++) G.queueToast(q, it(`t${i}`), { held: true });
  const out = G.queueToast(q, it("new"));                                       // 판이 닫힌 뒤(held 아님) 새 소식
  assert.deepEqual(out, [], "닫히자마자 3개로 줄이며 기다리던 것을 버리지 않음");
  assert.deepEqual(q.map(x => x.text), ["t0", "t1", "t2", "t3", "t4", "t5", "t6", "new"]);
  const q3 = []; for (const t of ["a", "b", "c"]) G.queueToast(q3, it(t)); G.queueToast(q3, it("d"));
  assert.deepEqual(q3.map(x => x.text), ["b", "c", "d"], "평소(3개 이하에서 넘침)는 예전처럼 오래된 것부터");
  const rq = R.makeRewardQueue(); rq.roomy = true;
  for (let i = 0; i < 10; i++) rq.push(med(`m${i}`), 0);
  rq.roomy = false; rq.push(med("late"), 5000);                                  // 닫힌 뒤 새 띠
  assert.equal(rq.q.length, 11, "기다리던 띠 10개 + 새 띠 모두 남음");
  const rq2 = R.makeRewardQueue(); for (let i = 0; i < 9; i++) rq2.push(med(`m${i}`), 0);
  assert.equal(rq2.q.length, R.RF_MAX_Q, "평소 상한은 그대로");
  const hud = src("src/ui/hud.js");
  assert.match(hud, /const roomy = !!this\.gate\?\.isBusy\(\) \|\| this\.toastQ\.length > 3;[^\n]*\n[^\n]*unshift[^\n]*\n\s*for \(let cap = roomy \? GATE_MAX : 3/, "바로 알림이 와도 기다리던 것을 3개로 자르지 않음(되돌린 소식을 넣기 전에 셈)");
});

test("처음 안내: 건설 갤러리는 미루지 않음(3단계 「집을 고르고 땅을 눌러요」가 건설 모드 안의 일) · 카드·폰은 미룸", () => {
  const { g, set } = panel();
  set("build"); g.tick(0); assert.equal(G.coachQuiet(g, 100), false);
  set("card"); assert.equal(G.coachQuiet(g, 200), true);
  set(null); assert.equal(G.coachQuiet(g, 300), true, "닫힌 지 얼마 안 됨");
  assert.equal(G.coachQuiet(g, 300 + G.GATE_CALM_MS + G.GATE_STAGGER.coach), false);
  assert.equal(G.coachQuiet(null, 0), false, "판이 없는 화면(시험)");
});
