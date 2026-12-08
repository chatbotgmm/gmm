// 저장고 역할 셋(world/granary.js · World 저장고 · units/unitBrain.js 재료 꺼내기 · ui/bldView.js 카드):
//  ❄️ 겨울 대비(겨울 낚시 0.75배 · 가을 알림 · 겨울까지 N일, 버틸 수 있는 날 M일) · 🧱 공용 창고(저장고마다 재료 60칸, 가까운 창고에서 꺼냄) ·
//  ⚖️ 물가 안정(끄기·보통·강하게: 싸면 사 모으고 비싸면 정한 값에 풂, 돈은 금고 ↔ 갈매미로만) · 저장·불러오기. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS, UNITS } from "../src/data/catalog.js";
import * as E from "../src/world/economy.js";
import * as GR from "../src/world/granary.js";
import * as S from "../src/world/season.js";
import { newsFor } from "../src/world/news.js";
import { ALERTS } from "../src/ui/newsAlerts.js";
import * as V from "../src/ui/bldView.js";
import { spareStock, fetchSource } from "../src/units/unitBrain.js";
import { findPath } from "../src/world/pathfinding.js";
import { checkPlacement } from "../src/world/placement.js";

const spotFor = (w, d, dx = 6, dz = 9) => { const c = w.center, bk = w.bankB().door;
  for (let r = 4; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + dx + Math.cos(a) * r), z = Math.floor(c.z + dz + Math.sin(a) * r), ck = checkPlacement(w.grid, BUILDINGS[d], x, z, 0, w.units); if (ck.ok && findPath(w.grid, bk.x, bk.z, ck.door.x, ck.door.z)) return [x, z]; }
  return null; };
const put = (w, d, dx, dz, hits = 1e9) => { const s = spotFor(w, d, dx, dz); assert.ok(s, d); const r = w.placeBuilding(d, s[0], s[1], 0, null, hits); assert.ok(r.ok, r.reason); return r.building; };
const town = () => { const w = World.create(7, seededRandom(5), { wild: true, firstGull: true }); w.isNight = false; return w; };
const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0) + [...w.buildings.values()].reduce((a, b) => a + (b.order?.left || 0), 0);
const words = c => [c.title, c.sub, ...c.parts].join("\n").replace(/<[^>]*>/g, " ");
const reload = w => World.fromJSON(JSON.parse(JSON.stringify(w.serialize())), seededRandom(1));

// ---- ❄️ 겨울 대비
test("겨울 대비: 겨울엔 물고기가 0.75배만 묾(날씨 배수와 곱함), 다른 계절은 그대로", () => {
  assert.equal(S.effects("winter", "clear").fish, 0.75);
  assert.equal(S.effects("winter", "snow").fish, 0.75 * 0.9);
  for (const s of ["spring", "summer", "autumn"]) assert.equal(S.effects(s, "clear").fish, 1, s);
  assert.equal(S.effects("winter", "storm").fish, 0, "폭풍은 여전히 못 낚음");
});

test("겨울 대비: 가을 14일 안쪽이면 새 날마다 소식 한 줄, 저장고가 있으면 버틸 날을, 없으면 지으라고", () => {
  const w = town(); w.setSeason("autumn"); const got = []; w.on("winterSoon", e => got.push(e));
  assert.equal(w.setDay("2026-11-10"), true); assert.equal(got.length, 0, "21일 남음: 아직");
  w.setDay("2026-11-20"); assert.equal(got.length, 1); assert.equal(got[0].days, 11); assert.equal(got[0].has, false);
  assert.match(newsFor("winterSoon", got[0], w).text, /겨울까지 11일 남았어요.*저장고를 지어/);
  w.setDay("2026-11-20"); assert.equal(got.length, 1, "같은 날은 한 번만");
  w.instantBuild = true; put(w, "storehouse"); w.granary = 30; w.setDay("2026-11-28");
  assert.equal(got[1].days, 3); assert.equal(got[1].has, true); assert.equal(got[1].hold, GR.winterDaysOf(w));
  assert.match(newsFor("winterSoon", got[1], w).text, new RegExp(`저장고 음식 30개로 마을 시간 ${got[1].hold}일을 버틸 수 있어요`));
  w.setSeason("winter"); w.setDay("2026-12-02"); assert.equal(got.length, 2, "겨울이 되면 안 띄움");
  assert.equal(ALERTS.winterSoon.daily, true, "알림 줄은 마을 하루 한 줄");
});

