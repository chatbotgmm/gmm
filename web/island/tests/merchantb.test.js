// 🛒 상인 B안(World.sellRaw · rawCounter · retireMerchants · 시장 당번 duty.js keeper · ui/rawBuy.js): 상인 직업 없음, 나무·돌·철은 은행 창구에서 바로 팖,
//  시장 당번이 근무 중이면 시장 창구에서도 · 옛 저장의 상인은 가장 적은 직업으로 · 당번 품삯은 자리에 있는 시간으로. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS, JOBS } from "../src/data/catalog.js";
import * as E from "../src/world/economy.js";
import * as DU from "../src/world/duty.js";
import { checkPlacement } from "../src/world/placement.js";
import { rawBuyLine, rawBuyWarn, rawBuyTables, rawBuyOf } from "../src/ui/rawBuy.js";
import { newsDay, NEWS_DAY_SECS } from "../src/world/news.js";

const spotFor = (w, d, dx = 6, dz = 9) => { const c = w.center;
  for (let r = 4; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + dx + Math.cos(a) * r), z = Math.floor(c.z + dz + Math.sin(a) * r); if (checkPlacement(w.grid, BUILDINGS[d], x, z, 0, w.units).ok) return [x, z]; }
  return null; };
const put = (w, d, dx, dz) => { const s = spotFor(w, d, dx, dz); assert.ok(s, d); const r = w.placeBuilding(d, s[0], s[1], 0, null, 1e9); assert.ok(r.ok, r.reason); return r.building; };
const town = () => { const w = World.create(7, seededRandom(5), { wild: true, firstGull: true }); w.isNight = false; for (const n of ["목수", "미니", "황금", "물방울"]) w.addUnitByName(n); w.bank.vault = 2000; return w; };
const reload = j => World.fromJSON(JSON.parse(JSON.stringify(j)), seededRandom(1));
const money = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0);

test("새 섬엔 상인이 없음: 황금은 광부, 상인 카드 설명은 '이제 없는 직업', 성장표에도 없음", async () => {
  const EV = await import("../src/world/evolve.js");
  const w = town(); assert.equal(w.units.find(u => u.name === "황금").job, "miner"); assert.ok(w.units.every(u => u.job !== "merchant"));
  assert.match(JOBS.merchant.desc, /이제 없는 직업/); assert.doesNotMatch(JOBS.merchant.desc, /[·()]/);
  assert.equal(EV.JOB_GROWTH?.merchant, undefined);
});

test("시장 당번: 바리스타·은행원처럼 정하고, 근무 중이면 원자재 창구가 시장으로 · 다른 역할을 맡으면 풀림 · 저장됨", () => {
  const w = town(); w.instantBuild = true; const mk = put(w, "market"); w.instantBuild = false;
  const k = w.units.find(u => u.name === "미니"), g = w.units.find(u => u.name === "황금");
  assert.equal(w.rawCounter(), w.bankB(), "당번이 없으면 은행 창구");
  const ev = []; w.on("keeper", e => ev.push(e.u?.name ?? null));
  assert.deepEqual(w.setKeeper(mk.id, k.unitId), { ok: true, reason: "" }); assert.deepEqual(ev, ["미니"]);
  assert.equal(w.keeperOf(mk), k); assert.equal(w.dutyMarket(k), mk); assert.deepEqual(w.dutyOf(k), { role: "keeper", b: mk });
  assert.equal(w.rawCounter(), mk, "근무 중인 당번이 있으면 시장 창구");
  k.full = 5; assert.equal(w.rawCounter(), w.bankB(), "배고파 근무를 못 하면 다시 은행 창구"); k.full = 90;
  assert.equal(w.setKeeper("없는건물", k.unitId).ok, false); assert.equal(w.setKeeper(w.bankB().id, k.unitId).ok, false, "시장이 아니면 안 됨");
  // 저장·불러오기
  const w2 = reload(w.serialize()), mk2 = w2.buildings.get(mk.id); assert.equal(w2.keeperOf(mk2)?.name, "미니");
  const j = JSON.parse(JSON.stringify(w.serialize())); for (const b of j.buildings) if (b.id === mk.id) b.keeper = "없는갈매미"; assert.equal(reload(j).buildings.get(mk.id).keeper, null, "없는 갈매미면 비움");
  // 은행원을 맡으면 시장 당번은 풀림
  w.setBanker(w.bankB().id, k.unitId); assert.equal(mk.keeper, null); assert.equal(w.bankB().banker, k.unitId);
  w.setKeeper(mk.id, k.unitId); assert.equal(w.bankB().banker, null, "시장 당번을 맡으면 은행원은 풀림");
  w.setKeeper(mk.id, g.unitId); assert.equal(w.keeperOf(mk), g, "한 시장엔 한 마리");
  assert.deepEqual(w.setKeeper(mk.id, null), { ok: true, reason: "" }); assert.equal(mk.keeper, null);
});

