// 🔑 대사 핵심 낱말 강조(ui/talkKeys.js): 한 줄 2개까지 · 조사는 밖 · 이스케이프 · 사전 낱말 · 낱말 조각은 안 함 · 쓰는 곳 연결 · 강조색 대비
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kwSegs, kwHtml, kwPlain, kwCut, kwDict, kwStaticWords, kwAmbigName, kwCommonWord, KW_MAX } from "../src/ui/talkKeys.js";
import { GULL_NAMES } from "../src/data/gullNames.js";
import { TOPIC_LINES, SAY_LINES } from "../src/world/talk.js";
import { BUILDINGS, ITEMS } from "../src/data/catalog.js";
import { CROPS } from "../src/world/farmHand.js";
import { msgThreadHtml } from "../src/ui/homeApps.js";
import { postMsg } from "../src/world/messages.js";

const D = kwDict({ units: [{ name: "보리" }, { name: "톳" }, { name: "<i>&" }] });
const keys = (t, d = D, o) => kwSegs(t, d, o).filter(g => g.k).map(g => g.t);

test("사전: 건물 · 물건 · 작물 · 이야기 고칠 곳 · 보름 할머니가 들어 있고 흔한 말은 빠짐", () => {
  const W = kwStaticWords();
  for (const n of [BUILDINGS.cafe.name, ITEMS.find(i => i.id === "pearl").name, CROPS.carrot.name, "등대 문", "보름 할머니"]) assert.ok(W.has(n), n);
  assert.ok(!W.has("다리") && !W.has("밭"), "흔한 말 · 한 글자 낱말은 빠짐");
  assert.deepEqual([...D.names].sort(), ["<i>&", "보리"].sort(), "한 글자 이름(톳)은 흔한 낱말과 헷갈려 names에서 빠짐");
});

test("조사는 강조 밖: <b>등대 문</b>을", () => {
  assert.equal(kwHtml("등대 문을 고쳤다며?", D), '<b class="kw">등대 문</b>을 고쳤다며?');
  assert.equal(kwHtml("보리야, 카페에 가자", D), '<b class="kw">보리</b>야, <b class="kw">카페</b>에 가자');
  assert.deepEqual(keys("톳은 바다 유리를 좋아해"), ["바다 유리"], "한 글자 이름은 sure일 때만");
  assert.deepEqual(keys("톳은 바다 유리를 좋아해", kwDict({ units: [{ name: "톳" }] }, { sure: ["톳"] })), ["톳", "바다 유리"]);
});

test("한 줄에 많아야 2개: 표시 → 🪙 금액 → 이름 → 낱말 차례", () => {
  const t = "보리야, 카페에서 진주랑 🪙 30 받았어";
  assert.deepEqual(keys(t), ["보리", "🪙 30"]);
  assert.equal(keys("카페 잡화점 우체국 시장 저장고").length, KW_MAX);
  assert.deepEqual(keys("카페 잡화점 우체국", D, { max: 1 }), ["카페"]);
  assert.deepEqual(keys("**비밀** 얘기야, 보리랑 카페에서", D), ["비밀", "보리"]);
});

test("긴 낱말 먼저, 낱말 조각은 안 함", () => {
  assert.deepEqual(keys("황금 도토리를 주웠어"), ["황금 도토리"]);
  assert.deepEqual(keys("보름달이 떴네"), [], "보름 + 달");
  assert.deepEqual(keys("다리가 예전 같지 않구나"), []);
  assert.deepEqual(keys("새보리 밭"), [], "앞이 한글이면 조각");
});

test("「」 안 말은 괄호 밖으로 강조, ** 표시는 걷어 냄, 글은 그대로", () => {
  assert.equal(kwHtml("「꼭」 지켜", D), '「<b class="kw">꼭</b>」 지켜');
  assert.equal(kwPlain("**비밀** 얘기", D), "비밀 얘기");
  for (const t of ["보리야, 카페에서 진주랑 🪙 30 받았어", "등대 문을 고쳤다며? 안에 내 찻잔이 아직 있을 게다", "그냥 말"]) assert.equal(kwPlain(t, D), t, "강조해도 읽히는 글은 같음");
});

