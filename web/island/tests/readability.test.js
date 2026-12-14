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

test("알약 차례: 병 > 품삯 > 체온 > 배고픔 > 게으름 > 체질 > 변신 예고 · 카드는 앞의 2개만", () => {
  const { w, u } = night();
  Object.assign(u, { sick: { kind: "cold", left: 300, med: false }, wageOwed: 3, bodyT: 38.6, full: 20, evoSoon: newsDay(w.time || 0) });
  assert.deepEqual(G.gullPills(u, w, Infinity).map(p => p.key), ["sick", "wage", "temp", "hungry", "chrono", "evo"]);
  assert.deepEqual(G.gullPills(u, w).map(p => p.key), ["sick", "wage"], "카드는 2개");
  u.full = 110; assert.ok(G.gullPills(u, w, Infinity).some(p => p.key === "lazy"), "배부르면 게으름(배고픔과 함께는 안 뜸)");
  u.sick = null; u.wageOwed = 0; u.bodyT = 41.5; assert.deepEqual(G.gullPills(u, w).map(p => [p.key, p.tone]), [["temp", "hot"], ["lazy", "low"]]);
  assert.deepEqual(G.PILL_ORDER, ["sick", "wage", "temp", "hungry", "lazy", "chrono", "evo"]);
  for (const p of G.gullPills(u, w, Infinity)) assert.ok(!/[()]/.test(p.text), `한 줄 UI에 괄호 없음: ${p.text}`);
});

test("어긋나 보이던 둘(「🌅 아침형」 + 「요즘: 밤에 깨어 있어요」)은 카드에 함께 없음 — 카드엔 체질 알약 하나, 둘은 상세로 옮겨 감", () => {
  const { w, u } = night(), c = G.gullCardOf(u, w), t = cardText(c);
  assert.ok(!/아침형|야행성/.test(t), "체질 낱말은 카드에서 뺌"); assert.ok(!/밤에 깨어 있어요|요즘/.test(t), "성장 단서는 카드에서 뺌");
  assert.deepEqual(c.pills.map(p => p.text), ["🌙 밤엔 ⚡ 빨리 닳아요"], "기운이 실제로 더 빨리 닳으니 알약 하나");
  assert.equal(c.now, "쉬는 중", "지금 하는 일 줄에는 체질 안내를 붙이지 않음");
  const d = G.gullDetailHtml(u, w); assert.match(d, /🌅 아침형, 밤에 더 빨리 지쳐요/); assert.match(d, /요즘: 밤에 깨어 있어요/);
  // 밤 성향이 숨은 기본 갈매미(halfNight)는 밤에 덜 지침 → 밤엔 체질 알약이 없고 낮엔 「낮이라」
  u.disp = "night"; assert.ok(!G.gullPills(u, w, Infinity).some(p => p.key === "chrono"), "밤: 기운이 더 빨리 닳지 않으니 알약 없음");
  w.isNight = false; assert.equal(G.gullPills(u, w, Infinity).find(p => p.key === "chrono")?.text, "☀️ 낮엔 ⚡ 빨리 닳아요");
  assert.doesNotMatch(G.gullDetailHtml(u, w), /아침형, 밤에 더 빨리/, "상세 체질 줄도 사실만(성향 맞히기를 망치지 않게 덧붙이지 않음)");
  u.state = UnitState.Sleep; assert.ok(!G.gullPills(u, w, Infinity).some(p => p.key === "chrono"), "자는 동안은 체질 알약 없음");
});

test("아픈 갈매미: 예전엔 「지금」 줄이 「밤이라 더 빨리 지쳐요」를 띄우고 🤧 감기는 칩 줄 맨 아래 → 이제 첫 알약 · 접힌 카드 맨 앞", () => {
  const { w, u } = night(); u.sick = { kind: "cold", left: 300, med: false }; u.state = UnitState.GoToBuilding;
  const c = G.gullCardOf(u, w);
  assert.equal(c.pills[0].key, "sick"); assert.match(c.pills[0].text, /^🤧 감기, (곧 나아요|조금 더 쉬어야 해요|한참 쉬어야 해요)$/);
  assert.equal(c.pills[0].tone, "danger"); assert.equal(c.now, "건물로 가는 중");
  assert.match(G.gullMiniLine(u, w, c), /^🤧 감기, 건물로 가는 중$/);
  u.sick.med = true; assert.match(G.gullCardOf(u, w).pills[0].text, /^🤧 감기 💊, /);
});

