// ⭐ 별(world/fame.js): 별 표 · 조건 기억 · 별이 내려가지 않음 · 평판 출처 · rank = min(3, 별) · 월드 난수를 쓰지 않음
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as FA from "../src/world/fame.js";
import { STAR_NAMES, STAR_REQ_TEXT } from "../src/data/guests.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
/** (cx, cz) 둘레에서 놓을 수 있는 첫 자리에 놓음 */
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 40; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };

test("별 표: 문턱 0·2·20·90·180·300(tools/famesim.mjs로 맞춤), 이름은 data/guests.js, 해금은 ★1~3만 · 조건 글은 18자 안쪽, 괄호 없음", () => {
  assert.equal(FA.STARS.length, 6); assert.equal(FA.MAX_STARS, 5);
  assert.deepEqual(FA.STARS.map(s => s.need), [0, 2, 20, 90, 180, 300]);
  assert.deepEqual(FA.STARS.map(s => s.name), STAR_NAMES);
  for (const id of ["cafe", "clinic", "fountain"]) assert.ok(FA.STARS[1].unlock.includes(id), id);
  for (const s of FA.STARS) assert.ok(!s.unlock.includes("windmill"), `★${s.n}: 풍차는 처음부터(★0) 지을 수 있어 별 해금에 없음`);
  for (const id of ["shop", "post", "aquarium", "hospital"]) assert.ok(FA.STARS[2].unlock.includes(id), id);
  assert.deepEqual([...FA.STARS[3].unlock].sort(), ["airshipDock", "embassy", "manor", "museum", "stoneHead", "townHall", "tradePort"]);   // 사용자 모델 15개 중 ★3 다섯(tests/models15.test.js)
  assert.deepEqual(FA.STARS[4].unlock, []); assert.deepEqual(FA.STARS[5].unlock, []);
  for (const [id, t] of Object.entries(STAR_REQ_TEXT)) { assert.ok(t.label.length <= 18, id); assert.doesNotMatch(t.label, /[()（）\d]/, `${id}: 괄호·숫자 없음`); }
  assert.equal(FA.starsText(2), "★★☆☆☆"); assert.equal(FA.starsText(0), "☆☆☆☆☆"); assert.equal(FA.starsText(9), "★★★★★");
});

test("손님 조건: 2단계부터 손님 조건이 들어감(★1 첫 손님) · 끄면 ★1 첫 손님만 소원으로 대신함 · 비평 숫자(★1 갈매미 2·장식 1, ★5 모습 7종)", () => {
  assert.equal(FA.GUESTS_READY, true);
  assert.deepEqual(FA.liveReqs(1).map(r => [r.id, r.kind, r.need]), [["s1.guest", "hosted", 1], ["s1.gulls", "gulls", 2], ["s1.deco", "deco", 1]]);
  assert.deepEqual(FA.liveReqs(1, false).map(r => r.id), ["s1.guest.p", "s1.gulls", "s1.deco"]);
  assert.deepEqual(FA.liveReqs(2).map(r => r.id), ["s2.kinds", "s2.plaza", "s2.wishes", "s2.evolved"], "평균 만족 대신 소원 세 번");
  assert.ok(FA.liveReqs(3).some(r => r.id === "s3.delight")); assert.ok(!FA.liveReqs(3, false).some(r => r.id === "s3.delight"));
  assert.ok(FA.liveReqs(4).some(r => r.id === "s4.settled")); assert.ok(FA.liveReqs(5).some(r => r.id === "s5.kinds"));
  assert.equal(FA.liveReqs(5).find(r => r.id === "s5.forms").need, 7);
  for (let n = 1; n <= 5; n++) assert.ok(FA.liveReqs(n, false).length >= 2 && FA.liveReqs(n).length <= 4, `★${n} 조건 2~4줄`);
});

