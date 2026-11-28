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

// ---- 갈매미 카드 재배치(gullView.js 순수 함수): 알약 고르기 · 세 칸 · 카드에 남는 것 · 접힌 줄 · 갈매폰 갈매미 상세
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { UnitState } from "../src/data/types.js";
import { newsDay } from "../src/world/news.js";
import * as G from "../src/ui/gullView.js";
import { setAdv } from "../src/ui/viewPrefs.js";
const withAdv = fn => { setAdv(true); try { return fn(); } finally { setAdv(false); } };
/** 기본 갈매미 하나(대패처럼: 소심 성향 · 요즘 밤에 깨어 있음) · 밤 */
const night = () => { const w = World.create(7, seededRandom(3), { wild: true }); w.summon(); const u = w.units[0];
  Object.assign(u, { name: "대패", form: "기본", disp: "timid", evo: null, growth: { night: 3, craft: 1 }, state: UnitState.Idle, sat: 80, full: 80, needs: { energy: 70, social: 50, fun: 50 }, bodyT: 40 });
  w.isNight = true; return { w, u }; };
const cardText = c => JSON.stringify(c);

test("갈매폰 갈매미 상세: 카드에서 뺀 것이 모두 보임(잃는 정보 0) · 성향 맞히기 칩 8개(data-guess) · 🏠 집 보기", () => {
  const { w, u } = night(), home = [...w.buildings.values()].find(b => b.defId === "house");
  Object.assign(u, { home: home.id, coins: 37, wageOwed: 2, wear: { neck: "scarf" }, clothes: ["scarf"], load: { wood: 3 }, stash: { tuna: 1 }, inv: { stone: 2 }, immune: 30,
    sick: { kind: "cold", left: 300, med: false }, bodyT: 38.6, notes: [{ text: "공사장 둘레를 맴돌았어요", n: 2 }], guess: "craft", satParts: [["내 집", 10], ["배고픔", -5]], eff: 1.1 });
  const card = cardText(G.gullCardOf(u, w)), d = G.gullDetailHtml(u, w, { fav: "공사", friend: "꽃, 단짝" });
  const moved = { "종족": /🥚 태초/, "등급": /<td>등급<\/td><td>일반<\/td>/, "체질": /🌅 아침형/, "모습 줄": /🥚 기본 갈매미, 성향은 아직 몰라요/, "요즘": /요즘: /, "관찰 노트": /공사장 둘레를 맴돌았어요 ×2/,
    "성향 맞히기 규칙": /변신하는 날 맞히면 도장 \+1/, "체온": /🥶 추워요/, "친구": /🧡 친구/, "재미": /🎈 재미/, "돈": /<td>🪙 돈<\/td><td>37<\/td>/, "집": /<td>🏠 집<\/td><td>작은 집/,
    "품삯": /품삯이 밀렸어요/, "입은 옷": /<td>👕 입은 옷<\/td><td>🧣<\/td>/, "짐": /🪵3/, "소지품": /×1/, "일감 가방": /🪨2/, "가진 옷": /털목도리/, "면역": /한동안 감기에 안 걸려요/,
    "병": /<td>🤧 병<\/td><td>감기/, "좋아하는 일": /공사/, "가장 친한 이": /꽃, 단짝/, "일 속도": /<td>일 속도<\/td><td>빨라요/, "기분 까닭": /👍 내 집/, "집 보기": /data-gd="home"/ };
  for (const [k, re] of Object.entries(moved)) assert.match(d, re, `상세에 ${k}`);
  for (const k of ["태초", "일반", "아침형", "관찰", "요즘", "털목도리", "소지품", "면역"]) assert.ok(!card.includes(k), `카드에는 ${k} 없음`);
  const chips = [...d.matchAll(/data-guess="(\w+)" aria-pressed="(true|false)"/g)].map(m => m[1] + (m[2] === "true" ? "*" : ""));
  assert.equal(chips.length, 8); assert.ok(chips.includes("craft*"), "고른 성향은 눌림"); assert.match(d, /고른 성향 🔨 손재주/);
  assert.match(d, /id="gdGrowth"/, "카드의 🌱 링크가 내려 줄 자리"); assert.ok(!/undefined|NaN/.test(d));
  // 머리: 카드와 같은 핵심 + 알약 모두(상세 안에선 「›」 없는 긴 글)
  u.evoSoon = newsDay(w.time || 0); const h = G.gullDetailParts(u, w).head;
  assert.match(h, /🤧 감기/); assert.match(h, /🌱 곧 무언가 달라질 것 같아요/); assert.ok(!/›/.test(h));
  // 숫자: 🔧 자세히 보기에서만
  assert.ok(!/<td>⚡ 기운<\/td><td>[^<]*<span class="dim">\d/.test(d)); assert.match(withAdv(() => G.gullDetailHtml(u, w)), /<td>⚡ 기운<\/td><td>[^<]*<span class="dim">70<\/span>/);
  assert.match(withAdv(() => G.gullDetailHtml(u, w)), /38\.6°/);
  // 변신한 갈매미: 성향 맞히기 칩 없음, 모습 문장
  Object.assign(u, { evo: { day: 1 }, form: "물방울", job: "fisher", disp: "sea" });
  const e = G.gullDetailHtml(u, w); assert.ok(!/data-guess/.test(e)); assert.match(e, /💧 물방울 갈매미, 🌊 물가 성향/);
});

test("화면 연결: 갈매폰 🐦 갈매미 목록 줄 → 그 갈매미 상세(‹ 뒤로 = 목록), 따라가기는 상세의 👀 단추 · 성향 맞히기 칩 44px 4×2", () => {
  const hud = src("src/ui/hud.js"), html = src("index.html");
  assert.match(hud, /r\.onclick = \(\) => this\.openGullDetail\(u\)/);
  assert.match(hud, /if \(this\.app === "gulls" && this\.gullSel != null\) \{ this\.gullSel = null; this\.showGullPage\(\); return; \}/);
  assert.match(hud, /this\.gdFollow\.onclick = \(\) => \{ const u = sel\(\); if \(!u\) return; this\.closePhone\(\);/);
  assert.match(html, /\.gd-guess \{ display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/); assert.match(html, /\.gd-guess button \{ min-width: 0; min-height: var\(--hit-sm\);/);
});
