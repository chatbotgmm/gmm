// 🎪 마을 잔치(보상 1단계 경제 코어, world/feast.js · World.openFeast): 불꽃(섬 밖) · 모닥불(가방 원자재 → 이동) · 섞음 · 장터(사용자 결정 2026-12-08: 갈매미 여윳돈 × 0.15가 섬 밖 상인에게) ·
// 하루 한 번 · 긴급 발행한 날 잠김 · 돈의 합 보존(섬 밖으로 나간 몫 works·fete·stall을 따로 셈) · 저장 왕복
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as FE from "../src/world/feast.js";
import { NEWS_DAY_SECS, newsDay } from "../src/world/news.js";

const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0)
  + [...w.buildings.values()].reduce((a, b) => a + (b.order?.left || 0), 0);
function town(n = 6) {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const nm of ["목수", "미니", "나무꾼", "광부", "어부"].slice(0, n - 1)) w.addUnitByName(nm);
  const mon = w.bank.mon; mon.adapt = 0; mon.P = 1.1;
  w.units.forEach((u, i) => { u.coins = 40 + 60 * i; u.saved = 0; u.inv = { ...(u.inv || {}), wood: 8 * i, stone: 5 * i, iron: i }; });
  w.dreamPurse = 999; return w;
}

test("순수 셈: 잔치 크기 · 장터 몫 · 열 수 있나", () => {
  assert.equal(FE.feastSize(1000, 400, 1, 6), 240, "40 × P × 마릿수 상한"); assert.equal(FE.feastSize(500, 400, 1, 6), 100, "멈춤선까지");
  assert.equal(FE.stallSpend(100, 1), 12, "(100 − 20) × 0.15"); assert.equal(FE.stallSpend(15, 1), 0, "20P 이하는 안 씀"); assert.equal(FE.stallSpend(100, 2), 9);
  assert.equal(FE.feastCan({ mon: false }).why, "mon"); assert.equal(FE.feastCan({ day: 4, lastDay: 4, vault: 900, floor: 100 }).why, "today");
  assert.equal(FE.feastCan({ day: 4, emDay: 4, vault: 900, floor: 100 }).why, "print"); assert.equal(FE.feastCan({ day: 4, vault: 100, floor: 100 }).why, "low");
  assert.equal(FE.feastCan({ day: 4, vault: 900, floor: 100, kind: "cake" }).why, "kind"); assert.ok(FE.feastCan({ day: 4, lastDay: 3, emDay: 2, vault: 900, floor: 100 }).ok);
  assert.equal(FE.stallVendor({ port: true, guest: true }), "port"); assert.equal(FE.stallVendor({}), "guest");
});

test("🎆 불꽃 잔치: 크기만큼 금고에서 섬 밖으로(fete) · 장터: 여윳돈 × 0.15가 섬 밖 상인에게(stall, 금고로 안 감) · 하루 한 번", () => {
  const w = town(); w.bank.vault = 3000; const P = w.bank.mon.P, floor = w.rewardFloor(), S = FE.feastSize(3000, floor, P, w.units.length);
  const want = w.units.map(u => FE.stallSpend(u.coins, P)), coins0 = w.units.map(u => u.coins), m0 = M(w);
  assert.ok(want.some(x => x > 0));
  const r = w.openFeast("fire"); assert.ok(r.ok, r.reason); assert.equal(r.size, S); assert.equal(r.fire, S); assert.equal(r.bonfire, 0);
  assert.equal(w.bank.vault, 3000 - S, "장터 돈은 금고로 오지 않음");
  w.units.forEach((u, i) => assert.equal(coins0[i] - u.coins, want[i]));
  assert.equal(r.stall, want.reduce((a, x) => a + x, 0)); assert.equal(w.bank.stallOut, r.stall); assert.equal(w.bank.fete, S);
  assert.equal(M(w), m0 - S - r.stall, "불꽃 + 장터만큼 섬 밖으로");
  const L = w.bank.ledger.at(-1); assert.equal(L.fete, S); assert.equal(L.stall, r.stall);
  const again = w.openFeast("fire"); assert.equal(again.ok, false); assert.equal(again.why, "today");
  assert.equal(w.bank.feast.n, 1); assert.equal(w.bank.feast.log.at(-1).kind, "fire");
});

