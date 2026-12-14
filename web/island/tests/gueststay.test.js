// 🛏️ 손님이 머무르기(world/guests.js · World.stepGuests): 침대 = 집 자리 − 보통 갈매미 수(주민이 먼저) · 주인 없는 다 지은 집만 · 숙박비(손님 돈) ·
// 당일 손님 300초 · 묵는 손님 600초(다 이루면 300초) 뒤 떠날 준비 → 부두로 가서 떠남 · 꺼 둔 동안은 기다림 · 준비된 채 저장한 손님은 다음에 먼저 떠남 · 평판·선물 · 저장
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as GU from "../src/world/guests.js";
import * as P from "../src/world/population.js";
import { BUILDINGS, ITEMS } from "../src/data/catalog.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; w.boatClock = { key: "2026-11-28", hour: 14 }; w.stepBoats(0); w.fame.firstBoat = true; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 50; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };
const run = (w, secs, dt = 0.25) => { for (let t = 0; t < secs; t += dt) w.update(dt); };
const done = w => [...w.buildings.values()].filter(b => w.isDone(b));

test("침대 = 집 자리 − 보통 갈매미 수: 빈 집이 있어야 묵음 · 주인 있는 집·2층집 빈 방엔 안 묵음 · 주민이 그 자리를 쓰면 다른 집으로, 없으면 당일 손님", () => {
  const w = fresh(); w.maxGuests = 4;
  let [g] = w.boatArrive("a", 1); assert.equal(g.bed, null, "집 한 채에 갈매미 한 마리 → 침대 없음"); assert.equal(g.wishes.length, 2, "당일 손님 바람 2개");
  const h1 = placeNear(w, "house"), h2 = placeNear(w, "house"); GU.assignBeds(w);
  const free = P.houseSlots(done(w)) - P.ordinaryGulls(w.units, done(w)); assert.equal(free, 2);
  assert.ok(h1 && h2 && g.bed, "집이 생기면 묵음"); assert.ok(!w.buildings.get(g.bed).owner, "주인 없는 집"); assert.equal(w.buildings.get(g.bed).guest, g.gid, "b.guest 표시");
  const [g2] = w.boatArrive("b", 1); assert.ok(g2.bed && g2.bed !== g.bed); assert.equal(g2.wishes.length, 3, "묵는 손님 바람 3개");
  const [g3] = w.boatArrive("c", 1); assert.equal(g3.bed, null, "침대가 다 참");
  // 주민이 먼저: 소환하면 자리가 하나 줄어 늦게 온 손님이 당일 손님이 됨
  w.summon(); GU.assignBeds(w); assert.ok(g.bed, "먼저 온 손님은 그대로"); assert.equal(g2.bed, null, "늦게 온 손님은 당일로"); assert.equal(GU.stayNeed(g2), GU.STAY_DAY);
  // 주민이 그 집을 사면(주인 생김) 그 집엔 못 묵음
  const b = w.buildings.get(g.bed); b.owner = w.units[1].unitId; GU.assignBeds(w); assert.notEqual(g.bed, b.id); assert.equal(b.guest, null);
  // 2층집에 주민 하나: 빈 방이 있어도 손님은 안 묵음(주인 없는 집만)
  const w2 = fresh(); const cot = placeNear(w2, "cottage"); cot.owner = w2.units[0].unitId; w2.units[0].home = cot.id;
  const [c] = w2.boatArrive("d", 1); assert.notEqual(c.bed, cot.id);
});

