// 🌲 나무 흔들기(world/treeShake.js): 떨어지는 것의 확률 · 쉬는 시간 · 하루 장작 몫 · 솔방울은 반짝이가 아님 ·
//  장작 → 저장고 공사 재료(저장고가 있어야) · 저장·불러오기 · 예전 저장 · 시뮬 난수를 건드리지 않음
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { ITEMS, MATERIAL_ITEMS } from "../src/data/catalog.js";
import * as TS from "../src/world/treeShake.js";
import * as S from "../src/world/sparkles.js";
import * as GR from "../src/world/granary.js";
import { NEWS_DAY_SECS } from "../src/world/news.js";
import { rewardOf, REWARD_EVENTS } from "../src/ui/rewardFx.js";
import { bagHtml, bagWoodHtml, bagKindOf } from "../src/ui/homeApps.js";

const fresh = () => { const w = World.create(7, seededRandom(3), { wild: true }); w.summon(); return w; };
const placeNear = (w, defId, x0, z0, hits = 1e9) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, hits); if (q.ok) return q.building; } return null; };
const grown = w => w.trees.find(TS.canShake);

test("떨어지는 것의 확률: 씨앗 난수로 20만 번 — 장작 35% · 선물 3% · 솔방울 1% · 겨울 눈꽃 솔방울은 솔방울의 1/10", () => {
  const N = 200000;
  for (const season of ["summer", "winter"]) {
    const rnd = seededRandom(11), n = { wood: 0, gift: 0, cone: 0, none: 0, snow: 0 };
    for (let i = 0; i < N; i++) { const r = TS.rollShake(rnd, { season }); n[r.kind || "none"]++; if (r.item?.id === "snowCone") n.snow++; if (r.kind) assert.ok(r.item, "떨어진 것에는 물건 줄"); }
    const near = (got, p, tol) => assert.ok(Math.abs(got / N - p) < tol, `${season}: ${got / N} ≈ ${p}`);
    near(n.wood, TS.SHAKE_WOOD_P, 0.006); near(n.gift, TS.SHAKE_GIFT_P, 0.002); near(n.cone, TS.SHAKE_CONE_P, 0.001);
    if (season === "winter") assert.ok(Math.abs(n.snow / n.cone - TS.SHAKE_SNOWCONE) < 0.03, `눈꽃 몫 ${n.snow / n.cone}`); else assert.equal(n.snow, 0, "여름엔 눈꽃 솔방울 없음");
  }
  // 선물: 지금 계절 마을 반짝이(솔방울·드문 모습·도장 선물·이야기·밤 반짝이 빼고)
  for (const s of ["spring", "summer", "autumn", "winter"]) {
    const pool = TS.shakeGiftPool(s); assert.ok(pool.length >= 1, s);
    for (const i of pool) { assert.ok(i.gift && !i.rareOf && !i.stampGift && !i.story && i.sparkleTime !== "night" && i.id !== "pinecone", `${s}: ${i.id}`); }
  }
  assert.deepEqual(TS.shakeGiftPool("autumn").map(i => i.id), ["postcard", "acorn"]);
  // 장작 몫을 다 채우면 장작 띠는 아무것도 안 떨어지고 capped
  const r0 = TS.rollShake(() => 0.2, { woodLeft: 0 }); assert.equal(r0.kind, null); assert.equal(r0.capped, true);
  assert.equal(TS.rollShake(() => 0.2, { woodLeft: 1 }).item.id, "firewood");
  assert.equal(TS.rollShake(() => 0.9).kind, null, "나머지는 흔들리기만");
});

test("장작은 ITEMS가 아닌 재료 줄: 낚시·선물·상인 팔기에 섞이지 않음", () => {
  assert.ok(!ITEMS.some(i => i.id === "firewood"));
  const fw = MATERIAL_ITEMS.find(i => i.id === "firewood"); assert.equal(fw.name, "장작"); assert.equal(fw.mat, "wood"); assert.ok(!fw.gift);
});

