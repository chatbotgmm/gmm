// 🕘 영업시간(world/hours.js, 2026-12-14 사용자 결정) + 당번은 근무 중에 기력이 닳음(duty.js POST_TIRE). node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as HR from "../src/world/hours.js";
import * as DU from "../src/world/duty.js";
import * as UB from "../src/units/unitBrain.js";
import { UnitState as US } from "../src/data/types.js";
import { NIGHT_SPOTS } from "../src/world/nightLight.js";
import { roleCardOf } from "../src/ui/bldView.js";

const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 2000; w.bank.mon = null;
  const u = w.units[0], cafe = placeNear(w, "cafe", u.x, u.z);
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  return { w, u, cafe };
}
const feed = w => { for (const o of w.units) o.full = 90; };

test("표(순수): 시각을 모르면 늘 엶 · [여는 시, 닫는 시) · 자정 넘김 · 표에 없는 곳은 늘 · 카드 줄 · 밤 카페 표와 같은 값", () => {
  assert.equal(HR.openAt("cafe", null), true);
  assert.equal(HR.openAt("cafe", 6.99), false); assert.equal(HR.openAt("cafe", 7), true); assert.equal(HR.openAt("cafe", 23.99), true); assert.equal(HR.openAt("cafe", 0), false);
  for (const id of HR.OPEN_ALWAYS) for (const h of [0, 3, 12, 23.5]) assert.equal(HR.openAt(id, h), true, `${id} ${h}시`);
  assert.equal(HR.openAt("house", 3), true);
  HR.HOURS._t = [22, 4]; try { assert.equal(HR.openAt("_t", 23), true); assert.equal(HR.openAt("_t", 2), true); assert.equal(HR.openAt("_t", 12), false); } finally { delete HR.HOURS._t; }
  assert.equal(HR.hoursLine("cafe"), "🕘 7시~24시"); assert.equal(HR.hoursLine("storehouse"), "🕘 24시간");
  for (const id of ["bank", "market", "clinic", "hospital"]) { assert.equal(HR.openAt(id, 12), true, `${id} 낮`); assert.equal(HR.openAt(id, 2), false, `${id} 밤(사용자 결정: 낮에만)`); } assert.equal(HR.hoursLine("house"), "");
  assert.deepEqual(NIGHT_SPOTS.cafe.hours, HR.HOURS.cafe);
});

test("닫힌 시각: 누구나 들어가던 카페에 못 들어감(몸 녹이기·아파서 쉬기는 들어감) · 카드에 영업시간", () => {
  const { w, u, cafe } = town();
  w.hour = 12; assert.equal(w.canEnter(u, cafe), true); assert.match(roleCardOf(cafe, w).parts.join(""), /7시~24시 · 지금 열었어요/);
  w.hour = 3; assert.equal(w.canEnter(u, cafe), false); assert.match(roleCardOf(cafe, w).parts.join(""), /지금은 닫았어요/);
  assert.equal(w.mayEnter(cafe, "warm"), true); assert.equal(w.mayEnter(cafe, "sick"), true); assert.equal(w.mayEnter(cafe, "coffee"), false);
  const bank = [...w.buildings.values()].find(b => b.defId === "bank"); if (bank) { assert.equal(w.isOpen(bank), false, "은행도 밤엔 닫음"); assert.equal(w.rawCounter(), null, "닫힌 창구로는 팔러 안 감"); w.hour = 12; assert.equal(w.rawCounter(), bank); w.hour = 3; }
});

test("가는 사이 문을 닫음 → 문 앞에서 돌아섬 · 몸 녹이러 온 갈매미는 들어감", () => {
  const { w, u, cafe } = town(); w.hour = 3;
  const go = (goFor) => { UB.setIdle(u, seededRandom(3), w); u.x = cafe.door.x + 0.5; u.z = cafe.door.z + 0.5; u.state = US.GoToBuilding; u.targetBuildingId = cafe.id; u.goFor = goFor; assert.ok(UB._startPathForTest(u, w, cafe.door.x, cafe.door.z), "문까지 길"); };
  go("coffee"); for (let i = 0; i < 20 && u.state === US.GoToBuilding; i++) { feed(w); w.update(0.1); }
  assert.notEqual(u.insideBuildingId, cafe.id, "닫힌 카페에 커피 마시러는 못 들어감");
  go("warm"); u.bodyT = 35; for (let i = 0; i < 20 && u.state === US.GoToBuilding; i++) { feed(w); w.update(0.1); }
  assert.equal(u.insideBuildingId, cafe.id, "몸 녹이러는 들어감");
});