test("시장 당번 품삯: 자리에 있는 DUTY_PAY_SECS초마다 금고에서 품삯 한 번(자리에 없으면 0) · 돈의 합 그대로", () => {
  const w = town(); w.instantBuild = true; const mk = put(w, "market"); w.instantBuild = false;
  const k = w.units.find(u => u.name === "미니"); w.setKeeper(mk.id, k.unitId); const c0 = k.coins || 0, m0 = money(w);
  w.stepDuty(DU.DUTY_PAY_SECS * 3); assert.equal(k.coins || 0, c0, "자리에 없으면 품삯 없음");
  k.insideBuildingId = mk.id; k.insideAct = "keeper"; assert.equal(w.atPost(k), true); assert.equal(w.keeperIn(mk), k);
  w.stepDuty(DU.DUTY_PAY_SECS - 1); assert.equal(k.coins || 0, c0); w.stepDuty(1); assert.equal(k.coins - c0, w.wage(), "한 번");
  w.stepDuty(DU.DUTY_PAY_SECS * 2); assert.equal(k.coins - c0, 3 * w.wage(), "세 번");
  assert.equal(money(w), m0, "금고 → 당번, 새 돈 없음");
});

test("원자재 팔기: 은행·시장 창구 모두 같은 값과 예산 · 시장에서 팔면 기록의 at.market · 오늘 산 재료 글(가운뎃점·괄호 없음)", () => {
  const w = town(); w.instantBuild = true; const mk = put(w, "market"); w.instantBuild = false; w.updatePrices();
  const k = w.units.find(u => u.name === "미니"), s = w.units.find(u => u.name === "물방울"); w.setKeeper(mk.id, k.unitId);
  s.inv.stone = 4; s.insideBuildingId = mk.id; const price = w.rawPrice("stone"), r = w.sellRaw(s); s.insideBuildingId = null;
  assert.equal(r.items.stone, 4); assert.equal(r.coins, 4 * price, "값 = 오늘 값 × 개수");
  const t = rawBuyOf(w); assert.equal(t.at.market, 4); assert.equal(t.n, 4); assert.ok(t.left >= 0);
  const line = rawBuyLine(w), tb = rawBuyTables(w), plain = (line + tb.whoH + tb.priceH + rawBuyWarn(w)).replace(/<[^>]*>/g, "");
  assert.match(line, /오늘 산 재료 <b>4개<\/b>/); assert.match(tb.whoH, /물방울/); assert.doesNotMatch(plain, /[·()]/, "가운뎃점·괄호 없음");
  w.bank.mon.left = 0; assert.match(rawBuyWarn(w), /오늘 살 만큼 다 샀어요/);
  w.bank.mon = null; assert.equal(rawBuyOf(w).left, null, "중앙은행이 없으면 남은 예산 글 없음"); assert.doesNotMatch(rawBuyLine(w), /남은 예산/);
});

