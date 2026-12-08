// 🏛️ 기준금리(개편 R4) 순수 계산 + 월드 연결: 눈금·기본·씀씀이·저금·계약금·은행장 자동·금고 띠·긴급 발행 쿨·내일 예상·저장
import { test } from "node:test";
import assert from "node:assert/strict";
import * as RT from "../src/world/rate.js";
import * as MON from "../src/world/monetary.js";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";

// 🫧 긴급 발행 꿈방울 비용(#47)은 tests/dreamshop.test.js에서 따로 봄: 여기 받침은 꿈방울을 넉넉히(dreamPurse 999)
function town() {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const n of ["목수", "미니"]) w.addUnitByName(n);
  w.units.forEach((u, i) => { u.coins = 400 + i * 100; });
  w.bank.vault = 300; w.dreamPurse = 999; return w;
}

test("눈금: 0~6%, 0.5%p, 숫자가 아니면 기본 2%", () => {
  assert.equal(RT.rateFix(2.3), 2.5); assert.equal(RT.rateFix(-3), 0); assert.equal(RT.rateFix(9), 6);
  assert.equal(RT.rateFix("x"), 2); assert.equal(RT.rateFix(null), 2); assert.equal(RT.rateFix(""), 2);
  assert.equal(RT.rateText(2), "2%"); assert.equal(RT.rateText(2.5), "2.5%");
});

test("금리가 듣는 길: 씀씀이 V 0%→1.15, 2%→1, 6%→0.7 · 저금 0.1+8r · 계약금 2%에서 예전 40%", () => {
  assert.equal(RT.demandOf(0), 1.15); assert.ok(Math.abs(RT.demandOf(2) - 1) < 1e-9); assert.ok(Math.abs(RT.demandOf(6) - 0.7) < 1e-9);
  for (let p = 0; p < 6; p += 0.5) assert.ok(RT.demandOf(p) >= RT.demandOf(p + 0.5), "금리가 오르면 덜 씀");
  assert.ok(Math.abs(RT.saveShareOf(2) - 0.26) < 1e-9); assert.equal(RT.saveShareOf(10), 0.6);
  assert.ok(Math.abs(RT.downShareOf(2) - 0.4) < 1e-9); assert.ok(Math.abs(RT.downShareOf(0) - 0.3) < 1e-9); assert.equal(RT.downShareOf(6), 0.6);
});

test("은행장 자동: 띠 위면 올리고 띠 아래면 내리고, 멀면 1%p, 띠 안 잔잔하면 2%로 돌아감", () => {
  assert.deepEqual(RT.autoRate(2, 1.15), { to: 2.5, why: "high" });
  assert.deepEqual(RT.autoRate(2, 1.4), { to: 3, why: "high" });
  assert.deepEqual(RT.autoRate(2, 0.85), { to: 1.5, why: "low" });
  assert.deepEqual(RT.autoRate(2, 0.6), { to: 1, why: "low" });
  assert.deepEqual(RT.autoRate(2, 1.05, 0.02), { to: 2.5, why: "rising" });
  assert.deepEqual(RT.autoRate(2, 0.95, -0.02), { to: 1.5, why: "falling" });
  assert.deepEqual(RT.autoRate(4, 1.0, 0), { to: 3.5, why: "calm" });
  assert.deepEqual(RT.autoRate(1, 1.0, 0), { to: 1.5, why: "calm" });
  assert.deepEqual(RT.autoRate(2, 1.0, 0), { to: 2, why: null });
  assert.deepEqual(RT.autoRate(4, 1.05, 0.005), { to: 4, why: null }, "오르는 중엔 그대로");
  assert.deepEqual(RT.autoRate(6, 1.5), { to: 6, why: null }, "끝에선 못 움직임");
  assert.deepEqual(RT.autoRate(0, 0.5), { to: 0, why: null });
});

