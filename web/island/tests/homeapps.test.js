// 개편 R1 앱 화면(ui/homeApps.js) + 연결: 📞 전화 연락처 · 💬 메시지 대화방 · 🎒 배낭 · 곧 열리는 앱 · ⚙️ 설정의 저장과 도움말 · 옛 id · 죽은 링크 없음
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { ITEMS, FURNITURE } from "../src/data/catalog.js";
import { NEWS_DAY_SECS, addNews } from "../src/world/news.js";
import * as A from "../src/ui/homeApps.js";
import { APP_NAMES, DOCK_APPS, GRID_APPS, INNER_APPS, appIdOf } from "../src/ui/phoneHome.js";
import { KEY_LIST } from "../src/ui/keys.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const hud = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8");
const coach = readFileSync(new URL("../src/ui/coach.js", import.meta.url), "utf8");
const fresh = () => World.create(7, seededRandom(3), { wild: true });
/** 태그를 뺀 보이는 글 */
const text = h => h.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ");
/** 새 플레이어 글 규칙: 가운뎃점과 괄호 없음 */
const clean = (h, what) => { const t = text(h); assert.ok(!/[·()（）]/.test(t), `${what}: ${t}`); assert.ok(!/undefined|NaN|null/.test(t), `${what}: ${t}`); };

test("📞 전화: 나눔(연락처 | 최근 통화) · 🥚 새 갈매미 부르기 줄과 부를 수 있는 수 · 갈매미가 없으면 빈 상태의 큰 단추 하나", () => {
  const top = A.phoneTopHtml("contacts", { can: true, count: 2, left: 2 }, 3);
  assert.match(top, /data-ptab="contacts"[^>]*>연락처 <b class="k-pill">2<\/b>/); assert.match(top, /data-ptab="calls"/);
  assert.match(top, /class="k-segb on" role="tab" aria-selected="true" data-ptab="contacts"/);
  assert.match(top, /data-call="summon"/); assert.match(top, /지금 2마리 부를 수 있어요/); clean(top, "연락처 머리");
  assert.match(A.phoneTopHtml("contacts", { can: false, left: 1 }, 3), /집을 더 지으면 부를 수 있어요/);
  assert.match(A.phoneTopHtml("contacts", { can: false, left: 0 }, 3), /마을이 꽉 찼어요/);
  assert.ok(!/data-call/.test(A.phoneTopHtml("contacts", { can: true, count: 1 }, 0)), "갈매미가 없으면 위 줄은 빼고 빈 상태 단추만");
  assert.ok(!/data-call/.test(A.phoneTopHtml("calls", { can: true, count: 1 }, 3)), "최근 통화 쪽엔 부르기 줄 없음");
  const e = A.contactsEmptyHtml(); assert.match(e, /아직 갈매미가 없어요/); assert.match(e, /class="go k-eact" data-call="summon">🥚 첫 갈매미 부르기/); clean(e, "연락처 빈 상태");
  const c = A.callsEmptyHtml(); assert.match(c, /아직 걸려 온 전화가 없어요/); clean(c, "최근 통화"); assert.ok(!/data-/.test(c), "가짜 통화 기록 없음");
});

test("💬 이름 찾기: 낱말로 나온 이름만(「꽃」이 「벚꽃이」·「꽃잎」에 걸리지 않음)", () => {
  assert.equal(A.mentions("🌸 벚꽃이 폈어요", "꽃"), false); assert.equal(A.mentions("꽃잎 하나", "꽃"), false);
  assert.equal(A.mentions("꽃이 웃어요", "꽃"), true); assert.equal(A.mentions("🐦 미니, 대패와 친구가 됐어요", "대패"), true);
  assert.equal(A.mentions("🎉 김밥!", "김밥"), true); assert.equal(A.mentions("김밥에게 선물", "김밥"), true); assert.equal(A.mentions("", "김밥"), false); assert.equal(A.mentions("김밥", ""), false);
});