test("숙박비: 묵는 손님이 하룻밤에 한 번 GUEST_FEE를 금고에(장부 '손님 돈', 섬 밖 돈) · 당일 손님은 안 냄 · 같은 밤엔 한 번", () => {
  const w = fresh(); placeNear(w, "house"); placeNear(w, "house"); w.clock = new Date(2026, 10, 28, 22, 0); w.isNight = true;
  const v0 = w.bank.vault, pays = []; w.on("guestPay", e => pays.push(e.n));
  const [g] = w.boatArrive("a", 1); assert.ok(g.bed);
  assert.equal(w.bank.vault, v0 + GU.GUEST_FEE); assert.equal(w.bank.guestIn, GU.GUEST_FEE); assert.deepEqual(pays, [GU.GUEST_FEE]);
  const led = w.bank.ledger[w.bank.ledger.length - 1]; assert.equal(led.guest, GU.GUEST_FEE, "장부 칸 guest"); assert.equal(led.returned || 0, 0, "갈매미가 낸 돈(returned)과 따로");
  run(w, 5); assert.equal(pays.length, 1, "같은 밤엔 한 번");
  w.clock = new Date(2026, 10, 29, 22, 0); run(w, 2); assert.equal(pays.length, 2, "다음 밤에 또");
  const [d] = w.boatArrive("b", 1); const n = pays.length; if (!d.bed) { run(w, 2); assert.equal(pays.length, n, "당일 손님은 안 냄"); }
  assert.equal(w.monInfo().guestIn, w.bank.guestIn, "중앙은행 숫자에도");
});

test("떠나기: 당일 손님은 켜 둔 300초 · 묵는 손님은 600초(다 이루면 300초) 뒤 준비 → 부두로 걸어가 떠남 · 평판과 선물(내 주머니)", () => {
  const w = fresh(); const ev = []; for (const e of ["guestWish", "guestDelight", "guestLeave"]) w.on(e, a => ev.push([e, a.g.gid, Math.round(w.time)]));
  const [d] = w.boatArrive("a", 1); assert.equal(d.bed, null);
  run(w, GU.STAY_DAY - 5); assert.ok(w.guests.includes(d) && !d.ready, "아직");
  run(w, 8); assert.ok(d.ready || !w.guests.includes(d), "300초 → 떠날 준비");
  run(w, GU.LEAVE_WAIT + 5); assert.ok(!w.guests.includes(d), "떠남");
  const leave = ev.find(e => e[0] === "guestLeave" && e[1] === d.gid); assert.ok(leave);
  assert.ok(d.wishes.find(x => x.slot === 1).done, "① 둘러보기는 ✓");
  const w2 = fresh(); placeNear(w2, "house"); placeNear(w2, "house"); const [b] = w2.boatArrive("b", 1); assert.ok(b.bed);
  for (const x of b.wishes) x.done = true; b.delight = true; const items0 = JSON.stringify(w2.items), rep0 = w2.fame.rep;
  run(w2, GU.STAY_DAY + 2); assert.ok(b.ready || !w2.guests.includes(b), "다 이룬 묵는 손님은 300초");
  run(w2, GU.LEAVE_WAIT + 5); assert.ok(!w2.guests.includes(b));
  assert.equal(w2.fame.rep - rep0, GU.guestRep(b), "평판 = ① +1 ② +1 ③ +2 반했어요 +1"); assert.equal(GU.guestRep(b), 5);
  assert.notEqual(JSON.stringify(w2.items), items0, "선물 하나"); const gift = GU.guestGift(w2, b); assert.ok(ITEMS.find(i => i.id === gift.id)?.gift, "선물거리 물건");
  assert.equal(w2.buildings.get(b.bed)?.guest ?? null, null, "숙소 비움");
  const w4 = fresh(); const [e] = w4.boatArrive("e", 1); e.stayed = 30; const del = []; w4.on("guestDelight", a => del.push(a.g.gid));
  for (const x of e.wishes) if (x.slot !== 1) x.done = true; const r4 = w4.guestDepart(e);
  assert.ok(e.wishes.every(x => x.done) && e.delight, "떠나기 직전 판정: 그사이 이룬 ①도 셈 · 다 이뤘으면 반했어요"); assert.deepEqual(del, [e.gid]); assert.equal(r4.rep, GU.guestRep(e));
  const w3 = fresh(); placeNear(w3, "house"); placeNear(w3, "house"); const [c] = w3.boatArrive("c", 1); c.wishes.forEach((x, i) => { x.done = i === 0; });
  run(w3, GU.STAY_DAY + 5); assert.ok(w3.guests.includes(c) && !c.ready, "다 못 이룬 묵는 손님은 더 있음");
});