test("기분·배·기운 세 칸: 낱말 + 색(ok · mid · low · empty), 기운은 높을수록 좋음(예전 「피로도」는 거꾸로) · 숫자는 부르는 쪽이 🔧에서만", () => {
  const cell = (o, k) => G.gullCellsOf(o).find(c => c.key === k);
  assert.deepEqual(G.gullCellsOf({ sat: 80, full: 80, needs: { energy: 90 } }).map(c => [c.label, c.word, c.tone]), [["기분", "아주 좋아요", "ok"], ["배", "든든해요", "ok"], ["기운", "쌩쌩해요", "ok"]]);
  assert.equal(cell({ needs: { energy: 10 } }, "energy").word, "지쳤어요"); assert.equal(cell({ needs: { energy: 10 } }, "energy").tone, "empty");
  assert.equal(cell({ needs: { energy: 40 } }, "energy").tone, "mid"); assert.equal(cell({ needs: { energy: 40 } }, "energy").num, 40);
  assert.equal(cell({ sat: 20 }, "mood").word, "속상해요"); assert.equal(cell({ sat: 40 }, "mood").tone, "mid");
  assert.equal(cell({ full: 110 }, "full").word, "배불러요"); assert.equal(cell({ full: 110 }, "full").tone, "low");
  assert.equal(cell({ full: 20 }, "full").word, "배고파요"); assert.equal(cell({ full: 20 }, "full").tone, "empty");
  const words = G.gullCellsOf({ sat: 0, full: 0, needs: { energy: 0 } }).concat(G.gullCellsOf({ sat: 100, full: 100, needs: { energy: 100 } })).map(c => c.word).join(" ");
  assert.ok(!/\d/.test(words), "낱말에는 숫자 없음"); assert.ok(!/피로/.test(words + G.gullCellsOf({}).map(c => c.label).join("")));
});

test("카드에 남는 것: 이름 · 직업 · 하트와 사이 낱말 · 지금 · 알약 · 세 칸 · 성장 노트 링크(단서 N) — 변신 예고면 초록 「🌱 성향 맞히기 ›」", () => {
  const { w, u } = night(); u.bond = 6; u.notes = [{ text: "공사장 둘레를 맴돌았어요", n: 2 }, { text: "밤늦게까지 깨어 있었어요", n: 1 }];
  let c = G.gullCardOf(u, w);
  assert.equal(c.name, "대패"); assert.match(c.job, /^\S+ \S+/); assert.equal(c.hearts, "♥♡♡"); assert.equal(c.stage, "아는 사이");
  assert.equal(c.growth, "🌱 성장 노트, 단서 2 ›"); assert.equal(c.form, "", "기본 갈매미는 모습 줄 없음");
  assert.ok(!c.pills.some(p => p.key === "evo"));
  u.evoSoon = newsDay(w.time || 0); c = G.gullCardOf(u, w);
  const evo = c.pills.find(p => p.key === "evo"); assert.equal(evo.text, "🌱 성향 맞히기 ›"); assert.equal(evo.act, "growth"); assert.equal(evo.tone, "grow"); assert.match(evo.aria, /^곧 무언가 달라질 것 같아요/);
  w.evoPending = [u.unitId]; assert.match(G.gullPills(u, w, Infinity).find(p => p.key === "evo").aria, /^오늘/);
  // 변신한 갈매미: 모습 짧은 줄 하나, 성향 맞히기 없음
  Object.assign(u, { evo: { day: 1 }, form: "물방울", job: "fisher", disp: "sea" }); c = G.gullCardOf(u, w);
  assert.equal(c.form, "💧 물방울, 낚시꾼 천직 ✓"); assert.ok(!c.pills.some(p => p.key === "evo")); assert.equal(c.growth, "🌱 성장 노트 ›");
  u.job = "miner"; assert.equal(G.formShortOf(u), "💧 물방울 갈매미"); u.evo.stayed = true; assert.equal(G.formShortOf(u), "🪨 든든한 기본 갈매미");
});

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