test("이스케이프: 이름 · 글에 <, &, \" 가 있어도 태그로 안 읽힘", () => {
  const h = kwHtml('<i>&가 "<script>" 했어', D);
  assert.equal(h, '<b class="kw">&lt;i&gt;&amp;</b>가 &quot;&lt;script&gt;&quot; 했어');
  assert.ok(!/<(?!\/?b[ >])/.test(h), "b 말고 다른 태그 없음");
  assert.equal(kwHtml("", D), ""); assert.equal(kwHtml(null, D), "");
});

test("한 글자씩 자르기: 조각 모양 그대로 앞에서 n글자", () => {
  const s = kwSegs("보리야 🪙 30", D);
  assert.deepEqual(kwCut(s, 1), [{ t: "보", k: true }]);
  assert.deepEqual(kwCut(s, 4).map(g => g.t).join(""), "보리야 ");
  assert.equal(kwCut(s).map(g => g.t).join(""), "보리야 🪙 30");
});

test("메시지 대화방 말풍선에 강조가 들어가고 이름은 이스케이프", () => {
  const u = { unitId: 7, name: "보리", jobId: "fisher" }, w = { time: 0, units: [u], msgs: undefined };
  w.msgs = { rooms: {}, calls: { log: [] } };
  postMsg(w.msgs, "u:7", { icon: "🐦", text: "카페 앞에서 진주 주웠어 <b>" }, Date.now());
  const h = msgThreadHtml(w, "u:7");
  assert.match(h, /<b class="kw">카페<\/b> 앞에서 <b class="kw">진주<\/b> 주웠어 &lt;b&gt;/);
});

