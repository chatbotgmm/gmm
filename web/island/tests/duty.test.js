// 🧑‍🍳 당번(world/duty.js): 일하는 시간 내내 맡은 건물에 상주 · 자리에 있는 시간만큼 품삯(DUTY_PAY_SECS) · 잔·손님·환자마다 주던 품삯은 없음 · 돈의 합 · 저장 · 카드. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import * as DU from "../src/world/duty.js";
import { gullCardOf } from "../src/ui/gullView.js";

const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0) + w.feesHeld();
function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 2000; w.bank.mon = null;
  const u = w.units[0], bar = w.addUnitByName("목수"), cafe = placeNear(w, "cafe", u.x, u.z), cl = placeNear(w, "clinic", u.x - 6, u.z - 6);
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  return { w, u, bar, cafe, cl };
}
const feed = w => { for (const o of w.units) o.full = 90; };

test("근무 시간·몸 상태 규칙(순수): 체질에 맞는 때 · 아프거나 배고프거나 지치면 근무 아님 · 품삯 시계 · 카드 줄", () => {
  const u = { name: "기본", needs: { energy: 80 }, full: 80, sick: null };
  assert.equal(DU.onShift(u, { isNight: false }, "barista"), true, "아침형의 낮");
  assert.equal(DU.onShift(u, { isNight: true }, "barista"), false, "아침형의 밤은 근무 시간 밖");
  assert.equal(DU.onShift(u, {}, "barista"), true, "밤낮을 모르면 늘 근무 시간");
  assert.equal(DU.onShift(u, { isNight: false }, null), false, "역할이 없으면 아님");
  assert.equal(DU.onShift({ ...u, full: 20 }, {}, "banker"), false, "배고프면 먹으러");
  assert.equal(DU.onShift({ ...u, needs: { energy: 15 } }, {}, "banker"), false, "지치면 자러");
  assert.equal(DU.onShift({ ...u, sick: { kind: "cold" } }, {}, "doctor"), false, "아프면 쉼");
  assert.deepEqual(DU.dutyClock(0, DU.DUTY_PAY_SECS - 1), { t: DU.DUTY_PAY_SECS - 1, pay: 0 });
  assert.deepEqual(DU.dutyClock(DU.DUTY_PAY_SECS - 1, 2), { t: 1, pay: 1 });
  assert.equal(DU.dutyJobLine("🌾 농부", "barista", true), "🌾 농부 쉼, ☕ 당번 중");
  assert.equal(DU.dutyJobLine("🌾 농부", "doctor", false), "🌾 농부, 🩺 당번 의사");
  assert.equal(DU.dutyJobLine("🌾 농부", null, false), "🌾 농부");
  for (const t of Object.values(DU.DUTY_ROLES).map(r => DU.dutyJobLine("🪚 목수", Object.keys(DU.DUTY_ROLES).find(k => DU.DUTY_ROLES[k] === r), true))) assert.ok(!/[·()]/.test(t), t);
});

test("상주: 손님이 없어도 근무 시간 내내 카페 카운터 뒤(배고프면 먹고 돌아옴) · 근무 시간이 끝나면 나옴 · 카드 직업 줄", () => {
  const { w, bar, cafe } = town(5); bar.state = "Idle"; bar.timer = 0; bar.coins = 0;
  assert.equal(gullCardOf(bar, w).job, "🪚 목수", "역할 없으면 그대로");
  w.setBarista(cafe.id, bar.unitId);
  let post = 0, first = null; const wages = [];
  w.on("wage", e => { if (e.u === bar) wages.push(e); });
  for (let t = 0; t < 300; t += 0.1) { feed(w); bar.needs.energy = Math.max(bar.needs.energy, 60); w.update(0.1); if (w.atPost(bar)) { post += 0.1; first ??= w.time; } }
  assert.ok(first != null && first < 60, "손님이 없어도 카페로 감");
  assert.ok(post > 220, `거의 내내 자리에 있음 ${post.toFixed(0)}초`);
  assert.equal(gullCardOf(bar, w).job, "🪚 목수 쉼, ☕ 당번 중");
  assert.ok(wages.length >= Math.floor(post / DU.DUTY_PAY_SECS) && wages.length <= Math.ceil(post / DU.DUTY_PAY_SECS), `품삯 ${wages.length}번 = 자리 ${post.toFixed(0)}초 / ${DU.DUTY_PAY_SECS}`);
  assert.ok(wages.every(e => e.b === cafe), "품삯 알림의 건물 = 카페");
  // 배고프면 먹으러 나갔다가 다시 돌아옴
  bar.full = 20; let left = false, back = false;
  for (let t = 0; t < 300 && !back; t += 0.1) { if (!left) bar.full = Math.min(bar.full, 20); w.update(0.1); for (const o of w.units) if (o !== bar) o.full = 90;
    if (!w.atPost(bar)) left = true; else if (left) back = true; if (left && bar.full < 60) bar.full = 90; }
  assert.ok(left && back, "먹고 다시 자리로");
  // 근무 시간이 끝나면(아침형의 밤) 나와서 원래대로
  w.isNight = true; let out = false;
  for (let t = 0; t < 60 && !out; t += 0.1) { feed(w); w.update(0.1); if (bar.insideBuildingId !== cafe.id) out = true; }
  assert.ok(out, "근무 시간 밖엔 카페를 나옴");
  assert.equal(gullCardOf(bar, w).job, "🪚 목수, ☕ 바리스타");
});

