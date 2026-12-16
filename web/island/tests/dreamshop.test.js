// 🫧 꿈방울 재화(#47, world/dreamShop.js · World 꿈방울 메서드 · ui/dreamShopView.js): 지갑 저장·옛 저장·잘못된 값 · 터뜨리면 +1 ·
// 꿈 가게 · 소원 바꾸기·미리보기 · 변신 엿보기·기울이기 · 손님 배 부르기(실제 하루 한 번) · 🖨️ 긴급 발행 꿈방울 비용 · 화면 글. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { ITEMS, FURNITURE, SHOP_FURNITURE } from "../src/data/catalog.js";
import * as DS from "../src/world/dreamShop.js";
import * as MON from "../src/world/monetary.js";
import * as RT from "../src/world/rate.js";
import * as EV from "../src/world/evolve.js";
import { Dreams, DREAM_AFTER } from "../src/world/dreams.js";
import { rollItem } from "../src/world/jobs.js";
import { WISH_BY_ID } from "../src/world/wishes.js";
import { dreamShopHtml, dreamEvoHtml, dreamActText, mintLackText, dreamShopKey } from "../src/ui/dreamShopView.js";
import { mintSheetHtml } from "../src/ui/bankApp.js";
import { emergCardHtml } from "../src/ui/rateView.js";
import { bankApp2Html } from "../src/ui/bankApp.js";
import { bankAlertOf } from "../src/ui/phoneHome.js";
import * as BT from "../src/world/boats.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
function town() {
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  for (const n of ["목수", "미니"]) w.addUnitByName(n);
  w.units.forEach((u, i) => { u.coins = 400 + i * 100; });
  w.bank.vault = 300; return w;
}
const textOf = html => html.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/g, " ");
const plain = t => assert.ok(!/[()·]/.test(t), `괄호·가운뎃점 없음: ${t.match(/.{0,20}[()·].{0,20}/)?.[0]}`);

test("값은 한 곳: 긴급 발행 3개 · 손님 부르기 8개 · 꿈 가구 5~6개 값 3~12 · 기울이기는 작게", () => {
  assert.equal(RT.EMERG_DREAM, 3); assert.equal(DS.BOAT_CALL_COST, 8); assert.equal(DS.DREAM_GAIN, 1);
  assert.ok(DS.DREAM_SHOP.length >= 5 && DS.DREAM_SHOP.length <= 6);
  for (const it of DS.DREAM_SHOP) { assert.ok(it.dream >= 3 && it.dream <= 12, it.id); assert.ok(FURNITURE[it.furniture]?.shape, `${it.id}: 기존 모양 재사용`); assert.ok(!FURNITURE[it.furniture].asset, "새 모델 파일 없음"); assert.ok(!SHOP_FURNITURE.includes(it.furniture), "잡화점에서 안 팖"); }
  assert.ok(DS.DREAM_TILT > 0 && DS.DREAM_TILT < EV.DISP_BONUS / 2, "성향 덤보다 훨씬 작게");
  assert.ok(!DS.DREAM_SHOP.some(i => i.clothes), "옷은 꺼 둔 상태라 꿈 가게에 없음");
  assert.match(readFileSync(new URL("../src/world/dreamShop.js", import.meta.url), "utf8"), /옷은 켜지면 추가/);
});

test("꿈 가구는 낚시로 안 나옴(맨 뒤에 붙여 기존 낚시 결과 그대로)", () => {
  const dreamIdx = ITEMS.findIndex(i => i.dream > 0); assert.ok(ITEMS.slice(dreamIdx).every(i => i.dream > 0 || i.gift || i.parcel || i.isle || i.port), "ITEMS 맨 뒤에(그 뒤로는 낚시로 안 나오는 것만 — 밭 가꾸기 꼬마 작물·하늘 택배 가구·이웃 섬 가구)");
  const rnd = seededRandom(9); for (let i = 0; i < 3000; i++) assert.ok(!rollItem({ skills: {} }, rnd, "summer", 3).dream);
});

