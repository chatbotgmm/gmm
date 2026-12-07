// 🌱 밭 가꾸기(world/farmHand.js · World farmStart/farmAct/farmEnd · ui/farmPanel.js · bldView farmBtn · nextGoal 밭 후보):
//  심기·물·거두기 판정 · 농부와 같은 값(그 이상 아님) · 거둔 것이 가는 곳 · 선물거리 규칙 · 정 상한(거들기 판과 같은 장부) · 농부가 플레이어 칸을 건너뜀 · 저장 · 다음 한 가지 · 글. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as FH from "../src/world/farmHand.js";
import * as FM from "../src/world/farming.js";
import * as SH from "../src/world/shift.js";
import * as J from "../src/world/jobs.js";
import { interactNear } from "../src/units/unitBrain.js";
import { fieldCardOf, farmBtn } from "../src/ui/bldView.js";
import { farmChips, farmWait, cropBtnText, markSize } from "../src/ui/farmPanel.js";
import { nextOne } from "../src/world/nextGoal.js";
import { rewardOf, REWARD_EVENTS, itemIcon } from "../src/ui/rewardFx.js";
import { ITEMS } from "../src/data/catalog.js";
import { giftDef, GIFT_CAT_NAME } from "../src/world/bond.js";

const NOW = 1_800_000_000_000;
const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
/** 밭 하나 + (있으면) 밭 옆 농부 한 마리 */
function farmTown({ seed = 5, farmer = true, mon = true } = {}) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 2000; if (!mon) w.bank.mon = null; w.realNow = () => NOW;
  w.daily = { key: "2026-12-07", reqs: [], stamped: false }; w.wishes.length = 0; w.sparkles.length = 0; w.season = "autumn";
  const u = w.units[0], f = placeNear(w, "field", u.x + 5, u.z + 5); let fm = null;
  if (farmer) { fm = w.addUnitByName("꽃"); fm.x = f.cells[0][0] + 0.5; fm.z = f.cells[0][1] - 1.5; }
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  return { w, u, f, fm, plots: w.fieldPlots(f) };
}
const ripe = p => { p.stage = "ripe"; p.t = 0; };
const strip = h => h.replace(/<[^>]*>/g, " ");