test("옛 저장의 상인: 갈매미는 그대로, 직업만 가장 적은 일꾼 직업으로 · 상인 가방의 원자재·가공품은 갈매미 가방으로(창구에서 팖) · 돈 그대로", () => {
  const w = town(); w.instantBuild = true; put(w, "market"); w.instantBuild = false;
  const j = JSON.parse(JSON.stringify(w.serialize())), gj = j.units.find(u => u.name === "황금");
  gj.job = "merchant"; gj.raw = { wood: 5, stone: 0, iron: 1 }; gj.goods = { wood: 2, stone: 3, iron: 0 }; gj.coins = 77; gj.insideAct = "process";
  const before = j.units.length, w2 = reload(j), g2 = w2.units.find(u => u.name === "황금");
  assert.equal(w2.units.length, before, "갈매미는 그대로"); assert.notEqual(g2.job, "merchant"); assert.ok(["carpenter", "builder", "lumberjack", "miner", "fisher", "farmer"].includes(g2.job), g2.job); assert.equal(g2.job, "miner", "황금은 천직인 광부로(천직 ✓를 잃지 않음)");
  assert.deepEqual([g2.inv.wood, g2.inv.stone, g2.inv.iron], [7, 3, 1], "원자재 + 가공품 → 가방의 원자재");
  assert.deepEqual(g2.raw, { wood: 0, stone: 0, iron: 0 }); assert.deepEqual(g2.goods, { wood: 0, stone: 0, iron: 0 }); assert.equal(g2.coins, 77, "돈 그대로"); assert.notEqual(g2.insideAct, "process");
  assert.ok(w2.units.every(u => u.job !== "merchant"));
  const before2 = money(w2); w2.updatePrices(); const r = w2.sellRaw(g2); assert.ok(r.coins > 0, "가방의 재료를 창구에서 팖"); assert.equal(money(w2), before2, "금고 → 갈매미");
});

test("일감 없음 벌점이 없음: 만족도 줄에 '일감 없음'이 없고, 중앙은행 상태에도 jl·jlShare가 없음", async () => {
  const { satisfaction } = await import("../src/world/roads.js"); const MON = await import("../src/world/monetary.js");
  const w = town(); w.time = newsDay(w.time) * NEWS_DAY_SECS + 1; w.stepBank();
  for (const u of w.units) assert.ok(!satisfaction(w, u).parts.some(p => /일감/.test(p[0])));
  assert.equal(w.bank.mon.jlShare, undefined); assert.equal(MON.SAT_JOBLESS, undefined); assert.equal(MON.JOBLESS_SECS, undefined);
});

test("AI: 시장 당번은 시장 카운터 뒤로 출근하고, 재료를 든 갈매미는 그 시장 창구로 팔러 감", () => {
  const w = town(); w.instantBuild = true; const mk = put(w, "market"); w.instantBuild = false;
  const k = w.units.find(u => u.name === "미니"), s = w.units.find(u => u.name === "물방울"); w.setKeeper(mk.id, k.unitId);
  for (const u of w.units) { u.immune = 1e9; }
  let atPost = false, toMarket = false, sold = 0; w.on("market", e => { if (e.kind === "sell" && e.b === mk) sold++; });
  for (let t = 0; t < 240 && !(atPost && sold); t += 0.1) {
    for (const u of w.units) { u.full = 90; if (u.needs) u.needs.energy = 100; }
    if (!atPost && w.keeperIn(mk)) { atPost = true; s.inv.wood = 12; }
    w.update(0.1);
    if (atPost && s.state === "GoMarket" && s.dealTo === mk.id) toMarket = true;
  }
  assert.ok(atPost, "시장 당번이 자리에 섬"); assert.ok(toMarket, "재료를 든 갈매미가 시장으로 감"); assert.ok(sold > 0, "시장 창구에서 팖");
});
