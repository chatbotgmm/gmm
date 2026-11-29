// 갈매폰 몸짓(ui/phoneGesture.js, 폰 개편 #46 P2): 위에서 끌어 내리면 닫기 · 홈 막대 밀어 올리기 = 홈 · 왼쪽 가장자리 밀기 = 뒤로 · 움직임 줄이기 = 120 ms 투명도만
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as G from "../src/ui/phoneGesture.js";
import { dragCloses } from "../src/ui/phoneHome.js";

test("잡는 곳: 위쪽은 닫기, 홈 막대는 홈, 가장자리는 뒤로 갈 곳이 있을 때만", () => {
  assert.deepEqual([...G.zonesOf({ top: true }, false)], ["close"]);
  assert.deepEqual([...G.zonesOf({ homeBar: true }, true)], ["home"]);
  assert.deepEqual([...G.zonesOf({ edge: true }, false)], [], "홈 화면 가장자리는 몸짓 없음");
  assert.deepEqual([...G.zonesOf({ edge: true, top: true }, true)].sort(), ["back", "close"]);
  assert.equal(G.zonesOf(null, true).size, 0);
  assert.equal(G.inEdge(110, 100), true); assert.equal(G.inEdge(100 + G.EDGE_PX, 100), true); assert.equal(G.inEdge(100 + G.EDGE_PX + 1, 100), false); assert.equal(G.inEdge(99, 100), false, "기기 테두리 밖");
});

test("몸짓 정하기: 10px 전엔 기다림, 방향이 맞아야 몸짓, 아니면 스크롤·누르기에 맡김", () => {
  const z = s => new Set(s);
  assert.equal(G.gestureOf(z(["close"]), 3, 8), "wait");
  assert.equal(G.gestureOf(z(["close"]), 2, 30), "close"); assert.equal(G.gestureOf(z(["close"]), 2, -30), null, "위로 끌기는 닫기 아님"); assert.equal(G.gestureOf(z(["close"]), 40, 12), null, "옆으로는 아님");
  assert.equal(G.gestureOf(z(["home"]), 1, -20), "home"); assert.equal(G.gestureOf(z(["home"]), 1, 20), null, "홈 막대를 끌어 내리기는 아무것도 아님(닫기는 위쪽에서만)");
  assert.equal(G.gestureOf(z(["back"]), 30, 5), "back"); assert.equal(G.gestureOf(z(["back"]), -30, 5), null); assert.equal(G.gestureOf(z(["back"]), 5, 40), null, "가장자리라도 세로면 스크롤");
  assert.equal(G.gestureOf(z(["back", "close"]), 30, 4), "back"); assert.equal(G.gestureOf(z(["back", "close"]), 4, 30), "close", "상태 막대 왼쪽 끝: 방향으로 가름");
});

test("놓을 때: 닫기 25% 또는 빠르게, 뒤로 30% 또는 빠르게 40px, 홈 40px 또는 빠르게 16px", () => {
  const size = { w: 374, h: 800 };
  assert.equal(G.releaseDoes("close", { dy: 220, vy: 0.1 }, size), true); assert.equal(G.releaseDoes("close", { dy: 150, vy: 0.1 }, size), false);
  assert.equal(G.releaseDoes("close", { dy: 40, vy: 0.9 }, size), true); assert.equal(G.releaseDoes("close", { dy: 20, vy: 2 }, size), false, "살짝 튕긴 건 닫지 않음");
  assert.equal(G.releaseDoes("back", { dx: 120, vx: 0.1 }, size), true); assert.equal(G.releaseDoes("back", { dx: 90, vx: 0.1 }, size), false);
  assert.equal(G.releaseDoes("back", { dx: 50, vx: 0.8 }, size), true); assert.equal(G.releaseDoes("back", { dx: 30, vx: 3 }, size), false);
  assert.equal(G.releaseDoes("home", { dy: -50, vy: 0 }, size), true); assert.equal(G.releaseDoes("home", { dy: -20, vy: -0.8 }, size), true); assert.equal(G.releaseDoes("home", { dy: -20, vy: -0.1 }, size), false);
  assert.equal(G.releaseDoes(null, { dy: 999 }, size), false);
  assert.equal(G.releaseDoes("close", { dy: 220, vy: 0.1 }, size), dragCloses(220, 0.1, 800), "phoneHome.dragCloses를 그대로 씀");
});

test("놓을 때 속도: 최근 100 ms 창, 몰려 온 이벤트(1 ms)도 16 ms로 봄", () => {
  assert.deepEqual(G.velocityOf([[0, 0, 0], [100, 50, 100]], 100), { vx: 0.5, vy: 1 });
  const v = G.velocityOf([[0, 0, 0], [300, 0, 30], [301, 0, 31]], 301); assert.ok(v.vy <= 1 / 16 + 1e-9, `몰린 이벤트 ${v.vy}`);
  assert.deepEqual(G.velocityOf([[0, 0, 0], [40, 0, 60]], 340), { vx: 0, vy: 0 }, "빠르게 끌다 멈춘 뒤 놓으면 속도 0");
  assert.equal(G.releaseDoes("close", { dy: 60, ...G.velocityOf([[0, 0, 0], [40, 0, 60]], 340) }, { w: 374, h: 800 }), false, "튕기다 멈추고 놓으면 닫지 않음");
  assert.match(readFileSync(new URL("../src/ui/phoneShell.js", import.meta.url), "utf8"), /Object\.assign\(was, velocityOf\(was\.hist, performance\.now\(\)\)\)/, "놓을 때 속도를 다시 잼");
  assert.deepEqual(G.velocityOf([[0, 0, 0]], 10), { vx: 0, vy: 0 }); assert.deepEqual(G.velocityOf(null, 0), { vx: 0, vy: 0 });
});

