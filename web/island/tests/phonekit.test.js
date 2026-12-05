// 갈매폰 앱 부품(폰 개편 #46 P3): 머리 막대 글 · 나눔 단추 · 목록 줄 · 카드 · 빈 상태 · 타일 · 이스케이프 · 옮긴 앱(설정·저장·도움말·제어 센터). node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as K from "../src/ui/phoneKit.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const page = id => { const i = html.indexOf(`<div id="${id}"`); assert.ok(i > 0, id); const j = html.indexOf('\n    <div id="page', i + 10); return html.slice(i, j > 0 ? j : html.indexOf("</div>\n    </div>", i)); };
const plain = h => h.replace(/<[^>]+>/g, " ");

test("머리 막대 글: 홈에서 연 앱은 「‹ 홈」, 제어 센터에서 연 앱은 「‹ 제어 센터」, 설정 쪽은 「‹ 설정」 + 쪽 이름 · 홈엔 없음", () => {
  assert.deepEqual(K.appBarOf(null), { back: "", title: "" });
  assert.deepEqual(K.appBarOf("bank"), { back: "홈", title: "은행" });
  assert.deepEqual(K.appBarOf("settings", { from: "menu" }), { back: "제어 센터", title: "설정" });
  assert.deepEqual(K.appBarOf("settings", { sub: "sound" }), { back: "설정", title: "소리" });
  assert.deepEqual(K.appBarOf("settings", { sub: "모름" }), { back: "홈", title: "설정" });
  assert.deepEqual(K.appBarOf("menu"), { back: "", title: "제어 센터" });
  assert.deepEqual(K.appBarOf("wish"), { back: "홈", title: "할 일" }); assert.deepEqual(K.appBarOf("msg").title, "메시지"); assert.deepEqual(K.appBarOf("phone").title, "전화"); assert.deepEqual(K.appBarOf("files", { from: "settings" }), { back: "설정", title: "저장" });
  for (const s of Object.values(K.SET_SECTIONS)) assert.ok(!/[·()]/.test(s.name));
});

test("이스케이프: 글·속성 모두, 속성은 data-*·aria-*·role·tabindex만(on* 핸들러는 버림)", () => {
  assert.equal(K.kEsc(`<b a="1">'&`), "&lt;b a=&quot;1&quot;&gt;&#39;&amp;");
  assert.equal(K.kAttrs({ "data-go": 'x"><script>', onclick: "alert(1)", "aria-label": "가", role: "tab", hidden: true, style: "x", "data-off": false }), ` data-go="x&quot;&gt;&lt;script&gt;" aria-label="가" role="tab"`);
  const r = K.kRow({ icon: "<i>", title: "모래 <b>", sub: "a&b", value: "+3", attrs: { "data-x": "1", onmouseover: "bad()" } });
  assert.ok(!/onmouseover|bad\(\)/.test(r)); assert.match(r, /aria-hidden="true">&lt;i&gt;</); assert.match(r, /모래 &lt;b&gt;/); assert.match(r, /a&amp;b/);
  assert.match(K.kEmpty({ title: "<x>", action: { label: "<y>", attrs: { "data-a": "1" } } }), /&lt;x&gt;[\s\S]*&lt;y&gt;/);
  assert.match(K.kSeg([{ v: '"', label: "<" }], '"', { name: "t" }), /data-t="&quot;">&lt;</);
});

test("나눔 단추: 고른 칸만 on + aria-selected, 배지 알약", () => {
  const h = K.kSeg([{ v: "vault", label: "내 금고" }, { v: "log", label: "내역", badge: 2 }], "log", { name: "btab", label: "은행 칸" });
  assert.match(h, /^<div class="k-seg" role="tablist" aria-label="은행 칸">/);
  assert.equal((h.match(/class="k-segb on"/g) || []).length, 1); assert.match(h, /aria-selected="true" data-btab="log">내역 <b class="k-pill">2<\/b>/);
  assert.match(h, /aria-selected="false" data-btab="vault">내 금고</);
});

test("목록 줄: data-*가 있으면 button(› 꺾쇠), 없으면 정적 div · 값 색 · 위험 줄 · 빈 목록은 빈 글", () => {
  const b = K.kRow({ icon: "💾", title: "지금 저장", attrs: { "data-go": "save" } });
  assert.match(b, /^<button type="button" class="k-row" data-go="save">/); assert.match(b, /class="k-chev"/);
  const d = K.kRow({ icon: "🪙", title: "품삯", sub: "모래가 카페를 지어요", value: "−17", tone: "down" });
  assert.match(d, /^<div class="k-row k-static">/); assert.ok(!/k-chev/.test(d)); assert.match(d, /class="k-val k-down">−17</);
  assert.match(K.kRow({ title: "새 섬으로 시작", danger: true, attrs: { "data-x": 1 }, chev: false }), /class="k-row k-danger"/);
  assert.ok(!/k-chev/.test(K.kRow({ title: "x", attrs: { "data-x": 1 }, chev: false })));
  assert.equal(K.kList([]), ""); assert.equal(K.kList([null, undefined]), "");
  const l = K.kList([{ title: "가" }, { title: "나" }], { head: "이 브라우저", foot: "1분마다 저장돼요" });
  assert.match(l, /^<h4 class="k-h">이 브라우저<\/h4><div class="k-list">/); assert.match(l, /<p class="k-foot">1분마다 저장돼요<\/p>$/);
});