test("첫 별: 첫 손님 · 갈매미 둘 · 장식 하나 · 평판 2 → ★1, rank 1, 축하금, starUp 한 번 · 다시 판정해도 그대로", () => {
  const w = fresh(), ev = []; w.on("starUp", e => ev.push(e));
  w.stepStars(); assert.equal(w.fame.stars, 0);
  w.addUnitByName("미니"); assert.ok(placeNear(w, "bench")); w.stepStars();
  assert.equal(w.fame.met["s1.gulls"], true); assert.equal(w.fame.met["s1.deco"], true); assert.equal(w.fame.stars, 0, "첫 손님과 평판이 아직");
  w.fame.hosted = 1; w.fameOf("wishDone"); w.stepStars(); assert.equal(w.fame.stars, 0, "평판 1 < 2"); assert.equal(w.fame.met["s1.guest"], true);
  w.fameOf("wishDone"); const coins = w.units.map(u => u.coins || 0); w.stepStars();
  assert.equal(w.fame.stars, 1); assert.equal(w.rank, 1); assert.equal(ev.length, 1); assert.equal(ev[0].stars, 1); assert.deepEqual(ev[0].unlock, FA.STARS[1].unlock);
  w.units.forEach((u, i) => assert.equal(u.coins, coins[i] + 5));
  assert.equal(w.fame.starDay[1], 1, "오른 마을 날");
  w.stepStars(); assert.equal(ev.length, 1, "두 번 오르지 않음");
});

test("조건은 한 번 참이면 기억 · 장식을 치우고 갈매미가 줄어도 별은 내려가지 않음 · 평판은 내려가지 않음", () => {
  const w = fresh(); w.addUnitByName("미니"); const b = placeNear(w, "flowerbed"); w.stepStars();
  assert.ok(w.fame.met["s1.deco"]); w.removeBuilding(b.id); assert.equal(FA.decoCount(w), 0); w.stepStars(); assert.ok(w.fame.met["s1.deco"], "치워도 기억");
  w.fame.rep = 2; w.fame.hosted = 1; w.stepStars(); assert.equal(w.fame.stars, 1);
  w.units.pop(); w.fame.hosted = 0; w.stepStars(); assert.equal(w.fame.stars, 1, "내려가지 않음"); assert.equal(w.rank, 1);
  assert.equal(FA.addRep(w.fame, -5), 2, "음수는 무시");
});

test("한 번에 여러 별: 조건을 다 기억하고 평판이 넘으면 차례로 오르고 알림도 별마다 · rank는 3에서 멈춤", () => {
  const w = fresh(), ev = []; w.on("starUp", e => ev.push(e.stars));
  for (let n = 1; n <= 5; n++) for (const r of FA.liveReqs(n)) w.fame.met[r.id] = true;
  w.fame.rep = FA.STARS[4].need; w.stepStars(); assert.deepEqual(ev, [1, 2, 3, 4]); assert.equal(w.rank, 3, "★4여도 rank 3");
  w.fame.rep = FA.STARS[5].need - 1; w.stepStars(); assert.equal(w.fame.stars, 4);
  w.fame.rep = FA.STARS[5].need; w.stepStars(); assert.equal(w.fame.stars, 5); assert.equal(w.rank, 3); assert.equal(FA.nextStarInfo(w), null);
  assert.equal(FA.rankOfStars(5), 3); assert.equal(FA.rankOfStars(2), 2); assert.equal(FA.rankOfStars(0), 0);
  const r2 = fresh(); r2.rank = 2; r2.fame.stars = 0; r2.stepStars(); assert.equal(r2.rank, 2, "rank는 별 때문에 내려가지 않음(시험·옛 저장)");
});

