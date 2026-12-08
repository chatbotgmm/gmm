// 돈의 합 보존(중앙은행 MON-5 × 편의성·2층집·쓰러짐·숙박비·보상·값 없는 건설): 돈의 합 M = 금고 + 주머니 + 예금 + 주문 공사 맡긴 돈은
// 🖨️ 찍어내기(+) · ⛵ 손님 돈(+, 섬 밖 손님 숙박비 — 하나뿐인 예외, guestmoney.test.js) · 섬 꾸미기 값(−, payCustom)으로만 바뀜. 밀린 품삯(wageOwed)은 돈이 아니라 금고의 빚이라 M에 넣지 않음(갚을 때 금고 → 주머니).
// 값 없는 건설: 놓을 때 아무 돈도 안 움직이고, 예전 설계비만큼(웃돈 b.bonus)은 공사 바퀴마다 금고 → 실제로 짓는 갈매미(품삯과 같은 길). node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { UNITS, BUILDINGS } from "../src/data/catalog.js";
import { NEWS_DAY_SECS } from "../src/world/news.js";
import { findPath } from "../src/world/pathfinding.js";
import { checkPlacement } from "../src/world/placement.js";
import * as BK from "../src/world/bank.js";

const spotFor = (w, d) => { const c = w.center, bk = w.bankB().door;
  for (let r = 4; r < 50; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + 6 + Math.cos(a) * r), z = Math.floor(c.z + 9 + Math.sin(a) * r), ck = checkPlacement(w.grid, BUILDINGS[d], x, z, 0, w.units); if (ck.ok && findPath(w.grid, bk.x, bk.z, ck.door.x, ck.door.z)) return [x, z]; }
  return null; };
const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0)
  + [...w.buildings.values()].reduce((a, b) => a + (b.order?.left || 0), 0);

// 🫧 긴급 발행 꿈방울 비용(#47)은 tests/dreamshop.test.js에서 따로 봄: 여기 받침은 꿈방울을 넉넉히(dreamPurse 999)
function town() {
  const w = World.create(7, seededRandom(11), { wild: true, firstGull: true }); for (const d of UNITS) w.addUnitByName(d.name);
  w.instantBuild = true; w.bank.vault = 1e6; w.rank = 3;
  for (const d of ["market", "storehouse", "clinic", "cottage", "cottage", "house"]) { const s = spotFor(w, d); assert.ok(s, d); assert.ok(w.placeBuilding(d, s[0], s[1], 0).ok, d); }
  w.instantBuild = false; w.bank.vault = 3000;
  for (const b of w.buildings.values()) if (BUILDINGS[b.defId].house) b.owner = null;
  w.dreamPurse = 999; return w;
}