test("겨울 대비 카드: 겨울까지 N일, 버틸 수 있는 날 M일 · 여러 채면 음식 칸이 채 수만큼", () => {
  const w = town(); w.instantBuild = true; const a = put(w, "storehouse"); w.granary = 40; w.setSeason("autumn");
  const c = V.storeCardOf(a, w, undefined, new Date(2026, 10, 26, 12));
  assert.match(c.parts[0], /❄️ 겨울까지 5일/, "넉넉하면 머리 한 줄이 겨울까지 남은 날");
  assert.match(c.parts[1], new RegExp(`겨울에 버티는 날</span><b class="row-v">${GR.winterDaysOf(w)}일</b>`));
  assert.match(c.parts[0], /40 \/ 80/);
  put(w, "storehouse", -8, 9); assert.equal(w.granaryCap(), 160); assert.match(V.storeCardOf(a, w).parts[0], /40 \/ 160/);
  w.setSeason("winter"); assert.match(V.storeCardOf(a, w, undefined, new Date(2026, 11, 5)).parts[0], /❄️ 지금 겨울/);
  w.granary = 5; const lowC = V.storeCardOf(a, w, undefined, new Date(2026, 11, 5)); assert.match(lowC.parts[0], /겨울 음식이 모자라요/); assert.match(lowC.parts[1], /지금 겨울, 버티는 날<\/span>/, "머리가 경고면 지금 겨울은 줄로");
});

// ---- 🧱 공용 창고
test("공용 창고: 창구에서 산 재료는 창구에서 가장 가까운 저장고에 들어가고(값은 은행이 똑같이), 한 채에 60개까지만", () => {
  const w = town(); w.instantBuild = true; const st = put(w, "storehouse"); w.instantBuild = false;
  const m = w.addUnitByName("꽃"); m.inv.wood = 50; m.inv.stone = 20; m.inv.iron = 0;
  w.monOn = () => false; const r0 = { ...w.res }, ev = []; w.on("storeMat", e => ev.push(e.items));
  const r = w.sellRaw(m);
  assert.deepEqual(r.items, { wood: 50, stone: 20, iron: 0 }, "중앙은행이 없는 섬: 다 삼");
  assert.deepEqual(ev, [{ wood: 50, stone: 10 }], "자리 60개만큼");
  assert.equal(w.res.wood - r0.wood, 50, "마을 재료에는 다 들어감(나머지는 은행 창고)"); assert.equal(GR.matSum(st.mat), E.MAT_CAP); assert.equal(w.matRoom(st), 0);
  assert.equal(w.bankMat("stone"), r0.stone + 10, "은행 창고 몫 = 마을 재료 − 저장고 몫");
});