test("지갑: 기본 0 · 저장·불러오기 · 옛 저장(키 없음) 0 · 잘못된 값은 0 또는 상한", () => {
  const w = fresh(); assert.equal(w.dreamPurse, 0); assert.deepEqual(w.mintPurse(), { dream: 0 });
  w.dreamPurse = 7; w.dreamBought = { dreamRug: 2 }; w.dreamBoat = "2026-12-06";
  const j = JSON.parse(JSON.stringify(w.serialize())); assert.equal(j.dreamPurse, 7);
  const w2 = World.fromJSON(j); assert.equal(w2.dreamPurse, 7); assert.deepEqual(w2.dreamBought, { dreamRug: 2 }); assert.equal(w2.dreamBoat, "2026-12-06");
  const old = { ...j }; delete old.dreamPurse; delete old.dreamBought; delete old.dreamBoat;
  const w3 = World.fromJSON(old); assert.equal(w3.dreamPurse, 0); assert.deepEqual(w3.dreamBought, {}); assert.equal(w3.dreamBoat, null);
  for (const [v, want] of [[-3, 0], ["abc", 0], [null, 0], [NaN, 0], [Infinity, 0], [2.9, 2], ["5", 0], [true, 0], [[3], 0], [1e9, DS.DREAM_PURSE_MAX], [{}, 0]]) assert.equal(DS.purseFromSave(v), want, String(v));
  assert.equal(World.fromJSON({ ...j, dreamPurse: "x", dreamBought: { dreamRug: -1, nope: 3 }, dreamBoat: "어제" }).dreamPurse, 0);
  assert.deepEqual(DS.dreamBoughtFromSave({ dreamRug: -1, nope: 3, dreamBed: 1 }), { dreamBed: 1 });
});

test("얻기: 밤 꿈방울을 톡 터뜨리면 +1(난수 안 씀) · 방울이 없으면 그대로", () => {
  const w = fresh(), u = w.units[0], d = new Dreams(w);
  u.state = "Sleep"; u.insideBuildingId = null; w.isNight = true; d.step(); w.time += DREAM_AFTER + 1; d.step(); assert.ok(d.has(u));
  const w0 = fresh(); assert.equal(w.rnd(), w0.rnd(), "같은 씨앗");
  const r = d.pop(u); assert.equal(r.gain, 1); assert.equal(r.purse, 1); assert.equal(w.dreamPurse, 1);
  assert.equal(d.pop(u), null, "방울이 없으면 null"); assert.equal(w.dreamPurse, 1);
  assert.equal(w.rnd(), w0.rnd(), "터뜨려도 월드 난수 순서가 그대로");
  w.dreamPurse = DS.DREAM_PURSE_MAX; w.addDream(); assert.equal(w.dreamPurse, DS.DREAM_PURSE_MAX, "상한");
});

test("꿈 가게: 사면 차감 + 배낭으로 · 모자라면 거절(그대로) · 모르는 물건 거절", () => {
  const w = fresh(), it = DS.DREAM_SHOP[0]; let ev = null; w.on("dreamBuy", a => { ev = a; });
  w.dreamPurse = it.dream - 1; assert.equal(w.buyDream(it.id), false); assert.equal(w.dreamPurse, it.dream - 1); assert.ok(!w.items[it.id]);
  w.dreamPurse = it.dream + 2; assert.equal(w.buyDream(it.id), true); assert.equal(w.dreamPurse, 2); assert.equal(w.items[it.id], 1); assert.equal(w.dreamBought[it.id], 1); assert.equal(ev.item, it);
  assert.equal(w.buyDream("pearl"), false, "꿈 가게 물건이 아님"); assert.equal(w.dreamPurse, 2);
});

test("긴급 발행: 꿈방울 3개가 있어야 찍힘 · 찍으면 3개 차감 · 모자라면 안 찍고 그대로 · 3일 간격·모자랄 때만 규칙은 그대로", () => {
  const w = town(); w.bank.vault = 10; const v0 = w.bank.vault;
  assert.deepEqual(MON.mintCost(100, w), { dream: 3 });
  w.dreamPurse = 2; assert.equal(w.print(100), 0, "2개로는 못 찍음"); assert.equal(w.dreamPurse, 2); assert.equal(w.bank.vault, v0);
  assert.equal(w.emergInfo().pay, false); assert.equal(w.emergInfo().ready, true);
  w.dreamPurse = 5; assert.equal(w.print(100), 100); assert.equal(w.dreamPurse, 2, "3개 냄"); assert.equal(w.bank.vault, v0 + 100);
  w.dreamPurse = 9; w.bank.vault = 10; assert.equal(w.print(100), 0, "3일 간격"); assert.equal(w.dreamPurse, 9, "못 찍으면 안 냄");
  const r = town(); r.dreamPurse = 9; r.bank.vault = 100000; assert.equal(r.print(100), 0, "금고가 넉넉하면 못 찍음"); assert.equal(r.dreamPurse, 9);
});