test("돈의 합: 찍기·짓기·↶ 되돌리기·철거·2층집 같이 살기·쓰러져 병원·숙박비·보상·꾸미기를 섞어 마을 6일 → M은 찍은 돈 − 꾸미기 값만큼만 바뀜", () => {
  const w = town(), m0 = M(w), p0 = w.bank.printed, c0 = w.bank.custom || 0, g0 = w.bank.guestIn || 0, l0 = w.bank.leftOut || 0, iss0 = w.bank.issued;
  const out0 = { works: w.bank.works || 0, fete: w.bank.fete || 0, stallOut: w.bank.stallOut || 0 }, outD = () => Object.keys(out0).reduce((a, k) => a + (w.bank[k] || 0) - out0[k], 0);   // 🚩 사업 품삯 · 🎆 불꽃 · 🛍️ 장터 노점: 섬 밖으로 나간 돈(보상 1단계)
  let adj = 0; const put = (u, k, n) => { adj += n - (u[k] || 0); u[k] = n; };   // 시험 받침으로 넣은·뺀 돈(게임이 만든 돈이 아님)은 따로 셈
  const expect = msg => assert.equal(M(w) - m0 - adj, (w.bank.printed - p0) + ((w.bank.guestIn || 0) - g0) - ((w.bank.custom || 0) - c0) - ((w.bank.leftOut || 0) - l0) - outD(), msg);   // 🧳 떠난 갈매미가 들고 간 돈 · 사업·잔치로 섬 밖에 나간 돈도 예외
  expect("시작");
  // 🖨️ 긴급 발행(개편 R4)은 금고가 모자랄 때 마을 3일에 한 번 → 시험 받침: 금고를 잠깐 비우고 찍은 뒤 되돌려 놓고(합은 그대로) 쿨을 지움
  const emerg = n => { const keep = w.bank.vault; w.bank.vault = 0; const got = w.print(n); w.bank.vault += keep; w.bank.mon.emDay = 0; return got; };

  // 🖨️ 긴급 발행 100 → 금고 +100(유일한 새 돈)
  const v = w.bank.vault; assert.equal(emerg(100), 100); assert.equal(w.bank.vault, v + 100); assert.equal(M(w) - m0, 100); expect("찍기");

  // 짓기 → ↶ 되돌리기: 값 없는 건설이라 놓아도 되돌려도 금고·장부·주머니가 그대로
  const pocket = () => w.units.map(u => u.coins || 0).join(",");
  const v1 = w.bank.vault, k1 = pocket(), s = spotFor(w, "house"), h = w.placeBuilding("house", s[0], s[1], 0).building;
  assert.ok(h.bonus > 0 && h.undoable && h.fee === undefined); assert.equal(w.bank.vault, v1, "놓을 때 금고에서 안 나감"); assert.equal(pocket(), k1); expect("짓기");
  const r = w.undoBuild(h.id); assert.ok(r.ok, r.reason); assert.equal(r.refund, 0);
  assert.equal(w.bank.vault, v1); assert.equal(pocket(), k1); expect("되돌리기");

  // 짓기 → 공사 바퀴(품삯 + 웃돈 몫) → ↶는 안 됨 → 철거: 환불 없음, 준 품삯은 갈매미 몫
  const s2 = spotFor(w, "house"), h2 = w.placeBuilding("house", s2[0], s2[1], 0).building, boss = w.units.find(u => u.job === "builder"), bc = boss.coins || 0, vb0 = w.bank.vault;
  for (let i = 0; i < 3; i++) w.hammer(h2, boss); w.payWage(boss, h2, true);
  assert.ok(h2.bonusPaid > 0, "한 바퀴 웃돈 몫"); assert.equal(boss.coins - bc, vb0 - w.bank.vault, "금고 → 짓는 갈매미"); assert.equal(boss.coins - bc, w.wage() + h2.bonusPaid); expect("공사 바퀴");
  assert.ok(!w.undoBuild(h2.id).ok, "공사가 시작돼서 되돌릴 수 없음");
  const vb = w.bank.vault, cb = boss.coins; w.removeBuilding(h2.id); assert.equal(w.bank.vault, vb); assert.equal(boss.coins, cb); expect("철거");

  // 2층집 같이 살기: 주인 ← 같이 살 갈매미(집값 절반) — 옮김. 현금이 모자라면 예금도 씀(집 사기와 같음)
  const [cot, cot2] = [...w.buildings.values()].filter(b => b.defId === "cottage");
  const [own, mate, own2, mate2] = w.units.filter(u => !u.home && w.canFit(u, cot)).slice(0, 4);
  own.home = cot.id; cot.owner = own.unitId; own2.home = cot2.id; cot2.owner = own2.unitId;
  const deal = w.shareDeal(mate, cot); put(mate, "coins", deal.share + 5); put(mate, "saved", 0); const oc = own.coins || 0;
  assert.ok(w.moveIn(mate, cot)); assert.equal(own.coins - oc, deal.share); assert.equal(mate.coins, 5); expect("같이 살기");
  const d2 = w.shareDeal(mate2, cot2); put(mate2, "coins", 1); put(mate2, "saved", d2.share + 3); assert.ok(w.shareDeal(mate2, cot2).ok, "예금 포함");
  assert.ok(w.moveIn(mate2, cot2)); assert.equal(mate2.saved, 0); assert.equal(mate2.coins, 4); expect("예금으로 같이 살기");

  // 쓰러져 병원(진료비 → 금고) · 숙박비(→ 금고): 옮김
  const clinic = [...w.buildings.values()].find(b => b.defId === "clinic"), guest = w.units.find(u => !u.home); put(guest, "coins", 10);
  assert.equal(w.faintCarried(guest, clinic), 3); assert.equal(guest.coins, 7); expect("쓰러져 병원");
  const spare = [...w.buildings.values()].find(b => b.defId === "house" && !b.owner); w.clock = new Date(2026, 10, 27, 22, 0); w.isNight = true;
  assert.equal(w.lodge(guest, spare), 2); expect("숙박비");

  // 보상: 마을 등급·축하 나눠주기(🎁 금고에서) — 새 돈 0
  w.stepRank(); w.giftAll(); expect("보상");
  // 꾸미기 값(−): 금고에서 나가 없어짐
  const mc = M(w); w.payCustom(7); assert.equal(M(w), mc - 7); expect("꾸미기 −7");
  // 🚩 사업 붓기 · 🎪 잔치(보상 1단계): 섬 밖 몫(works · fete · stall)만큼만 줆, 재료를 사는 몫(bizbuy · feast)은 금고 → 갈매미 이동
  w.units.forEach(u => { u.inv.stone = (u.inv.stone || 0) + 30; u.inv.wood = (u.inv.wood || 0) + 30; });
  const mp = M(w), pr = w.pourProject(); assert.ok(pr.ok, pr.reason); assert.ok(pr.bag > 0); assert.equal(M(w), mp - pr.works); expect("사업 붓기");
  const mf = M(w), fr = w.openFeast("mix"); assert.ok(fr.ok, fr.reason); assert.ok(fr.bonfire > 0 && fr.fire > 0); assert.equal(M(w), mf - fr.fire - fr.stall); expect("섞음 잔치(장터 포함)");

  // 마을 6일: 날마다 찍기 50, 이틀마다 짓기(↶ 섞음) — 품삯·장보기·세금·대출·이자·매입·숙박이 저절로 돎
  for (let day = 0; day < 6; day++) {
    emerg(50);
    if (day % 2 === 0) { const q = spotFor(w, "house"), b = q && w.placeBuilding("house", q[0], q[1], 0).building; if (b && day === 2) assert.ok(w.undoBuild(b.id).ok); }
    for (let t = 0; t < NEWS_DAY_SECS; t += 0.1) w.update(0.1);
    expect(`${day + 1}일째`);
  }
  assert.ok(w.bank.wages > 0, "품삯이 실제로 돌았음");
  assert.equal(w.bank.seig, 0); assert.equal(w.bank.retired, 0); assert.equal(w.bank.issued - iss0, w.bank.printed - p0, "새 돈 = 찍은 돈뿐");
});

