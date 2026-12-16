// ☁️ 날씨 부탁(기상 관측소) · ⚓ 무역선(무역 항구): 건물을 지으면 열리는 새 기능(#104). node --test tests/wxship.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { ITEMS, FURNITURE } from "../src/data/catalog.js";
import * as WXD from "../src/world/weatherDesk.js";
import * as TS from "../src/world/tradeShip.js";
import { wxAppHtml, shipAppHtml } from "../src/ui/townWorksView.js";
import { NEWS_DAY_SECS } from "../src/world/news.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 50; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };
const round = w => World.fromJSON(JSON.parse(JSON.stringify(w.serialize())));

test("데이터: 수입 가구 3종은 가구 표에 있고 낚시 물건이 아님(port) · 날씨 4종에 폭풍 없음", () => {
  for (const id of TS.SHIP_IMPORTS) { const it = ITEMS.find(i => i.id === id); assert.ok(it?.port && FURNITURE[it.furniture]?.shape, id); }
  assert.ok(!WXD.WX_BY_ID.storm);
});

test("날씨 부탁: 관측소 없이는 못 부름 → 지으면 하루 한 번 금고 돈으로 날씨를 바로 바꿈 · 눈은 겨울에만 · 다음 날 또", () => {
  const w = fresh(); w.bank.vault = 1000; w.setSeason("summer"); w.weather = { kind: "clear", t: 500 };
  assert.match(w.wxCall("rain").why, /관측소/);
  assert.ok(placeNear(w, "weatherStation"));
  assert.match(w.wxCall("clear").why, /지금 그 날씨/);
  assert.match(w.wxCall("snow").why, /겨울/);
  assert.match(w.wxCall("storm").why, /부를 수 없는/);
  const v0 = w.bank.vault, price = w.wxInfo().price, r = w.wxCall("rain");
  assert.ok(r.ok, r.why); assert.equal(w.weather.kind, "rain"); assert.ok(price > 0); assert.equal(w.bank.vault, v0 - price);
  assert.equal(w.bank.ledger.at(-1).sky, price, "장부: 섬 밖으로 나간 돈");
  assert.match(w.wxCall("cloudy").why, /오늘은 이미/);
  const w2 = round(w); assert.equal(w2.wxd.call, w.wxd.call); assert.equal(w2.wxd.n, 1);
  w.time += NEWS_DAY_SECS; assert.ok(w.wxCall("cloudy").ok); assert.equal(w.weather.kind, "cloudy");
  w.bank.vault = 0; w.time += NEWS_DAY_SECS; assert.match(w.wxCall("rain").why, /모자라요/);
});

test("하늘 쇼: 꿈방울 3개로 밤엔 유성우, 낮엔 무지개 · 사흘에 한 번", () => {
  const w = fresh(); assert.ok(placeNear(w, "weatherStation")); w.isNight = true; w.sky = null; w.weather = { kind: "rain", t: 500 };
  w.addDream(5); assert.match(w.wxShow().why, /맑은 날/); w.dreamPurse = 0; w.weather = { kind: "clear", t: 500 };
  assert.match(w.wxShow().why, /꿈방울/);
  w.addDream(5); const r = w.wxShow(); assert.ok(r.ok, r.why); assert.equal(w.sky?.kind, "meteor"); assert.equal(w.dreamPurse, 2);
  w.stepSky(1); assert.equal(w.sky?.kind, "meteor", "맑은 밤엔 띄운 유성우가 이어짐");
  w.sky = null; w.addDream(5); assert.match(w.wxShow().why, /3일 뒤/);
  w.time += NEWS_DAY_SECS * 3; w.isNight = false; assert.ok(w.wxShow().ok); assert.equal(w.sky?.kind, "rainbow");
  assert.match(w.wxShow().why, /다른 일/);
});