test("긴급 발행 화면: 모자라면 단추를 막고 쉬운 말로 까닭 · 있으면 단추가 켜짐", () => {
  const w = town(); w.bank.vault = 10; w.dreamPurse = 1;
  const h = mintSheetHtml(w, { step: 100 });
  assert.match(h, /data-mint="go" data-v="100" disabled/); assert.match(textOf(h), /꿈방울 3개가 있어야 찍어요, 밤에 자는 갈매미 꿈방울을 터뜨려 모아요/);
  assert.match(h, /꿈방울 3개 들어요[\s\S]*가진 것 1/); plain(textOf(h));
  assert.match(emergCardHtml(w.emergInfo()), /꿈방울 3개가 있어야 찍어요/);
  w.dreamPurse = 3; const h2 = mintSheetHtml(w, { step: 100 }); assert.match(h2, /data-mint="go" data-v="100">/); assert.ok(!/있어야 찍어요/.test(h2));
  assert.equal(mintLackText(), "꿈방울 3개가 있어야 찍어요, 밤에 자는 갈매미 꿈방울을 터뜨려 모아요");
});

/** 소원 하나를 직접 빌게 함 */
const giveWish = (w, u, id) => { const d = WISH_BY_ID[id], x = { id, unitId: u.unitId, base: d.base ? d.base(w, u) : w.units.length, age: 0 }; w.wishes.push(x); return x; };

test("소원 바꾸기: 다른 소원으로(같은 때는 늘 같은 답) · 2개 차감 · 모자람·축제 소원·다른 후보 없음은 거절", () => {
  const w = town(), u = w.units[0], x = giveWish(w, u, "stairs");
  w.dreamPurse = 1; assert.equal(w.dreamSwapWish(u.unitId).why, "dream"); assert.equal(x.id, "stairs"); assert.equal(w.dreamPurse, 1);
  const twin = town(); giveWish(twin, twin.units[0], "stairs"); twin.dreamPurse = 5;
  w.dreamPurse = 5; const r = w.dreamSwapWish(u.unitId); assert.ok(r.ok); assert.notEqual(x.id, "stairs"); assert.equal(r.from, "stairs"); assert.equal(w.dreamPurse, 5 - DS.WISH_SWAP_COST);
  assert.equal(twin.dreamSwapWish(twin.units[0].unitId).wish.id, x.id, "결정적으로 고름");
  assert.equal(w.dreamSwapWish(w.units[1].unitId).why, "none");
  const f = giveWish(w, w.units[1], "festival"); void f; assert.equal(w.dreamSwapWish(w.units[1].unitId).why, "fixed");
  const s = w.serialize(); assert.ok(s.wishes.some(o => o.unitId === u.unitId && o.id === x.id), "바뀐 소원이 저장됨");
});

test("다음 소원 미리보기: 1개 차감 → 그 갈매미의 다음 소원이 그것(makeWish가 먼저 고름) · 이미 본 게 있으면 공짜 · 모두 빌고 있으면 거절", () => {
  const w = town(); w.dreamPurse = 0; assert.equal(w.dreamPeekWish().why, "dream");
  w.dreamPurse = 3; const r = w.dreamPeekWish(); assert.ok(r.ok && !r.seen); assert.equal(w.dreamPurse, 3 - DS.WISH_PEEK_COST);
  assert.deepEqual(w.nextDreamWish(), { u: r.u, def: r.def });
  const again = w.dreamPeekWish(); assert.ok(again.ok && again.seen); assert.equal(w.dreamPurse, 3 - DS.WISH_PEEK_COST, "이미 본 건 공짜");
  const wish = w.makeWish(); assert.equal(wish.unitId, r.u.unitId); assert.equal(wish.id, r.def.id, "미리 본 그 소원");
  const full = town(); full.dreamPurse = 9; for (const u of full.units) giveWish(full, u, ["stairs", "bench", "market"][full.units.indexOf(u)]);
  assert.equal(full.dreamPeekWish().why, "full"); assert.equal(full.dreamPurse, 9);
});

