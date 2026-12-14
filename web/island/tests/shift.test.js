// 🙋 옆에서 거들기 한 판(world/shift.js · World shiftStart/Act/End · ui/shiftPanel.js): 판 길이 · 하루 상한 · 날짜 바뀜 · 보상 차등 · careIn 회복값 ·
//  돈 보상 상한 · 정 하루 1.5 · 배속 묶음 · 손님 붙잡기 상한과 배고픔 놓아줌 · 저장 · 글 관례. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as SH from "../src/world/shift.js";
import * as HL from "../src/world/health.js";
import { HUNGRY } from "../src/world/jobs.js";
import { PET_BOND_DAILY } from "../src/world/bond.js";
import { resultHtml, shiftGuide, shiftTitle, BEAT_SAY, bathMood, starText } from "../src/ui/shiftPanel.js";
import { helpBtn, clinicCardOf } from "../src/ui/bldView.js";

const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 2000; w.bank.mon = null;
  const u = w.units[0], v = w.addUnitByName("목수"), cl = placeNear(w, "clinic", u.x - 6, u.z - 6), bath = placeNear(w, "bathhouse", u.x + 8, u.z + 8);
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  w.daily = { key: "2026-12-06", reqs: [], stamped: false };                        // 날짜 열쇠(petKey)
  return { w, u, v, cl, bath };
}
/** 갈매미를 건물 안에 둠(손님) */
function putIn(w, u, b, act) { u.state = "Inside"; u.insideBuildingId = b.id; u.insideAct = act; u.timer = 100; u.path = null; if (!b.occupants.includes(u.unitId)) b.occupants.push(u.unitId); }
/** 이 환자의 숨결이 가장 클 때(다음 것) */
function peakAt(w, u) { const run = w.shift, P = SH.breathPeriod(u.sick.left, HL.SICK.cold.left), off = SH.breathOffset(u.unitId); let t = (0.5 - off) * P; while (t < run.t + 0.001) t += P; return t; }
/** 별 3개 병원 판 한 번(좋은 숨 CLINIC_GOAL번 → 시간 끝) */
function perfectClinic(w, u, cl) {
  assert.ok(w.shiftStart(cl));
  for (let i = 0; i < SH.CLINIC_GOAL; i++) { w.shift.t = peakAt(w, u); assert.equal(w.shiftAct("beat", u.unitId).judge, "good"); }
  w.shift.t = w.shift.secs; w.stepShift(0.01); return w.shiftResult;
}

test("순수 규칙: 판 길이 30~90초 · 배속 묶음 · 숨결 박자 · 판정 · 별", () => {
  for (const k of Object.keys(SH.SHIFT_KINDS)) { const s = SH.shiftSecs(k); assert.ok(s >= 30 && s <= 90, `${k} ${s}`); assert.equal(SH.newRun(k, 1).secs, s); }
  assert.equal(SH.shiftKindOf("clinic"), "clinic"); assert.equal(SH.shiftKindOf("hospital"), "clinic"); assert.equal(SH.shiftKindOf("bathhouse"), "bath"); assert.equal(SH.shiftKindOf("cafe"), "cafe"); assert.equal(SH.shiftKindOf("bakery"), "bakery"); assert.equal(SH.shiftKindOf("weatherStation"), null);
  assert.equal(SH.shiftSteps(3, { kind: "bath" }), 1, "판 동안 ×3 → ×1"); assert.equal(SH.shiftSteps(2, null), 2, "판이 없으면 그대로");
  assert.ok(SH.breathPeriod(300) < SH.breathPeriod(100) && SH.breathPeriod(100) < SH.breathPeriod(0), "아플수록 숨이 빠름");
  assert.equal(SH.breathPeriod(300), SH.BREATH_FAST); assert.equal(SH.breathPeriod(0), SH.BREATH_SLOW);
  assert.equal(SH.breathSize(0, 2), 0); assert.ok(Math.abs(SH.breathSize(1, 2) - 1) < 1e-9);
  assert.equal(SH.judgeBeat(0.9), "good"); assert.equal(SH.judgeBeat(0.7), "ok"); assert.equal(SH.judgeBeat(0.2), "miss");
  assert.deepEqual([0.1, 0.3, 0.6, 0.9].map(SH.starsOf), [0, 1, 2, 3]);
  const prep = SH.newRun("clinic", 1); prep.prep = 99; assert.equal(SH.scoreRun(prep).stars, SH.PREP_STARS, "손님이 없으면 별은 1개까지");
  const bath = SH.newRun("bath", 1); bath.t = 60; bath.guests = { a: { inT: 50 } }; bath.guestT = 60; bath.bandT = 50; assert.equal(SH.scoreRun(bath).stars, 3);
  assert.equal(SH.stepWater(49, true, 5, 15), SH.BATH_MAX); assert.equal(SH.stepWater(31, false, 10, 0), SH.BATH_MIN);
  assert.ok(SH.bathCool(-5) > SH.bathCool(20), "추운 날 빨리 식음");
  assert.deepEqual(SH.bathBand("불씨"), [43, 47]); assert.deepEqual(SH.bathBand("기본"), SH.BATH_BAND);
  assert.equal(SH.warmMul(42, [40, 44], 38), SH.BATH_WARM_MUL); assert.equal(SH.warmMul(35, [40, 44], 38), 1); assert.equal(SH.warmMul(42, [40, 44], 40), 1, "체온이 보통이면 그대로");
});