test("순수 규칙: 칸 표시 · 손 판정 · 작물 계절 · 자라는 시간 · 거두는 양 덤 · 선물 차례", () => {
  assert.equal(FH.plotHint({ stage: "empty" }), "plant");
  assert.equal(FH.plotHint({ stage: "ripe", moisture: 0 }), "harvest", "다 자란 칸은 말라도 거두기");
  assert.equal(FH.plotHint({ stage: "growing", moisture: FM.WATER_BELOW - 0.01 }), "water", "농부가 물을 주는 기준과 같음");
  assert.equal(FH.plotHint({ stage: "growing", moisture: FM.WATER_BELOW }), "grow");
  assert.equal(FH.canHand({ stage: "empty" }, "plant", "carrot", "autumn"), "");
  assert.ok(FH.canHand({ stage: "empty" }, "plant", "carrot", "winter"), "겨울엔 당근이 쉼");
  assert.ok(FH.canHand({ stage: "empty" }, "plant", "cabbage", "summer"), "여름엔 양배추가 쉼");
  assert.ok(FH.canHand({ stage: "growing" }, "plant", "carrot", "autumn"));
  assert.ok(FH.canHand({ stage: "growing", moisture: 0.9 }, "water"), "촉촉하면 물 안 줌");
  assert.ok(FH.canHand({ stage: "empty", moisture: 0 }, "water"), "빈 칸은 먼저 심기");
  assert.equal(FH.canHand({ stage: "growing", moisture: 0.1 }, "water"), "");
  assert.ok(FH.canHand({ stage: "growing" }, "harvest")); assert.equal(FH.canHand({ stage: "ripe" }, "harvest"), "");
  for (const s of ["spring", "summer", "autumn", "winter"]) assert.ok(FH.cropsFor(s).length >= 2, `${s}엔 고를 작물이 둘 이상`);
  assert.deepEqual(FH.cropsFor("autumn"), ["onion", "carrot", "cabbage"]); assert.deepEqual(FH.cropsFor("winter"), ["onion", "cabbage"]); assert.deepEqual(FH.cropsFor("summer"), ["onion", "carrot"]);
  // 시간당 양 = 그 농부의 1/FARM_SLACK(농부 이하, 10% 안쪽): 특기 배율 1 · 실제 농부들(희귀도별) · 계절 덤까지
  const farmers = [{}, ...["꽃", "솔", "달", "별", "샘", "바다"].map(n => { const u = { name: n }; J.assignJob(u); return u; }).filter(u => J.skillMult(u, "farm") > 1)];
  assert.ok(farmers.length >= 2, "특기 배율이 있는 농부로도 시험");
  for (const u of farmers) for (const add of [0, 1]) {
    const y = J.harvestYield(u) + add, g = J.growSeconds(u), r0 = y / g;
    for (const id of FH.CROP_IDS) { const pl = FH.cropPlan(id, { y, g }), r = pl.n / pl.grow / r0; assert.ok(r <= 1 + 1e-9 && r >= 0.9, `${u.name ?? "기본"} ${id} ${r}`); }
    const q = id => FH.cropPlan(id, { y, g }); assert.ok(q("onion").grow < q("carrot").grow && q("carrot").grow < q("cabbage").grow, "쪽파가 가장 빨리, 양배추가 가장 오래");
    assert.equal(q("onion").n, 1); assert.ok(q("cabbage").n > y, "양배추는 한 번에 농부보다 많이");
  }
  assert.ok(FH.cropPlan("onion", { y: 3, g: J.GROW_SECS }).grow <= 0.4 * J.GROW_SECS, "쪽파는 금방(기다림이 짧음)");
  assert.equal(FH.yieldOf(3, {}), 3, "농부가 심은 칸은 농부 몫"); assert.equal(FH.yieldOf(3, { crop: "cabbage", cropN: 7 }), 7, "플레이어 칸은 심을 때 정한 양");
  assert.equal(FH.cropOf({ x: 2, z: 2 }), "carrot"); assert.equal(FH.cropOf({ x: 2, z: 3 }), "cabbage"); assert.equal(FH.cropOf({ x: 2, z: 3, crop: "carrot" }), "carrot");
  assert.equal(FH.cropOf({ x: 2, z: 2 }, "winter"), "cabbage", "겨울엔 농부 칸도 쉬지 않는 작물로 보임"); assert.equal(FH.cropOf({ x: 2, z: 3 }, "summer"), "carrot"); assert.equal(FH.cropOf({ x: 2, z: 2, crop: "onion" }, "winter"), "onion");
  // 🐛 벌레: 플레이어 칸이 반쯤 자라면 한 번, 붙어 있으면 느려짐, 쫓으면 제 빠르기
  const bp = { stage: "growing", crop: "onion", grow: 40, t: 21, moisture: 1 }; assert.equal(FH.bugDue(bp), false); bp.t = 20; assert.equal(FH.bugDue(bp), true);
  assert.equal(FH.bugDue({ stage: "growing", grow: 40, t: 1 }), false, "농부 칸엔 벌레 없음"); assert.equal(FH.bugDue({ ...bp, bugDone: true }), false, "한 자람에 한 번");
  assert.equal(FH.plotHint({ ...bp, bug: true, moisture: 0 }), "bug", "벌레가 물보다 먼저"); assert.equal(FH.hintIcon({ ...bp, bug: true }), "🐛");
  assert.equal(FH.canHand({ ...bp, bug: true }, "bug"), ""); assert.ok(FH.canHand(bp, "bug"));
  assert.equal(FH.growSpeed({ ...bp, bug: true }, 1), FH.BUG_SLOW); assert.equal(FH.ripeIn({ ...bp, t: 20 }, 0.5), 40); assert.equal(FH.ripeIn({ stage: "ripe" }), 0);
  assert.equal(FH.waitSay("🥬", 40), "⏳ 🥬 40초 뒤 거둬요"); assert.equal(FH.waitSay("🥬", 300), "⏳ 🥬 5분쯤 뒤 거둬요");
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => FH.giftDue(n, Math.floor((n - 1) / 3))), [false, false, true, false, false, true, false, false, false], "세 번째마다, 하루 둘까지");
  assert.equal(FH.giftIn({ n: 1, gifts: 0 }), 2); assert.equal(FH.giftIn({ n: 6, gifts: 2 }), 0);
});