test("공용 창고: 건축가는 모자란 재료를 가장 많이 채우는 곳, 같으면 가까운 창고에서 꺼내고, 꺼내면 그 저장고 칸도 줄어듦", () => {
  const w = town(); const u = w.units[0]; u.job = "builder"; u.inv = E.newBag();
  w.instantBuild = true; const st = put(w, "storehouse", 16, 14); w.instantBuild = false;
  const b = put(w, "house", 18, 18, 0);
  w.res.wood = 20; w.res.stone = 20; st.mat = { wood: 10, stone: 10, iron: 0 };
  u.x = st.door.x + 0.5; u.z = st.door.z + 1.5;
  const dBank = Math.hypot(w.bankB().door.x - u.x, w.bankB().door.z - u.z), dSt = Math.hypot(st.door.x - u.x, st.door.z - u.z); assert.ok(dSt < dBank);
  const f = fetchSource(u, w, b, { wood: 5, stone: 5 }); assert.equal(f.src, st, "둘 다 채우면 가까운 저장고"); assert.deepEqual(f.take, { wood: 5, stone: 5 });
  const e = fetchSource(u, w, b, { wood: 12 }); assert.equal(e.src, st, "둘 다 10개씩: 같으면 가까운 저장고"); assert.equal(e.take.wood, 10);
  w.res.wood = 30; const g = fetchSource(u, w, b, { wood: 12 }); assert.equal(g.src, w.bankB(), "저장고엔 10개뿐: 12개를 다 채우는 은행"); assert.equal(g.take.wood, 12, "은행 몫 = 30 − 10"); w.res.wood = 20;
  // 실제로 걸어가 꺼냄
  u.committed = b.id; b.busy = u.unitId; u.timer = 0; u.full = 90; u.needs.energy = 100;
  let fetched = null; for (let t = 0; t < 60 && !fetched; t += 0.05) { if (u.state === "GoFetch") fetched ||= u.fetch && { ...u.fetch }; w.update(0.05); }
  assert.ok(fetched, "가지러 감"); assert.equal(fetched.at, st.id, "저장고로");
  for (let t = 0; t < 30 && u.state === "GoFetch"; t += 0.05) w.update(0.05);
  const took = (u.load?.wood || 0) + (u.load?.stone || 0) + (b.hits > 0 ? 1 : 0);
  assert.ok(took > 0, "짐을 받음"); assert.ok(st.mat.wood < 10 || st.mat.stone < 10, `저장고 칸이 줄어듦 ${JSON.stringify(st.mat)}`);
  assert.ok(st.mat.wood <= w.res.wood && st.mat.stone <= w.res.stone);
});

test("공용 창고: 예약은 창고마다 따로, 마을 재료가 줄면 저장고 몫도 맞춰지고, 저장·불러오기에 남음", () => {
  const w = town(); w.instantBuild = true; const st = put(w, "storehouse"); w.res.wood = 30; st.mat = { wood: 20, stone: 0, iron: 0 };
  const a = w.units[0], o = w.addUnitByName("꽃");
  o.fetch = { b: "x", take: { wood: 8 }, at: st.id };
  assert.equal(spareStock(w, "wood", a, st), 12, "저장고 20 − 예약 8"); assert.equal(spareStock(w, "wood", a, w.bankB()), 10, "은행 몫 10, 은행 예약 없음");
  o.fetch = { b: "x", take: { wood: 4 }, at: null }; assert.equal(spareStock(w, "wood", a, w.bankB()), 6); assert.equal(spareStock(w, "wood", a, st), 20);
  o.fetch = null;
  const w2 = reload(w), st2 = [...w2.buildings.values()].find(b => b.defId === "storehouse");
  assert.deepEqual(st2.mat, { wood: 20, stone: 0, iron: 0 }, "저장고 재료가 남음");
  w2.res.wood = 5; w2.matFix(); assert.equal(st2.mat.wood, 5, "다른 곳에서 마을 재료를 써서 줄면 저장고 몫도");
  const j = JSON.parse(JSON.stringify(w.serialize())); for (const b of j.buildings) delete b.mat;
  const w3 = World.fromJSON(j, seededRandom(1)), st3 = [...w3.buildings.values()].find(b => b.defId === "storehouse");
  assert.equal(GR.matSum(st3.mat), 0, "예전 저장: 재료는 모두 은행 창고"); assert.equal(w3.bankMat("wood"), 30);
});