test("은행장 자동 안정: 띠 안 움직임은 바꾼 뒤 이틀을 기다리고, 막던 쪽 가장자리에선 2%로 돌아가지 않음(띠 밖은 날마다)", () => {
  assert.deepEqual(RT.autoRate(2, 1.05, 0.02, 1), { to: 2, why: null }, "어제 바꿨으면 띠 안 오름에 그대로");
  assert.deepEqual(RT.autoRate(2, 1.05, 0.02, RT.AUTO_HOLD), { to: 2.5, why: "rising" });
  assert.deepEqual(RT.autoRate(4, 1.0, 0, 1), { to: 4, why: null }, "어제 바꿨으면 잔잔해도 그대로");
  assert.deepEqual(RT.autoRate(2, 1.15, 0, 1), { to: 2.5, why: "high" }, "띠 밖은 기다리지 않음");
  assert.deepEqual(RT.autoRate(5, 1.06, -0.003), { to: 5, why: null }, "높은 금리로 막던 103 넘는 쪽에선 내리지 않음");
  assert.deepEqual(RT.autoRate(1, 0.95, 0.003), { to: 1, why: null }, "낮은 금리로 받치던 97 밑에선 올리지 않음");
  // 오락가락 막기: 띠 안에서 물가가 하루씩 흔들려도(±2) 금리는 이틀에 한 번 넘게 바뀌지 않음
  let r = 2, held = 9, moves = 0, flips = 0, last = 0;
  for (let d = 0; d < 40; d++) { const P = d % 2 ? 0.95 : 0.93, pi = d % 2 ? 0.02 : -0.02, a = RT.autoRate(r, P, pi, held + 1); held++;
    if (a.to !== r) { const s = Math.sign(a.to - r); if (last && s !== last) flips++; last = s; moves++; r = a.to; held = 0; } }
  assert.ok(moves <= 20, `바뀐 날 ${moves}`); assert.ok(flips <= 1, `거꾸로 ${flips}`);
});

test("금고 알맞음 띠: 최근 3일 지출 평균 × 3 ~ × 5, 바닥은 마릿수 × 4", () => {
  assert.deepEqual(RT.vaultBand([], 5), { need: 20, lo: 60, hi: 100 });
  assert.deepEqual(RT.vaultBand([999, 30, 60, 90], 2), { need: 60, lo: 180, hi: 300 }, "최근 3일만");
  const b = RT.vaultBand([40], 1);
  assert.equal(RT.vaultWord(100, b), "short"); assert.equal(RT.vaultWord(150, b), "ok"); assert.equal(RT.vaultWord(201, b), "idle");
  assert.deepEqual(RT.VAULT_WORD, { short: "모자람", ok: "알맞음", idle: "남아돎" });
});

test("긴급 발행 쿨: 마을 3일에 한 번, 단계 50·100만, 금고가 모자랄 때만", () => {
  assert.equal(RT.emergWait(0, 5), 0); assert.equal(RT.emergWait(5, 6), 2); assert.equal(RT.emergWait(5, 8), 0);
  assert.equal(RT.emergOk(100, 0, 1, true), true); assert.equal(RT.emergOk(200, 0, 1, true), false);
  assert.equal(RT.emergOk(50, 0, 1, false), false); assert.equal(RT.emergOk(50, 4, 5, true), false);
});

test("월드: 새 섬은 2%, 내가 정하면 다음 마을 날부터 들음, 범위 밖은 거절", () => {
  const w = town(), mi = w.monInfo();
  assert.equal(mi.rate, 2); assert.equal(mi.rateOn, 2); assert.equal(mi.advice, null); assert.equal("rauto" in w.bank.mon, false, "은행장 자동은 없음");
  assert.equal(w.setRate(7), false); assert.equal(w.setRate(4), true);
  assert.equal(w.monInfo().rate, 4); assert.equal(w.monInfo().rateOn, 2, "오늘은 그대로");
  assert.equal(w.rateNow(), 2);
  const ev = []; w.on("rateMove", e => ev.push(e));
  w.applyRate(5); assert.equal(w.rateNow(), 4); assert.equal(ev.length, 1); assert.equal(ev[0].to, 4);
  assert.ok(Math.abs(w.demandNow() - RT.demandOf(4)) < 1e-9);
  assert.equal(typeof w.setRateAuto, "undefined", "자동 켜기 단추 없음");
});

test("은행장은 금리를 안 바꾸고 귀띔만: 띠 위면 올리자고 하고, 내가 그대로 두면 금리도 그대로", () => {
  const w = town(), mon = w.bank.mon; mon.adapt = 0; mon.rquiet = 5; mon.P = 1.2; mon.pi = 0.01;
  assert.equal(w.rateNext(), 2, "다음 날 금리 = 내가 고른 값"); assert.equal(w.rateForecast().pct, 2);
  const adv = [], mv = []; w.on("rateAdvice", e => adv.push(e)); w.on("rateMove", e => mv.push(e));
  w.applyRate(9); assert.equal(w.rateNow(), 2, "은행장은 안 바꿈"); assert.equal(mv.length, 0);
  assert.equal(adv.length, 1); assert.equal(adv[0].to, 2.5); assert.equal(adv[0].why, "high"); assert.deepEqual(w.monInfo().advice, { to: 2.5, why: "high", d: 9 });
  w.applyRate(10); assert.equal(adv.length, 1, "같은 귀띔은 며칠 쉬었다가"); w.applyRate(9 + RT.ADVICE_GAP); assert.equal(adv.length, 2, "그래도 그대로면 다시");
  w.setRate(2.5); assert.equal(w.monInfo().advice, null, "말한 대로 고르면 말풍선 사라짐");
  w.applyRate(20); assert.equal(w.rateNow(), 2.5); assert.equal(mv.length, 1);
});

