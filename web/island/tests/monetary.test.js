// 중앙은행 규칙(monetary.js + World 연결): 물가 식 · 🖨️ 찍어내기(유일한 새 돈) · 자동 발행 0 · 금고로 사는 매입 예산 · 이자(금고에서) · 장보기 금고 몫 · 창구 헛걸음 0 · 자동 와인드업 방지 · 저장 호환 · 옛 저장 4일 적응
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { UNITS } from "../src/data/catalog.js";
import { newsDay, NEWS_DAY_SECS } from "../src/world/news.js";
import * as MON from "../src/world/monetary.js";
import * as E from "../src/world/economy.js";
import { satisfaction } from "../src/world/roads.js";
import { dayFlow, todayOf, IN_NAMES, OUT_NAMES } from "../src/ui/bankView.js";

const nextDay = w => { w.time = newsDay(w.time) * NEWS_DAY_SECS + 1; w.stepBank(); };
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} ≈ ${b}`);
/** 넓은 섬 + 목수·미니(농부)·황금(광부, 상인 B안) + 다 지은 시장(중앙은행 켬, 새 섬 기본) */
// 🫧 긴급 발행 꿈방울 비용(#47)은 tests/dreamshop.test.js에서 따로 봄: 여기 받침은 꿈방울을 넉넉히(dreamPurse 999)
function town() {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.instantBuild = true;
  for (const n of ["목수", "미니", "황금"]) w.addUnitByName(n);
  w.bank.vault = 1e6; const c = w.center;
  let ok = false; for (let r = 3; r < 30 && !ok; r++) for (let k = 0; k < 48 && !ok; k++) { const a = k / 48 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + 6 + Math.sin(a) * r); if (w.check("market", x, z, 0).ok) ok = w.placeBuilding("market", x, z, 0).ok; }
  assert.ok(ok, "시장"); w.instantBuild = false; w.bank.vault = 300; w.dreamPurse = 999;
  return { w, mon: w.bank.mon, m: w.units.find(u => u.name === "황금"), mini: w.units.find(u => u.name === "미니") };
}

test("물가 식: P* = 주머니 돈 ÷ (0.45 × √(Ȳ × 70 × 마릿수)), π = 0.35 ln(P*/P)를 −2%~+3%로(R0: RREF 4 → 0.45, 천장 3 → 2)", () => {
  const ye = MON.yEff(550, 9); near(ye, 588.6, 0.1, "Yeff = √(550 × 630)");
  const ps = MON.targetP(265, ye); near(ps, 1.0005, 0.001, "P* = 265 ÷ (0.45 × 588.6) ≈ 1");
  near(MON.piOf(ps, 1), 0, 0.0005, "전날 P 1이면 π ≈ 0");
  const ye2 = MON.yEff(1277, 20), ps2 = MON.targetP(681, ye2); near(ps2, 1.13, 0.005, "famesim 가볍게 30일째 가운데 값(주머니 681, Ȳ 1,277, 20마리) → P* ≈ 1.13(예전 RREF 4면 0.127)");
  near(MON.targetP(681, ye2) * MON.RREF / 4, 0.127, 0.002, "예전 계수로 셈하면 바닥 아래");
  assert.equal(MON.piOf(0.5, 1), -0.02, "하한 −2%");
  assert.equal(MON.piOf(100, 1), 0.03, "상한 +3%");
  assert.equal(MON.nextP(0.71, -0.02), MON.P_MIN, "바닥"); assert.equal(MON.nextP(1.99, 0.03), MON.P_MAX, "천장 2"); assert.equal(MON.P_MAX, 2);
  assert.equal(MON.P_MIN, 0.7, "바닥은 0.7(디플레가 금고 공짜 이득이 되지 않게)");
  assert.deepEqual(MON.STEPS, [0, 15, 30, 45, 60, 90], "발행 단계(맨 위 90)");
  // 개편 R4(world/rate.js): 예금 목표 0.1 + 8r, 계약금 0.3 + 5r — 기준금리 2%에서 계약금은 예전 40%
  near(MON.saveShare(0), 0.1, 1e-9, "0%"); near(MON.saveShare(0.02), 0.26, 1e-9, "2%"); near(MON.saveShare(0.06), 0.58, 1e-9, "6%");
  near(MON.downShare(0), 0.3, 1e-9, "0%"); near(MON.downShare(0.02), 0.4, 1e-9, "2% = 예전 LOAN_DOWN"); near(MON.downShare(0.06), 0.6, 1e-9, "6%");
});

test("원자재 매입(상인 B안): 은행 창구에서 금고 돈으로(새로 찍지 않음) · 오늘 예산(단계 × 마릿수)과 금고 − 60 × P 안에서만 · 못 산 재료는 갈매미 가방에 남아 다음 날 팖 · 다듬기 없이 바로 창고로", () => {
  const { w, mon, m } = town(), n = w.units.length;
  assert.equal(w.monOn(), true, "새 섬은 중앙은행 켬"); assert.equal(mon.auto, true, "자동으로 시작"); assert.equal(mon.step, 60); assert.equal(mon.rate, 2, "기준금리 2%(개편 R4)"); assert.equal(mon.radv, null, "은행장은 귀띔만(자동 없음)");
  assert.equal(m.job, "miner", "황금은 광부"); assert.ok(w.units.every(u => u.job !== "merchant"), "상인 없음");
  assert.equal(w.monLeft(), 60 * n, "예산 = 60 × 마릿수");
  w.updatePrices(); assert.equal(w.rawPrice("wood"), E.marketPrice("wood", w.bankMat("wood"), w.rawBase("wood"), w.procPrice("wood")), "값 = 원자재 값 × P × 창고 배수");
  w.res.wood = 0; w.updatePrices(); assert.equal(w.rawPrice("wood"), 3, "창고가 비면 2 × 1.3 ≈ 3"); w.res.wood = 50; w.updatePrices(); assert.equal(w.rawPrice("wood"), 1, "많이 쌓이면 2 × 0.5 = 1"); w.res.wood = 0;
  w.prices.wood = 4; w.prices.stone = 4; w.prices.iron = 6;                    // 아래 셈을 쉽게(값 4)
  w.bank.vault = 1000; m.inv.wood = 100; const iss0 = w.bank.issued, c0 = m.coins, wood0 = w.res.wood;
  const r = w.sellRaw(m), can = Math.floor(60 * n / 4);
  assert.equal(r.items.wood, can, "예산만큼만 삼"); assert.equal(r.coins, can * 4); assert.equal(m.inv.wood, 100 - can, "나머지는 가방에");
  assert.equal(m.coins - c0, can * 4, "판 갈매미에게"); assert.equal(w.bank.vault, 1000 - can * 4, "금고에서 냄"); assert.equal(w.res.wood - wood0, can, "다듬지 않고 바로 은행 창고(공사 재료)로");
  assert.equal(w.bank.issued, iss0, "새 돈 0"); assert.equal(w.bank.seig, 0, "발행 수수료 없음"); assert.equal(w.bank.bought, can * 4);
  const t = w.rawTodayInfo(); assert.equal(t.n, can); assert.equal(t.coins, can * 4); assert.deepEqual(t.who.map(x => x.name), ["황금"]); assert.equal(t.at.bank, can, "은행 창구에서");
  assert.equal(w.rawCanSell(m), false, "오늘 예산으로는 더 못 삼 → 창구에 안 감");
  assert.ok(mon.flags.cap === 1, "예산 참 알림(하루 한 번)");
  const again = w.sellRaw(m); assert.equal(again.coins, 0);
  nextDay(w); assert.equal(w.rawCanSell(m), true, "다음 날 예산이 다시 참"); assert.equal(w.rawTodayInfo().n, 0, "오늘 산 재료는 날마다 0부터");
  w.prices.wood = 4;
  // 금고가 모자라면 예산이 남아도 안 삼: 금고 − BUY_KEEP × P까지만
  w.bank.vault = MON.BUY_KEEP + 9; assert.equal(w.buyLeft(), 9); const b2 = w.sellRaw(m);
  assert.equal(b2.coins, 8, "여윳돈 9 → 나무 2개(8)"); assert.equal(w.bank.vault, MON.BUY_KEEP + 1, "금고는 60 넘게 남김");
  assert.equal(w.rawCanSell(m), false, "금고 여윳돈이 모자라면 헛걸음하지 않음");
  w.bank.vault = 1000; assert.equal(w.rawCanSell(m), true, "금고가 차면 다시 팖");
  // 단계 바꾸기: 다음 날부터 · 자동이 꺼짐
  assert.equal(w.setIssue(15), true); assert.equal(mon.auto, false, "칩을 누르면 자동 꺼짐"); assert.equal(w.setIssue(130), false, "없는 단계");
  nextDay(w); assert.equal(mon.cap, 15 * n);
  assert.equal(w.setIssue(0), true); nextDay(w); m.inv.wood = 5; assert.equal(w.rawCanSell(m), false, "멈춤이면 창구에 안 감");
  // 창고에 적은 것부터 삼(나무가 가득한데 예산이 작은 날 나무만 사서 돌이 안 들어오는 일 없게)
  w.setIssue(15); nextDay(w); w.bank.vault = 1e4; w.res.wood = 400; w.res.stone = 0; w.res.iron = 400; Object.assign(m.inv, { wood: 100, stone: 100, iron: 0 }); w.prices.wood = 4; w.prices.stone = 4;
  const b3 = w.sellRaw(m); assert.ok(b3.items.stone > 0, "돌부터"); assert.equal(b3.items.wood, 0, "예산이 돌에서 다 쓰임(나무는 창고에 400)");
});

test("중앙은행이 없는 섬(bank.mon == null, 옛 저장): 원자재는 예전처럼 원자재 값(2·3·6)을 새 돈으로 받고 팖 · 예산 없음", () => {
  // 옮김 메모: 중앙은행 전 저장은 mon이 없음 → 상인 B안에서도 창구 매입은 옛 「은행에 팔기」처럼 새 돈(issue). 상인이 없어도 나무·돌·철은 팔림
  const { w, m } = town(); w.bank.mon = null; assert.equal(w.monOn(), false);
  Object.assign(m.inv, { wood: 7, stone: 2, iron: 1 }); const iss0 = w.bank.issued, v0 = w.bank.vault, c0 = m.coins, r0 = { ...w.res };
  assert.equal(w.rawCanSell(m), true, "예산 없이 언제나 팖");
  const r = w.sellRaw(m), want = 7 * E.BANK_BUY.wood + 2 * E.BANK_BUY.stone + 1 * E.BANK_BUY.iron;
  assert.equal(want, 7 * 2 + 2 * 3 + 6); assert.equal(r.coins, want); assert.equal(m.coins - c0, want);
  assert.equal(w.bank.issued - iss0, want, "새 돈"); assert.equal(w.bank.vault, v0, "금고는 그대로");
  assert.deepEqual([w.res.wood - r0.wood, w.res.stone - r0.stone, w.res.iron - r0.iron], [7, 2, 1], "창고로"); assert.equal(E.total(E.rawOf(m)), 0);
  // 저장·불러오기 뒤에도 같은 길
  const w2 = World.fromJSON(JSON.parse(JSON.stringify(w.serialize())), seededRandom(1)), m2 = w2.units.find(u => u.name === "황금");
  assert.equal(w2.bank.mon, null); m2.inv.wood = 3; const i2 = w2.bank.issued; assert.equal(w2.sellRaw(m2).coins, 6); assert.equal(w2.bank.issued - i2, 6);
});

test("🖨️ 긴급 발행(개편 R4): 유일한 새 돈 · 50·100 · 금고가 모자랄 때만 · 마을 3일에 한 번 · 다음 날 목표 물가 +3% · 금고로 · 저장됨", () => {
  assert.deepEqual(MON.PRINT_STEPS, [50, 100]); assert.equal(MON.PRINT_DAY_MAX, 100);
  const { w, mon } = town(); nextDay(w); const ev = []; w.on("monPrint", e => ev.push(e));
  w.bank.vault = 1000; assert.equal(w.emergInfo().short, false); assert.equal(w.printLeft(), 0, "금고가 넉넉하면 꺼짐"); assert.equal(w.print(100), 0);
  w.bank.vault = 20; const v0 = w.bank.vault, iss0 = w.bank.issued;
  assert.equal(w.emergInfo().ready, true); assert.equal(w.printLeft(), 100);
  assert.equal(w.print(200), 0, "없는 단계"); assert.equal(w.print(100), 100); assert.equal(w.print(50), 0, "쿨: 3일에 한 번");
  assert.equal(w.bank.vault, v0 + 100, "금고로"); assert.equal(w.bank.issued - iss0, 100, "새 돈"); assert.equal(w.bank.printed, 100); assert.equal(w.printLeft(), 0);
  assert.equal(mon.push, 0.03, "다음 날 목표 물가 +3%"); assert.equal(w.emergInfo().wait, 3);
  assert.equal(ev.length, 1); assert.ok(w.newsLog.some(e => /긴급 발행으로 새 동전 🪙100/.test(e.text)), "소식지");
  assert.equal(todayOf(w).printed, 100, "장부 칸");
  const back = World.fromJSON(JSON.parse(JSON.stringify(w.serialize())));
  assert.equal(back.bank.mon.emDay, mon.emDay, "저장해도 쿨이 이어짐"); assert.equal(back.bank.printed, 100); back.bank.vault = 0; assert.equal(back.printLeft(), 0);
  nextDay(w); assert.equal(mon.push, 0, "다음 날 목표 물가에 한 번 들어감"); nextDay(w); w.bank.vault = 0; assert.equal(w.print(50), 0, "이틀 뒤엔 아직");
  nextDay(w); assert.equal(w.emergInfo().wait, 0); w.bank.vault = 0;
  // 밀린 품삯이 있으면 찍자마자 갚음
  const u = w.units[0]; u.wageOwed = 7; w.bank.owed = 7; const c0 = u.coins; assert.equal(w.print(100), 100);
  assert.equal(u.wageOwed, 0); assert.equal(u.coins - c0, 7); assert.equal(w.bank.vault, 93);
  assert.equal(World.create(7, seededRandom(3)).print(100), 0, "경제 없는 섬은 못 찍음");
});

test("자동 발행 0: 찍지 않으면 8마리 마을을 사흘 돌려도 새 돈 0 · 축하금·창업 자금·저장고·소지품·이자·나눠주기는 모두 금고에서", () => {
  const w = World.create(7, seededRandom(5), { wild: true, firstGull: true }); for (const d of UNITS) w.addUnitByName(d.name);
  w.instantBuild = true; const c = w.center; w.bank.vault = 1e6;
  for (const def of ["market", "storehouse"]) for (let r = 3, ok = false; r < 30 && !ok; r++) for (let k = 0; k < 48 && !ok; k++) { const a = k / 48 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + 6 + Math.sin(a) * r); if (w.check(def, x, z, 0).ok) ok = w.placeBuilding(def, x, z, 0).ok; }
  w.instantBuild = false; w.bank.vault = 2000; w.setRate(5);
  //  이자 길을 걸음과 무관하게 지나게: 한 마리에 예금 40을 금고에서 옮겨 둠(새 돈 아님) → 첫 날 바뀔 때 이자 floor(40 × 0.05) = 2.
  //  예전엔 사흘 동안 한 마리 예금이 이자 문턱(20 → 1)에 겨우 닿느냐에 달려(최대 13~23) 은행 창구에 닿는 때에 따라 0이 나옴 — 기준 코드도 씨앗(seededRandom) 1~8 중 2·4에서 0
  { const u = w.units[0]; w.bank.vault -= 40; u.saved = (u.saved || 0) + 40; }
  const money = () => w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0) + (u.wageOwed || 0), 0) + w.bank.vault
    + [...w.buildings.values()].reduce((a, b) => a + (b.order?.left || 0), 0);
  const m0 = money(), iss0 = w.bank.issued;
  w.giftAll(); w.stepRank(); const mini = w.units.find(u => u.name === "미니"); mini.stash = { bottle: 2 }; w.sellStash(mini);
  for (let t = 0; t < 3 * NEWS_DAY_SECS; t += 0.1) w.update(0.1);
  assert.equal(w.bank.issued, iss0, "새 돈 0"); assert.equal(w.bank.seig, 0); assert.equal(w.bank.retired, 0, "없어지는 돈도 0(장보기 몫은 금고로)");
  assert.ok(w.bank.bought > 0 && w.bank.granted > 0 && w.bank.interest > 0, `매입 ${w.bank.bought} · 축하금 등 ${w.bank.granted} · 이자 ${w.bank.interest}`);
  near(money(), m0, 0, "돈의 합(주머니 + 예금 + 밀린 품삯 + 금고 + 주문 공사 맡긴 돈)이 그대로");
});

test("값 없는 건설(중앙은행): 웃돈 품삯은 실제로 짓는 갈매미에게(집 = 건축가, 시설 = 목수) → 마을로 돎(없어지지 않음) · 공사 바퀴마다 나눠 감 · 철거 환불 없음", () => {
  const { w } = town(), boss = w.units.find(u => u.job === "builder"), carp = w.units.find(u => u.job === "carpenter");
  const spot = d => { const c = w.center; for (let r = 4; r < 60; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z - 6 + Math.sin(a) * r); if (w.check(d, x, z, 0).ok) return [x, z]; } return null; };
  const total = () => w.units.reduce((a, u) => a + (u.coins || 0), 0) + w.bank.vault;
  w.bank.vault = 1000; const t0 = total(), b0 = boss.coins || 0, v0 = w.bank.vault, s = spot("house"), h = w.placeBuilding("house", s[0], s[1], 0).building;
  assert.ok(h.bonus > 0); assert.equal(w.bank.vault, v0, "놓을 때 금고 그대로"); assert.equal(boss.coins || 0, b0);
  for (let i = 0; i < 3; i++) w.hammer(h, boss); w.payWage(boss, h, true);
  assert.equal(boss.coins - b0, w.wage() + h.bonusPaid, "한 바퀴 = 기본 품삯 + 웃돈 몫"); assert.ok(h.bonusPaid > 0 && h.bonusPaid < h.bonus, "웃돈은 나눠서"); assert.equal(total(), t0, "돈의 합 그대로");
  assert.equal(w.bank.issued, 0); assert.equal(todayOf(w).fees, 0, "장부에 설계비 없음, 웃돈은 품삯 칸");
  w.rank = 3; const c0 = carp.coins || 0, s2 = spot("cafe"), cf = w.placeBuilding("cafe", s2[0], s2[1], 0).building; assert.ok(cf.bonus > 0);
  while (!w.isDone(cf)) { for (let i = 0; i < 3; i++) w.hammer(cf, carp); w.payWage(carp, cf, true); }
  assert.equal(cf.bonusPaid, cf.bonus, "다 지으면 웃돈 전부"); assert.ok(carp.coins - c0 >= cf.bonus, "시설은 목수에게"); assert.equal(total(), t0);
  const v1 = w.bank.vault, bc = boss.coins; w.removeBuilding(h.id); assert.equal(w.bank.vault, v1, "철거 환불 없음"); assert.equal(boss.coins, bc, "받은 품삯은 그 갈매미 몫");
  assert.equal(w.bank.issued, 0, "새 돈 0");
});
test("저절로 나가는 돈(축하금·창업 자금·저장고·소지품·가공품·이자)은 금고에 60 × P를 남기고 그 위로만 · 🎁 나눠주기(플레이어 버튼)는 예외", () => {
  const { w, mon, mini } = town(); mon.P = 1.5; const keep = MON.BUY_KEEP * 1.5;
  assert.equal(w.vaultKeep(), keep);
  w.bank.vault = keep + 4; const c0 = mini.coins || 0; assert.equal(w.issue(mini, 10), 4, "축하금 10 중 4만"); assert.equal(mini.coins - c0, 4); assert.equal(w.bank.vault, keep);
  assert.equal(w.issue(mini, 10), 0, "남길 돈에 닿으면 0");
  mini.stash = { bottle: 2 }; assert.equal(w.stashCanSell(mini), false, "못 사는 날은 팔러 가지 않음(헛걸음 되풀이 방지)");
  assert.equal(w.sellStash(mini).n, 0, "소지품도 안 삼(가방에 남음)"); assert.deepEqual(mini.stash, { bottle: 2 });
  w.bank.vault = keep + 100; assert.equal(w.stashCanSell(mini), true, "금고가 차면 다시 팖"); w.bank.vault = keep;
  w.bank.vault = keep + E.GRANARY_BUY - 1; assert.equal(w.granaryCanBuy(), false, "저장고 음식 1개도 못 사면 팔러 가지 않음(문 앞 헛걸음 되풀이 방지)");
  w.bank.vault = keep + E.GRANARY_BUY; assert.equal(w.granaryCanBuy(), true); w.bank.vault = keep;
  w.bank.vault = 0; const per = MON.scaleP(MON.GIFT_PER, 1.5); w.bank.vault = per * w.units.length;
  assert.equal(w.giftAll(), per * w.units.length, "나눠주기는 남길 돈 없이 금고를 다 써도 됨"); assert.equal(w.bank.vault, 0);
});

test("예금 이자: 금고에서 냄(새로 찍지 않음) · 한 마리 ICAP × P까지만 · 금고 여윳돈(금고 − 60 × P)이 모자라면 같은 비율로 줄임 · 금리 0~5", () => {
  assert.equal(MON.ICAP, 60, "이자 상한 60(금리 높게 고정 시 긴 오름 줄임)");
  assert.equal(MON.interestOf(1000, 0.05, 1), 3, "상한 60 × 5%"); assert.equal(MON.interestOf(1000, 0.05, 2), 6, "상한도 × P");
  assert.equal(MON.interestOf(50, 0.05, 1), 2); assert.equal(MON.interestOf(1000, 0, 1), 0);
  assert.equal(MON.payableOf(10, 65, 1), 5); assert.equal(MON.payableOf(10, 30, 1), 0); assert.equal(MON.payableOf(10, 500, 2), 10);
  const { w, mon, mini } = town();
  assert.equal(w.setRate(7), false); assert.equal(w.setRate(-1), false); assert.equal(w.setRate(5), true); assert.equal(mon.rate, 5); assert.equal(mon.rateOn, 2, "다음 마을 날부터"); assert.equal("rauto" in mon, false, "은행장 자동 없음");
  mini.saved = 500; mini.coins = 0; w.bank.vault = 500; const iss0 = w.bank.issued;
  for (const u of w.units) if (u !== mini) { u.coins = 0; u.saved = 0; u.loan = null; }
  nextDay(w);
  assert.equal(w.bank.interest, 3, "이자 = min(500, 60) × 5%"); assert.equal(w.bank.vault, 500 - 3 + todayOf(w).evening + todayOf(w).tax, "금고에서 3(장보기 몫·세금은 들어옴)");
  assert.equal(w.bank.issued, iss0, "새 돈 0"); assert.equal(mini.intDay, newsDay(w.time), "🐷 오늘 이자 받음");
  assert.ok(satisfaction(w, mini).parts.some(p => p[0].includes("저금") && p[1] === MON.SAT_INTEREST));
  // 금고가 모자라면 이자를 줄임: 여윳돈 0 → 이자 0
  const int0 = w.bank.interest; w.bank.vault = MON.BUY_KEEP; for (const u of w.units) u.coins = 0; mini.saved = 500; nextDay(w);   // 주머니 0 → 세금도 0
  assert.equal(w.bank.interest, int0, "금고 여윳돈 0이면 이자 0"); assert.ok(w.bank.vault >= MON.BUY_KEEP);
});

test("저녁 장보기: 여윳돈의 25%는 모두 은행 가게(창고 재료 30개 넘게 있으면 그것부터) → 금고(상인 B안: 예전 상인 몫 60%도 금고로) · 돈 검산(없어지는 돈 0)", () => {
  const { w, mon, m, mini } = town();
  for (const u of w.units) { u.coins = 0; u.saved = 0; u.loan = null; }
  mini.coins = 220; m.coins = 0; w.res.wood = 40; w.res.stone = 0; w.setRate(0);   // 기준금리 0%: 씀씀이 V = 1.15(개편 R4)
  const v0 = w.bank.vault, iss0 = w.bank.issued;
  nextDay(w);
  // 세금 = (220 − 20) × 5% = 10 → 상한 8 → 212 · 예금(금리 0, 10%) 목표 floor((212 − 20) × 0.1) = 19 → 절반 round(9.5) = 10
  // 🏦 예금은 은행 창구에서 옮김(world/counter.js): 오늘 몫 saveDue = 10, 장보기는 그 몫을 뺀 202로 셈
  assert.equal(mini.saveDue, 10); assert.equal(mini.saved, 0);
  assert.deepEqual(MON.shopOf(202, 1, false, true), { x: 45, toM: 27, rest: 18 }, "2%(V = 1)면 예전 그대로: (202 − 20) × 0.25 = 45");
  const s = MON.shopOf(220 - 8 - 10, 1, false, false, 1.15);  // 0%: 45 × 1.15 → floor(182 × 0.25 × 1.15) = 52 → 상인 몫 없이 모두 은행 가게
  assert.deepEqual(s, { x: 52, toM: 0, rest: 52 });
  assert.equal(m.coins, 0, "상인 몫 없음"); assert.equal(mini.coins, 212 - 52);
  assert.equal(w.bankSave(mini), 10); assert.equal(mini.saved, 10); assert.equal(mini.coins, 202 - 52, "창구에서 맡기면 예전과 같은 주머니");
  assert.equal(w.bank.vault - v0, 8 + 52, "세금 8 + 은행 가게 52가 금고로");
  assert.equal(todayOf(w).evening, 52, "장부 칸 evening");
  assert.equal(w.res.wood, 30, "창고 나무 40 → 30개 넘는 10개(10 × 4 = 40)를 쓰고 나머지 12는 돈으로");
  assert.equal(w.bank.retired, 0, "없어지는 돈 0"); assert.equal(w.bank.issued, iss0);
  assert.equal(mini.shopDay, newsDay(w.time)); assert.ok(satisfaction(w, mini).parts.some(p => p[0].includes("장 봤다") && p[1] === MON.SAT_SHOP));
  // 검산: 마을 돈(주머니 + 예금) + 금고 = 그대로(이자·세금·상환·장보기는 둘 사이를 옮길 뿐)
  const before = w.units.reduce((a, u) => a + u.coins + (u.saved || 0), 0) + w.bank.vault;
  w.setRate(3); nextDay(w);
  assert.equal(w.units.reduce((a, u) => a + u.coins + (u.saved || 0), 0) + w.bank.vault, before);
  assert.ok(mon.days >= 2);
});

test("물가가 곱해지는 곳: 가공품 값·원자재 기본값·품삯·설계비·집값·음식 / 안 곱하는 곳: 세금 상한·한도", () => {
  const { w, mon, m } = town();
  mon.P = 1.5;
  assert.equal(w.procPrice("wood"), 6); assert.equal(w.procPrice("iron"), 15); assert.equal(w.rawBase("stone"), 5); assert.equal(w.wage(), 3);
  assert.equal(w.priceMult(), 1.5, "설계비·집값 배수 = 마을 성장 × 물가"); assert.equal(w.priceInfo().mult, 1, "화면의 마을 성장은 따로");
  assert.equal(w.bonusFor("house"), 15); assert.equal(w.housePrice("house"), 45);
  w.updatePrices(); assert.ok(w.prices.food >= 3, "음식 값 × P"); assert.ok(w.prices.wood <= w.procPrice("wood") - 1, "시세는 가공품 값보다 1 아래까지");
  assert.equal(mon.cap === 0 || mon.cap === 60 * w.units.length, true);
  nextDay(w); assert.equal(mon.cap, mon.step * w.units.length, "한도는 조개 개수(물가 안 곱함)");
  void m;
});

test("집 거래: 예금도 집값에 쓰고(살 때 다 꺼냄), 계약금 비율은 오늘 기준금리를 따라감(2% → 40%, 6% → 60%: 공사 수요 길)", () => {
  const { w, mini } = town(); const s = (() => { const c = w.center; for (let r = 3; r < 30; r++) for (let k = 0; k < 48; k++) { const a = k / 48 * 6.28, x = Math.floor(c.x - 6 + Math.cos(a) * r), z = Math.floor(c.z - 6 + Math.sin(a) * r); if (w.check("house", x, z, 0).ok) return [x, z]; } })();
  const b = w.placeBuilding("house", s[0], s[1], 0, null, 1e9).building;
  mini.coins = 10; mini.saved = 5;
  w.bank.mon.rateOn = 6; let d = w.houseDeal(mini, b); assert.equal(d.down, 18, "6%: 30 × 60%"); assert.equal(d.ok, false, "15 < 18 → 금리가 높으면 미룸");
  w.setRate(6); assert.equal(w.houseDeal(mini, b).down, 18, "고른 금리는 다음 날부터: 오늘 금리(rateOn)로 셈");
  w.bank.mon.rateOn = 2; d = w.houseDeal(mini, b);
  assert.equal(d.down, 12, "2%: 30 × 40% → 12"); assert.equal(d.ok, true, "주머니 10 + 예금 5 ≥ 12");
  assert.equal(w.buyHouse(mini, b), true); assert.equal(mini.saved, 0, "예금을 꺼내 씀"); assert.equal(mini.coins, 3); assert.equal(mini.loan.left, 18);
  nextDay(w); assert.ok(mini.loan.left >= 16, "대출 이자(금리 + 1%p)가 붙음");
  void d;
});

test("자동 모드: 물가가 오르면 한 칸 내리고, 내리면 올림 — 단 어제 매입이 한도의 80% 이상일 때만 올림(와인드업 방지)", () => {
  const i60 = MON.STEPS.indexOf(60);
  assert.equal(MON.autoStep(i60, 0.02, 1.0), i60 - 1, "오르면 내림"); assert.equal(MON.autoStep(i60, 0, 1.1), i60 - 1, "P > 1.05면 내림");
  assert.equal(MON.autoStep(i60, -0.02, 0.95, 0.9), i60 + 1, "많이 쓰였는데 값이 내리면 올림");
  assert.equal(MON.autoStep(i60, -0.02, 0.95, 0), i60, "한도를 다 못 썼으면(물건이 모자람) 그대로");
  assert.equal(MON.autoStep(i60, -0.02, 0.95, 0.79), i60, "79%도 그대로");
  assert.equal(MON.autoStep(i60, 0, 1, 0.8), i60, "상인 B안: 일감 없음 벌점이 없어져 값이 그대로면 단계도 그대로");
  assert.equal(MON.autoStep.length, 3, "인자 넷(i, pi, P, usedShare = 1): 일감 없음 인자 없음");
  assert.equal(MON.autoStep(MON.STEPS.length - 1, -0.02, 0.9, 0, 1), MON.STEPS.length - 1, "맨 위(90)에서 멈춤");
  assert.equal(MON.autoStep(1, 0.03, 2), 1, "맨 아래는 '아주 적게'(멈춤까지는 안 감)");
  // 월드: 한도를 하나도 안 쓴 날에 값이 내려도 단계를 올리지 않음
  const { w, mon } = town(); mon.adapt = 0; mon.P = 0.9; mon.step = 60; mon.cap = 540; mon.used = 0;
  for (const u of w.units) { u.coins = 0; u.saved = 0; } nextDay(w);
  assert.ok(mon.pi < 0, "값이 내림"); assert.equal(mon.step, 60, "쓰지 않은 한도를 올려 두지 않음");
  mon.used = mon.cap; nextDay(w); assert.equal(mon.step, 90, "다 쓴 날엔 올림");
});

test("창구 헛걸음 0(상인 B안): 예산이 차면 재료를 팔러 은행에 가지 않음(조이기 15로 2일, 0원 방문 0번) · 조건을 빼면 헛걸음이 생김", () => {
  const run = (guard) => {
    const w = World.create(7, seededRandom(5), { wild: true, firstGull: true }); for (const d of UNITS) w.addUnitByName(d.name);
    w.setIssue(15); if (!guard) w.rawCanSell = u => E.total(E.rawOf(u)) > 0;
    let zero = 0, visits = 0; const sp = w.sellRaw.bind(w); w.sellRaw = m => { const r = sp(m); visits++; if (!r.coins) zero++; return r; };
    w.instantBuild = true; const c = w.center; w.bank.vault = 1e6;
    for (let r = 3, ok = false; r < 30 && !ok; r++) for (let k = 0; k < 48 && !ok; k++) { const a = k / 48 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + 6 + Math.sin(a) * r); if (w.check("market", x, z, 0).ok) ok = w.placeBuilding("market", x, z, 0).ok; }
    w.instantBuild = false; w.bank.vault = 300;
    for (let t = 0; t < 2 * NEWS_DAY_SECS; t += 0.1) w.update(0.1);
    return { zero, visits, bought: w.bank.bought };
  };
  // 상인 B안: 파는 갈매미가 여럿이라 줄 서는 사이 앞 갈매미가 남은 예산을 다 쓰면 0원 방문이 조금 생김(씨앗 5: 12번 중 2번, 조건 없으면 488번 중 471번)
  const g = run(true); assert.ok(g.zero <= Math.ceil(g.visits / 4), `0원 방문 ${g.zero}/${g.visits}`); assert.ok(g.visits > 0 && g.bought > 0, "은행에는 가서 팖");
  const ng = run(false); assert.ok(ng.zero > 10 * Math.max(1, g.zero), `조건 없으면 헛걸음 ${ng.zero}번`);
});

test("저장/불러오기: 물가·단계·금리·자동·최근 생산·적응·예금·장부 칸이 그대로", () => {
  const { w, mon, mini } = town();
  w.setIssue(45); w.setRate(3); mon.P = 1.234; mon.Yd = [100, 200, 300]; mon.adapt = 0; mon.days = 9; mini.saved = 77; w.led("seig", 4); w.led("buy", 6); w.bank.vault = 0; w.print(50);
  const back = World.fromJSON(JSON.parse(JSON.stringify(w.serialize()))), bm = back.bank.mon;
  assert.equal(bm.P, 1.234); assert.equal(bm.step, 45); assert.equal(bm.rate, 3); assert.equal(bm.rateOn, 2); assert.equal("rauto" in bm, false); assert.equal(bm.emDay, mon.emDay); assert.ok(bm.emDay > 0); assert.equal(bm.push, 0.03); assert.equal(bm.auto, false); assert.deepEqual(bm.Yd, [100, 200, 300]);
  assert.equal(bm.adapt, 0); assert.equal(bm.days, 9); assert.equal(back.units.find(u => u.name === "미니").saved, 77);
  assert.equal(back.bank.ledger.at(-1).seig, 4, "옛 칸도 읽음"); assert.equal(back.bank.ledger.at(-1).buy, 6); assert.equal(back.bank.ledger.at(-1).printed, 50); assert.equal(back.bank.printed, 50);
  const bad = MON.monFromSave({ P: "x", step: 7, rate: 99, Yd: "no", adapt: 40 });
  assert.equal(bad.P, 1); assert.equal(bad.step, 60); assert.equal(bad.rate, 6, "0~6 안으로");
  assert.equal(MON.monFromSave({ rate: 2.26 }).rate, 2.5, "0.5%p 눈금"); assert.equal(MON.monFromSave({}).rate, 2, "금리 없음 → 2%");
  assert.equal(MON.monFromSave({ rate: 1, rauto: true }).rate, 1, "옛 저장: 은행장 자동이던 섬도 금리는 그대로(이제 귀띔만)"); assert.equal(MON.monFromSave({ rate: 4 }).rate, 4, "손으로 바꾼 섬은 그 값을 지킴"); assert.deepEqual(bad.Yd, []); assert.equal(bad.adapt, MON.ADAPT_DAYS);
  const off = JSON.parse(JSON.stringify(w.serialize())); off.bank.mon = null; assert.equal(World.fromJSON(off).monOn(), false, "null = 중앙은행을 끈 지금 규칙");
});

test("옛 저장(중앙은행 없음): 돈은 그대로(안 깎음) + 4일 적응(물가 안 움직임) + 자동 켬 + 소식 한 번", () => {
  const { w } = town(); for (const u of w.units) u.coins = 400;
  const j = JSON.parse(JSON.stringify(w.serialize())); delete j.bank.mon; for (const u of j.units) delete u.saved;
  const o = World.fromJSON(j), m = o.bank.mon;
  assert.deepEqual(o.units.map(u => u.coins), w.units.map(u => u.coins), "돈은 옮기지 않음"); assert.ok(o.units.every(u => !u.saved));
  assert.equal(m.adapt, 4); assert.equal(m.auto, true); assert.equal(m.P, 1); assert.equal(m.step, 60); assert.equal(m.rate, 2); assert.equal(m.radv, null);
  // 넘치는 마을 돈은 깎지 않고 새 규칙(세금·저녁 장보기 은행 가게 몫)으로 금고에 천천히 돌아옴: 돈의 합은 그대로, 새 돈 0
  const sum = x => x.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0) + x.bank.vault, s0 = sum(o), v0 = o.bank.vault, a0 = o.moneySupply(), iss0 = o.bank.issued;
  const pis = []; for (let d = 0; d < 6; d++) { nextDay(o); pis.push(m.pi); }
  assert.equal(sum(o), s0, "돈의 합(주머니 + 예금 + 금고) 그대로"); assert.equal(o.bank.issued, iss0, "새 돈 0");
  assert.ok(o.bank.vault > v0 + 8 * o.units.length && o.moneySupply() < a0, `금고 ${v0} → ${o.bank.vault} · 주머니 ${a0} → ${o.moneySupply()}`);
  assert.deepEqual(pis.slice(0, 4), [0, 0, 0, 0], "4일은 π = 0"); assert.ok(pis[4] !== 0, "5일째부터 움직임");
  assert.equal(o.newsLog.filter(e => /중앙은행 창구가 열렸어요/.test(e.text)).length, 1);
  assert.equal(World.create(7, seededRandom(3)).monOn(), false, "경제 없는 예전 섬은 규칙 꺼짐");
});

test("🎁 축하 나눠주기는 하루 한 번 round(10 × P), 금고에서(모자라면 안 함) · 값이 2% 넘게 오르면 만족 −5", () => {
  const { w, mon } = town(); mon.P = 1.26; const n = w.units.length, iss0 = w.bank.issued; w.bank.vault = 13 * n - 1;
  assert.equal(w.giftAll(), 0, "금고가 모자라면 안 함"); w.bank.vault = 500;
  assert.equal(w.giftAll(), 13 * n); assert.equal(w.giftAll(), 0, "같은 날 두 번 안 됨"); assert.equal(w.bank.issued, iss0, "새 돈 0"); assert.equal(w.bank.vault, 500 - 13 * n);
  nextDay(w); assert.ok(w.giftAll() > 0, "다음 날 다시");
  mon.pi = 0.025; assert.ok(satisfaction(w, w.units[0]).parts.some(p => p[0].includes("값이 자꾸") && p[1] === MON.SAT_PRICEUP));
  mon.pi = 0.01; assert.ok(!satisfaction(w, w.units[0]).parts.some(p => p[0].includes("값이 자꾸")));
});

test("은행 앱 장부: 찍은 돈은 '들어온 돈', 재료 매입·이자·축하금은 '나간 돈' 줄로(오늘 +/− = 금고 변화가 맞게)", () => {
  const { w, m } = town(); w.time = newsDay(w.time) * NEWS_DAY_SECS + 1; w.stepBank(); w.bank.ledger = []; w.bank.vault = 500;
  w.vaultBand = () => ({ need: 999, lo: 3000, hi: 5000, word: "short" });   // 시험 받침: 금고가 띠 아래(모자람)라 긴급 발행이 켜짐(개편 R4)
  const v0 = w.bank.vault; m.inv.stone = 20; const r = w.sellRaw(m); assert.equal(w.print(100), 100); w.giftAll();
  const f = dayFlow(todayOf(w));
  assert.ok(r.coins > 0); assert.ok(f.outRows.some(([k, v]) => k === OUT_NAMES.buy && v === r.coins), JSON.stringify(f.outRows));
  assert.ok(f.inRows.some(([k, v]) => k === IN_NAMES.printed && v === 100)); assert.ok(f.outRows.some(([k, v]) => k === OUT_NAMES.grant && v > 0));
  assert.equal(f.inSum - f.outSum, w.bank.vault - v0);
  nextDay(w); const g = dayFlow(w.bank.ledger.find(e => e.day === newsDay(w.time)));
  assert.ok(g.inRows.some(([k]) => k === IN_NAMES.evening), "저녁 장보기 줄");
});
