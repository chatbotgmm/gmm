// 집 대출 갚기(R0): 빚진 갈매미 대부분이 주머니 0~10닢이라 한 닢도 못 갚는데 이자는 마을 하루마다(다녀온 사이 포함, 열심히 플레이어면 실제 하루에 9번쯤)
// 붙어 빚이 끝없이 불던 것을 고침. 규칙(bank.js loanDay · loanPay · repayOf · spareOf, World.repayKeep):
//  · 이자(금리 + 1%p)는 그날 몫을 다 갚은 날에만 남은 빚에 붙음(못 갚은 날은 「갚을 날 미룸」) · 빚은 처음 빌린 돈의 1.5배까지 · 하루 몫은 남은 빚 ÷ 5(올림)보다 작지 않게
//  · 주머니가 모자라면 예금에서 갚음 · 빚이 있으면 가구·코코아를 살 때 그날 몫 + REPAY_KEEP을 남김
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { newsDay, NEWS_DAY_SECS } from "../src/world/news.js";
import * as BK from "../src/world/bank.js";

const nextDay = w => { w.time = newsDay(w.time) * NEWS_DAY_SECS + 1; w.stepBank(); };
/** 중앙은행이 켜진 작은 섬(금리 1%) + 미니 */
function town() {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const n of ["목수", "미니"]) w.addUnitByName(n);
  w.bank.vault = 300; for (const u of w.units) { u.coins = 0; u.saved = 0; }
  return { w, mini: w.units.find(u => u.name === "미니") };
}

test("loanDay · loanPay: 밀린 몫이 없을 때만 이자 · 밀렸으면 그대로 · 1.5배 한도 · 몫 다시 셈 · 다 갚으면 null", () => {
  const L = { left: 30, per: 6, orig: 30, due: 0 };
  assert.deepEqual(BK.loanDay(L, 1), { left: 31, per: 7, orig: 30, due: 7 }, "밀린 몫 없음 → ceil(30 × 1.02) = 31, 몫 ceil(31 ÷ 5) = 7");
  assert.deepEqual(BK.loanDay({ ...L, due: 3 }, 5), { left: 30, per: 6, orig: 30, due: 9 }, "3이 밀림 → 이자 없음(갚을 날 미룸), 밀린 몫 3 + 6");
  assert.deepEqual(BK.loanDay(L, null), { left: 30, per: 6, orig: 30, due: 6 }, "중앙은행이 꺼진 섬: 이자 없음");
  assert.deepEqual(BK.loanDay({ left: 44, per: 9, orig: 30, due: 0 }, 5), { left: 45, per: 9, orig: 30, due: 9 }, "44 × 1.06 = 46.6 → 한도 ceil(30 × 1.5) = 45");
  assert.deepEqual(BK.loanDay({ left: 200, per: 6, orig: 30, due: 0 }, 5), { left: 200, per: 40, orig: 30, due: 40 }, "한도를 이미 넘은 옛 빚은 더 안 붙고, 몫은 ceil(200 ÷ 5) = 40");
  assert.deepEqual(BK.loanDay({ left: 4, per: 6, orig: 30, due: 0 }, null), { left: 4, per: 6, orig: 30, due: 4 }, "밀린 몫은 남은 빚까지");
  assert.deepEqual(BK.loanDay({ left: 30, per: 6 }, 1), { left: 31, per: 7, orig: 30, due: 7 }, "orig·due가 없으면 지금 빚을 처음 빚으로, 밀린 몫 0");
  assert.equal(BK.loanDay(null, 1), null);
  assert.deepEqual(BK.loanPay({ left: 31, per: 7, orig: 30, due: 7 }, 5), { left: 26, per: 7, orig: 30, due: 2 });
  assert.equal(BK.loanPay({ left: 4, per: 6, orig: 30, due: 4 }, 4), null, "다 갚음");
});

test("repayOf · spareOf: 주머니는 10을 남기고 모자라면 예금에서 · 빚이 있으면 쓸 돈 = 주머니 − (몫 + 10)", () => {
  const L = { left: 30, per: 6, orig: 30 };
  assert.equal(BK.repayOf(L, 14), 4, "예전 그대로(밀린 몫이 없으면 하루 몫): 14 − 10");
  assert.equal(BK.repayOf({ ...L, due: 9 }, 40), 9, "밀린 몫 9");
  assert.equal(BK.repayOf(L, 14, 5), 6, "4 + 예금 → 몫 6");
  assert.equal(BK.repayOf(L, 3, 2), 2, "주머니 3은 못 씀(10 아래), 예금 2");
  assert.equal(BK.repayOf(null, 100, 100), 0);
  assert.equal(BK.spareOf({ coins: 40, loan: L }), 24, "40 − (6 + 10)");
  assert.equal(BK.spareOf({ coins: 12, loan: L }), 0);
  assert.equal(BK.spareOf({ coins: 12, loan: null }), 12, "빚이 없으면 주머니 그대로");
  assert.equal(BK.spareOf({ coins: 40, loan: { ...L, due: 12 } }), 18, "40 − (밀린 12 + 10)");
  assert.deepEqual(BK.loanFromSave({ left: 18, per: 4 }), { left: 18, per: 4, orig: 18, due: 0 }, "옛 저장: 지금 빚을 처음 빚으로, 밀린 몫 0");
  assert.deepEqual(BK.loanFromSave({ left: 18, per: 4, orig: 20, due: 30 }), { left: 18, per: 4, orig: 20, due: 18 }, "밀린 몫은 남은 빚까지");
});