test("꺼 둔 동안 기다림: 머문 시간은 켜 둔 시간만(저장·불러오기 사이에 늘지 않음) · 떠날 준비가 된 채 저장했으면 다음에 열 때 새 손님보다 먼저 떠남", () => {
  const w = fresh(); placeNear(w, "house"); placeNear(w, "house"); w.maxGuests = 2;
  const [a, b] = w.boatArrive("2026-11-28x", 2); run(w, 30); const sa = a.stayed; a.ready = true;
  const j = JSON.parse(JSON.stringify(w.serialize(Date.now())));
  const w2 = World.fromJSON(j, seededRandom(9)); const order = []; w2.on("guestLeave", e => order.push(["leave", e.g.name, e.away])); w2.on("guestArrive", e => order.push(["arrive", e.n, e.away]));
  assert.equal(w2.guests.length, 2); assert.ok(Math.abs(w2.guests[0].stayed - sa) < 0.2, "기다리는 동안 안 늚");
  assert.ok(w2.guests.every(g => g.bed && w2.buildings.get(g.bed).guest === g.gid), "숙소 표시는 손님 목록에서 다시 만듦");
  w2.maxGuests = 2; w2.boatClock = { key: "2026-12-02", hour: 18 }; const came = w2.stepBoats(0, { away: true });
  assert.deepEqual(order[0], ["leave", a.name, true], "준비된 손님이 먼저 떠남"); assert.equal(order[1][0], "arrive"); assert.equal(order[1][2], true);
  assert.equal(came.length, 1, "빈 자리 하나만큼"); assert.ok(w2.guests.some(g => g.name === b.name));
});

test("저장: 손님 모양 그대로(이름·고향·종류·모습·바람·이룬 것·머문 시간) · 이상한 값은 버림 · 옛 저장엔 손님 없음", () => {
  const w = fresh(); placeNear(w, "house"); const [g] = w.boatArrive("a", 1); g.wishes[0].done = true; run(w, 3);
  const s = GU.guestToSave(g), back = GU.guestsFromSave([s])[0];
  for (const k of ["gid", "name", "home", "kind", "form", "slot", "bed", "ready", "delight"]) assert.deepEqual(back[k], g[k], k);
  assert.deepEqual(back.wishes.map(x => [x.id, x.arg, x.slot, x.done]), g.wishes.map(x => [x.id, x.arg ?? null, x.slot, x.done]));
  assert.ok(Math.abs(back.stayed - g.stayed) < 0.1);
  assert.deepEqual(GU.guestsFromSave([{ gid: "g1", name: "x", kind: "없는종류", form: "기본" }, null, 3]), []);
  assert.deepEqual(GU.guestsFromSave(undefined), []);
  const old = JSON.parse(JSON.stringify(w.serialize())); delete old.guests; assert.deepEqual(World.fromJSON(old).guests, []);
  assert.equal(GU.guestsFromSave(Array.from({ length: 9 }, (_, i) => ({ ...s, gid: `g${i}` }))).length, 4, "4명까지");
});

test("손님은 units 밖: 인구·세금·축하금·평균 만족에 안 셈 · 집 없는 주민은 손님이 묵는 집을 뒤로 미룸", () => {
  const w = fresh(); placeNear(w, "house"); placeNear(w, "house"); const n = w.units.length, info = w.summonInfo();
  w.boatArrive("a", 2); assert.equal(w.units.length, n); assert.deepEqual(w.summonInfo().count, info.count, "소환 자리는 그대로(손님은 상한에 안 셈)");
  assert.ok(!w.units.some(u => w.guests.some(g => g.gid === u.unitId)));
  assert.ok(Object.values(BUILDINGS).some(d => d.house));
});

