// ☀️ 아침 모임(world/morningMeet.js + World.greetToday/morningMeet/stepMeet): 첫 인사를 여러 마리 모임으로. three.js 없이
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { UnitState } from "../src/data/types.js";
import { UNITS } from "../src/data/catalog.js";
import * as MM from "../src/world/morningMeet.js";
import { rewardOf } from "../src/ui/rewardFx.js";
import { bankFrontOf, bankFrontHtml } from "../src/ui/bankApp.js";

const town = (n = 10) => {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.setSeason("autumn");
  for (const d of UNITS.slice(0, n)) w.addUnitByName(d.name);
  for (const u of w.units) { u.state = UnitState.Idle; u.timer = 5; u.committed = null; u.full = 90; if (u.needs) u.needs.energy = 90; }
  return w;
};
const bondsOf = w => JSON.stringify(w.units.map(u => [u.bond || 0, u.friends ?? null, u.growth ?? null]));
const pretty = s => !/[()（）·]/.test(s);

test("한가함: 공사·잠·아픔·배고픔·졸림·집 안·배·일하는 중이면 빠짐", () => {
  const u = { state: UnitState.Idle, full: 90, needs: { energy: 90 } };
  assert.equal(MM.meetFree(u), true);
  for (const [k, v] of [["committed", "b1"], ["sick", { id: "cold" }], ["insideBuildingId", "b2"], ["sailing", true], ["full", 10]]) assert.equal(MM.meetFree({ ...u, [k]: v }), false, k);
  assert.equal(MM.meetFree({ ...u, needs: { energy: 10 } }), false, "졸림");
  for (const s of [UnitState.Sleep, UnitState.Faint, UnitState.Held, UnitState.Build, UnitState.Chop, UnitState.Eat, UnitState.GoBuild]) assert.equal(MM.meetFree({ ...u, state: s }), false, s);
  assert.equal(MM.meetFree(null), false);
});

test("고르기: 인사꾼이 한가하면 맨 앞, 많아야 8마리, 같은 난수면 같은 모임", () => {
  const pool = Array.from({ length: 12 }, (_, i) => ({ unitId: `u${i}`, state: UnitState.Idle }));
  const a = MM.meetPick(pool, pool[3], seededRandom(5)), b = MM.meetPick(pool, pool[3], seededRandom(5));
  assert.equal(a.length, MM.MEET_MAX); assert.equal(a[0], pool[3]); assert.deepEqual(a.map(u => u.unitId), b.map(u => u.unitId)); assert.equal(new Set(a).size, a.length);
  pool[3].committed = "b1"; const c = MM.meetPick(pool, pool[3], seededRandom(5)); assert.ok(!c.includes(pool[3]), "바쁜 인사꾼은 모임에 안 섬");
});

test("자리: 문 앞쪽 반원, 겹치지 않음, 문 칸은 비움, 막힌 칸은 피함", () => {
  const door = { x: 20, z: 20 }, spots = MM.meetSpots(door, { x: 0, z: 1 }, 8, () => true);
  assert.equal(spots.length, 8); assert.ok(spots.every(Boolean)); assert.equal(new Set(spots.map(String)).size, 8);
  for (const [x, z] of spots) { assert.ok(z >= door.z, `앞쪽 ${x},${z}`); assert.ok(!(x === 20 && z === 20)); const d = Math.hypot(x - 20, z - 20); assert.ok(d >= 1 && d <= 4.5, `거리 ${d}`); }
  const xs = spots.map(s => s[0]); assert.ok(Math.max(...xs) - Math.min(...xs) >= 3, "옆으로 퍼짐(반원)");
  const half = MM.meetSpots(door, { x: 0, z: 1 }, 4, (x) => x >= 20); assert.ok(half.filter(Boolean).every(([x]) => x >= 20));
  assert.deepEqual(MM.meetSpots(door, { x: 0, z: 1 }, 2, () => false), [null, null]);
});

test("말 차례표: 한 마리씩 3.5초 사이, 끝날 때 흩어지는 말, 오전과 오후 말이 다름, 괄호와 가운뎃점 없음", () => {
  const p = MM.meetPlan(6, 9, seededRandom(1)); const talk = p.filter(x => !MM.MEET_SAYS.bye.includes(x.say));
  assert.equal(talk.length, 5); assert.deepEqual(talk.map(x => x.i), [1, 2, 3, 4, 5]);
  for (let i = 1; i < talk.length; i++) assert.equal(talk[i].at - talk[i - 1].at, MM.MEET_GAP);
  assert.ok(p.every(x => x.at < MM.MEET_SECS)); assert.equal(p.length - talk.length, 2);
  assert.ok(talk.every(x => MM.MEET_SAYS.morning.includes(x.say)));
  assert.ok(MM.meetPlan(4, 15, seededRandom(1)).filter(x => !MM.MEET_SAYS.bye.includes(x.say)).every(x => MM.MEET_SAYS.later.includes(x.say)));
  assert.equal(MM.meetMorning(null), true); assert.equal(MM.meetMorning(11.9), true); assert.equal(MM.meetMorning(12), false);
  for (const s of Object.values(MM.MEET_SAYS).flat()) assert.ok(pretty(s), s);
  assert.deepEqual(MM.meetPlan(1, 9, seededRandom(1)), [], "혼자면 말 차례 없음");
});