test("품삯: DUTY_PAY_SECS초 자리에 있으면 금고 → 당번 한 번(물가 품삯) · 돈의 합 그대로 · 금고가 비면 밀림 · 자리에 없으면 안 줌", () => {
  const { w, bar, cafe } = town(6); w.setBarista(cafe.id, bar.unitId);
  bar.state = "Inside"; bar.insideBuildingId = cafe.id; bar.insideAct = "barista"; bar.coins = 0; cafe.dutyT = 0;
  const m0 = M(w), v0 = w.bank.vault, WG = w.wage();
  w.stepDuty(DU.DUTY_PAY_SECS - 0.5); assert.equal(bar.coins, 0, "아직"); w.stepDuty(1); assert.equal(bar.coins, WG, "한 번");
  assert.equal(w.bank.vault, v0 - WG); assert.equal(M(w), m0, "옮겨 갈 뿐");
  assert.ok(Math.abs(cafe.dutyT - 0.5) < 1e-9, "남은 시간은 이어서 셈");
  w.stepDuty(2 * DU.DUTY_PAY_SECS); assert.equal(bar.coins, 3 * WG, "긴 걸음이면 그만큼 여러 번"); assert.equal(M(w), m0);
  bar.insideAct = "warm"; const c = bar.coins; w.stepDuty(5 * DU.DUTY_PAY_SECS); assert.equal(bar.coins, c, "자리에 없으면(손님으로 몸 녹이기) 안 줌");
  bar.insideAct = "barista"; w.bank.vault = 0; const o0 = bar.wageOwed || 0; w.stepDuty(DU.DUTY_PAY_SECS);
  assert.equal(bar.coins, c, "금고가 비면"); assert.equal(bar.wageOwed, o0 + WG, "밀린 품삯(예전 길)");
});

test("두 번 주지 않음: 잔·창구 손님·환자 회복으로는 품삯이 안 나가고 자리 시간으로만", () => {
  const { w, u, bar, cafe, cl } = town(7); w.setBarista(cafe.id, bar.unitId);
  bar.state = "Inside"; bar.insideBuildingId = cafe.id; bar.insideAct = "barista"; bar.coins = 0; cafe.dutyT = 0;
  u.insideBuildingId = cafe.id; u.cafeWait = 0; u.coins = 10; u.state = "Inside";
  let wage = 0; w.on("wage", () => wage++);
  assert.ok(w.serveCocoa(bar, cafe)); assert.equal(wage, 0, "잔을 내도 품삯 없음"); assert.equal(u.coins, 8);
  const doc = w.addUnitByName("미니"); w.setDoctor(cl.id, doc.unitId); doc.insideBuildingId = cl.id; doc.insideAct = "doctor"; doc.state = "Inside";
  const pat = w.addUnitByName("꽃"); pat.insideBuildingId = cl.id; pat.insideAct = "sick"; pat.sick = { kind: "cold", left: 1, med: true };
  w.heal(pat, "doctor"); assert.equal(wage, 0, "환자가 나아도 품삯 없음");
});

test("손님: 바리스타가 근무 시간 밖이면 줄 없이 바로 삼(기다리지 않음)", () => {
  const { w, u, bar, cafe } = town(8); w.setBarista(cafe.id, bar.unitId); w.isNight = true;   // 아침형 목수의 밤
  u.coins = 5; u.insideBuildingId = cafe.id; w.cafeArrive(u, cafe); assert.equal(u.cafeWait ?? null, null); assert.equal(u.coins, 3);
  w.isNight = false; u.coins = 5; w.cafeArrive(u, cafe); assert.ok(u.cafeWait != null, "근무 시간이면 줄에 섬");
});

test("저장: 품삯 시계(dutyT)는 0이 아닐 때만 · 예전 저장(칸 없음)은 0 · 이상한 값은 잘림", () => {
  const { w, bar, cafe } = town(9); w.setBarista(cafe.id, bar.unitId);
  let j = JSON.parse(JSON.stringify(w.serialize())); assert.ok(j.buildings.every(b => !("dutyT" in b)), "없으면 칸 없음");
  cafe.dutyT = 12.34; j = JSON.parse(JSON.stringify(w.serialize())); assert.equal(j.buildings.find(b => b.id === cafe.id).dutyT, 12.3);
  assert.equal(World.fromJSON(j, seededRandom(1)).buildings.get(cafe.id).dutyT, 12.3);
  j.buildings.find(b => b.id === cafe.id).dutyT = 1e9; assert.equal(World.fromJSON(j, seededRandom(1)).buildings.get(cafe.id).dutyT, DU.DUTY_PAY_SECS);
  delete j.buildings.find(b => b.id === cafe.id).dutyT; assert.equal(World.fromJSON(j, seededRandom(1)).buildings.get(cafe.id).dutyT, 0, "예전 저장");
  assert.ok(BUILDINGS.cafe);
});