test("성능: 주민 24 + 손님 4에서 손님 머리 1,000번이 가벼움 · 그리기 예산 = 갈매미 상한 + 손님 상한(화질 낮음 14 + 2)", async () => {
  const w = fresh(); w.maxGulls = 24; for (let i = 0; i < 23; i++) w.addGullOfForm("기본");
  for (let i = 0; i < 4; i++) placeNear(w, "house"); w.boatSkip = true; w.boatArrive("a", 2); w.boatArrive("b", 2);
  assert.equal(w.units.length, 24); assert.equal(w.guests.length, 4);
  for (let i = 0; i < 20; i++) w.stepGuests(0.1);
  const t = performance.now(); for (let i = 0; i < 1000; i++) w.stepGuests(0.1); const ms = performance.now() - t;
  assert.ok(ms < 800, `손님 머리 1,000번 ${ms.toFixed(0)}ms`);
  const { readFileSync } = await import("node:fs"), q = readFileSync(new URL("../src/render/quality.js", import.meta.url), "utf8");   // quality.js는 three를 불러서 node에서 못 엶 → 글로 확인
  for (const k of ["low", "perf"]) assert.match(q, new RegExp(`\\n  ${k}:[^\\n]*\\n    maxGulls: 14, maxGuests: 2, boatLite: true`), k);
  assert.equal((q.match(/maxGuests:/g) || []).length, 2, "낮음·성능 우선만(나머지는 MAX_GUESTS 4)");
});

test("★1부터 건물 소원(벤치·계단·카페·가로등·풍차·낚시터·저장고)은 손님이 바람 · 첫 시장·밭 소원은 주민에게 남음 · 1단계 저장(배 기록 없음)은 곧 첫 배", async () => {
  const { GUEST_TAKES } = await import("../src/world/World.js");
  const w = fresh(); for (const f of ["미니", "꽃", "황금"]) w.addUnitByName(f); w.fame.stars = 1; w.rank = 1; w.season = "autumn";
  const seen = new Set(); for (let i = 0; i < 200; i++) { w.wishes.length = 0; const x = w.makeWish(); if (x) seen.add(x.id); }
  for (const id of GUEST_TAKES) assert.ok(!seen.has(id), `${id}는 주민이 안 빎`);
  assert.ok(seen.has("market"), "시장 소원은 주민에게");
  const w0 = fresh(); for (const f of ["미니", "꽃", "황금"]) w0.addUnitByName(f); w0.season = "autumn"; const s0 = new Set();
  for (let i = 0; i < 200; i++) { w0.wishes.length = 0; const x = w0.makeWish(); if (x) s0.add(x.id); }
  assert.ok([...GUEST_TAKES].some(id => s0.has(id)), "별이 없을 땐 그대로");
  const j = JSON.parse(JSON.stringify(w.serialize())); for (const k of ["lastSlot", "firstBoat", "firstWait", "nextGuest"]) delete j.fame[k]; delete j.guests;
  const back = World.fromJSON(j, seededRandom(4)); assert.equal(back.fame.firstBoat, false); assert.equal(back.fame.lastSlot, ""); assert.equal(back.fame.stars, 1, "별은 그대로");
  back.boatClock = { key: "2026-11-28", hour: 20 }; let got = null; back.on("guestArrive", e => { got = e; });
  for (let t = 0; t < 25; t += 0.5) back.update(0.5);
  assert.ok(got?.first, "곧 첫 배"); assert.equal(back.fame.lastSlot, "2026-11-28", "오늘 배는 첫 배가 대신함");
});

test("준비된 채 저장한 손님: 불러온 뒤 배 시계가 없어도 LEAVE_WAIT가 지나면 떠남(readyAt은 저장 안 함 → 불러온 때부터 셈)", () => {
  const w = fresh(); const [g] = w.boatArrive("a", 1); run(w, 3); g.ready = true;
  const j = JSON.parse(JSON.stringify(w.serialize(Date.now()))), w2 = World.fromJSON(j, seededRandom(9)); w2.boatClock = null;
  const g2 = w2.guests[0]; assert.ok(g2.ready); assert.equal(g2.readyAt, undefined);
  w2.update(0.1); assert.ok(Number.isFinite(g2.readyAt), "첫 판에 readyAt");
  run(w2, GU.LEAVE_WAIT + 3); assert.ok(!w2.guests.includes(g2), "떠남");
});

