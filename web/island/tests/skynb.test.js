// 🎈 하늘 택배(비행선 승강장) · 🕊️ 이웃 섬(외교대사관): 건물을 지으면 열리는 새 기능(#104). node --test tests/skynb.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { ITEMS, FURNITURE } from "../src/data/catalog.js";
import * as SKY from "../src/world/skyPost.js";
import * as NB from "../src/world/neighbors.js";
import * as FH from "../src/world/farmHand.js";
import { NEWS_DAY_SECS } from "../src/world/news.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 50; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };
const nextDay = w => { w.time += NEWS_DAY_SECS; w.stepParcel(); w.stepNb(); };
const round = w => World.fromJSON(JSON.parse(JSON.stringify(w.serialize())));

test("데이터: 택배 가구·이웃 섬 가구는 가구 표에 있고 낚시 물건이 아님 · 씨앗 작물은 받기 전엔 안 열림", () => {
  for (const g of SKY.SKY_GOODS.filter(g => g.kind === "furn")) { const it = ITEMS.find(i => i.id === g.item); assert.ok(it?.parcel && FURNITURE[it.furniture]?.shape, g.id); }
  for (const isl of NB.NB_ISLANDS) { const it = ITEMS.find(i => i.id === isl.gift); assert.equal(it?.isle, isl.id); assert.ok(FURNITURE[it.furniture]?.shape); }
  for (const g of SKY.SKY_GOODS.filter(g => g.kind === "seed")) { assert.ok(FH.CROPS[g.crop]?.seed, g.crop); assert.ok(!FH.cropOpen(g.crop, {})); assert.ok(FH.cropOpen(g.crop, { [g.crop]: true })); }
  assert.deepEqual(FH.openCrops(null), ["onion", "carrot", "cabbage"]);
});

test("하늘 택배: 승강장 없이는 못 시킴 → 지으면 주문 · 금고에서 값(장부 sky) · 다음 날 도착 · 받으면 가구·재료·씨앗", () => {
  const w = fresh(); w.bank.vault = 1000;
  assert.match(w.parcelOrder(["propChair"]).why, /승강장/);
  assert.ok(placeNear(w, "airshipDock"));
  assert.match(w.parcelOrder([]).why, /골라요/);
  assert.match(w.parcelOrder(["a", "b", "c", "d"].map(() => "stoneCrate")).why, /3개까지/);
  const v0 = w.bank.vault, stone0 = w.res.stone || 0, r = w.parcelOrder(["propChair", "stoneCrate", "seedStrawberry"]);
  assert.ok(r.ok, r.why); assert.ok(r.cost > 0); assert.equal(w.bank.vault, v0 - r.cost);
  assert.match(w.parcelOrder(["ironCrate"]).why, /오는 중/);
  w.stepParcel(); assert.equal(w.skyp.parcel, null, "같은 날엔 안 옴");
  const s2 = round(w); assert.deepEqual(s2.skyp.order.ids, ["propChair", "stoneCrate", "seedStrawberry"]);
  nextDay(w); assert.deepEqual(w.skyp.parcel, ["propChair", "stoneCrate", "seedStrawberry"]);
  assert.match(w.parcelOrder(["ironCrate"]).why, /먼저 도착한 짐/);
  const u = w.parcelUnload(); assert.ok(u.ok); assert.equal(u.got.length, 3);
  assert.equal(w.items.propChair, 1); assert.equal(w.res.stone, stone0 + 8); assert.ok(w.skyp.seeds.strawberry);
  assert.match(w.parcelOrder(["seedStrawberry"]).why, /이미 받았어요/);
  const w2 = round(w); assert.ok(w2.skyp.seeds.strawberry); assert.equal(w2.skyp.n, 1);
});

test("하늘 택배: 금고가 모자라면 못 시킴 · 같은 씨앗 두 개는 안 됨", () => {
  const w = fresh(); placeNear(w, "airshipDock"); w.bank.vault = 5;
  assert.match(w.parcelOrder(["balloonLamp"]).why, /금고/);
  w.bank.vault = 1000; assert.match(w.parcelOrder(["seedPumpkin", "seedPumpkin"]).why, /이미 받았어요/);
});