// ---- ⚖️ 물가 안정
test("물가 안정 띠: 평소 값 이하면 사 모으고 넘으면 풂. 보통은 한 칸 싸게, 강하게는 평소 값에, 끄기는 예전처럼", () => {
  assert.deepEqual(GR.stabBand(1, 3), { buy: 3, sell: 3 }); assert.deepEqual(GR.stabBand(2, 3), { buy: 3, sell: 3 });
  assert.deepEqual(GR.stabBand(0, 3), { buy: Infinity, sell: Infinity });
  assert.equal(GR.stabPrice(1, 3, 5), 4); assert.equal(GR.stabPrice(1, 3, 4), 3); assert.equal(GR.stabPrice(2, 3, 5), 3);
  assert.equal(GR.stabPrice(1, 4, 5), 4, "겨울(평소 값 4)에도 가장 비싼 5보다 싸게 풂: 예전 띠는 겨울에 풀 수 없었음");
  assert.deepEqual(GR.stabBand(2, 4, 3), { buy: 4, sell: 3 }, "강하게 겨울: 덧값 없는 3을 넘으면 풂"); assert.equal(GR.stabPrice(2, 4, 4, 3), 3);
  assert.equal(GR.stabFromSave(undefined), 1, "예전 저장 → 보통"); assert.equal(GR.stabFromSave(2), 2); assert.equal(GR.stabFromSave(7), 1);
});

test("물가 안정: 값이 오르면 저장고가 정한 값에 풀고(음식 4개 이상일 때), 비쌀 때는 사 모으지 않음(반도 안 찼으면 모음), 끄면 예전처럼", () => {
  const w = town(); w.instantBuild = true; put(w, "storehouse"); w.setSeason("autumn"); w.monOn = () => false;
  const hungry = () => { for (const u of w.units) u.full = 10; };            // 배고픈 갈매미가 많음 → 값 +1
  for (const u of w.units) { u.inv = E.newBag(); u.full = 10; }
  w.granary = 50; w.updatePrices(); const idx = w.foodIdx0; assert.ok(idx >= 4, `값이 오름 ${idx}`);
  assert.equal(w.stabSelling(), true, "평소 값 3보다 비쌈: 풂"); assert.equal(w.foodPrice(), idx - 1, "보통: 한 칸 싸게");
  assert.equal(w.stabBuyOk(), false, "평소 값 3보다 비쌈: 사 모으지 않음");
  const f = w.units[0]; f.job = "farmer"; f.inv.food = 12; assert.equal(w.stockFood(f), 0, "비싼 때는 맡기지 않음");
  w.granary = 39; assert.equal(w.stabBuyOk(), true, "저장고가 반(40)도 안 차면 비싸도 겨울 몫부터 모음"); assert.ok(w.stockFood(f) > 0); f.inv.food = 12; w.granary = 50;
  assert.ok(w.setGranaryStab(2)); hungry(); w.updatePrices(); assert.equal(w.foodPrice(), 3, "강하게: 평소 값 3에서 멈춤");
  w.setSeason("winter"); hungry(); w.granary = 50; w.setGranaryStab(1); w.updatePrices(); assert.equal(w.foodIdx0, 5, "겨울 + 배고픔 = 가장 비싼 5");
  assert.equal(w.stabSelling(), true, "겨울에도 풂"); assert.equal(w.foodPrice(), 4); w.setGranaryStab(2); assert.equal(w.foodPrice(), 3, "강하게 겨울: 겨울 덧값까지 눌러 3"); w.setGranaryStab(1); w.setGranaryStab(2); w.setSeason("autumn"); hungry();
  w.granary = 3; w.updatePrices(); assert.equal(w.foodPrice(), w.foodIdx0, "음식이 4개보다 적으면 안 풂(겨울 몫)");
  assert.ok(w.setGranaryStab(0)); w.granary = 20; hungry(); w.updatePrices(); assert.equal(w.foodPrice(), w.foodIdx0, "끄기: 안 풂");
  assert.equal(w.stabBuyOk(), true, "끄기: 늘 사 모음"); assert.ok(w.stockFood(f) > 0);
  assert.equal(w.setGranaryStab(0), false, "같은 값"); assert.equal(w.setGranaryStab(5), false, "없는 값");
  const w2 = reload(w); assert.equal(w2.granaryStab, 0, "세기는 저장됨");
  const j = JSON.parse(JSON.stringify(w.serialize())); delete j.granaryStab; assert.equal(World.fromJSON(j, seededRandom(1)).granaryStab, 1, "예전 저장 → 보통");
});