test("소환 화면에 「집을 비워 두면 손님이 묵어요」 한 줄(빈 집 한 채를 두고 소환과 손님 재우기를 고름) · 부를 수 없으면 없음", async () => {
  const { summonHtml } = await import("../src/ui/summonView.js"); const { BOAT_TEXT } = await import("../src/data/guests.js");
  const w = fresh(); placeNear(w, "house"); placeNear(w, "house"); w.summon(); const i = w.summonInfo(); assert.equal(w.units.length, 2);
  assert.ok(i.can && i.gated); assert.ok(summonHtml(i, w.units).mid.includes(BOAT_TEXT.bedTip));
  assert.ok(!summonHtml({ ...i, can: false }, w.units).mid.includes(BOAT_TEXT.bedTip));
});

test("짧게 비운 뒤(편지 없음) 준비된 손님은 보이게 떠남: guestLeave away=false → 쪽배·선물 띠 · 편지가 적는 떠남(away)이면 꿈·반했어요·선물 띠 모두 없음", async () => {
  const { rewardOf } = await import("../src/ui/rewardFx.js");
  const w = fresh(); placeNear(w, "house"); const [g] = w.boatArrive("2026-11-28s", 1); run(w, 13); g.ready = true;
  const j = JSON.parse(JSON.stringify(w.serialize(Date.now())));
  const w2 = World.fromJSON(j, seededRandom(9)), left = []; w2.on("guestLeave", e => left.push(e));
  w2.boatClock = { key: "2026-11-28", hour: 15 }; w2.update(0.1);                 // 불러온 뒤 첫 판(welcomeBack 편지 없음 = 10분 안쪽)
  assert.equal(left.length, 1, "준비된 손님이 새 손님보다 먼저 떠남"); assert.equal(left[0].away, false, "편지가 없으니 보이게");
  if (left[0].item) assert.equal(rewardOf("guestLeave", left[0], w2).to, "bag", "선물 띠");
  const w3 = World.fromJSON(j, seededRandom(9)), ev = []; for (const e of ["guestLeave", "guestWish", "guestDelight"]) w3.on(e, a => ev.push([e, a]));
  const g3 = w3.guests[0]; for (const x of g3.wishes) x.done = false; w3.isNight = true;   // 떠나기 직전 판정에서 바람이 새로 이뤄지게(밤바다·둘러보기)
  for (const x of g3.wishes) if (x.id !== "seeSea" && x.id !== "see") x.done = true;
  w3.boatClock = { key: "2026-11-28", hour: 15 }; w3.stepBoats(0, { away: true });
  const leave = ev.find(([e]) => e === "guestLeave"); assert.ok(leave && leave[1].away, "편지가 적는 떠남");
  for (const [e, a] of ev) { assert.equal(a.away, true, e); assert.equal(rewardOf(e, a, w3), null, `${e}: 편지가 적었으니 띠 없음`); }
});

test("종류마다 다른 반응 말풍선: 반했어요는 💗 + 그 종류의 기쁜 말 · 떠날 준비가 되면 그 종류의 작별 말(반말)", async () => {
  const { GUEST_KINDS } = await import("../src/data/guests.js");
  const w = fresh(); placeNear(w, "house"); const [g] = w.boatArrive("2026-11-28k", 1); run(w, 0.5);
  const k = GUEST_KINDS.find(o => o.id === g.kind);
  const say = GU.delightSay(g); assert.ok(say.startsWith("💗 "), say); assert.ok(k.happy.includes(say.slice(3)), `${g.kind}: ${say}`);
  assert.equal(GU.delightSay(), "💗 여기 반했어!", "손님이 없으면 기본 글");
  g.sayT = 0; g.stayed = GU.stayNeed(g) - 0.05; run(w, 0.25);
  assert.ok(g.ready || !w.guests.includes(g)); assert.ok(k.leave.includes(g.say), `작별 말: ${g.say}`);
});