test("지난 귀띔은 하루를 넘기지 않음: 조언과 다르게 바꿔도, 적응 기간이어도 지움", () => {
  const w = town(), mon = w.bank.mon; mon.adapt = 0; mon.rquiet = 5;
  mon.radv = { to: 3, why: "high", d: 8 }; w.setRate(2.5); assert.deepEqual(w.monInfo().advice, { to: 3, why: "high", d: 8 }, "고르기만 했을 땐 아직 보임");
  w.applyRate(9); assert.equal(w.rateNow(), 2.5); assert.equal(mon.radv, null, "금리가 바뀐 날 지난 귀띔은 끝"); assert.equal(w.monInfo().advice, null);
  const v = town(), m2 = v.bank.mon; m2.adapt = 2; m2.radv = { to: 3, why: "high", d: 8 };
  v.applyRate(9); assert.equal(m2.radv, null, "적응 기간엔 귀띔 없음");
});

test("famesim 꼴: 귀띔을 듣고 바로 setRate하면 예전 자동처럼 같은 날 바뀜(시뮬 도구 쪽 모델)", () => {
  const w = town(), mon = w.bank.mon; mon.adapt = 0; mon.rquiet = 5; mon.P = 1.2; mon.pi = 0.01;
  w.on("rateAdvice", e => w.setRate(e.to)); w.applyRate(9); assert.equal(w.rateNow(), 2.5); assert.equal(mon.rquiet, 0); assert.equal(w.monInfo().advice, null);
});

test("저장: 금리·귀띔·쿨이 남고, 옛 저장의 은행장 자동(rauto)은 귀띔으로 읽음", () => {
  const w = town(); w.setRate(3.5); w.bank.mon.emDay = 4; w.bank.mon.radv = { to: 4, why: "high", d: 3 };
  const j = JSON.parse(JSON.stringify(w.bank.mon)), m = MON.monFromSave(j);
  assert.equal(m.rate, 3.5); assert.equal("rauto" in m, false); assert.deepEqual(m.radv, { to: 4, why: "high", d: 3 }); assert.equal(m.emDay, 4); assert.equal(m.rquiet, 0);
  assert.equal(MON.monFromSave({ rate: 1 }).rquiet, RT.AUTO_HOLD, "옛 저장은 바로 귀띔할 수 있음");
  for (const old of [{}, { rate: 1 }, { rate: 1, rauto: true }]) { const o = MON.monFromSave(old); assert.equal(o.rate, old.rate == null ? 2 : 1); assert.equal("rauto" in o, false, "옛 자동은 귀띔 모드"); assert.equal(o.radv, null); }
  assert.equal(MON.monFromSave({ radv: { to: 99, why: 1 } }).radv, null, "깨진 귀띔은 버림");
  const o = MON.monFromSave({ rate: 1 }); assert.equal(o.rateOn, 1);
});

test("내일 예상: 금리를 올리면 저금이 늘고 물가 예상이 낮아짐, 숫자 모두 유한", () => {
  const w = town(), lo = w.rateForecast(0), hi = w.rateForecast(6);
  for (const fc of [lo, hi]) for (const k of ["P", "index", "pi", "saveDue", "interest", "buyers", "shop", "V"]) assert.ok(Number.isFinite(fc.at[k]), k);
  assert.ok(hi.at.saveDue >= lo.at.saveDue, "높으면 저금 더"); assert.ok(hi.at.P <= lo.at.P, "높으면 물가 덜"); assert.ok(hi.at.shop <= lo.at.shop, "높으면 장보기 덜");
  assert.equal(lo.pct, 0); assert.equal(hi.pct, 6);
});

test("긴급 발행 월드: 금고가 넉넉하면 못 찍고, 비면 100까지 찍고 3일 쿨, 다음 날 목표 물가 밀기", () => {
  const w = town(); assert.equal(w.print(100), 0, "금고 300은 넉넉함");
  w.bank.vault = 0; const ei = w.emergInfo(); assert.equal(ei.ready, true); assert.equal(ei.max, 100);
  assert.equal(w.print(100), 100); assert.equal(w.bank.vault, 100); assert.ok(w.bank.mon.push > 0);
  w.bank.vault = 0; assert.equal(w.print(50), 0, "쿨"); assert.equal(w.emergInfo().wait, 3);
});