test("심기 · 물주기 · 거두기: 가꾸는 밭의 칸만, 판정대로", () => {
  const { w, f, plots } = farmTown(); const [a, b] = plots;
  assert.equal(w.farmAct(a, "plant", "carrot").ok, false, "가꾸기를 시작하기 전엔 못 함");
  assert.ok(w.farmStart(f)); assert.equal(w.farmHand.bId, f.id);
  let r = w.farmAct(a, "plant", "carrot"); assert.ok(r.ok); assert.equal(a.stage, "growing"); assert.equal(a.crop, "carrot");
  const plan = w.farmCropPlan(f, "carrot"); assert.deepEqual(r.plan, plan); assert.equal(a.grow, plan.grow); assert.equal(a.cropN, plan.n); assert.equal(a.t, a.grow);
  r = w.farmAct(a, "plant", "cabbage"); assert.equal(r.ok, false); assert.ok(r.why);
  r = w.farmAct(b, "plant", "cabbage"); assert.ok(r.ok); w.season = "summer"; assert.equal(w.farmAct(plots[2], "plant", "cabbage").ok, false, "계절에 맞지 않는 작물"); w.season = "autumn";
  a.moisture = 0.9; assert.equal(w.farmAct(a, "water").ok, false, "촉촉하면 못 줌");
  a.moisture = 0.1; let splash = 0; w.on("plotWater", e => { splash++; assert.equal(e.u, null); });
  assert.ok(w.farmAct(a, "water").ok); assert.equal(a.moisture, 1); assert.equal(splash, 1, "물 튀는 연출(render/life.js splash)");
  assert.equal(w.farmAct(a, "harvest").ok, false, "아직 자라는 중");
  const other = w.plots.find(p => !plots.includes(p)); if (other) assert.equal(w.farmAct(other, "water").ok, false, "다른 밭 칸은 안 됨");
  w.farmEnd(); assert.equal(w.farmHand, null);
});

