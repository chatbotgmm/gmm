// ⭐ 옛 저장 옮기기: 등급(rank 0~3)만 있는 저장 → 별·평판, 해금·물가 배수 그대로, 축제 수 옮김, 다시 저장해도 rank를 씀(옛 클라이언트 호환)
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as FA from "../src/world/fame.js";

const town = () => { const w = World.create(7, seededRandom(4), { wild: true, firstGull: true }); w.instantBuild = true; w.addUnitByName("목수"); w.addUnitByName("미니"); return w; };
/** 등급만 있던 시절의 저장처럼: fame을 지우고 rank를 넣음 */
const oldSave = (w, rank, extra = {}) => { const j = JSON.parse(JSON.stringify(w.serialize(1))); delete j.fame; j.rank = rank; Object.assign(j, extra); return j; };

test("fameFromSave: fame 없음 → 별 = 등급, 평판 = 0·3 그리고 ★2·★3 문턱, 축제 수 = 도장 수, 기억한 조건은 비움", () => {
  for (let r = 0; r <= 3; r++) { const f = FA.fameFromSave(undefined, { rank: r }); assert.equal(f.stars, r); assert.equal(f.rep, FA.MIGRATE_REP[r]); assert.deepEqual(f.met, {}); assert.equal(f.festivals, 0); }
  assert.deepEqual(FA.MIGRATE_REP, [0, 3, FA.STARS[2].need, FA.STARS[3].need]);
  assert.equal(FA.fameFromSave(null, { rank: 9 }).stars, 3, "등급은 3까지");
  assert.equal(FA.fameFromSave(undefined, { rank: 1, festivals: { "2026-summer": true, "2026-autumn": true } }).festivals, 2);
  assert.ok(FA.fameFromSave(undefined, { rank: 1 }).rep >= FA.STARS[1].need, "★1 문턱이 2로 내려가 옮긴 평판이 넘침 없이 맞음");
});

test("fameFromSave: 이상한 값은 걸러 냄(모르는 조건 · 음수 · 긴 섬 이름 · 별 5 넘음)", () => {
  const f = FA.fameFromSave({ rep: -4, stars: 12, met: { "s2.plaza": true, "nope": true, "s1.deco": 1 }, festivals: "3", islandName: "  아주아주긴섬이름이에요  ", kinds: { traveler: 1 } });
  assert.equal(f.rep, 0); assert.equal(f.stars, 5); assert.deepEqual(f.met, { "s2.plaza": true });
  assert.equal(f.festivals, 3); assert.equal(f.islandName, "아주아주긴섬이름"); assert.deepEqual(f.kinds, { traveler: true });
  assert.deepEqual(FA.fameFromSave(FA.fameToSave(f)), f, "저장 모양 그대로 돌아옴");
});

test("옛 저장 rank 0~3 → 불러오면 같은 해금 · 같은 물가 배수 · rank 그대로 · 다시 저장하면 fame과 rank를 함께", () => {
  for (let r = 0; r <= 3; r++) {
    const w = town(); w.rank = r; const pi0 = w.priceInfo(), shop0 = w.check("shop", w.center.x + 9, w.center.z + 9, 0).reason;
    if (r < 2) assert.match(shop0, /별 2개 마을이 되면/); else assert.doesNotMatch(shop0 || "", /별 \d개 마을/);
    const b = World.fromJSON(oldSave(w, r), seededRandom(2));
    assert.equal(b.fame.stars, r, `rank ${r}`); assert.equal(b.fame.rep, FA.MIGRATE_REP[r]); assert.equal(b.rank, r);
    assert.deepEqual(b.priceInfo(), pi0, "물가 배수 그대로");
    assert.equal(b.check("shop", b.center.x + 9, b.center.z + 9, 0).reason, shop0, "잡화점 해금 그대로");
    const j2 = JSON.parse(JSON.stringify(b.serialize(2)));
    assert.equal(j2.rank, r, "rank를 계속 씀(옛 클라이언트)"); assert.equal(j2.fame.stars, r);
    const c = World.fromJSON(j2, seededRandom(3)); assert.deepEqual(c.fame, b.fame, "왕복"); assert.equal(c.rank, r);
  }
});

test("옛 저장: 이번 계절 축제를 이미 연 섬은 ★3 「축제 한 번」을 바로 채움 · 지금 참인 조건은 첫 판정에서 기억", () => {
  const w = town(); w.rank = 2;
  const b = World.fromJSON(oldSave(w, 2, { festivals: { "2026-autumn": true } }), seededRandom(2));
  assert.equal(b.fame.festivals, 1); assert.deepEqual(b.fame.met, {});
  b.stepStars(); assert.equal(b.fame.met["s3.festival"], true, "축제 수가 옮겨 와서 ★3 조건이 참");
  assert.equal(b.fame.stars, 2, "다른 조건이 남아 별은 그대로");
});

test("옛 클라이언트가 새 저장을 열면(fame을 모름): rank만 읽어도 해금이 같음 · 새 클라이언트가 그 저장을 다시 열면 rank에서 다시 옮김", () => {
  const w = town(); for (let n = 1; n <= 2; n++) for (const r of FA.liveReqs(n)) w.fame.met[r.id] = true; w.fame.rep = 20; w.stepStars();
  assert.equal(w.fame.stars, 2); const j = JSON.parse(JSON.stringify(w.serialize(1))); assert.equal(j.rank, 2);
  delete j.fame; const b = World.fromJSON(j, seededRandom(1)); assert.equal(b.fame.stars, 2); assert.equal(b.rank, 2);
});