test("닫는 시각: 안에 있던 손님은 나옴 · 몸 녹이는 갈매미는 남음", () => {
  const { w, u, cafe } = town(); w.hour = 12;
  const v = w.addUnitByName("목수"); for (const o of [u, v]) { UB.enterBuilding(o, cafe, seededRandom(4), w); o.timer = 30; }
  u.insideAct = "visit"; v.insideAct = "warm"; v.bodyT = 35;
  feed(w); w.update(0.1); assert.equal(u.insideBuildingId, cafe.id, "연 동안엔 그대로");
  w.hour = 0.5; feed(w); w.update(0.1);
  assert.equal(u.insideBuildingId, null, "닫으면 손님은 나옴");
  assert.equal(v.insideBuildingId, cafe.id, "몸 녹이는 중이면 남음");
});

test("당번은 문 연 동안만 근무: 닫힌 카페의 바리스타는 근무가 아님(품삯·근무일도 안 셈)", () => {
  const { w, cafe } = town(); const bar = w.addUnitByName("목수"); w.setBarista(cafe.id, bar.unitId); feed(w); bar.needs.energy = 90;
  w.hour = 12; assert.equal(w.onShiftNow(bar)?.b, cafe);
  w.hour = 3; assert.equal(w.onShiftNow(bar), null);
});

test("당번은 근무 중에 기력이 닳음(네 역할 모두, w.update로): 초당 POST_TIRE, 차오르지 않음", () => {
  const { w, cafe } = town(9);
  const bank = [...w.buildings.values()].find(b => b.defId === "bank") || placeNear(w, "bank", cafe.door.x - 8, cafe.door.z);
  const mk = placeNear(w, "market", cafe.door.x + 8, cafe.door.z), cl = placeNear(w, "clinic", cafe.door.x, cafe.door.z - 8);
  const roles = [["barista", cafe, "setBarista"], ["banker", bank, "setBanker"], ["keeper", mk, "setKeeper"], ["doctor", cl, "setDoctor"]];
  const names = ["꽃", "노움", "정령", "황금"];   // 아침형(낮 = 근무 시간)
  const gs = roles.map(([role, b, set], i) => { const g = w.addUnitByName(names[i]); assert.ok(g, names[i]); assert.ok(w[set](b.id, g.unitId).ok, role); return { role, b, g }; });
  for (const { b, g } of gs) { UB.enterBuilding(g, b, seededRandom(5), w); g.insideAct = DU.DUTY_ROLES[gs.find(x => x.g === g).role].act; g.needs.energy = 90; g.full = 90; g.sick = null; }
  const T = 20; for (let t = 0; t < T; t += 0.1) { feed(w); for (const { g } of gs) g.sick = null; w.update(0.1); }
  for (const { role, b, g } of gs) {
    assert.equal(g.insideBuildingId, b.id, `${role} 자리에 있음`);
    const lost = 90 - g.needs.energy;
    assert.ok(lost >= DU.POST_TIRE * T * 0.9 && lost <= DU.POST_TIRE * T * 1.6, `${role}: ${T}초에 ${lost.toFixed(2)} 닳음(POST_TIRE ${DU.POST_TIRE} × ${T} = ${DU.POST_TIRE * T})`);
  }
});

test("의원·병원도 낮에만: 밤엔 아픈 갈매미·쓰러진 갈매미를 받지 않음(clinicFor null) · 낮엔 받음", () => {
  const { w, u, cafe } = town(); const cl = placeNear(w, "clinic", cafe.door.x, cafe.door.z - 8); u.sick = { kind: "cold", left: 100 };
  w.hour = 12; assert.equal(w.clinicFor(u), cl);
  w.hour = 22; assert.equal(w.clinicFor(u), null);
});