test("솔방울은 더 이상 반짝이로 안 생김(도감·선물 물건 줄은 그대로) · 예전 저장의 솔방울 반짝이는 불러올 때 사라짐", () => {
  for (const where of ["beach", "village"]) for (const s of ["spring", "summer", "autumn", "winter"]) for (const night of [false, true]) assert.ok(!S.sparkleKinds(where, s, night).some(i => i.id === "pinecone"), `${where} ${s}`);
  const pc = ITEMS.find(i => i.id === "pinecone"); assert.ok(pc && pc.gift, "솔방울은 선물 물건 그대로");
  assert.equal(S.rareSparkleOf("pinecone").id, "snowCone", "눈꽃 솔방울 줄도 그대로");
  const kept = S.sparklesFromSave([{ k: "pinecone", x: 3, z: 4, t: 100 }, { k: "pinecone", x: 5, z: 4, t: 100, r: 1 }, { k: "postcard", x: 9, z: 9, t: 100 }]);
  assert.deepEqual(kept.map(s => s.k), ["postcard"]);
  // 겨울 반짝이를 많이 굴려도 솔방울 없음
  const w = fresh(); w.season = "winter"; const cells = S.sparkleCells(w), rnd = seededRandom(5);
  for (let i = 0; i < 300; i++) for (const s of S.rollSparkles(cells, [], "winter", rnd)) assert.notEqual(s.k, "pinecone");
});

test("나무 흔들기: 쉬는 시간(실제 20초)엔 살짝만 · 하루 장작 8개까지(넉넉히 모았어요) · 다음 날 다시 · 묘목·그루터기는 안 흔들림", () => {
  const w = fresh(), t = grown(w); assert.ok(t, "다 자란 나무"); w.season = "summer";
  const seen = []; w.on("treeShake", r => seen.push(r)); const drops = []; w.on("treeDrop", d => drops.push(d));
  const r1 = w.shakeTree(t.id, 100); assert.ok(r1 && !r1.light);
  const r2 = w.shakeTree(t.id, 110); assert.ok(r2.light && !r2.item, "10초 뒤: 살짝만");
  const r3 = w.shakeTree(t.id, 100 + TS.SHAKE_COOLDOWN); assert.ok(!r3.light, "20초 뒤: 다시");
  assert.equal(seen.length, 3);
  // 하루 몫: 장작이 나올 띠만 나오는 난수로
  w.shakeRnd = () => 0.2; let now = 1000, capped = 0; const before = w.shakeInfo().wood;
  for (let i = 0; i < 12; i++) { const r = w.shakeTree(t.id, now += TS.SHAKE_COOLDOWN); if (r.capped) capped++; }
  assert.equal(w.items.firewood, TS.SHAKE_WOOD_DAY, "하루 8개까지"); assert.equal(capped, 12 - (TS.SHAKE_WOOD_DAY - before));
  assert.equal(w.shakeInfo().left, 0); assert.match(TS.SHAKE_CAP_LINE, /오늘은 장작을 넉넉히 모았어요/);
  assert.equal(drops.filter(d => d.kind === "wood").at(-1).today, TS.SHAKE_WOOD_DAY);
  w.time += NEWS_DAY_SECS; w.shakeTree(t.id, now += TS.SHAKE_COOLDOWN); assert.equal(w.items.firewood, TS.SHAKE_WOOD_DAY + 1, "다음 날 다시");
  // 다른 나무는 쉬는 시간이 따로
  const t2 = w.trees.find(o => o !== t && TS.canShake(o)); if (t2) assert.ok(!w.shakeTree(t2.id, now).light);
  // 묘목·그루터기·치운 나무
  assert.equal(TS.canShake({ alive: true, grow: 30, sapling: true }), false); assert.equal(TS.canShake({ alive: false }), false); assert.equal(TS.canShake({ alive: true, removed: true }), false);
  t.alive = false; assert.equal(w.shakeTree(t.id, now + 999), null, "베인 나무"); t.alive = true;
  assert.equal(w.shakeTree("없는 나무", 0), null);
  // 보상 띠
  assert.ok(REWARD_EVENTS.includes("treeDrop"));
  const rw = rewardOf("treeDrop", drops.find(d => d.kind === "wood"), w); assert.equal(rw.tier, "medium"); assert.equal(rw.to, "bag"); assert.match(rw.title, /장작 획득/); assert.equal(rw.icon, "🪵");
  const rc = rewardOf("treeDrop", { item: ITEMS.find(i => i.id === "snowCone"), kind: "cone" }, w); assert.ok(rc.rare);
});

test("흔들기는 마을 난수를 안 씀: 흔든 마을과 안 흔든 마을이 같은 시뮬 결과", () => {
  const a = fresh(), b = fresh(), t = grown(a);
  for (let i = 0; i < 30; i++) a.shakeTree(t.id, i * TS.SHAKE_COOLDOWN);
  for (let i = 0; i < 600; i++) { a.update(0.5); b.update(0.5); }
  const pick = w => JSON.stringify(w.units.map(u => [u.x, u.z, u.state, u.coins]));
  assert.equal(pick(a), pick(b));
});