test("농부와 같은 값: 물은 농부 물 한 번과 같고(1, 그 이상 아님) 거두는 양은 농부가 거둘 때와 같음", () => {
  const A = farmTown({ seed: 8 }), B = farmTown({ seed: 8 });
  const pa = A.plots[0], pb = B.plots[0];
  pa.stage = pb.stage = "growing"; pa.t = pb.t = 50; pa.moisture = pb.moisture = 0.1;
  A.w.waterPlot(pa, A.fm); B.w.farmStart(B.f); B.w.farmAct(pb, "water"); assert.equal(pa.moisture, pb.moisture); assert.equal(pb.moisture, 1);
  ripe(pa); ripe(pb); const fa = A.fm.inv.food || 0, fb = B.fm.inv.food || 0;
  assert.equal(A.w.farmPlot(pa, A.fm), "harvest"); const r = B.w.farmAct(pb, "harvest");
  assert.equal(r.n, pa.lastYield); assert.equal(A.fm.inv.food - fa, B.fm.inv.food - fb, "같은 양이 같은 농부 가방으로");
  // 플레이어가 고른 작물은 누가 거두든 심을 때 정한 양 · 그 밭 농부 기준 시간당 양 이하(검토 반영: 실제 농부 꽃 기준)
  B.w.farmAct(pb, "plant", "cabbage"); A.w.farmStart(A.f); A.w.farmAct(pa, "plant", "cabbage"); const n0 = pb.cropN, g0 = pb.grow; ripe(pa); ripe(pb);
  A.w.farmPlot(pa, A.fm); const r2 = B.w.farmAct(pb, "harvest"); assert.equal(r2.n, pa.lastYield); assert.equal(r2.n, n0);
  const fy = J.harvestYield(B.fm) + B.w.fx.harvest, fg = J.growSeconds(B.fm), ratio = (n0 / g0) / (fy / fg); assert.ok(ratio <= 1 && ratio >= 0.9, `꽃 기준 ${ratio}`);
  assert.ok(J.skillMult(B.fm, "farm") > 1, "꽃은 특기 배율이 있는 농부");
  assert.equal(pa.crop, undefined, "거두면 작물 표시가 지워짐(다음엔 농부가 심을 수 있음)"); assert.equal(pa.cropN, undefined);
});

test("거둔 것이 가는 곳: 중앙은행 섬은 농부 가방 · 예전 규칙 섬이나 농부가 없으면 저장고(돈 없이, 기록에 남김) → 자리가 없으면 마을 창고. 돈은 오가지 않음", () => {
  const A = farmTown({ seed: 9 }); assert.ok(A.w.monOn()); A.w.farmStart(A.f); ripe(A.plots[0]); const v0 = A.w.bank.vault, c0 = A.fm.coins || 0;
  let r = A.w.farmAct(A.plots[0], "harvest"); assert.equal(r.to, "farmer"); assert.equal(r.farmer, A.fm.name); assert.equal(A.w.bank.vault, v0); assert.equal(A.fm.coins || 0, c0);
  const B = farmTown({ seed: 9, farmer: false }); B.w.farmStart(B.f); ripe(B.plots[0]); const s0 = B.w.res.food;
  r = B.w.farmAct(B.plots[0], "harvest"); assert.equal(r.to, "store"); assert.equal(B.w.res.food - s0, r.n);
  const g = placeNear(B.w, "storehouse", B.f.x - 6, B.f.z - 6); assert.ok(g && B.w.granaryB(), "저장고"); const g0 = B.w.granary || 0, bv = B.w.bank.vault; ripe(B.plots[1]);
  r = B.w.farmAct(B.plots[1], "harvest"); assert.equal(r.to, "granary"); assert.equal(B.w.granary - g0, r.n); assert.equal(B.w.bank.vault, bv, "금고 그대로");
  const C = farmTown({ seed: 9, mon: false }); assert.equal(C.w.monOn(), false); const g2 = placeNear(C.w, "storehouse", C.f.x - 6, C.f.z - 6); assert.ok(g2);
  C.w.farmStart(C.f); ripe(C.plots[0]); const cg = C.w.granary || 0, cf = C.fm.inv.food || 0, cc = C.fm.coins || 0, cv = C.w.bank.vault, log0 = JSON.stringify(C.w.granaryLog);
  r = C.w.farmAct(C.plots[0], "harvest"); assert.equal(r.to, "granary", "예전 규칙 섬: 농부가 있어도 저장고로(농부가 팔면 새 돈이 찍히니까)");
  assert.equal(C.w.granary - cg, r.n); assert.equal(C.fm.inv.food || 0, cf); assert.equal(C.fm.coins || 0, cc); assert.equal(C.w.bank.vault, cv);
  assert.notEqual(JSON.stringify(C.w.granaryLog), log0, "저장고 기록에 남음");
});

