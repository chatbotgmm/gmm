// 🪙 손님 돈(사용자 결정 「돈도 내게」): 손님 숙박비는 섬 밖에서 들어오는 돈 — 돈의 합 보존 규칙의 하나뿐인 예외.
// 돈의 합 M = 금고 + 주머니 + 예금 + 주문 공사 맡긴 돈 는 🖨️ 찍은 돈(+) · ⛵ 손님 돈(+) · 섬 꾸미기 값(−)으로만 바뀜.
// 손님 돈은 장부 'guest' 칸과 bank.guestIn에 따로 적히고, 찍은 돈(bank.issued·printed)에는 섞이지 않음. 손님은 주머니가 없어 세금·품삯·축하금을 받지 않음.
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { NEWS_DAY_SECS } from "../src/world/news.js";
import { findPath } from "../src/world/pathfinding.js";
import { checkPlacement } from "../src/world/placement.js";
import { dayFlow, IN_NAMES } from "../src/ui/bankView.js";
import { flowWeek } from "../src/ui/monView.js";
import * as GU from "../src/world/guests.js";

const spotFor = (w, d) => { const c = w.center, bk = w.bankB().door;
  for (let r = 4; r < 50; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + 6 + Math.cos(a) * r), z = Math.floor(c.z + 9 + Math.sin(a) * r), ck = checkPlacement(w.grid, BUILDINGS[d], x, z, 0, w.units); if (ck.ok && findPath(w.grid, bk.x, bk.z, ck.door.x, ck.door.z)) return [x, z]; }
  return null; };
const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0)
  + [...w.buildings.values()].reduce((a, b) => a + (b.order?.left || 0), 0);

// 🫧 긴급 발행 꿈방울 비용(#47)은 tests/dreamshop.test.js에서 따로 봄: 여기 받침은 꿈방울을 넉넉히(dreamPurse 999)
function town() {
  const w = World.create(7, seededRandom(11), { wild: true, firstGull: true }); for (const f of ["목수", "꽃"]) w.addUnitByName(f);
  w.instantBuild = true; w.bank.vault = 1e6; w.rank = 1;
  for (const d of ["market", "storehouse", "house", "house", "house", "house", "house"]) { const s = spotFor(w, d); assert.ok(s, d); assert.ok(w.placeBuilding(d, s[0], s[1], 0).ok, d); }
  w.instantBuild = false; w.bank.vault = 2000;
  for (const b of w.buildings.values()) if (BUILDINGS[b.defId].house) b.owner = null;
  for (const u of w.units) u.home = null;
  w.boatClock = { key: "2026-11-28", hour: 14 }; w.stepBoats(0); w.fame.firstBoat = true;
  w.dreamPurse = 999; return w;
}

test("돈의 합: 찍은 돈 + 손님 돈 − 꾸미기 값만큼만 바뀜 · 손님이 묵는 밤마다 금고 +GUEST_FEE · 찍은 돈과 따로 셈(마을 4일)", () => {
  const w = town(), m0 = M(w), p0 = w.bank.printed, c0 = w.bank.custom || 0, g0 = w.bank.guestIn || 0, l0 = w.bank.leftOut || 0, iss0 = w.bank.issued;
  const expect = msg => assert.equal(M(w) - m0, (w.bank.printed - p0) + (w.bank.guestIn - g0) - ((w.bank.custom || 0) - c0) - ((w.bank.leftOut || 0) - l0), msg);
  let paid = 0; w.on("guestPay", e => { paid += e.n; });
  expect("시작");
  for (let day = 0; day < 4; day++) {
    w.boatClock = { key: `2026-11-${29 + day}`, hour: 10 }; w.clock = new Date(2026, 10, 29 + day, 22, 0); w.isNight = true;
    if (day === 1) w.print(50);
    if (day === 2) w.payCustom(5);
    for (let t = 0; t < NEWS_DAY_SECS; t += 0.1) w.update(0.1);
    expect(`${day + 1}일째`);
  }
  assert.ok(w.bank.guestIn - g0 > 0, "손님이 실제로 숙박비를 냄"); assert.equal(w.bank.guestIn - g0, paid, "guestPay 합 = guestIn");
  assert.equal(w.bank.issued - iss0, w.bank.printed - p0, "새 돈(찍은 돈)에는 손님 돈이 안 섞임");
  assert.equal(w.monInfo().guestIn, w.bank.guestIn, "중앙은행 숫자");
  const ledgerGuest = w.bank.ledger.reduce((s, e) => s + (e.guest || 0), 0); assert.equal(ledgerGuest, w.bank.guestIn - g0, "장부 'guest' 칸 합");
  assert.equal(w.fame.hosted >= 4, true, "날마다 배");
});

test("손님 돈 한 번: 금고만 늘고 갈매미 주머니·예금은 그대로 · 저장해도 손님 돈 누계가 남음 · 장부 화면엔 「손님 돈」 줄(갈매미가 낸 돈과 따로)", () => {
  const w = town(); w.clock = new Date(2026, 10, 28, 22, 0); w.isNight = true;
  const pockets = w.units.map(u => [u.coins || 0, u.saved || 0]), v0 = w.bank.vault, m0 = M(w);
  const [g] = w.boatArrive("2026-11-29", 1); assert.ok(g.bed, "묵는 손님");
  assert.equal(w.bank.vault, v0 + GU.GUEST_FEE); assert.equal(M(w) - m0, GU.GUEST_FEE);
  assert.deepEqual(w.units.map(u => [u.coins || 0, u.saved || 0]), pockets, "갈매미 돈은 그대로");
  const back = World.fromJSON(JSON.parse(JSON.stringify(w.serialize())), seededRandom(3)); assert.equal(back.bank.guestIn, w.bank.guestIn);
  const e = w.bank.ledger[w.bank.ledger.length - 1], f = dayFlow(e);
  assert.ok(IN_NAMES.guest, "들어온 돈 이름"); assert.ok(f.inRows.some(([n, v]) => n === IN_NAMES.guest && v === GU.GUEST_FEE), "장부 줄");
  assert.ok(flowWeek(w).neu.some(([n, v]) => /손님/.test(n) && v === GU.GUEST_FEE), "7일 흐름: 새로 들어온 돈 칸");
  assert.ok(!flowWeek(w).back.some(([n]) => /손님/.test(n)), "갈매미가 낸 돈(돌아온 돈)과 따로");
});

test("손님은 주머니가 없음: 별 축하금·세금·소원 축하금 고리(units)에 안 들어감", () => {
  const w = town(); w.boatArrive("2026-11-29", 2);
  for (const g of w.guests) { assert.equal(g.coins, undefined); assert.equal(g.saved, undefined); }
  const n = w.units.length; w.fame.hosted = 1; w.fame.rep = 2; w.fame.met = { "s1.guest": true, "s1.gulls": true, "s1.deco": true }; const v = w.bank.vault; w.stepStars();
  if (w.fame.stars >= 1) assert.ok(v - w.bank.vault <= n * 5 + 1e-9, "축하금은 주민 수만큼만");
});
