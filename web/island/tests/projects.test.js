// 🚩 마을 사업(보상 1단계 경제 코어, world/projects.js · World.pourProject): 사다리 값 · 붓기는 남아돎일 때만 띠 가운데까지 · 절반까지 가방 원자재(이동) · 나머지는 섬 밖(works) · 띠 셈에 안 들어감 · 저장
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as PJ from "../src/world/projects.js";
import * as MON from "../src/world/monetary.js";
import { newsDay } from "../src/world/news.js";

const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0);
function town(n = 6) {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const nm of ["목수", "미니", "나무꾼", "광부", "어부"].slice(0, n - 1)) w.addUnitByName(nm);
  const mon = w.bank.mon; mon.adapt = 0; mon.P = 1.2;
  w.units.forEach((u, i) => { u.coins = 100; u.saved = 0; u.inv = { ...(u.inv || {}), wood: 10 * i, stone: 20 * i, iron: 3 * i }; });
  w.res.wood = 0; w.res.stone = 0; w.res.iron = 0;
  return w;
}

test("사다리: 간척 → 등대 1~3단 → 광장 단장 → 비행선 장터, 간척은 1.35배씩 · 한 바퀴마다 ×1.5 · × 물가", () => {
  let b = PJ.newBiz(); const ids = [], costs = [];
  for (let i = 0; i < PJ.BIZ_LADDER.length * 2 + 1; i++) { ids.push(PJ.bizStep(b).id); costs.push(PJ.bizCost(b, 1)); b = PJ.bizPay(b, PJ.bizCost(b, 1), 1, i + 1).biz; }
  assert.deepEqual(ids.slice(0, 7), ["reclaim", "lighthouse1", "lighthouse2", "lighthouse3", "plaza", "airship", "reclaim"]);
  assert.equal(costs[0], 400); assert.equal(costs[1], 500); assert.equal(costs[5], 900);
  assert.equal(costs[6], Math.round(400 * 1.35 * 1.5), "두 번째 간척 구역: ×1.35 · 두 번째 바퀴 ×1.5");
  assert.equal(costs[7], Math.round(500 * 1.5)); assert.equal(costs[12], Math.round(400 * 1.35 ** 2 * 1.5 ** 2));
  assert.equal(b.reclaims, 3); assert.equal(PJ.bizLap(b), 2);
  assert.equal(PJ.bizCost(PJ.newBiz(), 1.5), 600, "× 물가 P");
  const lv = PJ.bizLevels(b); assert.equal(lv.lighthouse, 3, "등대는 3단이 끝"); assert.equal(lv.reclaim, 3); assert.equal(lv.airship, 2);
  const half = PJ.bizPay(PJ.newBiz(), 150, 1, 1); assert.equal(half.finished, null); assert.equal(half.biz.paid, 150); assert.equal(PJ.bizLeft(half.biz, 1), 250);
});

test("저장에서 읽기: 없거나 이상한 값은 새 사다리 · 모르는 사업 기록은 버림", () => {
  assert.deepEqual(PJ.bizFromSave(undefined), PJ.newBiz());
  assert.deepEqual(PJ.bizFromSave({ idx: -3, paid: "x", done: [{ id: "moon" }, { id: "plaza", lap: 1, d: 4, cost: 900 }] }), { idx: 0, paid: 0, cost: 0, reclaims: 0, poured: 0, done: [{ id: "plaza", lap: 1, d: 4, cost: 900 }] });
});

test("붓기: 금고가 남아돎이 아니면 못 부음(돈 안 움직임)", () => {
  const w = town(), b = w.vaultBand(); w.bank.vault = b.hi; const m0 = M(w);
  assert.equal(w.pourMax(), 0); const r = w.pourProject(); assert.equal(r.ok, false); assert.equal(r.poured, 0); assert.equal(M(w), m0);
});

test("붓기: 남아돎이면 멈춤선(띠 가운데·품삯 몫·경고선)까지 · 절반까지 가방 원자재를 사고(갈매미 주머니 +) · 나머지는 섬 밖(works) · 돈의 합은 works만큼 줆", () => {
  const w = town(), b = w.vaultBand(), floor = w.rewardFloor(); w.bank.vault = 2000;
  assert.equal(floor, Math.max((b.lo + b.hi) / 2, MON.BUY_KEEP * w.bank.mon.P, 30, w.units.length < 5 ? 300 : 0));
  const m0 = M(w), coins0 = w.units.reduce((a, u) => a + u.coins, 0), stone0 = w.units.reduce((a, u) => a + u.inv.stone, 0), max = w.pourMax(), cost = PJ.bizCost(w.bank.biz, w.bank.mon.P);
  assert.equal(max, Math.floor(Math.min(2000 - floor, cost)));
  const ev = []; w.on("bizPour", e => ev.push(e));
  const r = w.pourProject(); assert.ok(r.ok); assert.equal(r.poured, max); assert.equal(w.bank.vault, 2000 - max);
  assert.ok(r.bag > 0 && r.bag <= Math.floor(max * PJ.BIZ_BAG_SHARE), "가방 원자재는 붓는 돈의 절반까지");
  assert.equal(r.bag + r.works, max); assert.equal(w.units.reduce((a, u) => a + u.coins, 0) - coins0, r.bag, "산 돈은 판 갈매미에게(이동)");
  assert.ok(stone0 - w.units.reduce((a, u) => a + u.inv.stone, 0) === r.raw.stone, "산 돌은 가방에서 빠짐");
  assert.equal(M(w), m0 - r.works, "섬 밖 품삯만큼만 돈의 합이 줆");
  const L = w.bank.ledger.at(-1); assert.equal(L.works, r.works); assert.equal(L.bizbuy, r.bag); assert.equal(w.bank.works, r.works); assert.equal(w.bank.bizbuy, r.bag);
  assert.equal(ev.length, 1); assert.equal(w.bank.biz.paid + (r.finished ? cost : 0), max);
  assert.ok(w.vaultFace().key !== "tight", "붓고 나서 경고가 켜지지 않음");
});