test("보상 차등 · 물가 반영 · 짧은 판 0 · 하루 상한 · 날짜가 바뀌면 새 장부 · 옛 저장", () => {
  const book = SH.emptyBook("d1");
  assert.deepEqual([0, 1, 2, 3].map(s => SH.shiftPay(s, 40, book)), [2, 4, 6, 8]);
  assert.equal(SH.shiftPay(3, 10, book), 0, "15초 아래는 수고비 없음");
  assert.equal(SH.shiftPay(3, 40, book, 1.5), 12, "물가 1.5 → 8 × 1.5"); assert.equal(SH.payCap(1.5), 54);
  book.coins = SH.SHIFT_DAY_CAP - 3; assert.equal(SH.shiftPay(3, 40, book), 3, "남은 몫까지만"); book.coins = SH.SHIFT_DAY_CAP; assert.equal(SH.shiftPay(3, 40, book), 0);
  assert.equal(SH.bookFor(book, "d1"), book); const nb = SH.bookFor(book, "d2"); assert.equal(nb.coins, 0); assert.equal(nb.day, "d2");
  assert.deepEqual(SH.bookFromSave(undefined), SH.emptyBook(null)); assert.deepEqual(SH.bookFromSave({ day: "d1", coins: "7", bond: { a: 9, b: -1 } }), { day: "d1", coins: 7, bond: { a: SH.SHIFT_BOND_DAILY } });
  assert.equal(SH.bondLeft({ bond: { a: 1 } }, "a"), 0.5); assert.equal(SH.bondLeft(null, "a"), SH.SHIFT_BOND_DAILY);
  assert.equal(SH.holdOk(0, 90), true); assert.equal(SH.holdOk(SH.SHIFT_HOLD_MAX, 90), false, "붙잡기 상한"); assert.equal(SH.holdOk(0, HUNGRY - 1), false, "배고프면 놓아줌");
});

test("careIn: 의사가 없을 때 거들면 의사 있음과 같은 4.5(약 ×1.5) · 의사가 있을 때 거들어도 4.5를 넘지 않음 · doctorIn은 그대로", () => {
  const rate = (withDoc, withShift) => {
    const { w, u, v, cl } = town(5); u.sick = HL.newSick(); u.sick.med = true; putIn(w, u, cl, "sick");
    if (withDoc) { w.setDoctor(cl.id, v.unitId); putIn(w, v, cl, "doctor"); }
    if (withShift) w.shiftStart(cl);
    assert.equal(w.doctorIn(cl), withDoc ? v : null, "doctorIn은 의사만");
    if (withShift && !withDoc) assert.equal(w.careIn(cl), w.helper);
    const l0 = u.sick.left; w.update(0.5); return (l0 - u.sick.left) / 0.5;
  };
  const none = rate(false, false), doc = rate(true, false), me = rate(false, true), both = rate(true, true);
  assert.ok(Math.abs(none - HL.recoverRate("clinic", true)) < 1e-6, `병원만 ${none}`);
  assert.ok(Math.abs(doc - HL.recoverRate("doctor", true)) < 1e-6, `의사 ${doc}`);
  assert.ok(Math.abs(me - doc) < 1e-6, `거들기 = 의사 ${me}`);
  assert.ok(Math.abs(both - doc) < 1e-6, `의사 + 거들기도 의사와 같음 ${both}`);
});