test("💬 메시지: 대화방 목록은 📰 마을 소식지가 맨 위 · 소식지에 이름이 나온 갈매미만 방이 생김 · 쉬운 보기는 살림 속사정을 거름", () => {
  const w = fresh(); w.summon(); w.summon(); const [a, b] = w.units; w.newsLog = []; w.time = NEWS_DAY_SECS * 2 + 5;
  assert.deepEqual(A.msgThreadsOf(w).map(t => t.id), ["news"], "소식이 없으면 소식지 방만");
  assert.match(A.msgListHtml(w), /아직 온 소식이 없어요/);
  addNews(w.newsLog, 10, { icon: "🏠", text: `${a.name}의 작은 집이 다 지어졌어요`, weight: 3 });
  addNews(w.newsLog, NEWS_DAY_SECS + 3, { icon: "🧾", text: "세금 🪙3을 걷었어요", weight: 1, eco: true });
  addNews(w.newsLog, NEWS_DAY_SECS * 2 + 1, { icon: "🎣", text: `${b.name}이 고등어를 낚았어요`, weight: 2 });
  const th = A.msgThreadsOf(w);
  assert.deepEqual(th.map(t => t.id), ["news", String(b.unitId), String(a.unitId)], "갈매미 방은 최근 순");
  assert.equal(th[0].n, 2, "쉬운 보기: 세금은 거름"); assert.equal(A.msgThreadsOf(w, { adv: true })[0].n, 3);
  const list = A.msgListHtml(w); assert.match(list, /data-thread="news"/); assert.match(list, new RegExp(`data-thread="${b.unitId}"`)); assert.match(list, /오늘/); clean(list, "대화방 목록");
});

test("💬 대화방: 날짜 띠 + 말풍선(오래된 것부터, 그날 가장 큰 소식은 굵게) · 입력 칸 없음 · 갈매미 방은 👤 연락처와 👀 따라가기 · 진료비 꼬리는 🔧에서만", () => {
  const w = fresh(); w.summon(); const u = w.units[0]; w.newsLog = []; w.time = NEWS_DAY_SECS * 2 + 5;
  assert.match(A.msgThreadHtml(w, "news"), /아직 온 소식이 없어요/);
  addNews(w.newsLog, 5, { icon: "📰", text: "1일 작은 소식", weight: 1 }); addNews(w.newsLog, 6, { icon: "⭐", text: "1일 큰 소식", weight: 5 });
  addNews(w.newsLog, NEWS_DAY_SECS * 2 + 1, { icon: "🚑", text: `${u.name}이 병원에 실려 가 누웠어요. 진료비 🪙6`, weight: 1 });
  const h = A.msgThreadHtml(w, "news");
  assert.ok(h.indexOf("1일 작은 소식") < h.indexOf("1일 큰 소식") && h.indexOf("1일 큰 소식") < h.indexOf("실려 가"), "오래된 것부터, 아래가 최신");
  assert.match(h, /class="m-day" role="separator">2일 전, 마을 1일째/); assert.match(h, /class="m-day" role="separator">오늘, 마을 3일째/);
  assert.match(h, /class="m-bub top"><span class="m-ic" aria-hidden="true">⭐<\/span><span>1일 큰 소식/);
  assert.ok(!/<input|<textarea/.test(h), "읽기만"); assert.doesNotMatch(h, /진료비/); assert.match(A.msgThreadHtml(w, "news", { adv: true }), /진료비 🪙6/);
  clean(h, "소식지 대화방");
  const g = A.msgThreadHtml(w, u.unitId, { jobIcon: () => "🪚", jobName: () => "🪚 목수" });
  assert.match(g, /data-mgo="contact"/); assert.match(g, /data-mgo="follow"/); assert.match(g, /실려 가/); assert.doesNotMatch(g, /1일 큰 소식/, "그 갈매미 이름이 나온 소식만");
  assert.match(g, /직접 보내는 메시지는 다음 업데이트에서 와요/); clean(g, "갈매미 대화방");
  assert.match(A.msgThreadHtml(w, "없는갈매미"), /대화방을 찾을 수 없어요/);
  assert.equal(A.msgTitleOf(w, "news"), "마을 소식지"); assert.equal(A.msgTitleOf(w, u.unitId), u.name); assert.equal(A.msgTitleOf(w, "없음"), "메시지");
  const esc = fresh(); esc.summon(); esc.units[0].name = "<b>"; esc.newsLog = []; addNews(esc.newsLog, 1, { icon: "🏠", text: "<b> 집", weight: 2 });
  const eh = A.msgThreadHtml(esc, esc.units[0].unitId); assert.ok(!eh.includes("<b> 집") && eh.includes("&lt;b&gt; 집") && eh.includes("<b>&lt;b&gt;</b>"), "이름과 글은 이스케이프");
});

test("🎒 배낭: 가진 것(가구 → 선물 → 보물, 개수) + 집에 놓기(다 지은 집 → 그 집 안) · 빈 상태", () => {
  const cat = { ITEMS, FURNITURE };
  const empty = A.bagHtml({}, [], cat); assert.match(empty, /아직 가방이 비었어요/); assert.match(empty, /아직 다 지은 집이 없어요/); clean(empty, "빈 배낭");
  const furn = ITEMS.find(i => i.furniture), plain = ITEMS.find(i => !i.furniture && !i.gift && !i.rareOf && !i.stampGift);
  const h = A.bagHtml({ [plain.id]: 2, [furn.id]: 1, gone: 0 }, [{ id: 7, name: "작은 집", who: "미니", comfort: 3 }], cat);
  assert.ok(h.indexOf(furn.name) < h.indexOf(plain.name), "가구가 먼저"); assert.match(h, /가진 것 2가지/); assert.match(h, /2개/);
  assert.match(h, /data-bag-house="7"/); assert.match(h, /미니, 아늑함 3/); assert.ok(!/gone/.test(h)); clean(h, "배낭");
  assert.equal(A.bagKindOf(furn.id, cat).kind, "가구"); assert.equal(A.bagKindOf(plain.id, cat).kind, "보물");
});