test("씨앗 작물: 받기 전엔 심기 거절 글", () => {
  const p = { stage: "empty" };
  assert.match(FH.canHand(p, "plant", "strawberry", "spring", {}), /씨앗이 없어요/);
  assert.equal(FH.canHand(p, "plant", "strawberry", "spring", { strawberry: true }), "");
  assert.match(FH.canHand(p, "plant", "strawberry", "winter", { strawberry: true }), /쉬어요/);
});

test("이웃 섬: 대사관 없이는 못 보냄 → 짓고 하루가 지나면 첫 편지 · 부탁 재료를 보내면 우정 · 하루 한 번", () => {
  const w = fresh(); w.res.wood = 100; w.res.stone = 100; w.res.food = 100;
  assert.match(w.nbSend("solbaram").why, /대사관/);
  assert.ok(placeNear(w, "embassy"));
  const ev = []; w.on("nbMeet", e => ev.push(e)); w.stepNb(); assert.equal(ev.length, 1);
  const ask = NB.askOf(NB.NB_BY_ID.solbaram, w.nb.isl.solbaram, w.nbInfo().day), wood0 = w.res.wood;
  const r = w.nbSend("solbaram"); assert.ok(r.ok, r.why); assert.equal(w.res.wood, wood0 - ask.n); assert.equal(w.nb.isl.solbaram.pts, 1);
  assert.match(w.nbSend("solbaram").why, /이미 보냈어요/);
});

test("이웃 섬: 우정 단계 — 1 특산 가구 · 2 새 모습 배수 · 3 교역 · 4 자매섬 선물(꿈방울·도장) · 저장", () => {
  const w = fresh(); placeNear(w, "embassy"); w.res.stone = 9999; w.res.wood = 9999; w.res.food = 9999;
  const lv = []; w.on("nbLevel", e => lv.push(e.lv));
  assert.equal(NB.formMulOf(w.nb), 1);
  assert.match(w.nbTrade("sanho").why, /3단계/);
  for (let i = 0; i < NB.NB_LEVELS[3]; i++) { const r = w.nbSend("sanho"); assert.ok(r.ok, r.why); nextDay(w); }
  assert.deepEqual(lv, [1, 2, 3, 4]); assert.equal(w.items.coralSofa, 1); assert.equal(NB.formMulOf(w.nb), NB.NB_FORM_MUL);
  const wood0 = w.res.wood, stone0 = w.res.stone, t = w.nbTrade("sanho"); assert.ok(t.ok, t.why);
  assert.equal(w.res.stone, stone0 - NB.TRADE_GIVE); assert.equal(w.res.wood, wood0 + NB.TRADE_GET);
  assert.match(w.nbTrade("sanho").why, /이미 교역/);
  const d0 = w.dreamPurse, s0 = w.stamps; for (let i = 0; i < NB.SISTER_EVERY; i++) nextDay(w);
  assert.equal(w.dreamPurse, d0 + NB.SISTER_DREAM); assert.equal(w.stamps, s0 + 1);
  const w2 = round(w); assert.equal(w2.nb.isl.sanho.lv, 4); assert.equal(w2.nb.isl.sanho.pts, NB.NB_LEVELS[3]);
});

test("이웃 섬 저장: 망가진 값도 안전 · 부탁 양은 단계에 따라", () => {
  const s = NB.nbFromSave({ isl: { solbaram: { pts: "x", lv: 99 } }, met: -3 });
  assert.equal(s.isl.solbaram.lv, 4); assert.equal(s.isl.solbaram.pts, 0); assert.equal(s.met, 0);
  const k = SKY.skyFromSave({ order: { ids: ["nope"] }, parcel: ["propChair", "zzz"], seeds: { pumpkin: 1 } });
  assert.equal(k.order, null); assert.deepEqual(k.parcel, ["propChair"]); assert.ok(k.seeds.pumpkin);
  assert.equal(NB.askOf(NB.NB_ISLANDS[0], { pts: 0 }, 1).n, 4); assert.equal(NB.askOf(NB.NB_ISLANDS[0], { pts: 14 }, 1).n, 12);
});