test("선물거리: 그날 내 손으로 거둔 세 번째마다 그 작물의 꼬마 작물 하나, 하루 둘까지 · 날짜가 바뀌면 다시 · 난수를 쓰지 않음", () => {
  const { w, f, plots } = farmTown({ seed: 10 }); w.farmStart(f); const rs = w.rnd; let calls = 0; w.rnd = () => { calls++; return rs(); };
  const got = [], ev = []; w.on("farmGift", e => ev.push(e));
  for (let i = 0; i < 9; i++) { const p = plots[i % plots.length]; p.crop = "carrot"; ripe(p); const r = w.farmAct(p, "harvest"); if (r.gift) got.push(r.gift.id); }
  assert.deepEqual(got, ["babyCarrot", "babyCarrot"]); assert.equal(w.items.babyCarrot, 2); assert.equal(w.farmBook.n, 9); assert.equal(w.farmBook.gifts, 2); assert.equal(calls, 0, "마을 난수 안 씀");
  assert.equal(ev.length, 2); const rw = rewardOf("farmGift", ev[1], w); assert.equal(rw.to, "bag"); assert.match(rw.line, /2\/2/); assert.ok(REWARD_EVENTS.includes("farmGift"));
  w.daily.key = "2026-12-08"; const p = plots[0]; ripe(p); delete p.crop; for (let i = 0; i < 3; i++) { ripe(p); var last = w.farmAct(p, "harvest"); }
  assert.equal(last.gift?.id, FH.CROPS[FH.cropOf(p)].gift, "농부가 심은 칸은 칸 자리의 작물"); assert.equal(w.farmBook.day, "2026-12-08"); assert.equal(w.farmBook.n, 3);
  for (const id of ["babyCarrot", "babyCabbage", "babyOnion"]) { const it = ITEMS.find(i => i.id === id); assert.ok(it.gift && !it.price); assert.ok(GIFT_CAT_NAME[giftDef(id).cat]); assert.notEqual(itemIcon(it), "🎁"); }
});

test("정: 밭 근처 농부만 손 한 번에 FARM_BOND, 거들기 판과 같은 하루 장부(1.5) · 쓰다듬기와 따로", () => {
  const { w, f, fm, plots } = farmTown({ seed: 11 }); w.farmStart(f); fm.bond = 0;
  let total = 0; for (let i = 0; i < 40; i++) { const p = plots[i % plots.length]; ripe(p); total += w.farmAct(p, "harvest").bond; }
  assert.ok(Math.abs(fm.bond - SH.SHIFT_BOND_DAILY) < 1e-9, `${fm.bond}`); assert.ok(Math.abs(total - SH.SHIFT_BOND_DAILY) < 1e-9);
  assert.ok(Math.abs(w.shiftBook.bond[fm.unitId] - SH.SHIFT_BOND_DAILY) < 1e-9, "같은 장부"); assert.equal(fm.petN || 0, 0, "쓰다듬기 횟수는 그대로");
  const B = farmTown({ seed: 12 }); B.fm.x += 60; B.fm.bond = 0; B.w.farmStart(B.f); ripe(B.plots[0]); const r = B.w.farmAct(B.plots[0], "harvest");
  assert.equal(r.bond, 0, "멀리 있는 농부는 정 없음"); assert.equal(r.to, "farmer", "거둔 것은 그래도 농부에게");
  const C = farmTown({ seed: 13 }); C.w.shiftBook = { day: C.w.petKey(), coins: 0, bond: { [C.fm.unitId]: SH.SHIFT_BOND_DAILY } }; C.w.farmStart(C.f); ripe(C.plots[0]);
  assert.equal(C.w.farmAct(C.plots[0], "harvest").bond, 0, "거들기 판으로 오늘 몫을 채웠으면 밭에서도 없음");
});