test("병원 판: 15초를 넘기면 약(의사가 올 때처럼) · 그 뒤 접수에도 약 · 별 3개 → 금고 8 · 하루 상한 36 · 날짜가 바뀌면 다시 · 밀린 품삯을 갚음", () => {
  const { w, u, v, cl } = town(7); u.sick = HL.newSick(); u.coins = 0; putIn(w, u, cl, "sick");
  assert.ok(w.shiftStart(cl)); assert.equal(!!u.sick.med, false, "시작만으로는 약 없음");
  v.sick = HL.newSick(); v.coins = 0; putIn(w, v, cl, "sick"); w.clinicCheckIn(v, cl); assert.equal(!!v.sick.med, false, "15초 전 접수는 약 없음");
  w.shift.t = SH.SHIFT_PAY_MIN - 0.05; w.stepShift(0.1); assert.equal(u.sick.med, true, "15초를 넘기면 누운 환자에게 약"); assert.equal(v.sick.med, true);
  const z = HL.newSick(); v.sick = z; w.clinicCheckIn(v, cl); assert.equal(z.med, true, "그 뒤 접수한 환자도 약");
  w.shiftEnd("stop"); w.shiftBook = SH.emptyBook(null); v.sick = null; v.state = "Idle";   // 위 15초 판의 수고비는 아래 셈에서 뺌
   v.insideBuildingId = null;
  const issued0 = w.bank.issued, vault0 = w.bank.vault; let total = 0;
  const r1 = perfectClinic(w, u, cl); assert.equal(r1.stars, 3); assert.equal(r1.coins, 8); assert.equal(r1.reason, "time"); total += r1.coins;
  assert.equal(w.bank.issued - issued0, 8, "새 돈(vaultBonus)"); assert.equal(w.bank.vault - vault0, 8);
  for (let i = 0; i < 6; i++) { u.sick = HL.newSick(); u.sick.med = true; total += perfectClinic(w, u, cl).coins; }
  assert.equal(total, SH.SHIFT_DAY_CAP, "하루 상한"); assert.equal(w.shiftBook.coins, SH.SHIFT_DAY_CAP);
  const capped = perfectClinic(w, u, cl); assert.equal(capped.coins, 0); assert.match(resultHtml(capped), /오늘 수고비는 다 받았어요/);
  w.daily.key = "2026-12-07"; assert.equal(perfectClinic(w, u, cl).coins, 8, "날짜가 바뀌면 다시");
  // 밀린 품삯: 금고가 비었을 때 수고비가 들어오면 곧바로 갚음(의도된 효과)
  w.daily.key = "2026-12-08"; w.bank.vault = 0; v.wageOwed = 5; w.bank.owed = 5; v.coins = 0;
  perfectClinic(w, u, cl); assert.equal(v.wageOwed, 0); assert.equal(v.coins, 5); assert.equal(w.bank.vault, 3);
});

test("별에 따라 차등 · 짧은 판은 수고비와 정 없음 · 실패해도 괜찮아요", () => {
  const { w, u, cl } = town(9); u.sick = HL.newSick(); putIn(w, u, cl, "sick");
  w.shiftStart(cl); w.shift.t = 5; const quick = w.shiftEnd("stop"); assert.equal(quick.coins, 0); assert.equal(quick.short, true); assert.deepEqual(quick.bonds, []);
  w.shiftStart(cl); const pk = peakAt(w, u), P = SH.breathPeriod(u.sick.left, 300); w.shift.t = pk + P / 2; assert.equal(w.shiftAct("beat", u.unitId).judge, "miss");
  w.shift.t = 40; const miss = w.shiftEnd("stop"); assert.equal(miss.stars, 0); assert.equal(miss.coins, SH.SHIFT_PAY[0]); assert.match(miss.say, /괜찮아요 ♪/);
  w.shiftStart(cl); w.shift.t = 0.01; assert.equal(w.shiftAct("beat", u.unitId).judge === "wait", false); assert.equal(w.shiftAct("beat", u.unitId).judge, "wait", "같은 환자를 바로 또 누르면 기다림");
  w.shiftEnd("leave");
  // 환자가 없으면 준비하기: 별은 1개까지
  u.sick = null; u.state = "Idle"; u.insideBuildingId = null; cl.occupants = [];
  w.shiftStart(cl); for (let i = 0; i < 10; i++) assert.equal(w.shiftAct("prep"), true); w.shift.t = 40; const prep = w.shiftEnd("stop");
  assert.equal(prep.stars, 1); assert.equal(prep.guests, 0); assert.equal(prep.coins, SH.SHIFT_PAY[1]);
});

