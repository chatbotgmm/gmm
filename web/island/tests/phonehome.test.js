// 갈매폰 홈(폰 개편 #46 P1): 홈 배치 · 배지 규칙 · 은행 「!」 · 배경 16가지 · 위젯 · 끌어 닫기 · index.html 뼈대. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as H from "../src/ui/phoneHome.js";
import { APPS_ALWAYS, APP_WHEN } from "../src/ui/appUnlock.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const hud = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8");

test("홈 배치(개편 R1): 독은 전화, 메시지, 끼룩, 은행 · 격자는 할 일, 갈매마켓, 배낭, 카메라, 마을 별, 비밀 수첩, 도감, 설정 · 생긴 앱만 빈칸 없이", () => {
  assert.deepEqual(H.DOCK_APPS, ["phone", "msg", "kiruk", "bank"]);
  assert.deepEqual(H.GRID_APPS, ["wish", "market", "bag", "camera", "town", "story", "dex", "settings", "parcel", "nb", "wx", "ship"]);
  const fresh = H.homeLayout(new Set(APPS_ALWAYS));
  assert.deepEqual(fresh.dock, ["phone", "msg", "kiruk"], "새 섬: 은행 칸은 비우고 셋");
  assert.deepEqual(fresh.grid, ["wish", "camera", "settings"], "생긴 것만 앞으로 당김");
  assert.equal(fresh.rows, 1);
  const all = H.homeLayout([...APPS_ALWAYS, ...Object.keys(APP_WHEN), "story"]);
  assert.deepEqual(all.dock, H.DOCK_APPS);
  assert.deepEqual(all.grid, H.GRID_APPS, "모두 생기면 설계 차례 그대로");
  assert.equal(all.rows, 3, "격자 세 줄(🎈 하늘 택배 · 🕊️ 이웃 섬 · ☁️ 날씨 부탁 · ⚓ 무역선까지, #104)"); assert.equal(all.pages.length, 1);
  assert.deepEqual(H.homeLayout([]).pages, [[]]);
  for (const a of [...H.DOCK_APPS, ...H.GRID_APPS]) assert.ok(H.APP_NAMES[a] && H.APP_ICONS[a], a);
  assert.ok(!H.GRID_APPS.includes("build"), "🏠 건설은 홈에 없음");
  for (const a of [...APPS_ALWAYS, ...Object.keys(APP_WHEN)]) assert.ok(H.DOCK_APPS.includes(a) || H.GRID_APPS.includes(a), `${a}는 홈 어딘가에`);
  for (const gone of ["gulls", "news", "rel", "decor", "summon", "files", "help"]) assert.ok(![...H.DOCK_APPS, ...H.GRID_APPS].includes(gone), `${gone}는 홈에서 빠짐`);
  // index.html 홈 단추가 표와 같은 차례
  const home = html.slice(html.indexOf('<div id="pageHome"'), html.indexOf('\n    <div id="page', html.indexOf('<div id="pageHome"')));
  const grid = [...home.slice(home.indexOf("phgrid"), home.indexOf('class="dock"')).matchAll(/data-app="(\w+)"/g)].map(m => m[1]).filter(a => a !== "build");
  const dock = [...home.slice(home.indexOf('class="dock"')).matchAll(/data-app="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(grid, H.GRID_APPS); assert.deepEqual(dock, H.DOCK_APPS);
  for (const a of [...H.DOCK_APPS, ...H.GRID_APPS]) assert.match(home, new RegExp(`data-app="${a}"( hidden)?><span>${H.APP_ICONS[a]}</span>${H.APP_NAMES[a]}</button>`), `${a} 단추 글이 표와 같음`);
});

test("옛 앱 id → 새 앱: 갈매미와 관계도는 전화, 소식은 메시지, 꾸미기는 배낭 · 안쪽 화면(소환, 저장, 도움말, 지난 알림)은 그대로 열림", () => {
  assert.equal(H.appIdOf("gulls"), "phone"); assert.equal(H.appIdOf("rel"), "phone"); assert.equal(H.appIdOf("news"), "msg"); assert.equal(H.appIdOf("decor"), "bag");
  for (const a of ["bank", "wish", "dex", "summon", "files", "help", "log", "story", "mon", null]) assert.equal(H.appIdOf(a), a, `${a}는 그대로`);
  assert.equal(H.appIdOf("menu"), "settings", "없앤 제어 센터가 예전 저장에 남아 있어도 설정으로"); assert.ok(!("menu" in H.APP_NAMES), "제어 센터 앱 없음");
  assert.deepEqual(H.INNER_APPS, { summon: "phone", files: "settings", help: "settings", log: "msg" });
  for (const [a, home] of Object.entries(H.INNER_APPS)) { assert.ok(H.APP_NAMES[a], a); assert.ok(H.DOCK_APPS.includes(home) || H.GRID_APPS.includes(home), `${a}는 ${home} 안에서`); }
  // hud: 모든 화면 id에 페이지가 있고 index.html에 그 페이지가 있음, 옛 페이지는 없음
  const pages = hud.match(/const HUD_PAGES = \{([^}]*)\}/)[1];
  for (const a of [...H.DOCK_APPS, ...H.GRID_APPS, ...Object.keys(H.INNER_APPS)]) { const m = pages.match(new RegExp(`\\b${a}: "(\\w+)"`)); assert.ok(m, `${a} 페이지`); assert.match(html, new RegExp(`id="${m[1]}"`), `${m[1]}가 index.html에`); }
  for (const old of ["pageRel", "pageNews", "pageDecor", "pageMenu"]) assert.ok(!html.includes(`id="${old}"`), `${old} 없음`);
  assert.match(hud, /app = appIdOf\(app\); from = appIdOf\(from\);/, "openApp이 옛 id를 새 id로");
});

test("앱 이름: 짧고 가운뎃점·괄호 없음(전화, 메시지, 끼룩, 갈매마켓, 배낭, 도감)", () => {
  assert.equal(H.APP_NAMES.phone, "전화"); assert.equal(H.APP_NAMES.msg, "메시지"); assert.equal(H.APP_NAMES.kiruk, "끼룩"); assert.equal(H.APP_NAMES.market, "갈매마켓");
  assert.equal(H.APP_NAMES.bag, "배낭"); assert.equal(H.APP_NAMES.camera, "카메라"); assert.equal(H.APP_NAMES.dex, "도감"); assert.equal(H.APP_ICONS.dex, "📖"); assert.equal(H.APP_ICONS.camera, "📷");
  for (const [k, v] of Object.entries(H.APP_NAMES)) { assert.ok(!/[·()]/.test(v), `${k}: ${v}`); assert.ok(v.length <= 5, `${k}: ${v}`); }
});

test("배지: 숫자 > 점 > 새 앱, 한 아이콘에 하나 · 9를 넘으면 9+ · 마을 별, 갈매마켓, 끼룩, 카메라는 배지 없음 · 🥚 부를 수 있는 수는 📞 전화에", () => {
  assert.deepEqual(H.appBadge({ count: 3, dot: true, fresh: true }), { kind: "count", text: "3" });
  assert.deepEqual(H.appBadge({ dot: true, fresh: true }), { kind: "dot", text: "" });
  assert.deepEqual(H.appBadge({ fresh: true }), { kind: "new", text: "새 앱" });
  assert.equal(H.appBadge({}), null);
  assert.equal(H.badgeNum(9), "9"); assert.equal(H.badgeNum(10), "9+"); assert.equal(H.badgeNum(57), "9+");
  const b = H.homeBadges({ act: 12, summon: 1, story: 2, bankAlert: true, newNews: true, newDex: true, fresh: new Set(["town", "market", "dex", "bag"]) });
  assert.deepEqual(b.wish, { kind: "count", text: "9+" }); assert.deepEqual(b.phone, { kind: "count", text: "1" }); assert.deepEqual(b.story, { kind: "count", text: "2" });
  assert.deepEqual(b.bank, { kind: "count", text: "!" }); assert.deepEqual(b.msg, { kind: "dot", text: "" });
  assert.deepEqual(b.dex, { kind: "dot", text: "" }, "새로 모은 점이 「새 앱」보다 먼저");
  assert.deepEqual(b.bag, { kind: "new", text: "새 앱" });
  assert.deepEqual(b.town, { kind: "new", text: "새 앱" }, "정보만 있는 앱도 새 앱 꼬리표는 달림"); assert.equal(H.homeBadges({ act: 3 }).town, undefined);
  assert.equal(b.kiruk, undefined); assert.equal(b.camera, undefined); assert.equal(b.summon, undefined, "소환은 홈 아이콘이 없음");
  assert.equal(H.homeBadges({}).wish, undefined, "할 게 없으면 배지 없음");
});

test("📱 버튼: 앱 숫자 배지의 합(9+), 숫자가 없으면 다른 배지가 있을 때만 점", () => {
  assert.deepEqual(H.phoneBtnBadge(H.homeBadges({ act: 2, summon: 1 })), { count: 3, text: "3", dot: false });
  assert.deepEqual(H.phoneBtnBadge(H.homeBadges({ act: 8, summon: 4 })), { count: 12, text: "9+", dot: false });
  assert.deepEqual(H.phoneBtnBadge(H.homeBadges({ newNews: true })), { count: 0, text: "", dot: true });
  assert.deepEqual(H.phoneBtnBadge(H.homeBadges({ bankAlert: true })), { count: 0, text: "", dot: true }, "은행 「!」는 숫자가 아니라 점");
  assert.deepEqual(H.phoneBtnBadge({}), { count: 0, text: "", dot: false });
});

test("은행 「!」: 금고가 바닥이고 이번 날 더 찍을 수 있을 때만", () => {
  const w = (state, left, economy = true) => ({ economy, vaultState: () => state, printLeft: () => left });
  assert.equal(H.bankAlertOf(w("empty", 300)), true);
  assert.equal(H.bankAlertOf(w("empty", 0)), false, "다 찍은 뒤엔 누를 게 없음");
  assert.equal(H.bankAlertOf(w("low", 300)), false); assert.equal(H.bankAlertOf(w("ok", 300)), false);
  assert.equal(H.bankAlertOf(w("empty", 300, false)), false, "은행이 없는 옛 섬"); assert.equal(H.bankAlertOf(null), false);
});

test("배경 화면: 때 × 계절 16가지가 모두 다르고, 상태 막대 글과 아이콘 이름 글은 바탕 위 4.5:1 넘게", () => {
  const keys = new Set();
  for (const s of ["spring", "summer", "autumn", "winter"]) for (const t of H.TODS) {
    const wp = H.wallpaperOf(s, t); keys.add(wp.top + wp.mid + wp.bot);
    for (const c of [wp.top, wp.mid, wp.bot, wp.sea]) assert.match(c, /^#[0-9a-f]{6}$/);
    assert.ok(H.contrast(wp.top, wp.ink) >= 4.5, `${s} ${t} 상태 막대 ${H.contrast(wp.top, wp.ink).toFixed(2)}`);
    assert.ok(H.contrast(wp.mid, wp.label) >= 4.5, `${s} ${t} 아이콘 이름 ${H.contrast(wp.mid, wp.label).toFixed(2)}`);
    assert.equal(wp.orb, t === "night" ? "moon" : "sun"); assert.equal(wp.stars, t === "night");
  }
  assert.equal(keys.size, 16);
  assert.equal(H.wallpaperOf("winter", "night").ink, H.INK_LIGHT, "밤은 흰 글"); assert.equal(H.wallpaperOf("summer", "day").ink, H.INK_DARK, "낮은 짙은 글");
  assert.equal(H.wallpaperOf("모름", "모름").key, "spring-day");
  assert.ok(Math.abs(H.contrast("#000000", "#ffffff") - 21) < 1e-9);
});

test("때: 밤(마을 규칙)이 먼저, 9시 전 새벽, 17시부터 노을, 그 밖 낮", () => {
  assert.equal(H.todOf(13, true), "night"); assert.equal(H.todOf(6.5), "dawn"); assert.equal(H.todOf(8.99), "dawn"); assert.equal(H.todOf(9), "day");
  assert.equal(H.todOf(16.99), "day"); assert.equal(H.todOf(17), "dusk"); assert.equal(H.todOf(NaN), "day");
});

test("상태 막대 글: 시각은 HH:MM만, 날씨는 아이콘만", () => {
  assert.equal(H.phoneClock("☀️ 08:53"), "08:53"); assert.equal(H.phoneClock("🌙 11/29 22:02 ×60"), "22:02"); assert.equal(H.phoneClock(undefined), "");
  assert.equal(H.weatherShort("🍂 가을 · ☁️ 흐림"), "🍂☁️"); assert.equal(H.weatherShort("❄️ 겨울 · 🌨️ 눈 · 🌈 무지개"), "❄️🌨️🌈"); assert.equal(H.weatherShort("❄️ 겨울 · ☀️ 맑음", true), "❄️🌙", "밤엔 해 대신 달"); assert.equal(H.weatherShort("❄️ 겨울 · ☀️ 맑음"), "❄️☀️");
});

test("위젯: 마을 n일째 · 갈매미 · 다 지은 집 · 별 · 다음 목표와 막대(have/need가 있을 때만), 글은 이스케이프", () => {
  const b = (id, house, done) => ({ id, house, done });
  const w = { time: 600 * 11 + 5, units: [{}, {}, {}], fame: { stars: 2 }, buildings: new Map([[1, b(1, true, true)], [2, b(2, true, false)], [3, b(3, false, true)]]) };
  const v = H.widgetOf(w, { icon: "🎯", label: "장식 <짓기>", have: 1, need: 3 }, { isHouse: x => x.house, isDone: x => x.done });
  assert.deepEqual(v, { day: 12, gulls: 3, houses: 1, stars: 2, goal: "🎯 장식 <짓기>", ratio: 1 / 3 });
  const h = H.widgetHtml(v);
  assert.match(h, /마을 <b>12일째<\/b>/); assert.ok(!/오늘의 마을/.test(h), "머리 글은 「마을 n일째」(기기 시각과 섞이지 않게)");
  assert.match(h, /🐦 3마리/); assert.match(h, /🏠 1채/); assert.match(h, /★★☆☆☆/); assert.match(h, /장식 &lt;짓기&gt;/); assert.match(h, /width:33%/);
  const none = H.widgetOf({ time: 0 }, null); assert.deepEqual(none, { day: 1, gulls: 0, houses: 0, stars: 0, goal: "", ratio: null });
  assert.ok(!/pw-bar|pw-goal/.test(H.widgetHtml(none)));
  assert.ok(!/[·()]/.test(H.widgetHtml(v).replace(/style="[^"]*"/g, "").replace(/<[^>]+>/g, "")), "위젯 글에 가운뎃점·괄호 없음");
});

test("끌어 내려 닫기: 25% 넘게, 또는 빠르게 24px 넘게", () => {
  assert.equal(H.dragCloses(220, 0.1, 800), true); assert.equal(H.dragCloses(190, 0.1, 800), false);
  assert.equal(H.dragCloses(40, 0.9, 800), true); assert.equal(H.dragCloses(20, 2, 800), false, "살짝 튕긴 건 닫지 않음");
});

test("index.html 뼈대: 상태 막대·머리 막대·홈 막대 · 격자 차례 = GRID_APPS · 독 차례 = DOCK_APPS · 닫기 막대 없음 · J1은 그대로", () => {
  const ph = html.slice(html.indexOf('<div id="phone"'), html.indexOf('<div id="confirm"'));
  for (const id of ["psTime", "psWx", "psVault", "psBell", "phoneBack", "phoneTitle", "phoneHomeBar", "phoneClose", "phoneWidget", "stats"]) assert.match(ph, new RegExp(`id="${id}"`), id);
  assert.ok(!/phoneCloseBar|sclose/.test(ph), "아래 「✕ 닫기」 막대는 없앰"); assert.ok(!/phoneCloseBar/.test(hud));
  const grid = ph.slice(ph.indexOf('class="agrid phgrid"'), ph.indexOf('class="dock"'));
  assert.deepEqual([...grid.matchAll(/data-app="(\w+)"/g)].map(m => m[1]).filter(a => a !== "build"), H.GRID_APPS);
  const dock = ph.slice(ph.indexOf('class="dock"'), ph.indexOf("</div>", ph.indexOf('class="dock"')));
  assert.deepEqual([...dock.matchAll(/data-app="(\w+)"/g)].map(m => m[1]), H.DOCK_APPS);
  for (const m of ph.matchAll(/data-app="(\w+)"><span>([^<]+)<\/span>([^<]+)<\/button>/g)) { assert.equal(m[3], H.APP_NAMES[m[1]], `${m[1]} 이름`); assert.equal(m[2], H.APP_ICONS[m[1]], `${m[1]} 아이콘`); }
  assert.ok(!/class="agroup"/.test(ph), "묶음 셋(주민·마을 살림·갈매폰)은 한 격자로");
  // J1 열림 스프링은 그대로, 앱 확대는 같은 주스 묶음 안(움직임 줄이기·효과 끄기면 빠짐)
  const ju = html.slice(html.indexOf("✨ 게임 주스(render/juice.js)"), html.indexOf("</style>", html.indexOf("✨ 게임 주스(render/juice.js)")));
  assert.match(ju, /@keyframes juSheetUp \{ from \{ transform: translateY\(calc\(56\*var\(--u\)\)\); \} \}/);
  assert.match(ju, /#phone:not\(\[hidden\]\) > \.card \{ animation: juSheetIn 260ms var\(--ju-sheet\) both; \}/);
  assert.match(ju, /@keyframes juZoom \{ from \{ transform: translate\(var\(--zx, 0px\), var\(--zy, 0px\)\) scale\(\.2\); opacity: \.4; \} \}/);
  assert.match(ju, /:where\(html:not\(\[data-juice="off"\]\):not\(\[data-motion="reduce"\]\)\) #phone \.sbody\.pz-in \{ animation: juZoom 240ms/);
  assert.ok(ju.indexOf("juZoom") > ju.indexOf("@media (prefers-reduced-motion: no-preference)"));
  assert.match(html, /html:is\(\[data-juice="off"\], \[data-motion="reduce"\]\) #phone \.sbody:is\(\.pz-in, \.pz-back\) \{ animation: pzFade 120ms ease-out; \}/, "줄이면 투명도만");
});

test("hud.js 위임: 껍데기·배지·뒤로·닫기·5Hz만 몇 줄로", () => {
  assert.match(hud, /this\.shell = new PhoneShell\(this\);/);
  assert.match(hud, /this\.shell\?\.onApp\(app, this\.appFrom\);/);
  assert.match(hud, /if \(this\.shell\?\.back\(\) \|\| this\.bankUI\?\.back\(\)\) return;/, "설정 쪽 → 목록, 은행 찍기 판 → 닫기가 앱 뒤로보다 먼저");
  assert.match(hud, /this\.shell\?\.drawBadges\(\{ act: now\.act, summon: now\.summon, story, bankAlert, newNews, newDex, msg: now\.msg, kiruk, fresh: this\.appsFresh \}\)/, "개편 R2: 💬 안 읽은 대화방 수");
  assert.match(hud, /this\.drawBadges\(\); this\.shell\?\.tick\(\);/);
  assert.ok(!/"📰 소식지"\s*,|"🎯 목표 · 소원"/.test(hud), "옛 앱 제목 표가 남지 않음");
});

test("화면 글 크기·누르는 칸: 갈매폰 2 CSS는 글자 토큰(--fs-*)과 누르는 칸 토큰(--hit, --hit-sm)을 쓰고 px 글자 크기는 13 밑으로 안 씀", () => {
  const css = html.slice(html.indexOf("📱 갈매폰 2(폰 개편 #46"), html.indexOf("✨ 게임 주스(render/juice.js)"));
  assert.ok(css.length > 1000);
  for (const m of css.matchAll(/font-size: calc\((\d+)\*var\(--u\)\)/g)) assert.ok(+m[1] >= 13, `글자 ${m[1]}px`);
  for (const m of css.matchAll(/font-size: (\d+)px/g)) assert.ok(+m[1] >= 13, `글자 ${m[1]}px`);
  assert.match(css, /#phone \.ps-bell \{[^}]*min-width: var\(--hit-sm\); min-height: var\(--hit-sm\);/, "🔔 44px");
  assert.match(css, /#phone \.ps-vault \{ min-height: var\(--hit-sm\);/);
  assert.match(css, /#phone \.phomebar \{[^}]*min-height: var\(--hit-sm\);/, "홈 막대 누르는 칸 44px");
  assert.match(css, /\.k-row \{[^}]*min-height: max\(var\(--hit\), calc\(56\*var\(--u\)\)\);/);
  assert.match(css, /\.k-segb \{[^}]*min-height: var\(--hit-sm\);/);
  assert.match(css, /body:has\(> #phone:not\(\[hidden\]\)\) :is\(#chips, #phoneBtn\) \{ visibility: hidden; \}/, "폰을 연 동안 위쪽 칩 숨김");
  assert.match(css, /min\(calc\(828\*var\(--u\)\), calc\(100dvh - 48\*var\(--u\)\)\)/, "PC: 줄이지 않고 높이만 자름");
});