test("World: 밀린 채로는 빚이 그대로, 밀린 몫이 없는 날만 이자 · 예금으로 갚음 · 낮에 돈이 생기면 바로 갚음 · 다녀온 사이도 같은 규칙", () => {
  const { w, mini } = town(); assert.ok(w.monOn()); assert.equal(w.bank.mon.rate, 2); w.bank.mon.rauto = false;   // 기준금리 2%(개편 R4 기본), 은행장 자동은 꺼서 고정
  mini.loan = { left: 30, per: 6, orig: 30, due: 0 };
  mini.coins = 5; nextDay(w); assert.deepEqual(mini.loan, { left: 31, per: 7, orig: 30, due: 7 }, "첫날: 밀린 게 없어 이자, 오늘 몫 7은 못 갚음");
  for (let d = 0; d < 10; d++) { mini.coins = 5; nextDay(w); }
  assert.equal(mini.loan.left, 31, "열흘 내내 못 갚아도 그대로(예전 규칙이면 30 × 1.02^11 ≈ 38)"); assert.equal(mini.loan.due, 31, "밀린 몫은 남은 빚까지");
  // 낮 동안: 돈이 생기면 5초 안에 REPAY_KEEP 위를 갚음(날이 바뀌기 전에 다 써 버리지 않게)
  const r0 = w.bank.repaid; mini.coins = 25; w.payDueLoans();
  assert.equal(mini.coins, 10); assert.equal(mini.loan.left, 16); assert.equal(mini.loan.due, 16); assert.equal(w.bank.repaid - r0, 15);
  mini.coins = 9; w.payDueLoans(); assert.equal(mini.loan.left, 16, "10 이하면 안 갚음");
  // 예금: 날이 바뀔 때 주머니가 모자라면 예금에서
  mini.coins = 10; mini.saved = 40; nextDay(w);
  assert.equal(mini.loan, null, "밀린 16 + 오늘 몫(밀렸으니 이자 없음) → 예금 16으로 다 갚음"); assert.equal(mini.coins + mini.saved, 34, "주머니 10 + 예금 24(저녁 예금 옮기기가 나눔)");
  // 다녀온 사이(applyAway → awayDues): 마을 3일치를 걷지만 주머니가 비었으면 빚이 이자 없이 그대로
  mini.loan = { left: 20, per: 4, orig: 20, due: 4 }; mini.coins = 0; mini.saved = 0;
  w.awayDues(10, 10 * 3600e3, new Date(2026, 11, 5, 12)); assert.equal(mini.loan.left, 20, "밀린 채 다녀옴: 이자 없음");
  mini.coins = 100; w.awayDues(10, 10 * 3600e3, new Date(2026, 11, 5, 12));
  assert.equal(mini.loan, null, "밀린 몫 16(빈 주머니로 다녀온 3일) + 오늘 몫 4 = 20 → 첫날에 다 갚음");
});

test("옷값은 빚보다 먼저: 추웠던 적이 있고 잡화점이 있으면 낮 동안·날이 바뀔 때 갚기가 다음 옷값 + 밥값 두 번어치를 남김(리뷰 고침)", () => {
  const { w, mini } = town(); w.shopB = () => ({ id: "stub" });                  // 잡화점이 있다고 봄(시험 받침)
  const keep = Math.max(BK.REPAY_KEEP, 6 + 2 * w.foodPrice());                    // 털목도리 6
  mini.loan = { left: 40, per: 8, orig: 40, due: 30 }; mini.coins = 40; mini.feltCold = 0;
  assert.equal(w.repayKeep(mini), BK.REPAY_KEEP, "안 추웠으면 예전 그대로 10");
  mini.feltCold = 1; assert.equal(w.repayKeep(mini), keep);
  w.payDueLoans(); assert.equal(mini.coins, keep, "목도리 살 돈은 남김"); assert.equal(mini.loan.left, 40 - (40 - keep));
  mini.clothes = ["scarf", "coat"]; assert.equal(w.repayKeep(mini), BK.REPAY_KEEP, "옷을 다 가졌으면 10");
  mini.clothes = []; w.shopB = () => null; assert.equal(w.repayKeep(mini), BK.REPAY_KEEP, "잡화점이 없으면 살 수 없으니 10");
});

