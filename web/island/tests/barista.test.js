// ☕ 바리스타(world/cafe.js): 카페 당번 정하기 · 손님은 카운터 줄 → 바리스타가 한 잔씩 · 품삯 · 바리스타가 없으면 예전 그대로 · 저장. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import * as CF from "../src/world/cafe.js";
import { newsFor } from "../src/world/news.js";

function winterTown(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true;
  const u = w.units[0], h = [...w.buildings.values()].find(b => BUILDINGS[b.defId].house); h.owner = null; u.home = null;
  w.setSeason("winter"); w.setWeather("snow"); w.weather.t = 1e9; w.snow = 1;
  return { w, u };
}
const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0) + w.feesHeld();

test("바리스타 정하기: 카페만 · 한 마리 한 카페 · 당번 의사와 겸하지 않음 · 비우기 · 소식", () => {
  const { w, u } = winterTown(); const bar = w.addUnitByName("목수"), cafe = placeNear(w, "cafe", u.x, u.z), cl = placeNear(w, "clinic", u.x - 6, u.z - 6);
  assert.equal(w.setBarista(cl.id, bar.unitId).ok, false, "카페가 아니면 안 됨"); assert.equal(w.setBarista(cafe.id, "nobody").ok, false);
  assert.ok(w.setDoctor(cl.id, bar.unitId).ok); assert.equal(cl.doctor, bar.unitId);
  assert.ok(w.setBarista(cafe.id, bar.unitId).ok); assert.equal(cafe.barista, bar.unitId); assert.equal(cl.doctor, null, "의사 당번은 풀림"); assert.equal(w.dutyCafe(bar), cafe);
  assert.equal(w.newsLog.at(-1).text, "목수가 카페 바리스타가 됐어요");
  assert.ok(w.setDoctor(cl.id, bar.unitId).ok); assert.equal(cafe.barista, null, "의사가 되면 바리스타는 풀림");
  assert.ok(w.setBarista(cafe.id, bar.unitId).ok); assert.ok(w.setBarista(cafe.id, null).ok); assert.equal(cafe.barista, null);
  assert.equal(newsFor("barista", { b: cafe, u: null, was: "목수" }, w).text, "목수의 카페 바리스타 일이 끝났어요");
});

test("바리스타가 있으면 코코아 손님은 카운터 줄 → 바리스타가 와서 한 잔(손님 돈 → 금고) · 품삯은 잔 수가 아니라 자리 시간으로 · 돈의 합 그대로", () => {
  const { w, u } = winterTown(5); const bar = w.addUnitByName("목수"); for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  const cafe = placeNear(w, "cafe", u.x, u.z); assert.ok(cafe); w.setBarista(cafe.id, bar.unitId);
  const c2 = w.addUnitByName("꽃"); c2.x = u.x; c2.z = u.z; c2.home = null;
  for (const c of [u, c2]) { c.coins = 10; c.bodyT = 38.95; c.state = "Idle"; c.timer = 0; c.needs.energy = 90; }
  bar.coins = 0; bar.bodyT = 40; bar.state = "Idle"; bar.timer = 0.5; bar.home = null;
  const m0 = M(w), ev = { cocoa: [], serve: [], queue: [], barIn: [], wage: [] };
  w.on("cocoa", e => ev.cocoa.push(e)); w.on("serve", e => ev.serve.push(e)); w.on("cafeQueue", e => ev.queue.push(e)); w.on("baristaIn", e => ev.barIn.push(e)); w.on("wage", e => e.u === bar && ev.wage.push(e));
  let sawWait = false;
  for (let t = 0; t < 240 && ev.serve.length < 2; t += 0.1) { for (const o of w.units) o.full = 90; w.update(0.1); if (u.cafeWait != null || c2.cafeWait != null) sawWait = true; }
  assert.ok(sawWait, "손님이 줄에 섬"); assert.ok(ev.queue.length >= 2); assert.ok(ev.barIn.length >= 1, "바리스타가 카페에 들어옴(baristaIn)");
  assert.equal(ev.serve.length, 2, "두 잔 내림"); assert.ok(ev.cocoa.every(e => e.barista === "목수" && e.b === cafe), "코코아 알림에 바리스타·카페");
  assert.equal(u.coins, 8); assert.equal(c2.coins, 8); assert.equal(bar.coins, w.wage() * ev.wage.length, "품삯은 자리 시간(duty.js)으로만");
  assert.equal(M(w), m0, "돈은 옮겨 갈 뿐(코코아 → 금고 → 품삯)");
  assert.equal(newsFor("cocoa", ev.cocoa[0], w).text, `${ev.cocoa[0].u.name === "기본" ? "기본이" : "꽃이"} 바리스타 목수에게 코코아를 받았어요 🪙2`);
});