test("붓기: 값을 다 채우면 다음 사업으로(bizDone) · 손으로 정한 돈 · 모자란 원자재는 창고에서(공사용 몫은 남김)", () => {
  const w = town(); w.bank.vault = 1e5; w.res.stone = MON.WARE_KEEP + 500; w.units.forEach(u => { u.inv.stone = 0; u.inv.wood = 0; u.inv.iron = 0; });
  const done = []; w.on("bizDone", e => done.push(e));
  const small = w.pourProject(10); assert.ok(small.ok); assert.equal(small.poured, 10); assert.equal(small.bag, 0, "가방에 원자재가 없으면 모두 섬 밖"); assert.equal(small.works, 10);
  assert.ok(small.ware.stone > 0); assert.equal(w.res.stone, MON.WARE_KEEP + 500 - small.ware.stone);
  const r = w.pourProject(); assert.ok(r.finished); assert.equal(r.finished.id, "reclaim"); assert.equal(done.length, 1);
  assert.equal(w.bank.biz.idx, 1); assert.equal(w.bank.biz.reclaims, 1); assert.equal(w.projectInfo().step.id, "lighthouse1");
  w.res.stone = 0; w.pourProject(); assert.ok(w.res.stone >= 0, "창고가 비어도 됨");
});

test("멈춤선: 갈매미 다섯 마리 전 새 섬은 처음 돈 300도 남김(첫날 처음 돈을 써 버리지 않게)", () => {
  const w = town(2); w.bank.vault = 299; assert.equal(w.rewardFloor(), 300); assert.equal(w.pourMax(), 0); assert.equal(w.feastInfo().why, "low");
  w.bank.vault = 500; assert.ok(w.pourMax() > 0 && w.bank.vault - w.pourMax() >= 300);
});

test("물가가 내려도 붓다 만 사업이 멈추지 않음: 처음 부을 때 값으로 고정", () => {
  const w = town(); w.bank.vault = 1e5; const cost = PJ.bizCost(w.bank.biz, w.bank.mon.P);
  assert.ok(w.pourProject(cost - 3).ok); w.bank.mon.P *= 0.97;
  assert.equal(w.projectInfo().cost, cost, "값은 그대로"); assert.equal(w.pourMax(), 3);
  const r = w.pourProject(); assert.ok(r.finished); assert.equal(w.projectInfo().step.id, "lighthouse1");
  const j = PJ.bizFromSave(JSON.parse(JSON.stringify({ ...w.bank.biz, paid: 10, cost: 777 }))); assert.equal(PJ.bizCost(j, 2), 777, "저장해도 고정 값 그대로");
});

test("띠 셈: 사업·잔치 장부 칸(works·bizbuy·fete·feast·stall)은 금고 띠에 안 들어감", () => {
  const w = town(), d = newsDay(w.time), base = w.vaultBand();
  w.bank.ledger = [1, 2, 3].map(i => ({ day: d - i, wages: 0, works: 5000, bizbuy: 3000, fete: 4000, feast: 2000, stall: 900 }));
  const b = w.vaultBand(); assert.equal(b.need, base.need); assert.equal(b.lo, base.lo);
});

test("저장 왕복: 사다리·누계·장부 칸이 그대로 · 옛 저장(사업 없음)은 새 사다리로 열림", () => {
  const w = town(); w.bank.vault = 1e5; w.pourProject(); w.pourProject(77);
  const j = JSON.parse(JSON.stringify(w.serialize())), o = World.fromJSON(j, seededRandom(1));
  assert.deepEqual(o.bank.biz, w.bank.biz); assert.equal(o.bank.works, w.bank.works); assert.equal(o.bank.bizbuy, w.bank.bizbuy);
  assert.equal(o.bank.ledger.at(-1).works, w.bank.ledger.at(-1).works); assert.equal(o.bank.ledger.at(-1).bizbuy, w.bank.ledger.at(-1).bizbuy);
  for (const k of ["biz", "feast", "works", "fete", "stallOut", "bizbuy", "feastBuy"]) delete j.bank[k];
  j.bank.ledger.forEach(e => { delete e.works; delete e.bizbuy; });
  const old = World.fromJSON(j, seededRandom(1)); assert.deepEqual(old.bank.biz, PJ.newBiz()); assert.equal(old.bank.works, 0); assert.equal(old.bank.ledger.at(-1).works, 0);
  assert.equal(old.projectInfo().step.id, "reclaim");
});
