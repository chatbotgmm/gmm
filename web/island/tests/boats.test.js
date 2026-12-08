// ⛵ 배 시간표(world/boats.js · World.stepBoats): 실제 하루 한 척 · 꺼 둔 동안 지나간 배는 손님만 기다림(사흘 비워도 한 척) · 시계 되돌리기 무시 ·
// 첫 배(안내가 끝나고 곧) · 손님이 꽉 차면 배가 안 옴 · 켜 둔 채면 배가 들어오는 연출(화질 낮음은 바로 닿음)
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as BT from "../src/world/boats.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const clock = (key, hour) => ({ key, hour });
/** 첫 배까지 보내 둔 섬(첫 손님은 바로 떠나게 해서 자리를 비움) */
function afterFirst(w, key = "2026-11-28", hour = 14) {
  w.boatClock = clock(key, hour); w.stepBoats(0);
  w.fame.firstBoat = true; return w;
}

test("시간표: 오늘 BOAT_HOUR가 지났으면 오늘 열쇠, 아니면 어제 · 쓴 열쇠보다 늦어야 배가 옴 · 날짜는 달·해를 넘어감", () => {
  assert.equal(BT.BOAT_HOUR, 9);
  assert.equal(BT.dueSlot(clock("2026-11-28", 9)), "2026-11-28");
  assert.equal(BT.dueSlot(clock("2026-11-28", 8.99)), "2026-11-27");
  assert.equal(BT.dueSlot(clock("2026-03-01", 2)), "2026-02-28"); assert.equal(BT.dueSlot(clock("2027-01-01", 3)), "2026-12-31");
  assert.equal(BT.shiftKey("2028-02-28", 1), "2028-02-29");
  assert.equal(BT.boatDue("2026-11-27", clock("2026-11-28", 10)), "2026-11-28");
  assert.equal(BT.boatDue("2026-11-28", clock("2026-11-28", 23)), null, "같은 날 두 번은 없음");
  assert.equal(BT.boatDue("2026-11-28", clock("2026-11-27", 15)), null, "시계를 되돌리면 무시");
  assert.equal(BT.boatDue("2026-11-20", clock("2026-11-28", 15)), "2026-11-28", "여러 날 비워도 가장 최근 한 척");
  assert.equal(BT.dueSlot(null), null); assert.equal(BT.dueSlot(clock("어제", 10)), null);
  assert.deepEqual(BT.clockOf(new Date(2026, 10, 28, 9, 30)), { key: "2026-11-28", hour: 9.5 });
  assert.equal(BT.boatTimeText(), "오전 9시"); assert.equal(BT.boatTimeText(16), "오후 4시");
  assert.equal(BT.boatSize(0), 2); assert.equal(BT.boatSize(3), 3);
});

test("시계가 없으면 배가 안 옴(시험 받침·화면 밖) · 새 섬은 오늘 배를 첫 배가 대신함 · 첫 배는 갈매미가 있고 안내가 끝난 뒤 FIRST_BOAT_WAIT초", () => {
  const w = fresh(); let n = 0; w.on("guestArrive", () => n++);
  for (let i = 0; i < 60 * 10; i++) w.update(0.1);
  assert.equal(n, 0); assert.equal(w.guests.length, 0, "boatClock 없음 → 배 없음");
  w.boatClock = clock("2026-11-28", 14); w.boatHold = true;
  for (let i = 0; i < 300; i++) w.update(0.1);
  assert.equal(w.fame.lastSlot, "2026-11-28", "오늘 배는 쓴 것으로"); assert.equal(n, 0, "안내 중엔 첫 배를 미룸");
  w.boatHold = false; for (let t = 0; t < BT.FIRST_BOAT_WAIT - 1; t += 0.5) w.update(0.5); assert.equal(n, 0);
  for (let i = 0; i < 4; i++) w.update(0.5);
  assert.equal(n, 1); assert.equal(w.fame.firstBoat, true); assert.equal(w.guests.length, 1, "첫 배는 한 명"); assert.equal(w.guests[0].slot, BT.FIRST_SLOT);
  assert.equal(w.guests[0].kind, "traveler", "첫 손님은 여행객"); assert.equal(w.guests[0].form, "기본");
  assert.ok(w.guests[0].wishes.some(x => x.id === "newDeco" && x.slot === 2), "첫 손님 ②는 새 장식(1분 안에 됨)");
  for (let i = 0; i < 600; i++) w.update(0.1); assert.equal(n, 1, "첫 배는 한 번만");
});