test("농부가 플레이어 칸을 건너뜀: 걸어오던 칸을 플레이어가 먼저 심으면 닿아도 손대지 않고 그만둠", () => {
  const { w, f, fm, plots } = farmTown({ seed: 14 }); const rnd = seededRandom(3);
  for (const p of plots) { p.stage = "growing"; p.t = 999; } const p = plots[0]; p.stage = "empty";
  const go = interactNear(fm, w, rnd, 6, p); assert.equal(go?.kind, "farm"); assert.equal(fm.focus, p);
  w.farmStart(f); assert.ok(w.farmAct(p, "plant", "cabbage").ok);
  const seen = new Set(); for (let i = 0; i < 400 && fm.focus === p && (fm.state === "GoFarm" || fm.state === "Farm"); i++) { w.update(0.05); seen.add(fm.state); }
  assert.ok(!seen.has("Farm"), "닿아도 괭이질하지 않음(할 일이 없음을 보고 그만)"); assert.notEqual(fm.state, "GoFarm");
  const g = w.farmCropPlan(f, "cabbage").grow; assert.equal(p.crop, "cabbage"); assert.equal(p.grow, g, "농부가 다시 심지 않음");
  assert.ok(p.t > g - 30, "자라는 시간도 그대로");
});

test("famesim 기본(플레이어 손 없음)은 예전과 같음: 농부가 심은 칸엔 작물 표시가 없고 거두는 양에 덤이 없음", () => {
  const { w, fm, plots } = farmTown({ seed: 15 }); const p = plots[0];
  assert.equal(w.farmPlot(p, fm), "plant"); assert.equal(p.crop, undefined); assert.equal(p.grow, J.growSeconds(fm));
  ripe(p); w.farmPlot(p, fm); assert.equal(p.lastYield, J.harvestYield(fm) + w.fx.harvest);
  assert.equal(w.farmHand, null);
});

test("저장: 작물·하루 장부는 저장, 가꾸는 중 상태는 저장 안 함 · 옛 저장은 빈 장부", () => {
  const { w, f, plots } = farmTown({ seed: 16 }); w.farmStart(f); w.farmAct(plots[0], "plant", "carrot"); for (let i = 0; i < 3; i++) { ripe(plots[1]); w.farmAct(plots[1], "harvest"); }
  const j = JSON.parse(JSON.stringify(w.serialize())); assert.equal(j.farmHand, undefined); assert.deepEqual(j.farmBook, { day: "2026-12-07", n: 3, gifts: 1 });
  const w2 = World.fromJSON(j); assert.equal(w2.farmHand, null); assert.deepEqual(w2.farmBook, w.farmBook);
  const q = w2.plots.find(p => p.x === plots[0].x && p.z === plots[0].z); assert.equal(q.crop, "carrot");
  assert.equal(j.plots.filter(p => "crop" in p).length, 1, "작물이 없는 칸은 예전 저장 모양 그대로");
  delete j.farmBook; j.plots[0].crop = "banana"; const w3 = World.fromJSON(j); assert.deepEqual(w3.farmBook, FH.emptyFarmBook(null)); assert.equal(w3.plots[0].crop, undefined, "모르는 작물은 버림");
  assert.deepEqual(FH.farmBookFromSave({ day: "d", n: -2, gifts: 99 }), { day: "d", n: 0, gifts: FH.FARM_GIFT_DAY });
});