test("변신: 엿보기 2개(한 번) → 앞선 두 모습 · 기울이기 3개(변신 한 번에 한 번, 본 두 모습 중) · 점수에 작게 · 저장 · 변신하면 지움", () => {
  const w = town(), u = w.units.find(o => !o.evo && o.disp) || w.units[0]; u.evo = null; u.disp ||= "sea"; u.growth = { sea: 10, green: 9, social: 2 };
  assert.equal(w.dreamEvoTilt(u.unitId, "물방울").why, "peek", "엿보기 먼저");
  w.dreamPurse = 1; assert.equal(w.dreamEvoPeek(u.unitId).why, "dream"); assert.ok(!u.dreamPeek); assert.equal(w.dreamPurse, 1);
  w.dreamPurse = 10; const p = w.dreamEvoPeek(u.unitId); assert.ok(p.ok); assert.equal(p.leads.length, 2); assert.equal(w.dreamPurse, 10 - DS.EVO_PEEK_COST);
  assert.equal(w.dreamEvoPeek(u.unitId).why, "seen"); assert.equal(w.dreamPurse, 8);
  assert.equal(w.dreamEvoTilt(u.unitId, "자이언트").why === "form" || p.leads.includes("자이언트"), true);
  const pick = p.leads[1], before = EV.evoScores(u).scores[pick];
  const t = w.dreamEvoTilt(u.unitId, pick); assert.ok(t.ok); assert.equal(w.dreamPurse, 8 - DS.EVO_TILT_COST);
  assert.ok(Math.abs(EV.evoScores(u).scores[pick] - before - DS.DREAM_TILT) < 1e-9, "점수에 DREAM_TILT만큼");
  assert.equal(w.dreamEvoTilt(u.unitId, p.leads[0]).why, "done", "한 번만");
  const j = w.serialize().units.find(o => o.id === u.unitId); assert.equal(j.dPeek, 1); assert.equal(j.dTilt, pick);
  const w2 = World.fromJSON(JSON.parse(JSON.stringify(w.serialize()))), u2 = w2.units.find(o => o.unitId === u.unitId); assert.equal(u2.dreamTilt, pick); assert.equal(u2.dreamPeek, true);
  w.evolve(u, "물방울"); assert.equal(u.dreamTilt, null); assert.equal(u.dreamPeek, false); assert.equal(w.dreamEvoPeek(u.unitId).why, "gone");
  const bad = JSON.parse(JSON.stringify(w2.serialize())); bad.units.find(o => o.id === u.unitId).dTilt = "없는모습"; assert.equal(World.fromJSON(bad).units.find(o => o.unitId === u.unitId).dreamTilt, null, "모르는 모습은 버림");
});

test("손님 부르기: 8개 · 첫 배 뒤에 · 실제 하루 한 번(날짜가 바뀌면 다시) · 꽉 차면 거절하고 안 냄 · 시간표 배 열쇠는 그대로", () => {
  const w = fresh(); w.dreamPurse = 20;
  assert.equal(w.dreamCallBoat().why, "clock");
  w.boatClock = { key: "2026-12-06", hour: 14 }; w.stepBoats(0); assert.equal(w.dreamCallBoat().why, "first");
  w.fame.firstBoat = true; w.guests.length = 0; const slot0 = w.fame.lastSlot;
  w.dreamPurse = 7; assert.equal(w.dreamCallBoat().why, "dream"); assert.equal(w.dreamPurse, 7);
  w.dreamPurse = 20; const r = w.dreamCallBoat(); assert.ok(r.ok); assert.ok(r.guests.length >= 1); assert.equal(w.dreamPurse, 12); assert.equal(w.dreamBoat, "2026-12-06");
  assert.equal(w.guests[0].slot, "dream-2026-12-06"); assert.equal(w.fame.lastSlot, slot0, "시간표 배는 그대로");
  w.guests.length = 0; w.boat = null; assert.equal(w.dreamCallBoat().why, "today"); assert.equal(w.dreamPurse, 12);
  w.boatClock = { key: "2026-12-07", hour: 8 }; const full = () => { w.guests.length = 0; for (let i = 0; i < w.maxGuests; i++) w.guests.push({ gid: i, wishes: [] }); };
  full(); assert.equal(w.dreamCallBoat().why, "full"); assert.equal(w.dreamPurse, 12, "꽉 차면 안 냄");
  w.guests.length = 0; assert.ok(w.dreamCallBoat().ok, "다음 날은 또 부름"); assert.equal(w.dreamPurse, 4);
});

