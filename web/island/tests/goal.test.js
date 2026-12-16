// 🎯 다음 목표 한 줄(ui/goalLine.js): 고르는 차례 · 손쓸 수 없는 것 거르기 · 흔들리지 않음 · 이루면 ✓ · 숨은 숫자(평판) 안 보임 · 글 규칙
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as FA from "../src/world/fame.js";
import { pickGoal, goalStatus, goalLineText, goalListHtml, goalCandidates } from "../src/ui/goalLine.js";
import { GOAL_TEXT } from "../src/data/guests.js";

const fresh = () => { const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 40; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };
const wishOf = (w, u, id = "market") => { const x = { id, unitId: u.unitId, base: 0, age: 0 }; w.wishes.push(x); return x; };
/** 줄 글 규칙: 괄호 없음, 가운뎃점 2개까지 */
const tidy = t => { assert.doesNotMatch(t, /[()]/, t); assert.ok((t.match(/·/g) || []).length <= 2, t); };

test("새 섬: 다음 별의 손쓸 수 있는 조건 가운데 많이 나아간 것 → 갈매미 식구 1/2, 그다음 장식 짓기 · 줄은 「★1까지 🌷 장식 짓기 0/1 ›」, 휴대폰은 앞을 뺌", () => {
  const w = fresh(), g0 = pickGoal(w);
  assert.equal(g0.req, "s1.gulls"); assert.equal(goalLineText(g0), "★1까지  🐦 갈매미 식구 늘리기  1/2 ›");
  w.fame.met["s1.gulls"] = true; const g = pickGoal(w);
  assert.equal(g.kind, "star"); assert.equal(g.req, "s1.deco"); assert.equal(g.star, 1);
  assert.equal(goalLineText(g), "★1까지  🌷 장식 짓기  0/1 ›");
  assert.equal(goalLineText(g, { small: true }), "🌷 장식 짓기  0/1 ›");
  tidy(goalLineText(g));
});

test("차례: 별 조건이 절반 미만이고 소원이 있으면 소원 먼저 · 절반 넘은 별 조건이 있으면 그것 먼저", () => {
  const w = fresh(), u = w.units[0]; wishOf(w, u); w.fame.met["s1.gulls"] = true;
  let g = pickGoal(w); assert.equal(g.kind, "wish"); assert.match(goalLineText(g), new RegExp(`^${g.icon} ${u.name}: `)); tidy(goalLineText(g));
  // 장식이 절반 넘게 찬 ★2 조건(꾸민 광장 2/4 = 0.5)이 있으면 그쪽
  for (let n = 1; n <= 1; n++) for (const r of FA.liveReqs(n)) w.fame.met[r.id] = true; w.fame.stars = 1;
  placeNear(w, "bench"); placeNear(w, "flowerbed");
  g = pickGoal(w); assert.equal(g.kind, "star"); assert.equal(g.req, "s2.plaza"); assert.equal(g.have, 2);
});

test("흔들리지 않음: 고른 목표는 이뤄지거나 없어질 때까지 그대로 → 이루면 done(✓ 줄) → 다음 목표로", () => {
  const w = fresh(), u = w.units[0]; w.fame.met["s1.gulls"] = true;
  const g1 = pickGoal(w); assert.equal(g1.req, "s1.deco");
  wishOf(w, u); const g2 = pickGoal(w, g1); assert.equal(g2.id, g1.id, "소원이 새로 와도 고른 목표를 바꾸지 않음");
  assert.equal(goalStatus(w, g2), "ok");
  placeNear(w, "bench"); w.stepStars(); assert.equal(goalStatus(w, g2), "done");
  assert.equal(goalLineText(g2, { done: true }), "✓ ★1까지  🌷 장식 짓기  1/1 ›");
  const g3 = pickGoal(w, g2); assert.notEqual(g3.id, g2.id); assert.equal(g3.kind, "wish", "다음은 소원");
  // 소원: 들어주면 done, 접으면 gone
  w.wishes.length = 0; w.wishDone++; assert.equal(goalStatus(w, g3), "done");
  const g4 = { ...g3, wd: w.wishDone }; assert.equal(goalStatus(w, g4), "gone", "이룬 수가 안 늘었으면 접은 것");
});

