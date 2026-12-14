// 🥶 몸은 다 녹았는데 지친 채 밖이 추운 밤(unitBrain keepInside warm) — 2026-12-14 사용자 결정:
//  내 집이면 그 자리에서 잠 · 남의 건물이면 나와서 집으로 가서 잠 · 집이 없으면 건물 밖으로 나와 그 자리에서 잠(병원은 보내지 않음)
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as UB from "../src/units/unitBrain.js";
import * as CLIM from "../src/world/climate.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { checkPlacement } from "../src/world/placement.js";

function setup() {
  const w = World.create(7, seededRandom(1), { wild: true, firstGull: true }); w.instantBuild = true;
  const c = w.center, spot = (d, x0, z0) => { for (let r = 0; r < 24; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); if (checkPlacement(w.grid, BUILDINGS[d], x, z, 0, w.units).ok) return [x, z]; } return null; };
  const q1 = spot("cafe", c.x + 6, c.z + 6), cafe = w.placeBuilding("cafe", q1[0], q1[1], 0, null, 1e9).building;
  const q2 = spot("house", c.x - 8, c.z + 6), house = w.placeBuilding("house", q2[0], q2[1], 0, null, 1e9).building;
  w.airNow = () => -15; w.isNight = true; w.hour = 2;                       // 추운 겨울 밤(아침형 갈매미에겐 어긋난 시간)
  const u = w.units[0]; u.home = null; house.owner = null; house.mates = [];
  return { w, u, cafe, house };
}
const warmIn = (w, u, b) => { UB.enterBuilding(u, b, seededRandom(2), w); u.insideAct = "warm"; u.bodyT = CLIM.WARM_DONE + 0.1; u.needs.energy = 50; u.full = 90; u.timer = 0; u.sick = null; };
const step = (w, n = 3) => { for (let i = 0; i < n; i++) { w.units[0].full = 90; w.update(0.1); } };

test("집 없는 갈매미: 카페에서 다 녹았는데 지친 추운 밤 → 건물 밖으로 나와 그 자리에서 잠(밖 잠)", () => {
  const { w, u, cafe } = setup(); warmIn(w, u, cafe); step(w);
  assert.equal(u.insideBuildingId, null, "건물 밖으로 나옴"); assert.equal(u.state, "Sleep", "그 자리에서 잠");
  assert.ok(Math.hypot(u.x - (cafe.door.x + 0.5), u.z - (cafe.door.z + 0.5)) < 2.5, "카페 문 앞");
  assert.equal(u.targetBuildingId ?? null, null, "빈 집 신세를 지러 가지 않음");
});

test("집 있는 갈매미: 카페에서 다 녹았는데 지친 추운 밤 → 나와서 집으로 자러 감", () => {
  const { w, u, cafe, house } = setup(); u.home = house.id; house.owner = u.unitId; warmIn(w, u, cafe); step(w, 1);
  assert.equal(u.insideBuildingId, null); assert.equal(u.state, "GoToBuilding"); assert.equal(u.targetBuildingId, house.id); assert.equal(u.sleepy, true);
});

test("내 집에서 녹였으면 그 자리에서 잠(나오지 않음) · 안 지쳤으면(기력 가득) 그냥 나옴", () => {
  const { w, u, house } = setup(); u.home = house.id; house.owner = u.unitId; warmIn(w, u, house); step(w, 1);
  assert.equal(u.insideBuildingId, house.id); assert.equal(u.insideAct, "sleep");
  const s = setup(); s.u.home = s.house.id; s.house.owner = s.u.unitId; warmIn(s.w, s.u, s.cafe); s.u.needs.energy = 100; step(s.w, 1);
  assert.notEqual(s.u.state, "Sleep", "기력이 가득하면 자지 않음");
});

// 2026-12-14 사용자 결정: 자는 동안은 추위를 못 느껴 깨지 않음 → 체온이 떨어져(옷으로 보온을 못 챙기면) 꽁꽁이 되면 응급실행
test("밖에서 자는 갈매미는 추워도 깨지 않고 체온이 떨어짐 → 꽁꽁이면 응급실(밤에도 받음) · 병원이 없으면 깨어 몸 녹이러", () => {
  const run = withClinic => {
    const { w, u } = setup(); w.hour = 2;
    let cl = null;
    if (withClinic) { const c = w.center; for (let r = 0; r < 24 && !cl; r++) for (let k = 0; k < 64 && !cl; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z - 8 + Math.sin(a) * r); const q = w.placeBuilding("clinic", x, z, 0, null, 1e9); if (q.ok) cl = q.building; } }
    UB.setIdle(u, seededRandom(3), w, 30); u.state = "Sleep"; u.nap = false; u.needs.energy = 40; u.bodyT = CLIM.COLD_AT - 0.05; u.sick = null;
    let wokeCold = false, t = 0, minB = 99;
    for (; t < 600; t += 0.1) { u.full = 90; w.update(0.1); minB = Math.min(minB, u.bodyT);
      if (u.bodyT > CLIM.FREEZE_AT && u.state !== "Sleep" && !u.insideBuildingId) { wokeCold = true; break; }
      if (u.insideBuildingId || u.state !== "Sleep") break; }
    return { w, u, cl, wokeCold, minB, t };
  };
  const a = run(true);
  assert.equal(a.wokeCold, false, "꽁꽁 전엔 추워도 깨지 않음");
  assert.ok(a.minB <= CLIM.FREEZE_AT + 0.01, `체온이 꽁꽁까지 떨어짐(가장 낮음 ${a.minB.toFixed(2)})`);
  assert.equal(a.u.insideBuildingId, a.cl?.id, "응급실로 실려 감(새벽 2시, 병원 영업시간 밖이어도)");
  assert.equal(a.u.sick?.kind, "cold", "감기에 걸린 채");
  const b = run(false);
  assert.notEqual(b.u.state, "Sleep", "병원이 없으면 깨어남");
  assert.ok(b.u.goFor === "warm" || b.u.insideBuildingId, "몸 녹이러 감");
});