test("바리스타가 안 오면(아파서·멀리) CAFE_WAIT_MAX초 뒤 손님이 스스로 사 마심 · 바리스타가 없으면 예전처럼 문에서 바로", () => {
  const { w, u } = winterTown(5); const bar = w.addUnitByName("목수"); for (const o of w.units) o.full = 90;
  const cafe = placeNear(w, "cafe", u.x, u.z); w.setBarista(cafe.id, bar.unitId); bar.state = "Held";   // 들려 있어 못 옴
  u.coins = 5; u.bodyT = 38.95; u.state = "Idle"; u.timer = 0; u.needs.energy = 90;
  const cocoa = []; w.on("cocoa", e => cocoa.push(e)); let tq = null;
  for (let t = 0; t < 200 && !cocoa.length; t += 0.1) { u.full = 90; w.update(0.1); if (u.cafeWait != null && tq == null) tq = w.time; }
  assert.ok(tq != null, "줄에 섬"); assert.equal(cocoa.length, 1); assert.equal(cocoa[0].barista, null); assert.ok(w.time - tq >= CF.CAFE_WAIT_MAX - 0.2, "기다린 뒤"); assert.equal(u.coins, 3);
  // 바리스타가 없으면 예전 그대로(health.test.js와 같음): 들어오는 순간 삼
  w.setBarista(cafe.id, null); for (let t = 0; t < 200 && u.insideBuildingId; t += 0.1) { u.full = 90; w.update(0.1); }
  u.bodyT = 38.95; u.state = "Idle"; u.timer = 0; let at = null, inAt = null;
  for (let t = 0; t < 200 && cocoa.length < 2; t += 0.1) { u.full = 90; w.update(0.1); if (u.insideBuildingId === cafe.id && inAt == null) inAt = w.time; }
  at = w.time; assert.equal(cocoa.length, 2); assert.ok(at - inAt < 0.2, "문에서 바로"); assert.equal(u.cafeWait, null);
});

test("저장: 바리스타는 카페 칸 하나(없으면 안 씀) · 예전 저장은 바리스타 없음 · 마을에 없는 바리스타는 비움 · 줄·잔 수는 저장 안 함", () => {
  const { w, u } = winterTown(5); const bar = w.addUnitByName("목수"), cafe = placeNear(w, "cafe", u.x, u.z);
  const j0 = JSON.parse(JSON.stringify(w.serialize())); assert.ok(j0.buildings.every(b => !("barista" in b)), "없으면 칸 없음");
  w.setBarista(cafe.id, bar.unitId); cafe.cups = 3; u.cafeWait = 5;
  const j = JSON.parse(JSON.stringify(w.serialize())), jb = j.buildings.find(b => b.id === cafe.id); assert.equal(jb.barista, bar.unitId); assert.ok(!("cups" in jb));
  assert.ok(!JSON.stringify(j.units).includes("cafeWait"));
  const back = World.fromJSON(j, seededRandom(1)); assert.equal(back.buildings.get(cafe.id).barista, bar.unitId);
  const gone = JSON.parse(JSON.stringify(j)); gone.units = gone.units.filter(x => x.name !== "목수"); assert.equal(World.fromJSON(gone, seededRandom(1)).buildings.get(cafe.id).barista, null);
  assert.equal(World.fromJSON(j0, seededRandom(1)).buildings.get(cafe.id).barista, null);
});