test("카드 · 빈 상태(큰 그림 + 굵은 한 줄 + 설명 + 주요 단추 하나) · 타일", () => {
  assert.equal(K.kCard("<b>x</b>", { cls: "bal" }), `<div class="k-card bal"><b>x</b></div>`);
  const e = K.kEmpty({ icon: "🥚", title: "아직 갈매미가 없어요", text: "집 한 채마다 갈매미 한 마리를 부를 수 있어요.", action: { label: "🥚 첫 갈매미 부르기", attrs: { "data-app": "summon" } } });
  assert.match(e, /role="status"/); assert.match(e, /<div class="k-eic" aria-hidden="true">🥚<\/div><b>아직 갈매미가 없어요<\/b><p>/);
  assert.equal((e.match(/<button/g) || []).length, 1); assert.match(e, /class="go k-eact" data-app="summon"/);
  assert.ok(!/<button/.test(K.kEmpty({ title: "x" })));
  assert.match(K.kTile({ icon: "▶", label: "계속하기", wide: true, attrs: { "data-go": "close" } }), /class="k-tile k-wide" data-go="close"/);
});

test("옮긴 앱 ① 제어 센터: 타일(소리·배속·지금 저장·전체 보기·설정·도움말·계속하기), 「지금 저장」은 hud가 #save를 누름", () => {
  const m = page("pageMenu");
  assert.match(m, /class="ccgrid" role="group" aria-label="제어 센터"/);
  for (const g of ["save", "overview", "settings", "help", "close", "home"]) assert.match(m, new RegExp(`data-go="${g}" class="k-tile`), g);
  assert.match(m, /id="qSound" class="k-tile"/); assert.match(m, /id="qSpeed" class="k-tile" hidden/);
  assert.match(m, /data-go="close" class="k-tile k-wide go"/);
  assert.match(readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8"), /else if \(g === "save"\) document\.getElementById\("save"\)\.click\(\);/);
  assert.ok(!/[·()]/.test(plain(m)), "가운뎃점·괄호 없음");
});

test("옮긴 앱 ② 설정: 이용권 카드 + 갈래 목록(쪽 넘김) · 쪽을 열면 목록과 이용권은 숨고 그 판만", () => {
  const s = page("pageSettings");
  assert.match(s, /<div class="stabs k-list" role="group" aria-label="설정 갈래">/);
  const rows = [...s.matchAll(/<button data-stab="(\w+)" class="k-row">/g)].map(m => m[1]); assert.deepEqual(rows, Object.keys(K.SET_SECTIONS));
  for (const [k, v] of Object.entries(K.SET_SECTIONS)) assert.match(s, new RegExp(`data-stab="${k}" class="k-row"><span class="k-ic" aria-hidden="true">${v.icon}</span><span class="k-tx"><b>${v.name}</b>`));
  assert.ok(s.indexOf('id="edBox"') < s.indexOf('class="stabs k-list"'), "이용권 카드가 맨 위");
  assert.match(html, /#phone \.card:not\(\[data-sub\]\) #pageSettings \.spanel \{ display: none !important; \}/);
  assert.match(html, /#phone \.card\[data-sub\] #pageSettings :is\(\.stabs, \.stabs-h, #edBox\) \{ display: none; \}/);
});

test("옮긴 앱 ③ 저장: 무리 목록(자동 저장 · 지금 저장 · 불러오기) + 따로 떨어진 빨간 「새 섬으로 시작」 · ④ 도움말: 처음 안내 카드 + 주제 카드", () => {
  const f = page("pageFiles");
  for (const id of ["cloudBox", "saveInfo", "save", "load", "reset"]) assert.match(f, new RegExp(`id="${id}"`), id);
  assert.match(f, /<button id="save" class="k-row">/); assert.match(f, /<div class="k-list k-gap"><button id="reset" class="k-row k-danger">/);
  assert.ok(!/[·()]/.test(plain(f)));
  const h = page("pageHelp");
  assert.match(h, /<button id="coachAgain" class="k-card k-hero" type="button">/);
  for (const m of h.matchAll(/<summary>([^<]+)/g)) assert.ok(!/[·()]/.test(m[1]), `도움말 주제 이름: ${m[1]}`);
  assert.match(html, /#pageHelp #help \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
});