test("정: 도와준 손님에게 한 판 0.5 · 갈매미마다 하루 1.5까지 · 쓰다듬기 상한과 따로", () => {
  const { w, u, cl } = town(11); u.sick = HL.newSick(); putIn(w, u, cl, "sick"); u.bond = 0; u.petDay = "2026-12-06"; u.petN = PET_BOND_DAILY;   // 오늘 쓰다듬기 정은 이미 가득
  const got = []; for (let i = 0; i < 4; i++) { const b0 = u.bond; perfectClinic(w, u, cl); got.push(Math.round((u.bond - b0) * 100) / 100); }
  assert.deepEqual(got, [0.5, 0.5, 0.5, 0]); assert.equal(w.shiftBook.bond[u.unitId], SH.SHIFT_BOND_DAILY);
  assert.match(resultHtml(w.shiftResult), /오늘 정은 가득 찼어요/);
  w.daily.key = "2026-12-07"; const b0 = u.bond; perfectClinic(w, u, cl); assert.equal(Math.round((u.bond - b0) * 100) / 100, 0.5, "다음 날 다시");
});

test("목욕탕 판: 손님 붙잡기 30초 상한 · 배고프면 놓아줌 · 구간 안이면 빨리 녹음 · 판이 없으면 그대로", () => {
  const { w, u, v, bath } = town(13);
  putIn(w, u, bath, "enter"); u.timer = 0; u.bodyT = 38;
  assert.equal(w.shiftHolds(u), false, "판이 없으면 붙잡지 않음"); assert.equal(w.shiftWarmMul(u), 1);
  w.shiftStart(bath); assert.equal(w.shiftHolds(u), true);
  w.shift.water = 42; assert.equal(w.shiftWarmMul(u), SH.BATH_WARM_MUL); w.shift.water = 33; assert.equal(w.shiftWarmMul(u), 1);
  w.update(0.1); assert.equal(u.insideBuildingId, bath.id, "판 동안은 기다려 줌");
  u.full = HUNGRY - 1; assert.equal(w.shiftHolds(u), false); u.timer = 0; w.update(0.1); assert.equal(u.insideBuildingId, null, "배고프면 먹으러 나감");
  putIn(w, v, bath, "enter"); v.timer = 0; v.full = 90; w.shiftHeld[v.unitId] = SH.SHIFT_HOLD_MAX; assert.equal(w.shiftHolds(v), false, "30초 넘게 붙잡지 않음");
  w.update(0.1); assert.equal(v.insideBuildingId, null);
  w.shiftEnd("leave"); assert.equal(w.shift, null);
});

test("붙잡기는 손님마다 30초: 「한 판 더」를 이어 해도 다시 0이 되지 않음 · 나갔다 오면 0부터 · 병원의 아프지 않은 갈매미는 붙잡지 않음", () => {
  const { w, u, v, cl, bath } = town(19); putIn(w, u, bath, "enter");
  let held = 0; for (let k = 0; k < 3; k++) { w.shiftStart(bath); for (let i = 0; i < 300 && w.shift; i++) { if (w.shiftHolds(u)) held += 0.1; w.stepShift(0.1); u.timer = 100; u.full = 90; } }
  assert.ok(held <= SH.SHIFT_HOLD_MAX + 0.11, `세 판 붙잡은 초 ${held}`);
  u.state = "Idle"; u.insideBuildingId = null; w.shiftStart(bath); w.stepShift(0.1); assert.equal(w.shiftHeld[u.unitId], undefined, "나가면 지움");
  putIn(w, u, bath, "enter"); assert.equal(w.shiftHolds(u), true, "다시 들어오면 0부터"); w.shiftEnd("leave");
  putIn(w, v, cl, "visit"); w.shiftStart(cl); assert.equal(w.shiftHolds(v), false, "병원 손님은 누운 환자뿐"); w.shiftEnd("leave");
});

test("의사 없는 병원에서 바로 닫으면 약 없음 · 판이 끝나면 회복은 병원만으로 돌아감", () => {
  const { w, u, cl } = town(21); u.sick = HL.newSick(); u.coins = 5; putIn(w, u, cl, "sick");
  w.shiftStart(cl); w.shiftEnd("stop"); assert.equal(!!u.sick.med, false); assert.equal(u.coins, 5, "약값도 안 냄");
  const l0 = u.sick.left; w.update(0.5); assert.ok(Math.abs((l0 - u.sick.left) / 0.5 - HL.recoverRate("clinic", false)) < 1e-6);
});

