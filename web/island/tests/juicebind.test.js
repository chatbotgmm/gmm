// 게임 주스가 시뮬을 건드리지 않는지(ui/juiceRules.js juBind + JuQueue): 같은 씨앗의 월드 둘 중 하나에만 주스를 붙여 돌려도 저장이 같고,
// 주스 리스너가 예외를 던져도 World.emit 뒤의 오늘의 부탁·이야기 셈이 끊기지 않음. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { checkPlacement } from "../src/world/placement.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { juBind, JuQueue, JU_EVENTS } from "../src/ui/juiceRules.js";

const spotFor = (w, d) => { const c = w.center;
  for (let r = 4; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + 6 + Math.cos(a) * r), z = Math.floor(c.z + 9 + Math.sin(a) * r); if (checkPlacement(w.grid, BUILDINGS[d], x, z, 0, w.units).ok) return [x, z]; }
  return null; };
/** 같은 이야기: 소환 둘(목수·건축가) → 집 짓기(설계비) → 나무 베기 → 다 짓기 → 또 소환 → 오래 돌리기 */
function play(w, steps = 2000) {
  w.realNow = () => 1_700_000_000_000; w.setDay("2026-11-28");
  for (let i = 0; i < steps; i++) {
    if (i === 10) w.summon();
    if (i === 11) w.summon();   // 첫 갈매미는 목수, 둘째가 집을 짓는 건축가(구제 규칙, population.js)
    if (i === 120) { const s = spotFor(w, "house"); if (s) w.placeBuilding("house", s[0], s[1], 0); }
    if (i === 400) { const u = w.units[0], t = w.trees?.find(t => t.alive !== false); if (u && t) for (let k = 0; k < 3; k++) w.hitTree(t, u); }
    if (i === 700) w.finishAll();
    if (i === 720) w.summon();
    if (i === 900) { const s = spotFor(w, "bench"); if (s) w.placeBuilding("bench", s[0], s[1], 0); }
    if (i === 1300) { const b = [...w.buildings.values()].find(b => b.defId === "bench"); if (b) w.removeBuilding(b.id); }   // 🧹 철거(buildingRemoved)
    w.update(1 / 30);
  }
  return JSON.stringify(w.serialize(1));
}

test("같은 씨앗: 주스(juBind + 큐)를 붙인 월드와 안 붙인 월드의 2000스텝 뒤 저장이 같음", () => {
  const plain = play(World.create(7, seededRandom(5), { wild: true }));
  const w = World.create(7, seededRandom(5), { wild: true }), q = new JuQueue(64), seen = new Map();
  const off = juBind(w, (key, id, x, z, s, h) => { q.push(key, id, x, z, 0, s, h); seen.set(key, (seen.get(key) || 0) + 1); });
  const juiced = play(w);
  assert.equal(juiced, plain, "저장이 같아야 함");
  assert.ok(seen.get("unitAdded") >= 2 && seen.get("buildingAdded") >= 1 && seen.get("buildingDone") >= 1 && seen.get("buildingRemoved") >= 1, `사건을 받음 ${JSON.stringify([...seen])}`);
  off(); for (const ev of Object.keys(JU_EVENTS)) assert.equal((w.listeners[ev] || []).length, (World.create(7, seededRandom(5), { wild: true }).listeners[ev] || []).length, `구독 해제 ${ev}`);
});

test("주스 리스너가 예외를 던져도 emit 뒤 오늘의 부탁·이야기 셈이 그대로(try/catch)", () => {
  const warn = console.warn; console.warn = () => {};
  try {
    const a = World.create(7, seededRandom(9), { wild: true }), b = World.create(7, seededRandom(9), { wild: true });
    let thrown = 0; juBind(b, () => { thrown++; throw new Error("주스 실패"); });
    const pa = play(a, 900), pb = play(b, 900);
    assert.ok(thrown >= 3, `예외를 던짐 ${thrown}`);
    assert.equal(pb, pa, "저장(오늘의 부탁 진행·이야기·소식 포함)이 같음");
    assert.deepEqual(b.daily, a.daily);
  } finally { console.warn = warn; }
});

test("⏩ ×3 흉내: 한 프레임에 사건이 쏟아져도 큐는 고정 크기로 오래된 것만 버림", () => {
  const w = World.create(7, seededRandom(2), { wild: true }), q = new JuQueue(64), buf = q.buf; juBind(w, (k, id, x, z) => q.push(k, id, x, z, 0));
  for (let i = 0; i < 300; i++) w.emit("buildingDone", { id: `b${i}`, x: i, z: 0 });
  assert.equal(q.size, 64); assert.equal(q.buf, buf); assert.equal(q.dropped, 236);
});

test("철거 사건: 칸 가운데·큰 변만 큐에(뷰·건물 참조 없음) · 손으로 부른 망치질도 쌓기만", () => {
  const w = World.create(7, seededRandom(4), { wild: true }), q = new JuQueue(8), got = [];
  juBind(w, (k, id, x, z, s, h) => { got.push([k, id, x, z, s]); q.push(k, id, x, z, 0, s, h); });
  w.summon(); w.summon(); const sp = spotFor(w, "house"); assert.ok(sp, "자리"); const r = w.placeBuilding("house", sp[0], sp[1], 0); assert.ok(r.ok, r.reason);   // 건축 갈매미가 있어야 지음
  const b = r.building, fp = BUILDINGS.house.footprint;
  w.removeBuilding(b.id);
  const rm = got.find(g => g[0] === "buildingRemoved"); assert.ok(rm, "철거 사건");
  assert.equal(rm[1], b.id); assert.equal(rm[2], sp[0] + fp.w / 2); assert.equal(rm[3], sp[1] + fp.d / 2); assert.equal(rm[4], Math.max(fp.w, fp.d));
  for (const r of q.buf) for (const v of Object.values(r)) assert.ok(v === null || typeof v !== "object", "큐 칸에는 글·숫자만");
});
