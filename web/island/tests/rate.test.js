// 🏛️ 기준금리(개편 R4) 순수 계산 + 월드 연결: 눈금·기본·씀씀이·저금·계약금·은행장 자동·금고 띠·긴급 발행 쿨·내일 예상·저장
import { test } from "node:test";
import assert from "node:assert/strict";
import * as RT from "../src/world/rate.js";
import * as MON from "../src/world/monetary.js";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";

function town() {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const n of ["목수", "미니"]) w.addUnitByName(n);
  w.units.forEach((u, i) => { u.coins = 400 + i * 100; });
  w.bank.vault = 300; return w;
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

test("월드: 새 섬은 2% 은행장 자동, 내가 정하면 다음 마을 날부터 들음, 범위 밖은 거절", () => {
  const w = town(), mi = w.monInfo();
  assert.equal(mi.rate, 2); assert.equal(mi.rateOn, 2); assert.equal(mi.rauto, true);
  assert.equal(w.setRate(7), false); assert.equal(w.setRate(4), true);
  assert.equal(w.monInfo().rate, 4); assert.equal(w.monInfo().rateOn, 2, "오늘은 그대로"); assert.equal(w.monInfo().rauto, false);
  assert.equal(w.rateNow(), 2);
  const ev = []; w.on("rateMove", e => ev.push(e));
  w.applyRate(5); assert.equal(w.rateNow(), 4); assert.equal(ev.length, 1); assert.equal(ev[0].auto, false); assert.equal(ev[0].to, 4);
  assert.ok(Math.abs(w.demandNow() - RT.demandOf(4)) < 1e-9);
  w.setRateAuto(true); assert.equal(w.monInfo().rauto, true);
});

test("저장: 금리·자동·쿨이 남고, 옛 저장(금리 1 또는 없음)은 2% 은행장 자동", () => {
  const w = town(); w.setRate(3.5); w.bank.mon.emDay = 4;
  const j = JSON.parse(JSON.stringify(w.bank.mon)), m = MON.monFromSave(j);
  assert.equal(m.rate, 3.5); assert.equal(m.rauto, false); assert.equal(m.emDay, 4);
  for (const old of [{}, { rate: 1 }]) { const o = MON.monFromSave(old); assert.equal(o.rate, old.rate == null ? 2 : 1); assert.equal(o.rauto, true, "옛 섬은 은행장이 맡음"); }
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