const build = (w, b, u) => { let n = 0; while (!w.isDone(b)) { for (let i = 0; i < 3 && !w.isDone(b); i++) w.hammer(b, u); w.payWage(u, b, true); n++; } return n; };

test("값 없는 건설: 설계비를 안 받고, 예전 설계비만큼 웃돈을 실제로 망치질한 갈매미에게 · 합 = 예전 설계비 · 돈의 합 그대로", () => {
  const w = town(), m0 = M(w), v0 = w.bank.vault;
  const builders = w.units.filter(u => u.job === "builder"); if (builders.length < 2) w.units.find(u => !builders.includes(u) && u.job !== "carpenter").job = "builder";
  const [first, second] = w.units.filter(u => u.job === "builder");
  const old = Math.round(BK.feeOf("house") * w.priceMult()), s = spotFor(w, "house"), h = w.placeBuilding("house", s[0], s[1], 0).building;
  assert.equal(h.bonus, BK.scaled(BK.feeOf("house"), w.priceMult())); assert.ok(Math.abs(h.bonus - old) <= 1); assert.equal(w.bank.vault, v0, "놓을 때 금고 그대로");
  const c1 = first.coins || 0, c2 = second.coins || 0, cycles = build(w, h, second);
  assert.equal(first.coins || 0, c1, "직업 첫 갈매미가 아니라(예전 설계비 받는 이 버그) 실제로 지은 갈매미가 받음");
  assert.equal(second.coins - c2, cycles * w.wage() + h.bonus, "기본 품삯 × 바퀴 + 웃돈 합 = 예전 설계비");
  assert.equal(h.bonusPaid, h.bonus); assert.equal(v0 - w.bank.vault, second.coins - c2); assert.equal(M(w), m0, "돈의 합 그대로");
  assert.ok(cycles > 1, "여러 바퀴에 나눠 감");
});