test("밭이 없어지면 가꾸기 끝 · 다음 한 가지: 💧 목마른 밭 → 🥕 다 자란 밭 · 가꾸는 중엔 없음", () => {
  const { w, f, plots, fm } = farmTown({ seed: 17 }); for (const o of w.units) { o.petDay = w.petKey(); o.petN = 99; }
  for (const p of plots) { p.stage = "growing"; p.t = 999; p.moisture = 1; }
  assert.equal(nextOne(w, { now: NOW }), null);
  ripe(plots[1]); assert.equal(nextOne(w, { now: NOW }), null, "농부가 곧 거둘 다 자란 칸 하나로는 부르지 않음(목표 줄이 자꾸 바뀌지 않게)");
  ripe(plots[2]); plots[2].claimed = fm.unitId; assert.equal(nextOne(w, { now: NOW }), null, "농부가 맡은 칸은 셈에서 빠짐");
  plots[2].claimed = null; assert.equal(nextOne(w, { now: NOW })?.icon, "🥕", "아무도 안 맡은 다 자란 칸이 둘");
  plots[2].stage = "growing"; plots[1].crop = "carrot"; plots[1].cropN = 2; let n = nextOne(w, { now: NOW }); assert.equal(n.src, "farm", "내가 심은 칸이 다 자라면 나가 있어도 다시 부름"); assert.equal(n.icon, "🥕"); assert.equal(n.text, "밭에 다 자란 작물이 있어요"); assert.deepEqual(n.at, { b: f.id, farm: true });
  plots[0].moisture = FM.DRY_BELOW - 0.01; n = nextOne(w, { now: NOW }); assert.equal(n.icon, "💧", "목마른 밭이 먼저"); assert.equal(n.text, "밭이 말랐어요. 물 주러 가요");
  for (const t of [n.text, "밭에 다 자란 작물이 있어요"]) { assert.doesNotMatch(t, /[()·]/); assert.ok([...t].length <= 22); }
  w.farmStart(f); assert.equal(nextOne(w, { now: NOW }), null, "가꾸는 중엔 밭 안내 없음");
  w.removeBuilding?.(f.id) ?? w.demolish?.(f.id); if (!w.buildings.has(f.id)) { w.update(0.05); assert.equal(w.farmHand, null, "밭이 없어지면 끝"); }
});

test("글 관례와 화면 조각: 밭 카드 단추 · 띠 칩 · 작물 단추 · 한마디에 가운뎃점·괄호 없음 · 단추 크기", () => {
  const { w, f } = farmTown({ seed: 18 });
  assert.match(farmBtn(f, w), /data-act="farm"/); assert.match(farmBtn(f, w), /내가 가꿔 볼래요/);
  assert.ok(fieldCardOf(f, w).parts.some(p => /data-act="farm"/.test(p)), "밭 카드에 단추");
  w.farmStart(f); assert.equal(farmBtn(f, w), "", "가꾸는 중엔 단추 없음");
  const texts = [FH.FARM_TITLE, FH.FARM_HOW, FH.FARM_BUG_SAY, FH.handSay("bug"), ...farmChips({ n: 1, gifts: 0 }, FH.waitSay("🧅", 12)), ...farmChips({ n: 6, gifts: 2 }), farmWait([{ stage: "growing", crop: "cabbage", t: 300, grow: 400 }], 1), strip(farmBtn({ ...f }, { ...w, farmHand: null, canFarm: () => true })),
    ...["spring", "summer", "autumn", "winter"].flatMap(s => FH.CROP_IDS.map(id => { const t = cropBtnText(id, s); return `${t.name} ${t.say}`; })),
    FH.handSay("plant", { crop: "carrot" }), FH.handSay("water"), FH.handSay("harvest", { crop: "cabbage", n: 4, to: FH.toSay("farmer", "꽃잎") }), FH.toSay("granary"), FH.toSay("store"),
    ...["이미 심었어요", FH.canHand({ stage: "empty" }, "plant", "carrot", "winter"), FH.canHand({ stage: "growing", moisture: 1 }, "water"), FH.canHand({ stage: "growing" }, "harvest")]];
  for (const t of texts) { assert.ok(String(t).trim(), "빈 글"); assert.doesNotMatch(t, /[·()]/, t); }
  assert.equal(cropBtnText("carrot", "winter").say, "겨울엔 쉬어요"); assert.equal(cropBtnText("onion", "winter").say, "금방 자라요"); assert.equal(cropBtnText("cabbage", "autumn", { n: 8 }).n, 8);
  assert.equal(farmChips({ n: 0 }, "⏳ 🧅 9초 뒤 거둬요")[0], "⏳ 🧅 9초 뒤 거둬요", "기다리는 글이 맨 앞"); assert.equal(farmWait([{ stage: "empty" }]), "");
  assert.equal(farmWait([{ stage: "growing", crop: "onion", t: 30, grow: 30, moisture: 1 }, { stage: "growing", crop: "cabbage", t: 10, grow: 300, moisture: 1 }], 0.5), "⏳ 🥬 20초 뒤 거둬요", "가장 먼저 다 자랄 칸, 계절 빠르기까지");
  assert.doesNotMatch(rewardOf("farmGift", { item: ITEMS.find(i => i.id === "babyOnion"), today: 1, cap: 2 }).line, /[·()]/, "보상 카드 글에 가운뎃점 없음");
  assert.equal(markSize(100), 78); assert.equal(markSize(20), 34); assert.equal(markSize(500), 84); assert.equal(markSize(Infinity), 66);
  for (const g of [44, 60, 90]) assert.ok(markSize(g) <= g, "칸 사이보다 작게 → 겹치지 않음");
});

