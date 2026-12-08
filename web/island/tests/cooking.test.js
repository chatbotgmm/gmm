// 🍳 요리(world/cooking.js · World.cookMeal · unitBrain startCook): 요리 수치 · 영리함 · 카페 문 앞 조리 · 내 집 오븐 · 날것 · 돈 그대로 · 저장 · 끄기. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import * as CK from "../src/world/cooking.js";
import * as E from "../src/world/economy.js";
import { OVERFULL } from "../src/world/jobs.js";
import * as F from "../src/world/furniture.js";

function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true;
  const u = w.units[0]; return { w, u };
}
const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0);
const hungry = u => { u.full = 30; u.needs.energy = 90; u.state = "Idle"; u.timer = 0; u.sick = null; u.bodyT = 39.5; };

test("요리 수치: 날것 × 1.6 · 배고픔 문턱에서 먹어도 게으름 문턱 안 · 너무 부르면 날것", () => {
  assert.equal(CK.DISHES.food.raw, E.FOOD_FULL); assert.equal(CK.DISHES.fish.raw, E.FISH_FULL);
  assert.equal(CK.DISHES.food.full, 56); assert.equal(CK.DISHES.fish.full, 48);
  assert.ok(35 + CK.DISHES.food.full <= OVERFULL, "35에서 수프를 먹어도 게으르지 않음");
  assert.equal(CK.cookFits({ full: 40, inv: { food: 1 } }), true); assert.equal(CK.cookFits({ full: 60, inv: { food: 1 } }), false);
  assert.equal(CK.rawPick({ inv: { food: 0, fish: 2 } }), "fish"); assert.equal(CK.rawPick({ inv: {} }), null);
});

test("영리함: 섬 씨앗·id 해시로 늘 같음 · 섬마다 다름 · 대략 3~5할이 똑똑함 · 배우면 앎", () => {
  const u = { unitId: "u3" };
  assert.equal(CK.witOf(u, 131), CK.witOf({ unitId: "u3" }, 131));
  let smart = 0, same = 0; for (let s = 1; s <= 100; s++) for (let i = 1; i <= 10; i++) { if (CK.isSmart({ unitId: `u${i}` }, s * 131)) smart++; if (CK.isSmart({ unitId: `u${i}` }, s) === CK.isSmart({ unitId: `u${i}` }, s + 1)) same++; }
  assert.ok(smart > 300 && smart < 500, `똑똑함 ${smart}/1000`); assert.ok(same < 900, "섬마다 다름");
  const dull = Array.from({ length: 30 }, (_, i) => ({ unitId: `u${i}` })).find(o => !CK.isSmart(o, 7));
  assert.equal(CK.knowsCook(dull, 7), false); dull.cookKnow = 1; assert.equal(CK.knowsCook(dull, 7), true);
});

test("World.cookMeal: 날것 하나 → 요리(물고기 +48) · 알림 · 돈 그대로", () => {
  const { w, u } = town(); u.inv.food = 0; u.inv.fish = 2; u.full = 30; const m0 = M(w), ev = [];
  w.on("cooked", e => ev.push(e));
  const d = w.cookMeal(u); assert.equal(d.id, "grill"); assert.equal(u.full, 78); assert.equal(u.inv.fish, 1);
  assert.equal(ev.length, 1); assert.equal(ev[0].raw, "fish"); assert.equal(M(w), m0, "돈은 안 움직임");
  u.inv.fish = 0; assert.equal(w.cookMeal(u), null, "날것이 없으면 못 함");
});