test("평판 출처: 주민 소원 +1 · 축제 +3(연 축제 수도) · 이야기 고치기 +2 · 다른 일은 0", () => {
  const w = fresh();
  w.fameOf("wishDone"); assert.equal(w.fame.rep, 1);
  w.fameOf("festivalEnd"); assert.equal(w.fame.rep, 4); assert.equal(w.fame.festivals, 1);
  w.fameOf("storyRestore"); assert.equal(w.fame.rep, 6);
  for (const ev of ["pet", "fish", "gift", "buildingDone", "evolve"]) w.fameOf(ev, {}); assert.equal(w.fame.rep, 6);
  // 실제 알림 길로도: emit이 fameOf를 부름
  const before = w.fame.rep; w.emit("festivalEnd", { key: "2026-autumn", def: { name: "가을 달맞이 축제", icon: "🎃" }, item: null, n: 0, who: [] }); assert.equal(w.fame.rep, before + 3);
});

test("셈: 건물 종류는 장식·은행을 빼고 · 꾸민 광장은 장식 넷이 여섯 칸 안에 · 떨어진 무리는 따로 셈 · 변신한 갈매미", () => {
  const w = fresh(); const k0 = FA.buildingKinds(w);
  assert.ok(placeNear(w, "market")); assert.equal(FA.buildingKinds(w), k0 + 1);
  assert.ok(placeNear(w, "bench")); assert.equal(FA.buildingKinds(w), k0 + 1, "장식은 종류에 안 셈");
  for (let i = 0; i < 3; i++) assert.ok(placeNear(w, i % 2 ? "flowerbed" : "bench"));
  assert.equal(FA.decoCount(w), 4); assert.equal(FA.plazaCount(w), 1); assert.equal(FA.decoClusters(w)[0], 4);
  const far = { x: w.center.x + 22, z: w.center.z + 4 }; let n = 0;
  for (let i = 0; i < 3; i++) if (placeNear(w, "bench", far.x, far.z)) n++;
  assert.equal(n, 3); assert.equal(FA.plazaCount(w), 1, "멀리 셋은 아직 광장 아님"); assert.deepEqual(FA.decoClusters(w).slice(0, 2), [4, 3]);
  assert.ok(placeNear(w, "flowerbed", far.x, far.z)); assert.equal(FA.plazaCount(w), 2);
  assert.equal(FA.evolvedCount(w), 0); w.units[0].form = "물방울"; assert.equal(FA.evolvedCount(w), 1);
});

test("결정성: 별 판정은 월드 난수(w.rnd · wrnd)를 쓰지 않음", () => {
  const a = fresh(11), b = fresh(11);
  a.addUnitByName("미니"); b.addUnitByName("미니"); placeNear(a, "bench"); placeNear(b, "bench");
  for (let i = 0; i < 50; i++) { a.fame.rep += 1; a.fame.hosted = i; a.stepStars(); }
  assert.ok(a.fame.stars >= 1);
  assert.equal(a.rnd(), b.rnd()); assert.equal(a.wrnd(), b.wrnd());
});

test("검토: 축제 소원은 축제 끝 +3으로만 셈(소원 +1과 겹치지 않음) · 장식 무리 셈은 장식이 바뀌면 다시 셈", () => {
  const w = fresh();
  w.emit("wishDone", { wish: { id: "festival", unitId: w.units[0].unitId }, u: w.units[0], def: { id: "festival", text: "축제 하자!", icon: "🎉" } });
  assert.equal(w.fame.rep, 0, "축제 소원 자체는 0");
  w.fameOf("wishDone", { wish: { id: "market" } }); assert.equal(w.fame.rep, 1);
  for (let i = 0; i < 4; i++) assert.ok(placeNear(w, "flowerbed"));
  assert.equal(FA.plazaCount(w), 1); assert.deepEqual(FA.decoClusters(w), [4]);
  const one = [...w.buildings.values()].find(b => b.defId === "flowerbed"); w.removeBuilding?.(one.id) ?? w.buildings.delete(one.id);
  assert.deepEqual(FA.decoClusters(w), [3], "치우면 다시 셈"); assert.equal(FA.plazaCount(w), 0);
  const a = FA.decoClusters(w); a.push(99); assert.deepEqual(FA.decoClusters(w), [3], "돌려준 배열을 고쳐도 기억은 그대로");
});