test("화면 연결: 카드 행동 줄은 쓰다듬기 · 선물 · 이야기 · 자세히(자리 고정, 강조색만 옮김) · 링크는 갈매폰 상세로 · 목록 줄도 상세로 · 누르는 칸 44px", () => {
  const hud = src("src/ui/hud.js"), html = src("index.html");
  assert.match(hud, /acts\.append\(k\.cells, this\.petBtn, this\.giftBtn, k\.talk, k\.more\)/, "개편 R1: 💞 관계 자리가 💬 이야기로 · 2026-12-08: 색 고리 셋이 같은 줄 앞에");
  assert.match(hud, /k\.talk = el\("button", "", "💬"\); k\.talk\.type = "button"; k\.talk\.setAttribute\("aria-label", "이야기"\)/, "동그란 아이콘 단추(글은 읽어 주기로만, 2026-12-08)"); assert.ok(!/k\.rel\b|"💞 관계"|openApp\("rel"\)/.test(hud), "옛 💞 관계 단추와 관계도 앱 열기 없음");
  assert.match(hud, /k\.talk\.onclick = \(\) => \{ const u = this\.follow; if \(!u\) return; this\.onTalk\?\.\(u, "face"\); \}/, "그 갈매미와 마주 보고 이야기(개편 R11)");
  assert.match(hud, /k\.more\.onclick = \(\) => \{ if \(this\.follow\) this\.openGullDetail\(this\.follow\); \}/);
  assert.match(hud, /k\.growPill\.onclick = \(\) => \{ if \(this\.follow\) this\.openGullDetail\(this\.follow, "growth"\); \}/); assert.ok(!/k\.grow = el/.test(hud), "🌱 성장 노트 링크는 없앰(📒 자세히와 같은 곳)");
  assert.match(hud, /const gl = e\.target\.closest\?\.\("\[data-gull\]"\); if \(gl\) \{ const u = [^}]*; if \(u\) this\.openGullDetail\(u\); return; \}/, "목록 줄 → 상세(따라가기는 상세의 👀 단추, 📞 전화 연락처 줄 data-gull)");
  assert.match(hud, /const petFirst = !p\.cool && !p\.disabled;/);
  assert.ok(!/"피로도"|"포만감"|"만족도", "포만감"/.test(hud), "막대 이름 줄 없음");
  assert.ok(!/k\.name\.onclick/.test(hud), "이름 누르면 이름 바꾸기(28×21px 칸) 없음 → 상세의 ✏️ 단추");
  assert.match(html, /#info \.iacts button, #info \.iacts #petBtn, #info \.iacts #giftBtn \{ flex: none; min-width: 0; width: max\(calc\(44\*var\(--u\)\), var\(--hit-sm\)\); height: max\(calc\(44\*var\(--u\)\), var\(--hit-sm\)\);/, "동그란 아이콘 단추도 누르는 칸 44px");
  assert.match(html, /#info \.iacts \{ flex-wrap: wrap;/, "아이콘 단추는 한 줄, 좁은 폰·큰 글자에서 넘치면 고리 셋이 윗줄로(글을 잘라 내지 않음)");
  assert.ok(!/^  #info \.iacts button \{[^}]*overflow: hidden/m.test(html), "말줄임은 한 줄로 묶는 가로 폰에서만(전역 button min-width 44px를 글 폭으로 바꿔야 줄이 넘어감)");
  assert.match(hud, /b\.classList\.contains\("iprime"\) !== petFirst \|\| this\.giftBtn\.classList\.contains\("iprime"\) === petFirst/, "처음 따라갈 때부터 쉬는 중·집 안이면 선물에 강조색");
  assert.match(html, /:where\(html\[data-form="landscape"\]\) #info:not\(\.mini\) \.ibody \{ display: grid; grid-template-columns: minmax\(0, 1fr\) auto;/, "가로 폰: 세 칸은 제 글 폭만큼, 알약 쪽이 넓게");
  assert.match(html, /:where\(html\[data-form="landscape"\]\) #info \.icol-l:has\(\.ipill:not\(\[hidden\], \.igrow\) \+ \.ipill:not\(\[hidden\], \.igrow\)\) \.iform \{ display: none; \}/, "가로 폰에서 알약이 둘이면 모습 줄을 접어 둘째 알약이 잘리지 않게");
  assert.match(html, /@media \(max-height: 700px\) \{[^\n]*\n[^\n]*\n[^\n]*\n\s*:where\(html\[data-form="portrait"\]\) #info \.ibody \{ gap: calc\(6\*var\(--u\)\); \} :where\(html\[data-form="portrait"\]\) #info \.icol-l:has\(/, "낮은 세로 폰(360×640)도 알약이 둘이면 모습 줄을 접음");
  assert.match(html, /#info, \.gd \{ word-break: keep-all; overflow-wrap: anywhere; \}/, "낱말 가운데서 줄을 끊지 않음");
  assert.match(html, /\.gd-guess \{ display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/); assert.match(html, /\.gd-guess button \{ min-width: 0; min-height: var\(--hit-sm\);/);
  assert.match(html, /#info \.hearts \{ color: #c2185b;/); assert.ok(!/#d6456e/.test(html), "옛 하트 색(4.09:1) 없음");
  assert.match(html, /#info \{ --ic-name: calc\(var\(--fs-title\) \+ 2\*var\(--u\)\); --ic-now: var\(--fs-title\);/, "이름 19 · 지금 17(토큰에서 셈)");
  assert.match(html, /html\[data-form="landscape"\] \{ --info-w: min\(calc\(500\*var\(--u\)\), 60vw\); \}/);
  assert.match(html, /:where\(html\[data-form="medium"\], html\[data-form="wide"\]\) :is\(#info, #bondBar\) \{ width: min\(calc\(420\*var\(--u\)\)/);
});

test("터치 글자 한 단계(결정 ③): 터치 기기만 13/15/16/19 · 칸 크기는 그대로 · 낮은 세로 폰 카드는 몸이 스크롤되지 않게 접음", () => {
  const html = src("index.html");
  assert.match(html, /@media \(any-pointer: coarse\) \{ :root \{ --fs-cap: calc\(13\*var\(--u\)\); --fs-sm: calc\(15\*var\(--u\)\); --fs-body: calc\(16\*var\(--u\)\); --fs-title: calc\(19\*var\(--u\)\); \} \}/);
  assert.match(html, /--fs-cap: calc\(12\*var\(--u\)\); --fs-sm: calc\(13\*var\(--u\)\); --fs-body: calc\(14\*var\(--u\)\); --fs-title: calc\(17\*var\(--u\)\);/, "마우스·PC는 그대로");
  assert.ok(!/@media \(any-pointer: coarse\) \{ :root \{[^}]*--fs-[a-z]+:[^}]*--hit/.test(html), "글자 규칙에 누르는 칸 크기를 섞지 않음");
  assert.match(html, /--ic-sub: max\(var\(--fs-cap\), calc\(13\*var\(--u\)\)\);/, "머리 둘째 줄 13px(「사이」만 떨어지지 않게)");
  assert.match(src("src/ui/hud.js"), /root\.toggleAttribute\("data-chipfit", f === "portrait" && innerWidth \/ k <= 320\)/, "위쪽 칩이 한 줄에 안 들어가는 세로 폰은 칩 글자를 한 단계 낮춤(360폭 115%·390폭 130%·320폭에서 두 줄이 되던 것)");
  assert.match(html, /html\[data-form="portrait"\]\[data-chipfit\] #stat \.tn-v \{ font-size: calc\(14\*var\(--u\)\); \}/, "위 네비 카드(개편 R3): 좁은 세로 폰은 큰 값만 한 단계 낮춤");
  assert.match(html, /#stat \.tn-s \{[^}]*font-size: max\(13px, var\(--fs-cap\)\);/, "작은 낱말도 13px 아래로 안 내려감");
  assert.match(html, /#info \.isub \{ font-size: var\(--ic-sub\);/);
  assert.match(html, /:where\(html\[data-form="portrait"\]\) #info \.ibody:has\(\.ipill:not\(\[hidden\], \.igrow\) \+ \.ipill:not\(\[hidden\], \.igrow\)\) \.ilink \{ display: none; \}/, "360×640: 알약 둘이면 성장 노트 링크 접음");
  assert.match(html, /#houseCard \.bc-who, #houseCard \.bc-go \{[^}]*white-space: normal;/, "잡화점 긴 단추가 카드 밖으로 안 나감");
  assert.match(html, /\.gd-guess button \{[^}]*white-space: normal;/, "성향 맞히기 칸이 좁으면 두 줄(크기 120~130%에서 「손재주」가 옆 칸에 겹치던 것)");
});

test("선물 판 자리(2-3): 카드 위에 쌓아 화면 60%를 넘으면 카드 안(알약·세 칸 자리)으로 · 판의 지금 자리 대신 카드 위 끝과 판 높이로 셈", () => {
  assert.equal(G.GIFT_SWAP, 0.6); assert.equal(G.GIFT_IN_MIN, 0.6);
  assert.equal(G.giftSwaps(320, 96, 640), true, "360×640: 카드 위 320 · 판 96 → 판 위 끝 218, 화면 66%");
  assert.equal(G.giftSwaps(468, 128, 844), true, "390×844 터치 글자: 판 위 끝 334, 60.4%");
  assert.equal(G.giftSwaps(476, 107, 844), false, "390×844 예전 글자: 판 위 끝 363, 57% — 그대로 카드 위");
  assert.equal(G.giftSwaps(549, 101, 900), false, "1440×900: 51%");
  assert.equal(G.giftSwaps(320, 0, 640), false, "판이 안 보이면 옮기지 않음");
  const html = src("index.html"), hud = src("src/ui/hud.js");
  assert.match(html, /#info:has\(> #giftPick:not\(\[hidden\]\)\) \.ibody :is\(\.iform, \.ipills, \.icells, \.ilink\) \{ display: none; \}/, "판이 카드 안이면 알약·세 칸·링크 자리를 내줌(이름·지금·행동 줄은 그대로)");
  assert.match(html, /#info:has\(> #giftPick:not\(\[hidden\]\)\) \.ibody \{ flex-shrink: 0; \}/, "판이 카드 안이면 지금 줄은 줄이지 않고 판이 줄어 스크롤");
  assert.match(html, /#info > #giftPick \{[^}]*max-height: none;/, "카드 안에서는 카드 높이(45dvh) 안에서만 줄어듦 — --info-h를 쓰는 판 높이 식과 엇물리지 않게");
  assert.match(hud, /placeGift\(\) \{[\s\S]{0,400}this\.form === "landscape"/, "가로 폰은 판이 카드 옆이라 옮기지 않음");
  assert.match(hud, /c\.insertBefore\(gp, this\.ic\.acts\);\s*if \(gp\.getBoundingClientRect\(\)\.height < h \* GIFT_IN_MIN\) this\.bondBar\.prepend\(gp\);/, "카드 안에서 판이 카드 위에 있을 때의 60%도 안 되면 도로 카드 위(360×640 크기 120%: 115 → 38px)");
  assert.match(hud, /gp\.parentElement === this\.info && \(gp\.hidden \|\| this\.info\.classList\.contains\("mini"\)/, "닫거나 카드를 접으면 판은 제자리로");
  assert.match(hud, /reopen = open && c\.classList\.contains\("mini"\)[\s\S]{0,4000}this\.showBond\(u\); if \(reopen\) this\.placeGift\(\);/, "접힌 카드가 다시 펼쳐지면(⌄ · 건설을 끝냄) 판 자리를 다시 정함 — 선물 판을 연 채 건설에 갔다 오면 카드 위에 쌓여 60%를 넘던 것");
});

test("건설 화면(2-4): 갈래 탭은 밀어 숨기지 않고 줄바꿈 · 좁은 세로 폰 도구 막대는 아이콘만(이름은 aria-label) · 칸 44px", () => {
  const html = src("index.html"), hud = src("src/ui/hud.js");
  assert.match(html, /html\[data-form="portrait"\] #ebar:has\(> \.ecats:not\(\[hidden\]\)\) \{ flex-wrap: wrap;/, "세로 폰: 탭이 보조 줄 위 한 줄을 통째로");
  assert.match(html, /html\[data-form="portrait"\] #ebar \.ecats \{ flex: 1 0 100%; flex-wrap: wrap; overflow-x: visible;/);
  assert.match(html, /html\[data-form="landscape"\] #ebar \.ecats \{ max-width: calc\(272\*var\(--u\)\); flex-wrap: wrap; overflow-x: visible; \}/);
  assert.match(hud, /root\.toggleAttribute\("data-tight", f === "portrait" && innerWidth \/ k < 380\)/, "크기(%)를 나눈 폭으로 판단 — 390폭도 크게 하면 아이콘만");
  assert.match(html, /html\[data-form="portrait"\]\[data-tight\] #tools \.tbtn \.ts \{ display: none; \}/);
  assert.match(hud, /b\.setAttribute\("aria-label", label\)/, "아이콘만이어도 도구 이름은 읽어 줌");
});