test("옛 저장의 불어난 빚(orig 없음): 처음 빚 ≈ per × 5로 보고 그 1.5배까지 줄임 → 줄인 몫은 bank.forgiven, 돈의 합은 그대로(리뷰 고침)", () => {
  assert.deepEqual(BK.loanFromSave({ left: 6614, per: 6 }), { left: 45, per: 6, orig: 30, due: 0 }, "famesim 열심히 30일 옛 저장의 빚: 처음 ≈ 30 → 45");
  assert.deepEqual(BK.loanFromSave({ left: 12, per: 6 }), { left: 12, per: 6, orig: 12, due: 0 }, "덜 갚은 빚은 그대로");
  assert.deepEqual(BK.loanFromSave({ left: 6614, per: 6, orig: 30, due: 9 }), { left: 6614, per: 6, orig: 30, due: 9 }, "새 저장(orig 있음)은 손대지 않음");
  const { w, mini } = town(); mini.loan = { left: 30, per: 6, orig: 30, due: 0 }; mini.coins = 7; mini.saved = 3;
  const j = JSON.parse(JSON.stringify(w.serialize(0))), ju = j.units.find(u => u.name === "미니"); ju.loan = { left: 6614, per: 6 };   // 예전 모양 대출
  const f0 = j.bank.forgiven || 0, w2 = World.fromJSON(j, seededRandom(1)), m2 = w2.units.find(u => u.name === "미니");
  assert.deepEqual(m2.loan, { left: 45, per: 6, orig: 30, due: 0 }); assert.equal(w2.bank.forgiven - f0, 6614 - 45, "줄인 빚은 장부에");
  const M = x => x.bank.vault + x.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0);
  assert.equal(M(w2), M(w), "빚을 줄여도 금고·주머니·예금은 그대로");
});

test("밥값 두 번어치는 빚보다 먼저: 물가가 올라 음식 값 × 2가 REPAY_KEEP(10)을 넘으면 갚기가 그만큼 남김(리뷰 고침)", () => {
  const { w, mini } = town(); mini.loan = { left: 40, per: 8, orig: 40, due: 30 }; mini.coins = 40;
  w.prices.food = 4; assert.equal(w.repayKeep(mini), BK.REPAY_KEEP, "음식 4 → 8 < 10 → 10");
  w.prices.food = 8; assert.equal(w.repayKeep(mini), 16, "물가 2 · 겨울 음식 8 → 두 끼 16");
  w.payDueLoans(); assert.equal(mini.coins, 16, "낮 동안 갚기가 두 끼 값은 남김"); assert.equal(mini.loan.left, 40 - 24);
  mini.coins = 20; mini.saved = 0; const due = mini.loan.due; w.prices.food = 8;
  const k = BK.repayOf(mini.loan, mini.coins, 0, w.repayKeep(mini)); assert.equal(k, Math.min(due, 4), "날이 바뀔 때도 같은 문턱");
});

test("돈의 합: 빚진 갈매미들이 낮 동안 갚기 · 날이 바뀔 때(예금 포함) · 다녀온 사이로 갚으며 마을 3일을 돌아도 M은 찍은 돈·손님 돈·꾸미기 값만큼만 바뀜(리뷰 확인)", () => {
  const w = World.create(7, seededRandom(5), { wild: true, firstGull: true });
  for (const n of ["목수", "미니", "건축가", "나무꾼"]) w.addUnitByName(n);
  w.bank.vault = 500; const us = w.units;
  us.forEach((u, i) => { u.coins = [3, 25, 60, 12, 40][i % 5]; u.saved = [0, 30, 5, 0, 20][i % 5]; u.loan = { left: 30 + 10 * i, per: 6 + 2 * i, orig: 30 + 10 * i, due: i % 2 ? 9 : 0 }; });
  const M = () => w.bank.vault + us.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0) + [...w.buildings.values()].reduce((a, b) => a + (b.order?.left || 0), 0);
  const ext = () => (w.bank.printed || 0) + (w.bank.guestIn || 0) - (w.bank.custom || 0) - (w.bank.leftOut || 0), m0 = M(), e0 = ext(), r0 = w.bank.repaid;
  for (let t = 0; t < 3 * NEWS_DAY_SECS; t += 0.25) w.update(0.25);
  w.awayDues(20, 20 * 3600e3, new Date(2026, 11, 5, 12));
  assert.ok(w.bank.repaid - r0 > 0, "실제로 갚았음");
  assert.equal(M() - m0, ext() - e0);
});