test("첫 인사 모임: 같은 날 한 번, 8마리까지 은행 문 앞, 26~40초 서 있다 흩어짐, 마을 난수와 사이 점수는 그대로", () => {
  const w = town(), seen = []; w.on("greet", e => seen.push(e)); w.hour = 9;
  const rnd0 = JSON.stringify([w.rnd(), w.sparkRnd()]), v = town(); v.hour = 9; const bond0 = bondsOf(v);
  const g = v.greetToday("2026-11-28"); assert.equal(JSON.stringify([v.rnd(), v.sparkRnd()]), rnd0, "마을·반짝이 난수를 쓰지 않음");
  assert.equal(bondsOf(v), bond0, "사이 점수·정 없음");
  assert.ok(g.meet.length >= 2 && g.meet.length <= MM.MEET_MAX, `모인 수 ${g.meet.length}`); assert.equal(g.meet[0], g.u, "인사꾼이 맨 앞");
  const door = v.bankB().door;
  for (const u of g.meet) { const d = Math.hypot(u.x - 0.5 - door.x, u.z - 0.5 - door.z); assert.ok(d >= 0.9 && d <= 4.6, `${u.name} ${d}`); assert.equal(u.state, UnitState.Idle); assert.ok(u.timer >= MM.meetStay(MM.MEET_MAX - 1) && u.timer <= MM.MEET_SECS); }
  assert.deepEqual(g.meet.map(u => u.timer), g.meet.map((u, i) => MM.meetStay(i)), "먼저 선 차례로 오래");
  assert.equal(new Set(g.meet.map(u => `${Math.floor(u.x)},${Math.floor(u.z)}`)).size, g.meet.length, "한 칸에 하나");
  assert.equal(v.greetToday("2026-11-28"), null, "하루 한 번");
  // 같은 날·같은 섬이면 같은 모임(따로 난수)
  const x = town(); x.hour = 9; assert.deepEqual(x.greetToday("2026-11-28").meet.map(u => u.unitId), g.meet.map(u => u.unitId));
  // 말풍선이 차례로 뜨고 MEET_SECS초 뒤 모임이 끝남
  let said = 0; const t0 = v.meet.t; assert.equal(t0, MM.MEET_SECS);
  for (const u of g.meet) { u.emoteT = 0; u.emoteText = ""; }
  for (let t = 0; t < 20; t += 0.5) { v.stepMeet(0.5); said += g.meet.filter(u => u.emoteT > 2.5).length ? 1 : 0; }
  assert.ok(g.meet.slice(1, 4).every(u => u.emoteText), "앞 차례 갈매미들이 말함"); assert.ok(said > 0);
  v.stepMeet(MM.MEET_SECS); assert.equal(v.meet, null, "끝");
  // 알림: 모인 수
  const rw = rewardOf("greet", g, v); assert.ok(rw.line.includes(`${g.meet.length}마리`) && rw.line.includes("오늘의 첫 인사")); assert.ok(pretty(rw.line + rw.title));
  void seen; void w;
});

test("모임 갈매미는 실제로 26초쯤은 서 있다가 다시 움직임(update), 일 시간을 오래 붙잡지 않음", () => {
  const w = town(); w.hour = 9; const g = w.greetToday("2026-11-28"), at = g.meet.map(u => [u.x, u.z]);
  for (let t = 0; t < 24; t += 0.5) w.update(0.5);
  const still = g.meet.filter((u, i) => Math.hypot(u.x - at[i][0], u.z - at[i][1]) < 0.01).length;
  assert.ok(still >= g.meet.length - 1, `24초에 제자리 ${still}/${g.meet.length}`);
  for (let t = 0; t < 20; t += 0.5) w.update(0.5);
  assert.equal(w.meet, null); assert.ok(g.meet.some((u, i) => Math.hypot(u.x - at[i][0], u.z - at[i][1]) > 0.01 || u.state !== UnitState.Idle), "끝나면 흩어짐");
});