test("물가 안정 돈: 사 모으기는 금고 → 농부, 풀어 팔기는 갈매미 → 금고, 나눠 주기는 돈 없음 — 돈의 합 그대로", () => {
  const w = World.create(7, seededRandom(11), { wild: true, firstGull: true }); for (const d of UNITS) w.addUnitByName(d.name);
  w.instantBuild = true; w.bank.vault = 5000; put(w, "storehouse"); assert.ok(w.monOn(), "중앙은행 섬");
  const b = w.units.filter(u => u.job !== "merchant")[1]; b.coins = 50; b.inv = E.newBag();
  const m0 = M(w), f = w.units.find(u => u.job !== "merchant"); f.job = "farmer"; f.inv.food = 20; f.inv.fish = 0;
  w.foodIdx0 = 2; const v0 = w.bank.vault, n = w.stockFood(f); assert.ok(n > 0); assert.equal(v0 - w.bank.vault, n * E.GRANARY_BUY, "금고에서 냄"); assert.equal(M(w), m0);
  for (const u of w.units) u.full = 10; w.updatePrices(); const price = w.foodPrice();
  const v1 = w.bank.vault; assert.equal(w.takeFood(b), "buy"); assert.equal(w.bank.vault - v1, price, "판 돈은 금고로"); assert.equal(M(w), m0);
  const had = b.coins; b.coins = 0; const m1 = M(w); b.full = 5; assert.equal(w.takeFood(b), "free"); assert.equal(M(w), m1, "나눠 주기는 돈이 안 움직임"); b.coins = had;
  const p0 = w.bank.printed || 0, g0 = w.bank.guestIn || 0, c0 = w.bank.custom || 0;
  for (let t = 0; t < 60; t += 0.1) w.update(0.1);
  assert.ok(Math.abs(M(w) - m0 - ((w.bank.printed || 0) - p0) - ((w.bank.guestIn || 0) - g0) + ((w.bank.custom || 0) - c0)) < 1e-6, "1분 돌려도(저장고가 사고팔아도) 새 돈 없음");
});