test("무역선: 항구가 있으면 날마다 남는 재료로 의뢰 2개 · 채우면 쇠·꿈방울·도장 · 5번이면 의뢰 3개 · 12번이면 큰 무역선 수입 가구", () => {
  const w = fresh(); w.res.wood = 100; w.res.stone = 40; w.res.food = 10; w.res.fish = 0;
  assert.match(w.shipDeliver(0).why, /항구/);
  assert.ok(placeNear(w, "tradePort"));
  let info = w.shipInfo(); assert.equal(info.orders.length, 2); assert.equal(info.orders[0].res, "wood", "가장 많이 남은 재료부터"); assert.equal(info.orders[0].n, 25);
  assert.equal(info.orders[1].res, "stone"); assert.equal(info.orders[1].n, 12);
  const wood0 = w.res.wood, iron0 = w.res.iron || 0, d0 = w.dreamPurse, s0 = w.stamps;
  const r = w.shipDeliver(0); assert.ok(r.ok, r.why); assert.equal(w.res.wood, wood0 - 25);
  assert.equal((w.res.iron || 0) - iron0 + (w.dreamPurse - d0) + (w.stamps - s0) > 0, true, "보상을 받음");
  assert.match(w.shipDeliver(0).why, /이미/);
  w.res.stone = 0; assert.match(w.shipDeliver(1).why, /모자라요/);
  const w2 = round(w); assert.equal(w2.ship.done, 1); assert.equal(w2.ship.orders[0].got, true);
  // 단계: 하루씩 넘기며 의뢰를 채움
  const ranks = []; w.on("shipRank", e => ranks.push(e.rank));
  for (let d = 0; d < 12 && w.ship.done < 12; d++) { w.time += NEWS_DAY_SECS; w.res.wood = 200; w.res.stone = 200; w.res.food = 200; w.res.fish = 200; const n = w.shipInfo().orders.length; for (let i = 0; i < n; i++) w.shipDeliver(i); }
  assert.deepEqual(ranks, [1, 2]); assert.equal(TS.rankOf(w.ship.done), 2);
  w.time += NEWS_DAY_SECS; w.res.wood = 200; w.res.stone = 200; info = w.shipInfo();
  assert.ok(info.orders[0].big, "큰 무역선 의뢰가 맨 앞"); assert.equal(info.orders.length, 4);
  const big = w.shipDeliver(0); assert.ok(big.ok, big.why); assert.equal(big.item?.id, TS.SHIP_IMPORTS[0]); assert.equal(w.items[TS.SHIP_IMPORTS[0]], 1);
});

test("무역선 의뢰는 세계 난수를 쓰지 않음(같은 재료·날이면 같은 의뢰)", () => {
  const s = TS.emptyShip(), res = { wood: 50, stone: 10, food: 30, fish: 5 };
  assert.deepEqual(TS.makeOrders(s, 4, res), TS.makeOrders(s, 4, res));
  assert.deepEqual(TS.surplusOrder(res), ["wood", "food", "stone", "fish"]);
  assert.equal(TS.askN(0), 8); assert.equal(TS.askN(1000), 25);
});

test("화면: 짓기 전엔 안내 · 지으면 날씨 단추·의뢰 단추", () => {
  const w = fresh();
  assert.match(wxAppHtml(w.wxInfo()), /기상 관측소를 지으면/); assert.match(shipAppHtml(w.shipInfo()), /무역 항구를 지으면/);
  placeNear(w, "weatherStation"); placeNear(w, "tradePort"); w.res.wood = 60; w.weather = { kind: "clear", t: 500 }; w.setSeason("summer");
  const h = wxAppHtml(w.wxInfo()); assert.match(h, /data-wx="call" data-id="rain"/); assert.doesNotMatch(h, /data-id="clear"/); assert.match(h, /data-wx="show"/);
  const s = shipAppHtml(w.shipInfo()); assert.match(s, /data-ship="go" data-i="0"/); assert.match(s, /작은 짐배/);
});
