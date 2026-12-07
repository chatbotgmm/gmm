// 🔑 대사 핵심 낱말 강조(ui/talkKeys.js): 한 줄 2개까지 · 조사는 밖 · 이스케이프 · 사전 낱말 · 낱말 조각은 안 함 · 쓰는 곳 연결 · 강조색 대비
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kwSegs, kwHtml, kwPlain, kwCut, kwDict, kwStaticWords, KW_MAX } from "../src/ui/talkKeys.js";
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
  assert.deepEqual([...D.names].sort(), ["<i>&", "보리", "톳"].sort());
});

test("조사는 강조 밖: <b>등대 문</b>을", () => {
  assert.equal(kwHtml("등대 문을 고쳤다며?", D), '<b class="kw">등대 문</b>을 고쳤다며?');
  assert.equal(kwHtml("보리야, 카페에 가자", D), '<b class="kw">보리</b>야, <b class="kw">카페</b>에 가자');
  assert.deepEqual(keys("톳은 바다 유리를 좋아해"), ["톳", "바다 유리"]);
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
