// 갈매폰 앱이 필요할 때 생기기(ui/appUnlock.js) · 쉬운 보기에서 살림 속사정 거르기(newsAlerts ADV_ALERTS · 💬 메시지의 마을 소식지 eco)
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { appsVisible, APPS_ALWAYS, APP_WHEN } from "../src/ui/appUnlock.js";
import { advOnlyAlert, ADV_ALERTS, ALERTS } from "../src/ui/newsAlerts.js";
import { newsFor, addNews, newsFromSave } from "../src/world/news.js";
import { msgThreadHtml } from "../src/ui/homeApps.js";
import { setAdv, VIEW } from "../src/ui/viewPrefs.js";
/** 💬 메시지의 마을 소식지 대화방(개편 R1: 옛 소식지 앱 자리) — hud.drawMsg처럼 지금 보기(VIEW.adv)를 넘김 */
const newsAppHtml = w => msgThreadHtml(w, "news", { adv: VIEW.adv });

const fresh = () => World.create(7, seededRandom(3), { wild: true });

test("새 섬(개편 R1): 늘 보이는 앱만(전화, 메시지, 끼룩, 할 일, 카메라, 설정) — 처음 안내가 가리키는 📞 전화(🥚 새 갈매미 부르기)는 늘 보임", () => {
  const w = fresh(), on = appsVisible(w);
  assert.deepEqual([...on].sort(), [...APPS_ALWAYS].sort());
  assert.ok(on.has("phone") && on.has("wish") && on.has("msg"));
  for (const gone of ["summon", "files", "help", "gulls", "news", "rel", "decor"]) assert.ok(!on.has(gone), `${gone}는 홈 아이콘 없음`);
});

test("쓸 일이 생기면 앱이 생김: 배낭은 둘부터 또는 가방에 물건 · 마을 별은 셋 · 은행은 첫 공사 · 도감은 처음 모으면 · 갈매마켓은 시장을 지으면", () => {
  const w = fresh();
  assert.ok(!appsVisible(w).has("bag")); w.items.pearl = 1; assert.ok(appsVisible(w).has("bag"), "가방에 물건이 생기면 배낭"); delete w.items.pearl;
  w.units.push({ name: "a" }, { name: "b" }); assert.ok(appsVisible(w).has("bag"), "둘이면 배낭");
  w.units.push({ name: "c" }); assert.ok(appsVisible(w).has("town"), "셋이면 마을");
  assert.ok(!appsVisible(w).has("bank")); w.led("fees", 10); assert.ok(appsVisible(w).has("bank"), "설계비를 내면 은행");
  assert.ok(!appsVisible(w).has("dex")); w.collection.mackerel = 1; assert.ok(appsVisible(w).has("dex"));
  assert.ok(!appsVisible(w).has("market")); w.buildings.set(999, { id: 999, defId: "market" }); assert.ok(appsVisible(w).has("market"));
  assert.ok(!appsVisible(w).has("parcel") && !appsVisible(w).has("nb"));   // 🎈·🕊️(#104): 다 지어야 생김(짓는 중엔 아직)
  w.buildings.set(1001, { id: 1001, defId: "airshipDock", hits: 0, need: 5 }); assert.ok(!appsVisible(w).has("parcel"), "짓는 중엔 아직");
  w.buildings.get(1001).hits = 5; assert.ok(appsVisible(w).has("parcel"));
  w.buildings.set(1002, { id: 1002, defId: "embassy", hits: 9, need: 9 }); assert.ok(appsVisible(w).has("nb"));
  assert.ok(!appsVisible(w).has("wx") && !appsVisible(w).has("ship"));   // ☁️·⚓(#104): 기상 관측소 · 무역 항구를 다 지으면
  w.buildings.set(1003, { id: 1003, defId: "weatherStation", hits: 7, need: 7 }); w.buildings.set(1004, { id: 1004, defId: "tradePort", hits: 9, need: 9 }); assert.ok(appsVisible(w).has("wx") && appsVisible(w).has("ship"));
  for (const a of Object.keys(APP_WHEN)) assert.ok(appsVisible(w).has(a), a);
  assert.deepEqual(Object.keys(APP_WHEN).sort(), ["bag", "bank", "dex", "market", "nb", "parcel", "ship", "town", "wx"]);
});

test("한 번 연 앱은 늘 보이고, 자세히 보기면 모두 보임", () => {
  const w = fresh();
  assert.ok(appsVisible(w, { opened: new Set(["bank"]) }).has("bank"), "금고 칩으로 연 은행은 남음");
  assert.ok(appsVisible(w, { opened: new Set(["decor"]) }).has("bag"), "옛 꾸미기를 연 기록은 배낭으로");
  assert.ok(!appsVisible(w, { opened: new Set(["summon", "files", "rel"]) }).has("summon"), "홈 아이콘이 없는 화면은 홈에 안 생김");
  const all = appsVisible(w, { adv: true }); for (const a of [...APPS_ALWAYS, ...Object.keys(APP_WHEN)]) assert.ok(all.has(a), a);
});

test("쉬운 보기: 물가·대출·품삯 알림은 지난 알림에만, 금고 바닥 알림은 그대로", () => {
  for (const ev of ADV_ALERTS) { assert.ok(ALERTS[ev], ev); assert.ok(advOnlyAlert(ev)); assert.ok(!advOnlyAlert(ev, true)); }
  for (const ev of ["vaultShort", "sick", "faint", "sparkle"]) assert.ok(!advOnlyAlert(ev), ev);
});

test("소식지: 세금·숙박비·물가 소식은 eco 표시 → 쉬운 보기에서 거르고 자세히 보기면 보임 · 저장을 거쳐도 표시가 남음", () => {
  const w = fresh(); w.newsLog = [];
  const tax = newsFor("tax", { total: 3, n: 2 }, w); assert.equal(tax.eco, true);
  assert.equal(newsFor("starUp", { stars: 1, def: { name: "소문이 나기 시작한 마을" } }, w).eco, undefined);
  addNews(w.newsLog, 10, tax); addNews(w.newsLog, 11, { icon: "🏠", text: "작은 집이 다 지어졌어요", weight: 3 });
  w.newsLog = newsFromSave(JSON.parse(JSON.stringify(w.newsLog))); assert.equal(w.newsLog[0].eco, true);
  assert.ok(!/세금/.test(newsAppHtml(w))); assert.match(newsAppHtml(w), /작은 집/);
  setAdv(true); try { assert.match(newsAppHtml(w), /세금/); } finally { setAdv(false); }
});

test("소식지: 🚑 실려 간 일은 갈매미 소식이라 쉬운 보기에도 남고 진료비 꼬리만 빠짐", () => {
  const w = fresh(); w.newsLog = [];
  const n = { icon: "🚑", text: "기본이 병원에 실려 가 누웠어요. 진료비 🪙3", weight: 1 }; assert.ok(!newsFor("faintCarried", { u: { name: "기본" }, b: null, fee: 3 }, w).eco);
  addNews(w.newsLog, 10, n);
  assert.match(newsAppHtml(w), /실려 가 누웠어요/); assert.doesNotMatch(newsAppHtml(w), /진료비/);
  setAdv(true); try { assert.match(newsAppHtml(w), /진료비 🪙3/); } finally { setAdv(false); }
});