test("화면 글: 꿈 가게·변신 엿보기·알림 글 모두 괄호·가운뎃점 없는 쉬운 말 · 모자라면 단추가 꺼짐", () => {
  const w = town(), u = w.units[0]; giveWish(w, u, "stairs"); w.boatClock = { key: "2026-12-06", hour: 10 }; w.fame.firstBoat = true;
  w.dreamPurse = 0; let h = dreamShopHtml(w); plain(textOf(h));
  assert.match(h, /🫧 꿈방울 <b id="dreamCount">0<\/b>개/); const btns = [...h.matchAll(/<button[^>]*data-dream[^>]*>/g)].map(m => m[0]); assert.ok(btns.length >= 8 && btns.every(b => / disabled/.test(b)), "꿈방울 0개면 단추가 모두 꺼짐");
  for (const it of DS.DREAM_SHOP) assert.match(h, new RegExp(`data-dream="buy" data-id="${it.id}" disabled>🫧 ${it.dream}개`));
  assert.match(h, /의 소원 바꾸기/); assert.match(h, /data-dream="peek"/); assert.match(h, /오늘 배 한 척 더/); assert.match(h, /꿈방울 8개가 있어야 불러요/);
  w.dreamPurse = 20; h = dreamShopHtml(w); plain(textOf(h)); assert.match(h, /data-dream="boat">🫧 8개/); assert.match(h, /data-dream="swap" data-u="[^"]+">🫧 2개/);
  const k0 = dreamShopKey(w); w.dreamPurse = 19; assert.notEqual(dreamShopKey(w), k0, "가진 수가 바뀌면 다시 그림");
  const g = w.units.find(o => !o.evo && o.disp); if (g) { g.growth = { sea: 10, green: 9, social: 2 }; let e = dreamEvoHtml(g, w); plain(textOf(e)); assert.match(e, /data-devo="peek"/); w.dreamEvoPeek(g.unitId); e = dreamEvoHtml(g, w); plain(textOf(e)); assert.match(e, /꿈에서 본 모습/); assert.match(e, /data-devo="tilt"/); }
  const texts = [dreamActText("buy", false, { id: "dreamRug" }), dreamActText("buy", true, { id: "dreamRug" }), dreamActText("swap", { ok: false, why: "dream" }), dreamActText("swap", { ok: false, why: "other" }),
    dreamActText("peek", { ok: false, why: "full" }), dreamActText("boat", { ok: false, why: "today" }), dreamActText("evoTilt", { ok: false, why: "peek" }), mintLackText()];
  for (const t of texts) { assert.ok(t); plain(t); }
  assert.match(dreamActText("buy", false, { id: "dreamRug" }), /꿈방울 3개가 있어야 해요, 밤에 자는 갈매미 꿈방울을 터뜨려 모아요/);
});