// ---- 카드
test("저장고 카드: 세 역할이 한 장에, 글은 깨끗하고 가운뎃점·괄호 없음, 세기 단추 셋은 누를 수 있게", () => {
  const w = town(); w.instantBuild = true; const st = put(w, "storehouse"); st.mat = { wood: 12, stone: 3, iron: 0 }; w.res.wood = Math.max(w.res.wood, 12); w.res.stone = Math.max(w.res.stone, 3);
  w.granary = 30; w.updatePrices();
  const c = V.storeCardOf(st, w, (k, t, h) => `<details><summary>${t}</summary>${h}</details>`, new Date(2026, 10, 20));
  const t = words(c); assert.ok(!/undefined|NaN|\[object|null/.test(t), t); assert.ok(!/[·()]/.test(t), `가운뎃점·괄호 없음: ${t}`);
  assert.ok(!t.includes(GR.GRANARY_ROLE), "역할 문단 대신 흐름 줄과 값 띠");
  assert.match(c.parts[2], /🏦.*창구.*→.*🧱 15 \/ 60.*🪵12 🪨3.*→.*👷.*건축가/s, "🏦 창구 → 🏚️ → 👷 건축가 흐름, 0인 재료는 숨김"); assert.doesNotMatch(c.parts[2], /⛓️0/);
  assert.match(c.parts[3], /⚖️ 음식 값 <b>🪙\d+<\/b>/);
  const btns = c.parts[3].match(/data-act="stab" data-v="\d"/g); assert.equal(btns.length, 3);
  assert.match(c.parts[3], /data-v="1" aria-checked="true" class="on"><svg class="wave"[^]*?<\/svg><b>보통<\/b><span class="bc-sub">📤 한 칸 싸게</);
  const band = w.stabBand(); assert.match(c.parts[3], w.stabSelling() ? /▼ 원래/ : /▼ 지금/, "띠에 시세 칸 표시, 싸게 푸는 중이면 원래 값"); assert.match(c.parts[3], new RegExp(`📥 🪙${band.buy} 이하 모음`)); assert.match(c.parts[3], new RegExp(`📤 🪙${band.sell + 1}부터 한 칸 싸게 풂`));
  assert.match(c.parts[3], /반 안 차면 늘 모음<\/span><b class="row-v">40개 아래/);
  w.setGranaryStab(2); assert.match(V.storeCardOf(st, w).parts[3], /📤 🪙3에 묶음/, "강하게는 한 해 평소 값 🪙3(granary.js stabPrice)");
  w.setGranaryStab(0); const off = V.storeCardOf(st, w).parts[3]; assert.match(off, /📥 늘 모으는 중/); assert.doesNotMatch(off, /pband/, "끄면 값 띠 없음");
  assert.equal(V.stabToastOf(0, "🪙3"), `⚖️ 물가 안정 끄기 → ${V.stabSubOf(0)}`, "알림과 카드가 같은 말");
});

test("🆘 먹을 길이 막힌 곳에 갇힌 배고픈 갈매미는 은행 앞으로 옮겨져 저장고에서 나눠 받음(갇히지 않았으면 그대로)", async () => {
  const { _pokeApi } = await import("../src/units/unitBrain.js");
  const w = town(); w.instantBuild = true; put(w, "storehouse"); w.granary = 10; w.monOn = () => false;
  const u = w.units[0]; u.inv = E.newBag(); u.coins = 0; u.full = 10; u.state = "Idle";
  assert.equal(w.rescueTrapped(u), false, "은행과 같은 땅이면 안 옮김");
  const sx = Math.floor(u.x), sz = Math.floor(u.z), real = w.compAt.bind(w); w.compAt = (x, z) => (x === sx && z === sz ? 999 : real(x, z));   // 이 칸만 다른 덩어리(갇힌 빈터)로
  const seen = []; w.on("rescued", e => seen.push(e));
  assert.ok(_pokeApi.startActivity(u, "eat", w, seededRandom(2)), "먹으러 감");
  assert.equal(seen.length, 1, "한 번 옮김"); assert.notEqual(`${Math.floor(u.x)},${Math.floor(u.z)}`, `${sx},${sz}`);
  assert.equal(u.state, "GoMarket", "저장고로"); assert.match(newsFor("rescued", seen[0], w).text, /은행 앞으로 데려왔어요/);
  assert.ok(ALERTS.rescued);
});

test("길 없이 남은 뛰어놀기는 바로 끝남(한자리에 서서 굶지 않게)", () => {
  const w = town(), u = w.units[0]; u.state = "Zoomies"; u.path = null; u.once = null; u.chain = 0; u.activity = "zoomies";
  w.update(0.1);
  assert.ok(u.state !== "Zoomies" || u.path, "뛰어놀기에 갇히지 않음(끝내고 다음 일을 고름)");
});

test("굶는 갈매미가 같은 칸에 20초 넘게 갇혀 있으면 하던 것을 놓고 먹으러 감", () => {
  const w = town(); w.instantBuild = true; put(w, "storehouse"); w.granary = 30;
  const u = w.units[0], b = [...w.buildings.values()].find(q => q.defId === "bank");
  u.state = "GoToBuilding"; u.targetBuildingId = b.id; u.path = null; u.once = null; u.full = 0; u.activity = "enter"; u.coins = 0;
  const seen = new Set(); for (let t = 0; t < 25; t += 0.1) { u.full = 0; w.update(0.1); seen.add(u.activity); }
  assert.ok(seen.has("eat") || u.state !== "GoToBuilding", `먹으러 감: ${[...seen].join(",")} ${u.state}`);
});
