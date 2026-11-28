// 가독성 개편(#31): 갈매미 카드 가로 막대 · 카드 재배치 · 갈매폰 갈매미 상세. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
/** index.html에서 선택자로 시작하는 규칙 한 줄(여러 줄 규칙이면 닫는 } 까지) */
const rule = (html, sel) => { const i = html.indexOf(`${sel} {`); assert.ok(i >= 0, `규칙 없음: ${sel}`); return html.slice(i, html.indexOf("}", i) + 1); };

test("가로 막대: 「자세히 보기」 꺾쇠는 글자 「›」를 90° 돌리지 않고 SVG 꺾쇠(상자 안에 딱 맞음) · 펼치면 180°", () => {
  const html = src("index.html"), r = rule(html, "details.more > summary::after");
  assert.ok(!/content: "›"/.test(r), "글자 꺾쇠를 돌리면 글자 높이가 옆으로 3px 넘쳐 가로 막대가 생김");
  assert.ok(!/rotate\(90deg\)/.test(r));
  assert.match(r, /content: ""/); assert.match(r, /width: 1\.25em; height: 1\.25em/);
  assert.match(r, /-webkit-mask: url\("data:image\/svg\+xml,[^"]*M6 9l6 6 6-6/); assert.match(r, /\bmask: url\("data:image\/svg\+xml,[^"]*M6 9l6 6 6-6/);
  assert.match(html, /details\.more\[open\] > summary::after \{ transform: rotate\(180deg\); \}/);
  assert.match(html, /@media \(forced-colors: active\) \{ details\.more > summary::after \{ background: CanvasText; \} \}/, "고대비 모드에서도 꺾쇠가 보임");
});

test("가로 막대 안전망: 세로로 밀리는 카드 본문 세 곳(가운데·넓은 화면 · 가로 폰 · 세로 폰)은 모두 overflow-x: clip", () => {
  const html = src("index.html");
  const bodies = html.split("\n").filter(l => /#info \.ibody \{[^}]*overflow-y: auto/.test(l));
  assert.equal(bodies.length, 3, "카드 본문이 스크롤되는 규칙 세 곳");
  for (const l of bodies) assert.match(l, /#info \.ibody \{[^}]*overflow-y: auto; overflow-x: clip;/, l.trim().slice(0, 80));
});