test("월드 연결: 소원 앱이 꿈 가게를 그림 · 터뜨리면 +1 🫧 말풍선 · 갈매미 상세에 엿보기", () => {
  const hud = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8"), main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8"), gv = readFileSync(new URL("../src/ui/gullView.js", import.meta.url), "utf8");
  assert.match(hud, /details class="sshop dshop"/); assert.match(hud, /dreamShopHtml\(w\)/); assert.match(hud, /onDream\?\.\(/); assert.match(hud, /onDreamEvo\?\.\(/);
  assert.match(main, /dreamView\.pop\(id, r\.talk, r\.gain\)/); assert.match(main, /hud\.onDream = /); assert.match(gv, /dreamEvoHtml\(u, world, FORM_ICONS\)/);
  assert.match(readFileSync(new URL("../src/render/dreamView.js", import.meta.url), "utf8"), /emote dreamGain pop/);
});

test("검토 고침: 미리 본 소원은 저장 뒤에도 남음 · 지금 빌 수 없는 소원은 안 보여 줌", () => {
  const w = town(); w.dreamPurse = 3; const r = w.dreamPeekWish(); assert.ok(r.ok);
  const j = JSON.parse(JSON.stringify(w.serialize())); assert.deepEqual(j.units.find(o => o.id === r.u.unitId).dw.id, r.def.id);
  const w2 = World.fromJSON(j), nx = w2.nextDreamWish(); assert.equal(w2.dreamPurse, 2); assert.equal(nx?.u.unitId, r.u.unitId); assert.equal(nx?.def.id, r.def.id);
  const bad = JSON.parse(JSON.stringify(j)); bad.units.find(o => o.id === r.u.unitId).dw = { id: "없는소원", t: 0 }; assert.equal(World.fromJSON(bad).nextDreamWish(), null, "모르는 소원은 버림");
  const other = w.units.find(o => o !== r.u); giveWish(w, other, r.def.id);
  assert.ok(w.nextDreamWish()?.def.id !== r.def.id, "남이 빌고 있는 소원은 다음 소원이 아님");
});

test("검토 고침: 변신 엿보기는 흐릿하면 막고 안 냄(지금 변신하면 기본) · 앞선 모습은 기본보다 높은 것만", () => {
  const w = town(), u = w.units.find(o => !o.evo && o.disp) || w.units[0]; u.evo = null; u.disp ||= "sea"; u.growth = {};
  const h = w.evoHintOf(u); assert.equal(h.blur, true); assert.deepEqual(h.leads, []);
  w.dreamPurse = 10; assert.equal(w.dreamEvoPeek(u.unitId).why, "blur"); assert.equal(w.dreamPurse, 10, "흐릿하면 안 냄"); assert.ok(!u.dreamPeek);
  const e = dreamEvoHtml(u, w); plain(textOf(e)); assert.match(e, /아직 흐릿해요, 더 자라면 보여요/); assert.match(e, /data-devo="peek" disabled/);
  assert.equal(EV.pickForm(u, w.seed, null).form, EV.BASE_FORM, "pickForm도 기본");
  assert.deepEqual(DS.evoLeads({ 기본: 0.5, 가: 0.4, 나: 0.6 }), ["나"], "기본보다 낮은 모습은 뺌");
  assert.match(dreamActText("evoPeek", { ok: false, why: "blur" }), /흐릿해요/);
});

test("검토 고침: 손님 부르기는 들어오는 배를 안 끊고 · 아침 배 전이면 그 손님 자리를 남김", () => {
  const w = fresh(); w.dreamPurse = 30; w.boatClock = { key: "2026-12-06", hour: 14 }; w.stepBoats(0); w.fame.firstBoat = true; w.guests.length = 0;
  w.boat = { slot: "x", t: 3, n: 1, stars: 0 }; assert.equal(w.dreamCallBoat().why, "sail"); assert.equal(w.dreamPurse, 30); w.boat = null;
  w.boatClock = { key: "2026-12-07", hour: 7 }; w.maxGuests = BT.MAX_GUESTS_LOW;
  assert.ok(BT.nextBoatToday(w.fame.lastSlot, w.boatClock)); assert.equal(w.dreamCallBoat().why, "wait"); assert.equal(w.dreamPurse, 30, "안 냄");
  w.maxGuests = BT.MAX_GUESTS; const r = w.dreamCallBoat(); assert.ok(r.ok); assert.ok(r.guests.length <= BT.MAX_GUESTS - BT.boatSize(w.fame.stars), "아침 배 자리는 남김");
  w.boatClock = { key: "2026-12-07", hour: 10 }; const came = w.stepBoats(0); assert.equal(came.length, BT.boatSize(w.fame.stars), "아침 배 손님도 다 내림");
  assert.match(dreamActText("boat", { ok: false, why: "wait" }), /아침 배/); plain(dreamActText("boat", { ok: false, why: "sail" }));
});

test("검토 고침: 꿈방울이 모자라면 은행 「!」 배지 없음 · 금고 카드와 기준금리 카드의 긴급 발행 단추도 막고 까닭", () => {
  const w = town(); w.bank.vault = 0; w.dreamPurse = 0;
  if (w.vaultState() === "empty" && w.printLeft() > 0) assert.equal(bankAlertOf(w), false, "못 찍으면 배지 없음");
  const ei = w.emergInfo(); assert.equal(ei.pay, false); assert.equal(ei.have, 0);
  const card = emergCardHtml(ei); assert.match(card, /data-mint="open" disabled>🫧 꿈방울 3개가 있어야 찍어요/); assert.match(card, /가진 것 0개/); plain(textOf(card).replace(/찍으면 다음 날 물가가 조금 올라요\./, ""));
  const app = bankApp2Html(w); if (/bk2-mint/.test(app)) assert.match(app, /bk2-mint" disabled>🫧 꿈방울 3개가 있어야 찍어요/);
  w.dreamPurse = 3; if (w.vaultState() === "empty" && w.printLeft() > 0) assert.equal(bankAlertOf(w), true, "낼 수 있으면 배지");
  assert.match(emergCardHtml(w.emergInfo()), /data-mint="open">🖨️ 긴급 발행 열기/);
});