test("밤이거나 한가한 갈매미가 없으면 예전처럼 한 마리 인사만", () => {
  const n = town(); n.isNight = true; const g = n.greetToday("2026-11-28"); assert.deepEqual(g.meet, []); assert.equal(n.meet, null);
  assert.ok(rewardOf("greet", g, n).line.includes(`${g.u.name}의 오늘의 첫 인사`));
  const b = town(); for (const u of b.units) u.state = UnitState.Chop; const h = b.greetToday("2026-11-28"); assert.deepEqual(h.meet, []); assert.ok(h.u.emoteText);
  const one = World.create(7, seededRandom(3), { wild: true, firstGull: true }); one.setSeason("autumn"); assert.deepEqual(one.greetToday("2026-11-28").meet, [], "한 마리 섬");
});

test("바쁜 인사꾼(공사 중)은 예전처럼 10초만 문 앞, 다른 갈매미가 모이고 자리를 비킴", () => {
  const w = town(); w.hour = 15;
  const pool = [...w.units].sort((a, b) => a.unitId.localeCompare(b.unitId)); for (const u of pool) u.committed = null;
  const probe = town(); probe.hour = 15; const who = probe.greetToday("2026-11-28").u.unitId;
  const gu = w.units.find(u => u.unitId === who); gu.committed = "site1";
  const g = w.greetToday("2026-11-28"); assert.equal(g.u, gu); assert.ok(!g.meet.includes(gu)); assert.ok(g.meet.length >= 2);
  assert.ok(gu.timer <= 10); const cell = `${Math.floor(gu.x)},${Math.floor(gu.z)}`; assert.ok(g.meet.every(u => `${Math.floor(u.x)},${Math.floor(u.z)}` !== cell));
  assert.ok(w.meet.plan.every(p => MM.MEET_SAYS.later.includes(p.say) || MM.MEET_SAYS.bye.includes(p.say)), "오후 말"); assert.equal(w.meet.morning, false);
});

test("은행 앱 「은행 앞」 줄: 모임 중이면 모인 수와 아침 모임 말", () => {
  const w = town(); w.hour = 8; const g = w.greetToday("2026-11-28"), list = bankFrontOf(w);
  const met = list.filter(x => x.doing === "아침 모임에 왔어요"); assert.ok(met.length >= Math.min(g.meet.length, 2));
  if (met.length === list.length) { const h = bankFrontHtml(list); assert.match(h, new RegExp(`아침 모임 ${list.length}마리`)); assert.match(h, /은행 앞에 모였어요/); assert.equal((h.match(/<i /g) || []).length, 2, "얼굴은 둘까지"); }
  const e = town(); e.hour = 19; e.greetToday("2026-11-28"); const el = bankFrontOf(e);
  if (el.length > 1 && el.every(x => /모임/.test(x.doing))) assert.match(bankFrontHtml(el), new RegExp(`반가운 모임 ${el.length}마리`));
});

test("저녁 첫 인사는 아침 인사를 하지 않음, 낮에도 오후면 반가운 말", () => {
  for (let k = 1; k <= 12; k++) { const w = town(); w.hour = 19; const g = w.greetToday(`2026-12-${String(k).padStart(2, "0")}`); assert.ok(!/아침/.test(g.say), g.say); }
  const m = town(); m.hour = 8; const says = new Set(); for (let k = 1; k <= 12; k++) { const w = town(); w.hour = 8; says.add(w.greetToday(`2026-12-${String(k).padStart(2, "0")}`).say); }
  void m; assert.ok([...says].every(s => !/반가워! 이거/.test(s)), "오전엔 예전 말 그대로");
});

test("축제나 등대 이야기 모임 중이면 그 갈매미들을 데려오지 않고 한 마리 인사만", () => {
  const f = town(); f.hour = 9; f.festival = { id: "x", t: 100, x: 10, z: 10, who: [] }; const g = f.greetToday("2026-11-28"); assert.deepEqual(g.meet, []); assert.equal(f.meet, null);
  const s = town(); s.hour = 9; s.gather = { id: 1, kind: "dusk", x: 10, z: 10, lx: 0, lz: 0, t: 60 }; assert.deepEqual(s.greetToday("2026-11-28").meet, []); assert.equal(s.meet, null);
});

test("자리가 하나뿐이면 아무도 옮기지 않음", () => {
  const w = town(); w.hour = 9; const pos = JSON.stringify(w.units.map(u => [u.x, u.z, u.state]));
  const iw = w.grid.isWalkable.bind(w.grid); let first = null; w.grid.isWalkable = (x, z) => { if (!iw(x, z)) return false; if (first == null) first = `${x},${z}`; return `${x},${z}` === first; };
  const pool = [...w.units].sort((a, b) => a.unitId.localeCompare(b.unitId));
  assert.deepEqual(w.morningMeet(pool[0], "안녕", seededRandom(1)), []); assert.equal(w.meet, null);
  assert.equal(JSON.stringify(w.units.map(u => [u.x, u.z, u.state])), pos, "옮긴 갈매미 없음");
});