test("목욕탕 판: 몸이 더 빨리 녹음 · 구간 안 시간이 점수 · 도와준 손님 정", () => {
  const { w, u, bath } = town(15); u.bond = 0;
  const warm = shift => { const t = town(15); putIn(t.w, t.u, t.bath, "enter"); t.u.bodyT = 37; if (shift) { t.w.shiftStart(t.bath); t.w.shift.water = 42; t.w.shift.heat = true; } const b0 = t.u.bodyT; for (let i = 0; i < 10; i++) { if (t.w.shift) t.w.shift.water = 42; t.w.update(0.1); } return t.u.bodyT - b0; };
  const base = warm(false), fast = warm(true); assert.ok(Math.abs((fast - base) - 0.05 * 1 * (SH.BATH_WARM_MUL - 1)) < 0.003, `${base} ${fast}`);   // 1초 동안 warm 0.05 × 0.6만큼 더(바깥 기온 몫은 같음)
  putIn(w, u, bath, "enter"); u.bodyT = 37; w.shiftStart(bath);
  for (let i = 0; i < 600; i++) { w.shift && (w.shift.water = 42); if (!w.shift) break; w.stepShift(0.1); u.timer = 100; u.full = 90; }
  const r = w.shiftResult; assert.equal(r.reason, "time"); assert.equal(r.stars, 3); assert.equal(r.guests, 1); assert.equal(r.bonds[0].amt, 0.5); assert.equal(u.bond, 0.5);
});

test("저장: 하루 장부만 저장(판은 저장 안 함) · 옛 저장은 빈 장부", () => {
  const { w, u, cl } = town(17); u.sick = HL.newSick(); putIn(w, u, cl, "sick"); perfectClinic(w, u, cl); w.shiftStart(cl);
  const j = JSON.parse(JSON.stringify(w.serialize())); assert.equal(j.shiftBook.coins, 8); assert.equal(j.shift, undefined);
  const w2 = World.fromJSON(j); assert.equal(w2.shift, null); assert.equal(w2.shiftBook.coins, 8); assert.equal(w2.shiftBook.day, "2026-12-06");
  delete j.shiftBook; const w3 = World.fromJSON(j); assert.deepEqual(w3.shiftBook, SH.emptyBook(null));
});

test("글 관례: 판 이름 · 안내 · 대사 · 결과 카드 · 건물 카드 단추에 가운뎃점·괄호 없음", () => {
  const strip = h => h.replace(/<[^>]*>/g, " ");
  const texts = [...Object.values(SH.SHIFT_KINDS).flatMap(k => [k.name, k.how, k.prep]), ...SH.RESULT_SAY, ...Object.values(BEAT_SAY).filter(Boolean), shiftTitle("clinic"), shiftTitle("bath"),
    shiftGuide("clinic", 0), shiftGuide("bath", 2), bathMood(30, [40, 44]), bathMood(42, [40, 44]), bathMood(48, [40, 44]), starText(2)];
  for (const r of [{ kind: "clinic", stars: 3, guests: 2, coins: 8, economy: true, bonds: [{ name: "보리", amt: 0.5 }, { name: "콩", amt: 0 }], say: SH.RESULT_SAY[3], full: true },
    { kind: "bath", stars: 0, guests: 0, coins: 0, economy: true, short: true, bonds: [], say: SH.RESULT_SAY[0] }, { kind: "bath", stars: 1, guests: 1, coins: 0, economy: false, bonds: [], say: SH.RESULT_SAY[1] }])
    for (const again of [true, false]) texts.push(strip(resultHtml(r, { canAgain: again })));
  for (const t of texts) { assert.ok(t.trim(), "빈 글"); assert.ok(!/[·()]/.test(t), t); }
  const { w, cl, bath } = town(19), cafe = placeNear(w, "cafe", cl.x + 9, cl.z);
  assert.match(helpBtn(cl, w), /data-act="help"/); assert.match(helpBtn(bath, w), /내가 맡아 볼래요/); assert.match(helpBtn(cafe, w), /data-act="help"/, "2단계: 카페도 거들기");
  assert.ok(clinicCardOf(cl, w).parts.some(p => /data-act="help"/.test(p)));
  assert.match(resultHtml({ kind: "clinic", stars: 2, guests: 1, coins: 6, economy: true, bonds: [], say: "x" }, { canAgain: true }), /data-sp="again"/);
  assert.doesNotMatch(resultHtml({ kind: "clinic", stars: 2, guests: 1, coins: 6, economy: true, bonds: [], say: "x" }), /data-sp="again"/);
});