test("손쓸 수 없는 것만 남으면 「기다리면 돼요」 말투 · 남은 개수 · 평판만 모자라면 「손님을 더 맞이해요」(평판 숫자는 안 보임)", () => {
  const w = fresh(); w.fame.stars = 1; w.rank = 1;
  for (const r of FA.liveReqs(2)) if (r.id !== "s2.evolved") w.fame.met[r.id] = true;
  let g = pickGoal(w); assert.equal(g.kind, "wait"); assert.equal(g.label, GOAL_TEXT.waitEvolve); assert.equal(g.left, 1);
  assert.equal(goalLineText(g), "🌱 변신을 기다리는 중  ★2까지 1개 남음 ›"); assert.equal(goalStatus(w, g), "gone", "기다림 줄은 늘 다시 고름");
  w.fame.met["s2.evolved"] = true; w.fame.rep = 7;
  g = pickGoal(w); assert.equal(g.id, "rep"); assert.equal(g.label, GOAL_TEXT.repGuests);
  const line = goalLineText(g); assert.doesNotMatch(line, new RegExp(`평판|\\b7\\b|${FA.STARS[2].need}`), "평판 숫자를 보이지 않음"); tidy(line);
  w.fame.rep = FA.STARS[2].need; g = pickGoal(w); assert.equal(g.id, "ready"); assert.match(goalLineText(g), /★2 준비됐어요/);
  w.fame.stars = 5; g = pickGoal(w); assert.equal(g.id, "top"); assert.match(goalLineText(g), new RegExp(GOAL_TEXT.top));
});

test("후보: 다 오른 섬은 별 후보 없음 · 이미 채운 조건은 후보에서 빠짐 · act는 조건마다", () => {
  const w = fresh(), c = goalCandidates(w);
  assert.deepEqual(c.S.map(g => g.req).sort(), ["s1.deco", "s1.gulls", "s1.guest"].sort());
  assert.equal(c.S.find(g => g.req === "s1.guest").act, false, "첫 손님은 배를 기다림");
  assert.equal(c.S.find(g => g.req === "s1.deco").act, true);
  w.fame.met["s1.deco"] = true; assert.ok(!goalCandidates(w).S.some(g => g.req === "s1.deco"));
  w.fame.stars = 5; assert.deepEqual(goalCandidates(w).S, []); assert.equal(goalCandidates(w).info, null);
});

test("목표 목록: ★까지 조건 줄(✓·막대) · 평판은 안 보임 · 다 모으면 유명한 마을", () => {
  const w = fresh(); placeNear(w, "bench"); w.stepStars();
  const h = goalListHtml(w);
  assert.match(h, /🎯 ★1까지/); assert.equal((h.match(/class="dreq/g) || []).length, 3); assert.match(h, /dreq done" data-goal="s1.deco"/);
  assert.doesNotMatch(h, /평판/); assert.doesNotMatch(h, /[()]/);
  w.fame.stars = 5; assert.match(goalListHtml(w), new RegExp(GOAL_TEXT.top));
});

test("검토: 기다림 줄은 조건마다 기다림 말 · 모습 조건은 변신 기다림 · 빈 소원이 없으면 소원 기다림 · 휴대폰은 「★N까지」를 뺌", () => {
  const w = fresh(); w.fame.stars = 2; w.rank = 2;
  for (const r of FA.liveReqs(3)) if (r.id !== "s3.forms") w.fame.met[r.id] = true;
  let g = pickGoal(w); assert.equal(g.kind, "wait"); assert.equal(g.label, GOAL_TEXT.waitEvolve, "모습 N종은 변신으로 늘어남");
  assert.equal(goalLineText(g, { small: true }), "🌱 변신을 기다리는 중  1개 남음 ›", "아이콘도 기다리는 것으로");
  const w2 = fresh(); w2.addUnitByName("미니"); placeNear(w2, "bench"); w2.stepStars();
  w2.wishes.length = 0; g = pickGoal(w2); assert.equal(g.kind, "wait"); assert.equal(g.label, GOAL_TEXT.waitBoat, "첫 손님은 배를 기다림");
  for (const t of [goalLineText(g), goalLineText(g, { small: true })]) { tidy(t); assert.ok([...t].length <= 26, t); }
  w2.fame.stars = 1; w2.rank = 1; for (const r of FA.liveReqs(2)) if (r.id !== "s2.wishes") w2.fame.met[r.id] = true;
  g = pickGoal(w2); assert.equal(g.kind, "wait"); assert.equal(g.label, GOAL_TEXT.waitWish, "빈 소원이 없으면 소원 기다림");
  for (const t of [goalLineText(g), goalLineText(g, { small: true })]) { tidy(t); assert.ok([...t].length <= 26, t); }
});

test("검토: 집이 모자라도 갈매미 식구 늘리기는 손쓸 수 있음(집을 지으면 됨)", () => {
  const w = fresh(); const i = w.summonInfo(); assert.equal(i.can, false); assert.equal(i.needHouse, true);
  assert.equal(goalCandidates(w).S.find(g => g.req === "s1.gulls").act, true);
});
