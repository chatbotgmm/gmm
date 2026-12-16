// ⭐ 유명한 마을 속도(tools/famesim.mjs로 맞춘 숫자): 별 문턱 · 첫 손님은 짧게 머묾(첫날 ★1이 5~7분) · 옛 저장 옮기기 평판은 새 문턱을 따름 · 속도 재기 도구
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as FA from "../src/world/fame.js";
import * as GU from "../src/world/guests.js";
import { FIRST_SLOT } from "../src/world/boats.js";
import { simulate, famesimTable, PROFILES } from "../tools/famesim.mjs";

test("별 문턱: ★1은 2(사용자 결정 「비평의 ★1 조건 그대로」) · 갈수록 커짐 · 옛 등급 옮기기 평판은 그 별의 문턱(★1은 3)", () => {
  const need = FA.STARS.map(s => s.need);
  assert.equal(need[0], 0); assert.equal(need[1], 2);
  for (let n = 2; n <= FA.MAX_STARS; n++) assert.ok(need[n] > need[n - 1] * 1.5, `★${n} ${need[n]}`);
  assert.deepEqual(FA.MIGRATE_REP, [0, 3, need[2], need[3]]);
  for (let r = 1; r <= 3; r++) assert.ok(FA.MIGRATE_REP[r] >= need[r], `rank ${r}: 옮긴 평판이 그 별 문턱 이상`);
});

test("첫 손님: 다 이뤘으면 STAY_FIRST초 뒤 떠날 준비(다른 손님은 그대로 300·600초)", () => {
  assert.ok(GU.STAY_FIRST < GU.STAY_DAY);
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.boatClock = { key: "2026-11-28", hour: 14 }; w.stepBoats(0);
  const [g] = w.boatArrive(FIRST_SLOT, 1, { first: true }); assert.ok(g?.first, "첫 배 손님");
  assert.equal(GU.stayNeed(g), g.bed ? GU.STAY_BED : GU.STAY_DAY, "다 못 이뤘으면 보통 손님과 같음");
  g.wishes.forEach(x => { x.done = true; }); assert.equal(GU.stayNeed(g), GU.STAY_FIRST);
  const [h] = w.boatArrive("2026-11-29", 1); h.wishes.forEach(x => { x.done = true; }); assert.equal(GU.stayNeed(h), GU.STAY_DAY, "보통 손님은 다 이뤄도 300초");
  // 저장해도 첫 손님 표시가 남음
  const back = World.fromJSON(JSON.parse(JSON.stringify(w.serialize(Date.now()))), seededRandom(1)); const g2 = back.guests.find(o => o.gid === g.gid);
  assert.ok(g2?.first); assert.equal(GU.stayNeed(g2), GU.STAY_FIRST);
});

test("속도 재기(tools/famesim.mjs): 가볍게 하는 플레이어 첫날 ★1이 5~7분 · 표는 별마다 가운데 날", () => {
  assert.deepEqual(Object.keys(PROFILES).sort(), ["heavy", "light"]);
  const r = simulate("light", 1, 1); assert.match(r.at[1] || "", /^d1 /, "첫날 ★1");
  const min = parseFloat(r.at[1].slice(3)); assert.ok(min >= 5 && min <= 7, `★1 ${min}분`);
  const fake = (seed, at) => ({ profile: "light", seed, at, rows: [{ stars: 3 }], stat: { perDay: 1, repPerGuest: 2 } });
  const t = famesimTable([fake(1, { 1: "d1 5.5분", 3: "d12" }), fake(2, { 1: "d1 6.1분", 3: "d16" }), fake(3, { 1: "d1 5.9분" })], 45);
  assert.match(t, /\| light \| 5\.9분 \(5\.5~6\.1\) \| 45일 안 됨 \| 16일 \(12~45\+\) \|/);
});