test("장작 → 저장고 공사 재료: 저장고가 있어야 · 1개 = 나무 1 · 돈은 안 받음 · 칸이 차면 들어갈 만큼만 · 오늘 기록", () => {
  const w = fresh(), u = w.units[0];
  w.items.firewood = 5;
  let f = w.firewoodInfo(); assert.equal(f.ok, false); assert.match(f.reason, /저장고를 지으면/);
  assert.equal(w.depositFirewood().ok, false); assert.equal(w.items.firewood, 5, "저장고가 없으면 그대로");
  assert.match(bagWoodHtml(f), /disabled/); assert.match(bagWoodHtml(f), /저장고를 지으면/);
  const sh = placeNear(w, "storehouse", u.x, u.z); assert.ok(sh && w.isDone(sh));
  const wood0 = w.res.wood || 0, vault0 = w.bank.vault, coins0 = w.units.reduce((s, o) => s + (o.coins || 0), 0);
  const gives = []; w.on("firewoodGive", e => gives.push(e));
  const r1 = w.depositFirewood(1); assert.deepEqual(r1, { ok: true, n: 1 });
  assert.equal(w.items.firewood, 4); assert.equal(sh.mat.wood, 1); assert.equal(w.res.wood, wood0 + 1);
  const r2 = w.depositFirewood(); assert.equal(r2.n, 4); assert.equal(w.items.firewood || 0, 0); assert.equal(sh.mat.wood, 5); assert.equal(w.res.wood, wood0 + 5);
  assert.equal(w.bank.vault, vault0, "금고 그대로(돈 안 받음)"); assert.equal(w.units.reduce((s, o) => s + (o.coins || 0), 0), coins0);
  assert.equal(gives.length, 2); assert.equal(w.shakeInfo().gave, 5);
  assert.equal(w.depositFirewood().ok, false, "장작이 없으면");
  // 칸이 거의 찼으면 들어갈 만큼만
  sh.mat.stone = 0; sh.mat.iron = 0; w.res.stone = (w.res.stone || 0) + 60; const room = w.matRoom(sh); w.matPut(sh, { stone: room - 2 });
  w.items.firewood = 6; const r3 = w.depositFirewood(); assert.equal(r3.n, 2); assert.equal(w.items.firewood, 4); assert.equal(GR.matSum(sh.mat), 60);
  f = w.firewoodInfo(); assert.equal(f.ok, false); assert.match(f.reason, /꽉 찼어요/);
  // 배낭 화면
  w.items.firewood = 3; sh.mat.stone -= 10; w.res.stone -= 10;
  const h = bagHtml(w.items, [], { ITEMS, MATERIALS: MATERIAL_ITEMS }, { wood: w.firewoodInfo(), today: w.shakeInfo() });
  assert.match(h, /장작 3개/); assert.match(h, /data-wood="all"/); assert.match(h, /저장고에 넣기/); assert.match(h, /하나만/); assert.ok(!/undefined|NaN/.test(h));
  assert.equal(bagKindOf("firewood", { ITEMS, MATERIALS: MATERIAL_ITEMS }).kind, "재료");
  assert.equal(bagWoodHtml({ have: 0 }), "", "장작이 없으면 판도 없음");
});

test("저장·불러오기: 장작 수와 오늘 흔들기 기록이 남음 · 예전 저장(기록 없음)은 0부터", () => {
  const w = fresh(), t = grown(w); w.shakeRnd = () => 0.2;
  for (let i = 0; i < 3; i++) w.shakeTree(t.id, i * TS.SHAKE_COOLDOWN);
  const j = JSON.parse(JSON.stringify(w.serialize())); assert.deepEqual(j.shake, { day: w.shake.day, wood: 3, gave: 0 });
  const w2 = World.fromJSON(j, seededRandom(1)); assert.equal(w2.items.firewood, 3); assert.equal(w2.shakeInfo().wood, 3); assert.equal(w2.shakeInfo().left, TS.SHAKE_WOOD_DAY - 3);
  delete j.shake; const w3 = World.fromJSON(j, seededRandom(1)); assert.deepEqual(w3.shake, { day: 0, wood: 0, gave: 0 }); assert.equal(w3.shakeInfo().left, TS.SHAKE_WOOD_DAY);
  assert.ok(w3.shakeTree(t.id, 0), "예전 저장에서도 흔들림");
  assert.deepEqual(TS.shakeFromSave({ day: "x", wood: -3, gave: 2.7 }), { day: 0, wood: 0, gave: 2 });
});