test("쓰는 곳 연결: 이야기 말 줄 · 통화 카드 말 줄 · 강조색 토큰", () => {
  const tv = readFileSync(new URL("../src/ui/talkView.js", import.meta.url), "utf8"), hud = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8"), html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(tv, /kwFill\(this\.text, kwCut\(segs, i\)\)/); assert.match(tv, /\.tk-text \.kw \{ font-weight: 800; color: var\(--c-kw/);
  assert.match(hud, /kwFill\(p, kwSegs\(l, kwDict\(this\.world\)\)\)/);
  assert.match(html, /--c-kw: var\(--c-accent-press\)/); assert.match(html, /--c-kw-dark: var\(--c-accent-soft-2\)/);
  assert.match(html, /:is\(#callBand, #talkCall\) \.cb-lines \.kw \{ color: var\(--c-kw-dark\); \}/);
});

test("강조색 대비 4.5:1 이상(밝은 말 상자 · 말풍선 · 어두운 통화 카드)", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const tok = n => html.match(new RegExp(`--${n}: (#[0-9a-f]{6})`))[1];
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const light = tok("c-accent-press"), dark = tok("c-accent-soft-2");
  for (const bg of ["#fffaf2", "#ffffff", "#fff6dc", "#fdeceb", "#eaf6ec"]) assert.ok(cr(light, bg) >= 4.5, `${light} on ${bg}: ${cr(light, bg).toFixed(2)}`);
  // 통화 카드: rgba(34,30,26,.94) 위 말 줄 rgba(255,255,255,.12) → 뒤가 흰 섬일 때가 가장 밝음(#484542)
  for (const bg of ["#2f2c28", "#484542", "#3b3734"]) assert.ok(cr(dark, bg) >= 4.5, `${dark} on ${bg}: ${cr(dark, bg).toFixed(2)}`);
});

test("흔한 낱말과 같은 이름(파도 · 바람 · 만두)은 써 둔 대사에서 강조되지 않음, 코드로 넣은 줄(sure)에서는 강조", () => {
  for (const n of ["파도", "바람", "만두"]) assert.ok(kwAmbigName(n), n);
  assert.ok(!kwAmbigName("보리") && !kwAmbigName("<i>&"), "대사에 낱말로 안 나오는 이름은 그대로 강조");
  const all = kwDict({ units: GULL_NAMES.map(name => ({ name })) });
  assert.deepEqual(keys("목이 따끔해… 파도 소리가 듣고 싶어.", all), []);
  assert.deepEqual(keys("축제 날엔 바다도 들떠서 파도가 높아.", all), ["축제"], "축제(게임 낱말)만, 파도는 이름으로 안 잡힘");
  // 써 둔 대사 전체: 이름 60개를 다 넣어도 이름 없이 셀 때와 강조 줄 수가 같음(이름이 낱말을 가로채지 않음)
  const lines = []; const walk = v => { if (typeof v === "string") lines.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") Object.values(v).forEach(walk); };
  walk(TOPIC_LINES); walk(SAY_LINES);
  const hit = d => lines.filter(l => kwSegs(l, d).some(g => g.k)).length;
  assert.equal(hit(all), hit(kwDict({ units: [] })));
  // 소문 줄처럼 이름이 코드로 들어간 줄: sure로 넘기면 강조(조사는 밖)
  const w = { units: [{ name: "파도" }, { name: "바람" }] };
  assert.equal(kwHtml("파도가 감기에 걸렸대.", kwDict(w, { sure: ["파도", "바람"] })), '<b class="kw">파도</b>가 감기에 걸렸대.');
  assert.deepEqual(keys("파도가 감기에 걸렸대.", kwDict(w, { sure: ["없는이름"] })), [], "마을에 없는 이름은 sure여도 안 함");
});

test("한 글자 끝말(요 · 네 · 야 · 아)은 뒤가 한글이 아닐 때만: 등대지기 · 진주요리는 조각", () => {
  assert.deepEqual(keys("등대지기가 됐어"), []);
  assert.deepEqual(keys("등대야!"), ["등대"]);
  assert.deepEqual(keys("등대요리라니"), []);
  assert.deepEqual(keys("보름이 지나면"), [], "보름(15일)은 사전에서 빠짐 · 보름 할머니는 그대로");
  assert.deepEqual(keys("보름 할머니가 그러셨어"), ["보름 할머니"]);
  assert.deepEqual(keys("보리씨, 안녕"), ["보리"], "씨 · 님은 이름 뒤에서만");
});

test("사전은 데이터에서: 직업 · 계절 축제 · 고향 섬 · 옷 · 배낭 품목 · 게임 낱말이 들어 있음", async () => {
  const { JOBS, CLOTHES } = await import("../src/data/catalog.js"), { FESTIVALS } = await import("../src/world/festival.js");
  const { HOMETOWNS } = await import("../src/data/guests.js"), { BAG_ICON, bagName } = await import("../src/ui/bagView.js");
  const W = kwStaticWords();
  for (const j of Object.values(JOBS)) assert.ok(W.has(j.name), j.name);
  for (const f of Object.values(FESTIVALS)) assert.ok(W.has(f.name), f.name);
  for (const h of HOMETOWNS) assert.ok(W.has(h), h);
  for (const c of Object.values(CLOTHES)) assert.ok(W.has(c.name), c.name);
  for (const id of Object.keys(BAG_ICON)) assert.ok(W.has(bagName(id)), bagName(id));
  for (const n of ["반짝이", "꿈방울", "축제", "갈매미섬"]) assert.ok(W.has(n), n);
  assert.ok(!W.has("소원"), "소원은 대사에서 거의 일상어(소원을 빌어)라 뺌");
});

test("흔한 일반어는 사전에 안 들어감(한 글자 · 두 글자 일반어)", () => {
  const W = kwStaticWords();
  for (const n of ["물", "집", "돈", "돌", "철", "나무", "바다", "마을", "하늘", "봄", "보름", "다리", "밭"]) { assert.ok(!W.has(n), n); assert.ok(kwCommonWord(n), n); }
  assert.ok(!kwCommonWord("카페") && !kwCommonWord("낚시꾼"));
});

test("반짝이: 물건 이름은 강조, 움직씨(반짝이는 · 반짝이네)는 안 함", () => {
  assert.deepEqual(keys("오늘 바닷가에서 반짝이 봤어!"), ["반짝이"]);
  assert.deepEqual(keys("반짝이를 하나씩 닦으면 마음이 차분해져."), ["반짝이"]);
  assert.deepEqual(keys("제일 반짝이는 데 같이 가 보자!"), []);
  assert.deepEqual(keys("물방울도 반짝이네!"), []);
  assert.deepEqual(keys("젖은 깃털도 반짝이거든!"), []);
  assert.deepEqual(keys("반짝반짝이야"), [], "앞이 한글이면 조각");
  assert.deepEqual(keys("숟가락도 문고리도 다 반짝이야!"), [], "빗대는 말");
  assert.deepEqual(keys("헤헤~ 쉬는 것도 축제야~"), [], "축제도 빗대는 말(축제야)은 안 함");
  assert.deepEqual(keys("비 와도 축제는 축제야!"), ["축제"]);
  assert.deepEqual(keys("별똥별 보이면 네 소원도 빌어 줄게."), []);
});

test("이름이 더 긴 사전 낱말을 가로채지 않음(꼬마 당근 · 소라 껍데기 · 야광 해초)", () => {
  const d = kwDict({ units: [{ name: "꼬마" }, { name: "소라" }, { name: "해초" }] });
  assert.deepEqual(keys("꼬마 당근 심자", d), ["꼬마 당근"]);
  assert.deepEqual(keys("소라 껍데기 주웠어", d), ["소라 껍데기"]);
  assert.deepEqual(keys("야광 해초 봤어", d), ["야광 해초"]);
  assert.deepEqual(keys("꼬마가 왔어", d), ["꼬마"], "이름만 있을 땐 그대로 이름");
});

test("꿈방울 금액과 직업 · 축제 이름", () => {
  assert.deepEqual(keys("🫧 꿈방울 3개가 있어야 찍어요"), ["🫧 꿈방울 3개"]);
  assert.deepEqual(keys("꿈방울 12개 모았어"), ["꿈방울 12개"]);
  assert.deepEqual(keys("꿈방울이 반짝여"), ["꿈방울"]);
  assert.deepEqual(keys("낚시꾼 일에도 밀물 썰물이 있어."), ["낚시꾼"]);
  assert.deepEqual(keys("봄꽃 축제 밤엔 불빛이 예뻐."), ["봄꽃 축제"], "긴 낱말 먼저: 봄꽃 축제 > 축제");
  assert.deepEqual(keys("조개섬에서 온 엽서야"), ["조개섬"]);
});

test("사전을 넓혀도 한 줄에 많아야 2개(써 둔 대사 전체를 채워 넣어 셈)", async () => {
  const { fill, TALK_SAMPLE } = await import("../src/world/talk.js");
  const lines = []; const walk = v => { if (typeof v === "string") lines.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") Object.values(v).forEach(walk); };
  walk(TOPIC_LINES); walk(SAY_LINES);
  const all = kwDict({ units: GULL_NAMES.map(name => ({ name })) });
  let hit = 0;
  for (const l of lines) { const f = fill(l, TALK_SAMPLE); if (f == null) continue; for (const x of f.split("|")) assert.ok(keys(x, all).length <= KW_MAX, x); }
  // 바닥은 채우지 않은 원문 기준(TALK_SAMPLE 값 하나가 같은 자리를 다 채워 숫자가 부풀기 때문). 넓히기 전 18줄 → 지금 124줄
  for (const l of lines) for (const x of l.split("|")) if (keys(x, all).length) hit++;
  assert.ok(hit >= 100, `원문에서 강조 붙은 말 줄 ${hit}`);
});