test("손가락 따라가기: 움직임 줄이기 · 효과 끄기면 없음, 닫기는 아래로만, 뒤로는 오른쪽으로만, 홈은 살짝", () => {
  for (const k of ["close", "back", "home"]) assert.equal(G.followOf(k, 50, 50, true), null, k);
  assert.deepEqual(G.followOf("close", 20, -30, false), { x: 0, y: 0 }); assert.deepEqual(G.followOf("close", 20, 90, false), { x: 0, y: 90 });
  assert.deepEqual(G.followOf("back", -10, 5, false), { x: 0, y: 0 }); assert.deepEqual(G.followOf("back", 70, 5, false), { x: 70, y: 0 });
  assert.ok(G.followOf("home", 0, -200, false).y >= -20);
  assert.deepEqual(G.motionOf(true), { ms: G.CALM_MS, slide: false }); assert.equal(G.CALM_MS, 120); assert.equal(G.motionOf(false).slide, true);
});

test("CSS: 움직임 줄이기 · 효과 끄기면 열기 · 닫기 · 화면 바꾸기가 120 ms 투명도만, 미끄러짐은 주스 묶음(media 안)에만", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /#phone\.sheet \{ transition: opacity 200ms ease-in, display 200ms allow-discrete; \} #phone\.sheet\[hidden\] \{ opacity: 0; pointer-events: none; \}/);
  assert.match(html, /html:is\(\[data-juice="off"\], \[data-motion="reduce"\]\) #phone\.sheet \{ transition-duration: 120ms; \}/);
  assert.match(html, /html:is\(\[data-juice="off"\], \[data-motion="reduce"\]\) #phone:not\(\[hidden\]\) \{ animation: pzFade 120ms ease-out; \}/);
  assert.match(html, /html:is\(\[data-juice="off"\], \[data-motion="reduce"\]\) #phone \.sbody:is\(\.pz-in, \.pz-back\) \{ animation: pzFade 120ms ease-out; \}/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\) \{ html:not\(\[data-motion="full"\]\) #phone\.sheet \{ transition-duration: 120ms; \}/);
  assert.match(html, /@keyframes pzFade \{ from \{ opacity: 0; \} \}/, "투명도만");
  const i = html.indexOf("✨ 게임 주스(render/juice.js)"), block = html.slice(i, html.indexOf("</style>", i)), media = block.indexOf("@media (prefers-reduced-motion: no-preference)");
  for (const k of ["#phone .sbody.pz-back", "#phone.sheet[hidden] > .card", "@keyframes juBackIn"]) { const at = block.indexOf(k); assert.ok(at > media, `${k}는 주스 묶음 media 안`); }
  for (const l of block.split("\n").filter(l => /pz-back|sheet\[hidden\]/.test(l) && /^\s*:where\(/.test(l))) assert.match(l, /data-juice="off"\]\):not\(\[data-motion="reduce"\]\)/);
  assert.match(html, /#phone \.sbody \{ touch-action: pan-y; \} #phone \.phomebar \{ touch-action: none; \}/, "앱 안 가로 끌기는 몸짓으로");
});

test("phoneShell: 몸짓 규칙은 phoneGesture에서, ‹ 단추와 가장자리 밀기는 같은 goBack", () => {
  const src = readFileSync(new URL("../src/ui/phoneShell.js", import.meta.url), "utf8"), hud = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8");
  assert.match(src, /from "\.\/phoneGesture\.js"/); assert.match(src, /was\.kind === "back"\) \{[^}]*this\.goBack\(\)/);
  assert.match(hud, /phoneBack"\)\.onclick = \(\) => \(this\.shell \? this\.shell\.goBack\(\)/);
  assert.match(src, /canBack\(\) \{ const a = this\.hud\.app; return a != null && a !== "menu"; \}/, "홈 · 제어 센터에선 가장자리 뒤로 없음");
});

test("목록 맨 위 규칙: 화면 안 끌어 내리기는 목록이 맨 위일 때만 닫기, 터치는 그 끌기만 스크롤을 막음", () => {
  const src = readFileSync(new URL("../src/ui/phoneShell.js", import.meta.url), "utf8");
  assert.match(src, /const listAtTop = \(t, sb\) => \{ for \(let e = t; e && e !== sb\.parentElement; e = e\.parentElement\) if \(e\.scrollTop > 0\) return false; return true; \};/);
  assert.match(src, /t\.closest\("\.sbody"\) && !t\.closest\("\.k-sheet"\) && listAtTop\(t, sb\)/, "안에 뜬 판(찍기)은 빼고");
  assert.match(src, /sb\.addEventListener\("touchmove", e => \{[\s\S]*?d\.zones\.has\("close"\)[\s\S]*?dy > 0 && dy >= Math\.abs\(dx\)\)\) e\.preventDefault\(\);[\s\S]*?\{ passive: false \}\);/, "아래로 끌 때만 막음, 위로 밀면 스크롤");
  assert.match(src, /h\.dataset\.motion !== "full" && !!globalThis\.matchMedia/, "설정에서 움직임 줄이기를 끄면 기기 설정보다 앞섬");
});

test("두 손가락: 둘째 손가락이 닿으면 끌기를 그만두고 제자리(벌리다 닫히지 않음)", () => {
  const src = readFileSync(new URL("../src/ui/phoneShell.js", import.meta.url), "utf8");
  assert.match(src, /downs\.add\(e\.pointerId\);\s*if \(downs\.size > 1\) \{ if \(d\?\.kind\) paint\(d\.kind, null\); d = null; return; \}/);
  assert.match(src, /const end = e => \{\s*downs\.delete\(e\.pointerId\);/);
});