test("요리를 아는 갈매미: 배고프면 카페 문 옆으로 가서 쪼기 몸짓으로 조리 → 수프 +56 · 모르는 갈매미는 그 자리에서 날것 +35", () => {
  const { w, u } = town(); const cafe = placeNear(w, "cafe", u.x, u.z); assert.ok(cafe);
  u.cookKnow = 1; u.inv.food = 3; u.inv.fish = 0; u.coins = 0; hungry(u);
  const m0 = M(w), ev = [], states = new Set(); w.on("cooked", e => ev.push(e));
  for (let t = 0; t < 90 && !ev.length; t += 0.1) { w.update(0.1); states.add(u.state); }
  assert.equal(ev.length, 1, "조리함"); assert.ok(states.has("GoCook") && states.has("Cook"), [...states].join(","));
  assert.equal(ev[0].dish.id, "soup"); assert.equal(u.inv.food, 2); assert.ok(u.full > 30 + 56 - 10, `포만감 ${u.full}`);
  assert.ok(Math.hypot(u.x - (cafe.door.x + 0.5), u.z - (cafe.door.z + 0.5)) < 2, "문 옆에서"); assert.equal(M(w), m0);
  // 모르는 갈매미(이 섬 씨앗에서 똑똑하지 않게)
  const { w: w2, u: v } = town(); placeNear(w2, "cafe", v.x, v.z);
  for (let s = 1; s < 200 && CK.isSmart(v, w2.seed); s++) w2.seed = s;
  v.cookKnow = 0; v.inv.food = 3; v.inv.fish = 0; v.coins = 0; hungry(v);
  const ate = [], cooked = []; w2.on("ate", () => ate.push(v.full)); w2.on("cooked", e => cooked.push(e));
  for (let t = 0; t < 30 && !ate.length; t += 0.1) w2.update(0.1);
  assert.equal(cooked.length, 0); assert.equal(ate.length, 1); assert.equal(v.inv.food, 2, "날것 하나");
});

test("내 집에 오븐이 있으면 집에 들어가 오븐 앞에서 조리 · 끝나면 그릇 말풍선 · 요리 끄기(cookOff)면 날것", () => {
  const { w, u } = town(); const h = [...w.buildings.values()].find(b => BUILDINGS[b.defId].house); if (h) { h.owner = u.unitId; u.home = h.id; }
  assert.ok(h, "내 집"); w.buildings.forEach(b => { if (b !== h && !BUILDINGS[b.defId].house && !BUILDINGS[b.defId].bank) w.buildings.delete(b.id); });
  F.room(h).levels[0].furniture.push({ id: "oven", x: 0, z: 0, rot: 0 });
  assert.ok(w.kitchensFor(u).some(k => k.home && k.b === h), "오븐 있는 내 집이 부엌");
  u.cookKnow = 1; u.inv.food = 0; u.inv.fish = 2; u.coins = 0; hungry(u);
  const ev = []; let sawOven = false; w.on("cooked", e => ev.push(e));
  for (let t = 0; t < 90 && !ev.length; t += 0.1) { w.update(0.1); if (u.insideBuildingId === h.id && u.insideAct === "cook" && u.useFurni?.id === "oven") sawOven = true; }
  assert.ok(sawOven, "오븐 앞에서"); assert.equal(ev.length, 1); assert.equal(ev[0].dish.id, "grill"); assert.equal(u.insideBuildingId, null, "먹고 나옴"); assert.equal(u.emoteText, "🐟");
  // 끄기
  w.cookOff = true; u.inv.fish = 1; hungry(u); const n0 = ev.length; let ate = 0; w.on("ate", () => ate++);
  for (let t = 0; t < 30 && !ate; t += 0.1) w.update(0.1);
  assert.equal(ev.length, n0, "끄면 조리 안 함"); assert.equal(ate, 1);
});

test("배우기: 조리를 마칠 때 곁의 모르는 갈매미가 가끔 배움(해시 굴림, 월드 난수 안 씀) · 저장 · 옛 저장은 모름", () => {
  let hit = 0; for (let i = 0; i < 2000; i++) if (CK.learnRoll({ unitId: "u" + i }, 0)) hit++;
  assert.ok(hit > 50 && hit < 160, `배움 ${hit}/2000`);
  const a = { unitId: "u1" }, same = new Set(); for (let t = 0; t < 600; t += 7) same.add(CK.learnRoll(a, 1200 + t)); assert.equal(same.size, 1, "같은 날엔 몇 번을 봐도 한 번의 기회");
  const { w, u } = town(); u.cookKnow = 1;
  const s = JSON.parse(JSON.stringify(w.serialize(Date.now()))); assert.equal(s.units[0].cookKnow, 1);
  const w2 = World.fromJSON(JSON.parse(JSON.stringify(s)), seededRandom(3)); assert.equal(w2.units[0].cookKnow, 1);
  delete s.units[0].cookKnow; const w3 = World.fromJSON(s, seededRandom(3)); assert.equal(w3.units[0].cookKnow, 0);
});