test("하루 한 척: 다음 날 BOAT_HOUR 전에는 안 오고 지나면 옴 · 켜 둔 채 시각이 지나면 배가 들어오는 연출 · 같은 날 또 안 옴", () => {
  const w = afterFirst(fresh()); w.guests.length = 0; const got = []; w.on("guestArrive", e => got.push(e));
  w.boatClock = clock("2026-11-29", 8.5); w.update(0.1); assert.equal(got.length, 0, "아직 9시 전");
  w.boatClock = clock("2026-11-29", 9.01); w.update(0.1);
  assert.equal(got.length, 1); assert.equal(got[0].live, true, "켜 둔 채 9시가 지남 → 배가 들어옴"); assert.equal(got[0].n, 2); assert.equal(w.fame.lastSlot, "2026-11-29");
  assert.ok(w.boat && w.boat.t > 0 && w.boat.slot === "2026-11-29"); assert.ok(w.guests.every(g => g.state === "boat"), "배가 닿을 때까지 배 안");
  for (let t = 0; t < BT.BOAT_SECS + 1; t += 0.1) w.update(0.1);
  assert.ok(w.guests.every(g => g.state !== "boat"), "닿으면 내림"); assert.ok(w.guests.every(g => g.stayed > 0));
  w.boatClock = clock("2026-11-29", 22); for (let i = 0; i < 50; i++) w.update(0.1); assert.equal(got.length, 1, "같은 날 두 번은 없음");
});

test("꺼 둔 동안 지나간 배: 불러온 뒤 처음 보면 손님은 이미 부두에서 기다림(배 연출 없음) · 사흘 비워도 한 척 · 화질 낮음은 켜 둔 채여도 바로 닿음", () => {
  const w = afterFirst(fresh()); w.guests.length = 0;
  const j = JSON.parse(JSON.stringify(w.serialize(Date.now()))), w2 = World.fromJSON(j, seededRandom(5)); const got = []; w2.on("guestArrive", e => got.push(e));
  assert.equal(w2.fame.lastSlot, "2026-11-28"); assert.equal(w2.fame.firstBoat, true, "저장에 남음");
  w2.boatClock = clock("2026-12-01", 20); w2.update(0.1);
  assert.equal(got.length, 1, "사흘 비워도 한 척"); assert.equal(got[0].live, false); assert.equal(got[0].slot, "2026-12-01"); assert.equal(w2.boat, null, "배는 이미 떠남");
  assert.ok(w2.guests.every(g => g.state !== "boat"), "기다리는 손님");
  const w3 = afterFirst(fresh()); w3.guests.length = 0; w3.boatSkip = true; const g3 = []; w3.on("guestArrive", e => g3.push(e));
  w3.boatClock = clock("2026-11-29", 8); w3.update(0.1); w3.boatClock = clock("2026-11-29", 9.5); w3.update(0.1);
  assert.equal(g3.length, 1); assert.equal(g3[0].live, false, "화질 낮음: 연출 없이"); assert.equal(w3.boat, null);
});

test("손님이 꽉 차면 그날 배는 안 옴(알림·소식 없이 쓴 것으로) · 상한은 화질(낮음 2)", () => {
  const w = afterFirst(fresh()); w.maxGuests = 2; while (w.guests.length < 2) w.boatArrive(`t${w.guests.length}`, 1);
  const got = []; w.on("guestArrive", e => got.push(e)); const news = w.newsLog.length;
  w.boatClock = clock("2026-11-29", 10); w.update(0.1);
  assert.equal(got.length, 0); assert.equal(w.fame.lastSlot, "2026-11-29", "그 열쇠는 쓴 것으로"); assert.equal(w.guests.length, 2); assert.equal(w.newsLog.length, news);
  assert.equal(BT.MAX_GUESTS, 4); assert.equal(BT.MAX_GUESTS_LOW, 2);
  w.maxGuests = 3; assert.equal(w.boatArrive("x", 3).length, 1, "남은 자리만큼만");
});

test("시계를 먼 앞날로 돌렸다 되돌려도 배가 끊기지 않음: 쓴 열쇠가 하루 넘게 앞이면 지금 칸을 쓴 것으로 · 하루 앞까지는 그대로(같은 배 두 번 없음)", () => {
  assert.equal(BT.clampSlot("2030-01-01", clock("2026-11-28", 10)), "2026-11-28", "몇 년 앞 → 오늘 칸을 쓴 것으로");
  assert.equal(BT.clampSlot("2026-11-29", clock("2026-11-28", 10)), "2026-11-29", "하루 앞은 그대로");
  assert.equal(BT.clampSlot("2026-11-27", clock("2026-11-28", 10)), "2026-11-27"); assert.equal(BT.clampSlot("", clock("2026-11-28", 10)), "");
  assert.equal(BT.clampSlot("2030-01-01", null), "2030-01-01", "시계가 이상하면 그대로");
  const w = afterFirst(fresh()); w.guests.length = 0; const got = []; w.on("guestArrive", e => got.push(e));
  w.boatClock = clock("2030-05-05", 10); w.update(0.1); assert.equal(got.length, 1, "앞날로 돌리면 한 척");
  w.boatClock = clock("2026-11-29", 10); w.update(0.1); assert.equal(got.length, 1, "되돌린 날엔 안 옴");
  assert.equal(w.fame.lastSlot, "2026-11-29", "지금 칸을 쓴 것으로");
  w.guests.length = 0; w.boatClock = clock("2026-11-30", 9.5); w.update(0.1); assert.equal(got.length, 2, "다음 날부터 다시 옴");
});
