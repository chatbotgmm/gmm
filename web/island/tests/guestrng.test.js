// 🎲 손님은 월드 난수를 쓰지 않음(world/guests.js · units/guestBrain.js): 손님 도착·바람 판정·떠남·손님 머리 앞뒤로 w.rnd · wrnd · hrnd · skyRnd · sparkRnd의
// 다음 값이 손님이 없는 같은 섬과 같음 → 갈매미들의 일 순서·날씨·병이 손님 때문에 바뀌지 않음
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as GU from "../src/world/guests.js";

const twin = () => [0, 1].map(() => { const w = World.create(7, seededRandom(21), { wild: true, firstGull: true }); w.instantBuild = true; return w; });
const next = w => [w.rnd(), w.wrnd(), w.hrnd(), w.skyRnd(), w.sparkRnd()];

test("손님 도착·바람 판정·떠남은 월드 난수를 하나도 안 씀", () => {
  const [a, b] = twin(); a.boatClock = { key: "2026-11-28", hour: 14 }; a.stepBoats(0); a.fame.firstBoat = true;
  a.fame.stars = 2; a.rank = 2;
  const list = a.boatArrive("2026-11-29", 2); assert.equal(list.length, 2);
  GU.assignBeds(a); for (const g of list) { g.stayed = 30; GU.checkWishes(a, g); }
  for (const g of [...list]) a.guestDepart(g);
  assert.deepEqual(next(a), next(b));
});

test("손님 머리(걷기·둘러보기·떠나기)를 돌려도 갈매미들은 손님 없는 섬과 똑같이 움직임(당일 손님 · 마을 7분)", () => {
  const [a, b] = twin(); a.boatClock = { key: "2026-11-28", hour: 14 }; const ev = [];
  for (const e of ["guestArrive", "guestWish", "guestLeave"]) a.on(e, () => ev.push(e));
  for (let t = 0; t < 420; t += 0.1) { a.update(0.1); b.update(0.1); }
  assert.ok(ev.includes("guestArrive") && ev.includes("guestWish") && ev.includes("guestLeave"), ev.join(","));
  assert.deepEqual(a.units.map(u => [u.unitId, Math.round(u.x * 1000), Math.round(u.z * 1000), u.state]), b.units.map(u => [u.unitId, Math.round(u.x * 1000), Math.round(u.z * 1000), u.state]));
  assert.deepEqual(next(a), next(b));
});

test("손님 만들기 난수는 배 열쇠마다 따로: 섬이 어떤 순서로 굴렀든 같은 열쇠면 같은 손님", () => {
  const [a, b] = twin(); for (let i = 0; i < 99; i++) { b.rnd(); b.wrnd(); b.hrnd(); }
  const ga = GU.makeGuests(a, "2026-12-03", 2).map(g => [g.name, g.kind, g.form, g.home]), gb = GU.makeGuests(b, "2026-12-03", 2).map(g => [g.name, g.kind, g.form, g.home]);
  assert.deepEqual(ga, gb);
  const r1 = GU.guestRng(7, "g1", 0x6e57), r2 = GU.guestRng(7, "g1", 0x6e57); assert.equal(r1(), r2(), "손님 머리 난수도 손님 번호마다 같음");
});