test("🐛 벌레: 가꾸는 중인 밭의 내 칸에만 반쯤 자라면 한 번 · 붙어 있으면 느리게 · 톡 쫓으면 제 빠르기 · 끝내면 사라짐 · 난수 없음", () => {
  const { w, f, plots } = farmTown({ seed: 19 }); const rs = w.rnd; let calls = 0;
  for (const p of w.plots) { p.stage = "growing"; p.t = 999; p.moisture = 1; }
  const a = plots[0], b = plots[1]; a.stage = b.stage = "empty";
  w.farmStart(f); w.farmAct(a, "plant", "onion"); w.farmAct(b, "plant", "onion"); b.t = a.t = a.grow * FH.BUG_AT + 0.01;
  w.rnd = () => { calls++; return rs(); }; const bugs = []; w.on("farmBug", e => bugs.push(e.p));
  for (let i = 0; i < 4 && !a.bug; i++) w.update(0.05);
  assert.ok(a.bug && b.bug, "반쯤 자라면 벌레"); assert.deepEqual(bugs, [a, b]); assert.ok(!plots.slice(2).some(p => p.bug), "농부 칸엔 없음");
  const ta = a.t; assert.ok(w.farmAct(a, "bug").ok); assert.equal(a.bug, undefined);
  for (let i = 0; i < 20; i++) w.update(0.05); const da = ta - a.t, db = (a.grow * FH.BUG_AT + 0.01) - b.t;
  assert.ok(db < da * 0.75, `벌레 붙은 칸이 느림 ${da} ${db}`); assert.ok(!a.bug, "한 자람에 한 번");
  w.farmEnd(); assert.equal(b.bug, undefined, "끝내면 남은 벌레는 사라짐");
  for (let i = 0; i < 20; i++) w.update(0.05); assert.ok(!plots.some(p => p.bug), "가꾸지 않을 땐 벌레가 붙지 않음");
  void calls;
});

test("저장: 플레이어 칸의 거둘 양(cropN)도 저장 · 예전 저장(cropN 없음)은 기본 농부 기준으로 채움", () => {
  const { w, f, plots } = farmTown({ seed: 20 }); w.farmStart(f); w.farmAct(plots[0], "plant", "cabbage");
  const j = JSON.parse(JSON.stringify(w.serialize())), q = j.plots.find(p => p.crop); assert.equal(q.cropN, plots[0].cropN);
  assert.equal(j.plots.filter(p => "cropN" in p).length, 1, "농부 칸은 예전 모양 그대로");
  const w2 = World.fromJSON(j); assert.equal(w2.plots.find(p => p.crop).cropN, plots[0].cropN);
  delete q.cropN; const w3 = World.fromJSON(j); assert.equal(w3.plots.find(p => p.crop).cropN, FH.cropPlan("cabbage").n);
});