test("📸 끼룩 · 📷 카메라: 꾸민 자료 없이 「곧 열려요」만 · 끼룩은 마을 소식지로 가는 단추", () => {
  for (const a of ["kiruk", "camera"]) { const h = A.soonHtml(a); assert.match(h, /곧 열려요/); assert.match(h, /다음 업데이트에서 열려요/); clean(h, a); }
  assert.match(A.soonHtml("kiruk"), /data-soon="msg"/); assert.ok(!/data-/.test(A.soonHtml("camera")));
});

test("연결: 새 화면의 누르는 곳(data-*)마다 hud에 받는 곳이 있음 · ⚙️ 설정의 💾 저장 · ❓ 도움말 · 편지 단추 · 단축키 · 옛 안내 기록", () => {
  for (const sel of ["[data-ptab]", '[data-call="summon"]', "[data-thread]", "[data-mgo]", "[data-bag-house]", '[data-soon="msg"]', "[data-open]"]) assert.ok(hud.includes(`closest?.(${sel.includes('"') ? `'${sel}'` : `"${sel}"`})`), `hud가 ${sel}를 받음`);
  const set = html.slice(html.indexOf('<div id="pageSettings"'), html.indexOf('<div class="spanel col" data-stab="screen">'));
  assert.match(set, /data-open="files" class="k-row"[^>]*><span class="k-ic" aria-hidden="true">💾<\/span><span class="k-tx"><b>저장<\/b>/);
  assert.match(set, /data-open="help" class="k-row"[^>]*><span class="k-ic" aria-hidden="true">❓<\/span><span class="k-tx"><b>도움말<\/b>/);
  clean(set.slice(set.indexOf("저장과 도움말")), "설정의 저장과 도움말");
  assert.match(html, /<button id="letterNews">💬 소식지 보기<\/button>/); assert.match(hud, /alt = letter\.alt \|\| \{ label: "💬 소식지 보기", thread: "news" \}/);
  for (const k of KEY_LIST.filter(x => x.app)) assert.equal(appIdOf(k.app), k.app, `단축키 ${k.key}는 새 id(${k.app})`);
  for (const k of KEY_LIST.filter(x => x.app)) assert.ok([...DOCK_APPS, ...GRID_APPS, ...Object.keys(INNER_APPS)].includes(k.app), `단축키 ${k.key} 앱이 있음`);
  assert.ok(KEY_LIST.some(k => k.app === "msg") && KEY_LIST.some(k => k.app === "phone") && KEY_LIST.some(k => k.app === "bag"));
  assert.match(coach, /COACH_HINT_ALIAS = \{ news: "msg", decor: "bag" \}/); assert.ok(!/^\s+(rel|news|decor): "/m.test(coach), "옛 앱 안내 글 없음");
  for (const id of ["pageMsg", "pageKiruk", "pageCamera", "pageBag", "phoneTop", "callsBody", "msgList", "msgThread", "msgBody", "bagBody", "kirukBody", "cameraBody"]) assert.match(html, new RegExp(`id="${id}"`), id);
});

test("이름 바꾸기 grep: 플레이어 글에 옛 앱 길(📱 → 🥚 소환, 💞 관계도, 🐦 갈매미 앱, 💬 소식 보기, ❓ 도움말 앱)이 남지 않음", () => {
  const files = ["index.html", "src/ui/hud.js", "src/ui/coach.js", "src/main.js", "src/world/World.js", "src/world/wishes.js", "src/ui/appViews.js", "src/ui/bldView.js", "src/ui/keys.js"];
  for (const f of files) {
    const s = readFileSync(new URL(`../${f}`, import.meta.url), "utf8").split("\n").map(l => (/^\s*(\/\*\*|\*)/.test(l) ? "" : l.replace(/\/\/.*$|\/\*.*?\*\/|<!--.*?-->/g, ""))).join("\n");   // 주석은 뺌
    for (const re of [/🥚 소환으로/, /📱 소환/, /💞 관계도/, /💞 관계"/, /💬 소식 보기/, /📱 ❓ 도움말/, /📷 도감/, /"🐦 갈매미"/]) assert.ok(!re.test(s), `${f}: ${re}`);
  }
  assert.equal(APP_NAMES.market, "갈매마켓");
});