test("웃돈도 금고가 모자라면 밀림(놓기는 막지 않음) → 돈이 들어오면 갚음, 다녀온 사이 공사도 같은 몫", () => {
  const w = town(); w.bank.vault = 0; const s = spotFor(w, "cottage"), r = w.placeBuilding("cottage", s[0], s[1], 0); assert.ok(r.ok, "금고 0이어도 놓음");
  const h = r.building, boss = w.units.find(u => u.job === "builder"); build(w, h, boss);
  assert.equal(boss.wageOwed, w.bank.owed); assert.ok(boss.wageOwed >= h.bonus, "웃돈까지 밀린 품삯으로"); assert.ok(w.wageShort(0));
  const owed = boss.wageOwed, c = boss.coins || 0; w.deposit(owed + 5); assert.equal(boss.coins - c, owed); assert.equal(w.bank.owed, 0);
  // 다녀온 사이 공사: 같은 웃돈이 품삯에 얹혀 나감
  w.bank.vault = 1e5; const s2 = spotFor(w, "house"), h2 = w.placeBuilding("house", s2[0], s2[1], 0).building, v = w.bank.vault;
  w.res.wood = 999; w.res.stone = 999; let left = 20; while (!w.isDone(h2) && left--) w.awayBuild(1);
  assert.ok(w.isDone(h2)); assert.equal(h2.bonusPaid, h2.bonus);
  assert.ok(v - w.bank.vault >= h2.bonus, "웃돈 몫이 금고에서 나감");
});

test("예전 저장: 맡아 둔 설계비(feeHeld)는 짓는 중이면 금고로 돌아와 웃돈으로(한 번만), 다 지었으면 짓는 직업 갈매미에게 · 이미 건축가에게 간 설계비는 그대로 · 돈의 합 그대로", () => {
  const w = town(), sA = spotFor(w, "house"), hA = w.placeBuilding("house", sA[0], sA[1], 0).building, sB = spotFor(w, "cottage"), hB = w.placeBuilding("cottage", sB[0], sB[1], 0).building;
  const sC = spotFor(w, "house"), hC = w.placeBuilding("house", sC[0], sC[1], 0).building;
  const j = JSON.parse(JSON.stringify(w.serialize())), jA = j.buildings.find(b => b.id === hA.id), jB = j.buildings.find(b => b.id === hB.id), jC = j.buildings.find(b => b.id === hC.id);
  // 값 없는 건설 전 저장처럼: A 짓는 중 맡아 둠 10, B 다 지었는데 맡아 둠 15, C 건축가에게 이미 감 10 · 금고는 낸 만큼 적었음
  for (const jb of [jA, jB, jC]) { delete jb.bonus; delete jb.bonusPaid; }
  Object.assign(jA, { fee: 10, feeHeld: 1 }); Object.assign(jB, { fee: 15, feeHeld: 1, hits: 1e9 }); Object.assign(jC, { fee: 10, feeTo: w.units[0].unitId });
  j.bank.vault -= 35; j.bank.fees = 35;
  const Mold = o => M(o) + 25;   // 예전 돈의 합: 맡아 둔 설계비(A 10 + B 15)까지
  const pre = World.fromJSON(JSON.parse(JSON.stringify({ ...j, buildings: j.buildings.filter(b => ![hA.id, hB.id, hC.id].includes(b.id)) })), seededRandom(1));
  const o = World.fromJSON(j, seededRandom(1)), oA = o.buildings.get(hA.id), oB = o.buildings.get(hB.id), oC = o.buildings.get(hC.id);
  assert.equal(M(o), Mold(pre), "불러와도 돈의 합 그대로(맡아 둔 25가 사라지지 않음)");
  assert.equal(o.bank.vault, pre.bank.vault + 10, "짓는 중 맡아 둔 10은 금고로"); assert.equal(oA.bonus, 10, "그 10은 웃돈으로(짓는 갈매미에게 한 번만)"); assert.ok(o.isDone(oB));
  assert.equal(oC.bonus || 0, 0, "이미 건축가에게 간 설계비: 웃돈 없음(두 번 주지 않음)");
  const job = o.units.find(u => u.job === "carpenter" || u.job === "builder"); assert.ok(job);
  const vC = o.bank.vault; o.removeBuilding(oC.id); assert.equal(o.bank.vault, vC, "철거 환불 없음");
  const j2 = JSON.parse(JSON.stringify(o.serialize())), back = World.fromJSON(j2, seededRandom(1));
  assert.equal(back.buildings.get(hA.id).bonus, 10, "다시 저장해도 웃돈 그대로"); assert.equal(back.bank.vault, o.bank.vault, "다시 불러와도 또 돌려주지 않음");
});