test("🔥 모닥불: 가방 원자재를 사서 태움(금고 → 판 갈매미, 돈의 합 그대로) · 섞음: 절반 모닥불 + 나머지 불꽃", () => {
  const w = town(); w.bank.vault = 3000; const raw0 = w.units.reduce((a, u) => a + u.inv.wood + u.inv.stone + u.inv.iron, 0), m0 = M(w);
  const r = w.openFeast("bonfire"); assert.ok(r.ok); assert.ok(r.bonfire > 0 && r.bonfire <= r.size); assert.equal(r.fire, 0);
  assert.equal(raw0 - w.units.reduce((a, u) => a + u.inv.wood + u.inv.stone + u.inv.iron, 0), r.raw, "산 원자재는 사라짐");
  assert.equal(M(w), m0 - r.stall, "모닥불은 이동: 장터 몫만 섬 밖"); assert.equal(w.bank.feastBuy, r.bonfire); assert.equal(w.bank.ledger.at(-1).feast, r.bonfire);
  const w2 = town(); w2.bank.vault = 3000; const r2 = w2.openFeast(); assert.equal(r2.kind, "mix");
  assert.ok(r2.bonfire <= Math.floor(r2.size / 2)); assert.equal(r2.fire + r2.bonfire, r2.size, "섞음: 남은 모닥불 예산도 불꽃으로");
});

test("잔치 문: 멈춤선 아래면 못 엶 · 긴급 발행한 날 잠김 · 중앙은행 없으면 null", () => {
  const w = town(); w.bank.vault = Math.floor(w.rewardFloor()); assert.equal(w.openFeast().why, "low");
  const m0 = M(w); assert.equal(M(w), m0);
  const w2 = town(); w2.bank.vault = 0; assert.equal(w2.print(100), 100); w2.bank.vault = 3000; assert.equal(w2.openFeast().why, "print");
  const old = World.create(7, seededRandom(3)); assert.equal(old.feastInfo(), null); assert.equal(old.openFeast().ok, false);
});

test("돈의 합: 사업 붓기 · 잔치 셋 · 긴급 발행 · 마을 이틀 · 저장 왕복을 섞어도 ΔM = 찍은 돈 + 손님 돈 − 꾸미기 − 떠난 돈 − works − fete − stall", () => {
  let w = town(); w.bank.vault = 4000;
  const b0 = { ...w.bank }, m0 = M(w); let adj = 0;   // adj: 시험 받침으로 넣은 돈(게임이 만든 돈이 아님)
  const expect = msg => { const bk = w.bank, d = k => (bk[k] || 0) - (b0[k] || 0);
    assert.equal(Math.round(M(w) - m0 - adj), Math.round(d("printed") + d("guestIn") - d("custom") - d("leftOut") - d("works") - d("fete") - d("stallOut")), msg); };
  expect("시작");
  assert.ok(w.pourProject().ok); expect("붓기");
  assert.ok(w.openFeast("mix").ok); expect("섞음 잔치");
  for (let t = 0; t < NEWS_DAY_SECS; t += 0.25) w.update(0.25); expect("하루");
  w = World.fromJSON(JSON.parse(JSON.stringify(w.serialize())), seededRandom(5)); expect("저장 왕복");
  const top = Math.max(0, 4000 - w.bank.vault); w.bank.vault += top; adj += top;   // 이튿날: 금고를 다시 채움(받침)
  const p = w.pourProject(); expect(`이튿날 붓기 ${p.ok}`);
  const f = w.openFeast("bonfire"); assert.ok(f.ok, f.reason); expect("이튿날 모닥불 잔치");
  const keep = w.bank.vault; w.bank.vault = 0; assert.ok(w.print(100) > 0); w.bank.vault += keep; expect("긴급 발행");   // 긴급 발행은 금고가 모자랄 때만 → 잠깐 비웠다 되돌림(합 그대로) assert.equal(w.openFeast("fire").why, "today");
  for (let t = 0; t < NEWS_DAY_SECS; t += 0.25) w.update(0.25); expect("이틀");
  assert.ok(w.bank.works > 0 && w.bank.fete > 0 && w.bank.stallOut > 0 && w.bank.feastBuy > 0, "네 갈래가 모두 실제로 돎");
});

test("저장 왕복: 잔치 기록·누계·장부 칸 그대로 · 다시 열어도 같은 날 두 번 못 엶 · 옛 저장은 새 잔치 기록", () => {
  const w = town(); w.bank.vault = 3000; assert.ok(w.openFeast("fire").ok);
  const j = JSON.parse(JSON.stringify(w.serialize())), o = World.fromJSON(j, seededRandom(1));
  assert.deepEqual(o.bank.feast, w.bank.feast); assert.equal(o.bank.fete, w.bank.fete); assert.equal(o.bank.stallOut, w.bank.stallOut);
  assert.equal(o.bank.ledger.at(-1).stall, w.bank.ledger.at(-1).stall); assert.equal(o.openFeast("fire").why, "today");
  delete j.bank.feast; delete j.bank.stallOut; const old = World.fromJSON(j, seededRandom(1));
  assert.deepEqual(old.bank.feast, FE.newFeast()); assert.equal(old.bank.stallOut, 0);
  assert.equal(newsDay(old.time) >= 1, true);
});
