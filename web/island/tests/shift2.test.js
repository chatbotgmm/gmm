// 🙋 옆에서 거들기 2단계(world/shift.js · World shiftAct/stepShift/shiftEnd · ui/shiftPanel.js): ☕ 카페 「주문 맞추기」 · 🥐 빵집 「굽기 타이밍」.
//  판정 · 점수 · 별 · 보상과 하루 상한(1단계와 합산) · 정 · 바리스타 있음/없음 · 판이 없으면 마을 값 그대로 · 저장 · 글 관례. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as SH from "../src/world/shift.js";
import * as HL from "../src/world/health.js";
import { resultHtml, shiftGuide, shiftTitle, CUP_SAY, BAKE_SAY, orderLine } from "../src/ui/shiftPanel.js";
import { helpBtn, cafeCardOf, roleCardOf } from "../src/ui/bldView.js";
import { PeekLog, peekLine } from "../src/world/peekLog.js";

const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 2000; w.bank.mon = null;
  const u = w.units[0], v = w.addUnitByName("목수"), cafe = placeNear(w, "cafe", u.x - 6, u.z - 6), bakery = placeNear(w, "bakery", u.x + 8, u.z + 8), cl = placeNear(w, "clinic", u.x + 8, u.z - 8);
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  w.daily = { key: "2026-12-07", reqs: [], stamped: false };
  return { w, u, v, cafe, bakery, cl };
}
function putIn(w, u, b, act) { u.state = "Inside"; u.insideBuildingId = b.id; u.insideAct = act; u.timer = 100; u.path = null; if (!b.occupants.includes(u.unitId)) b.occupants.push(u.unitId); }
/** 손님이 있는 카페에서 주문이 뜰 때까지 걸음 */
function waitOrder(w) { for (let i = 0; i < 40 && !w.shift.order; i++) w.stepShift(0.05); assert.ok(w.shift.order, "주문이 뜸"); return w.shift.order; }
/** 별 3개 카페 판(맞는 잔을 바로 CAFE_GOAL번) → 시간 끝 */
function perfectCafe(w, cafe, keep = []) {
  assert.ok(w.shiftStart(cafe));
  for (let i = 0; i < SH.CAFE_GOAL; i++) { const o = waitOrder(w); assert.equal(w.shiftAct("cup", o.drink).judge, "good"); for (const u of keep) { u.timer = 100; u.full = 90; } }
  w.shift.t = w.shift.secs; w.stepShift(0.01); return w.shiftResult;
}
/** 별 3개 빵집 판(노릇할 때 BAKE_GOAL번) → 시간 끝 */
function perfectBakery(w, bakery) {
  assert.ok(w.shiftStart(bakery));
  for (let i = 0; i < SH.BAKE_GOAL; i++) { w.shift.ovenGap = 0; w.shift.oven = (SH.BAKE_GOLD + SH.BAKE_BURN) / 2; assert.equal(w.shiftAct("bake").judge, "good"); }
  w.shift.t = w.shift.secs; w.stepShift(0.01); return w.shiftResult;
}

test("순수 규칙: 주문은 같은 손님 같은 차례면 늘 같음 · 취향 · 차례 돌기 · 잔 판정 · 오븐 판정 · 빨라짐 · 점수와 별", () => {
  for (const k of ["cafe", "bakery"]) { const s = SH.shiftSecs(k); assert.ok(s >= 30 && s <= 90); }
  assert.equal(SH.orderOf("a", 3, "기본"), SH.orderOf("a", 3, "기본"));
  for (let n = 0; n < 20; n++) assert.ok(SH.DRINK_IDS.includes(SH.orderOf("u" + n, n, "기본")));
  const fav = Array.from({ length: 40 }, (_, n) => SH.orderOf("x", n, "불씨")).filter(d => d === "cocoa").length; assert.ok(fav >= 20, `불씨는 코코아를 자주 ${fav}`);
  assert.equal(SH.nextGuest(["b", "a"], 0), "a"); assert.equal(SH.nextGuest(["b", "a"], 1), "b"); assert.equal(SH.nextGuest(["b", "a"], 2), "a"); assert.equal(SH.nextGuest([], 0), null);
  assert.equal(SH.judgeCup("tea", "tea", 1), "good"); assert.equal(SH.judgeCup("tea", "tea", SH.ORDER_GOOD + 1), "ok"); assert.equal(SH.judgeCup("tea", "milk", 1), "wrong");
  assert.deepEqual([0.2, 0.5, 0.8, 1.0].map(SH.judgeBake), ["wait", "ok", "good", "burnt"]);
  assert.ok(SH.trayPeriod(5) < SH.trayPeriod(0)); assert.equal(SH.trayPeriod(999), SH.BAKE_MIN);
  const c = SH.newRun("cafe", 1); c.guests = { a: { good: 8 } }; c.good = 8; assert.equal(SH.scoreRun(c).stars, 3);
  c.miss = 2; assert.equal(SH.scoreRun(c).stars, 2, "틀린 톡이 많으면 별이 줆"); c.miss = 1; assert.equal(SH.scoreRun(c).stars, 3, "한 번 틀린 정도는 별 3개 그대로");
  const p = SH.newRun("cafe", 1); p.prep = 99; assert.equal(SH.scoreRun(p).stars, SH.PREP_STARS, "손님이 없으면 컵 닦기 별 1개까지");
  const b = SH.newRun("bakery", 1); b.good = SH.BAKE_GOAL; assert.equal(SH.scoreRun(b).stars, SH.PREP_STARS, "손님이 없으면 빵집도 별 1개까지");
  b.guests = { a: { good: 1 } }; assert.equal(SH.scoreRun(b).stars, 3);
  b.burnt = SH.BAKE_GOAL; assert.ok(SH.scoreRun(b).stars < 3, "탄 판이 많으면 별이 줆");
});

test("카페 판: 주문이 뜨고 맞으면 좋음 · 틀리면 다시 · 늦으면 괜찮아요 · 손님이 나가면 지움 · 컵 닦기는 손님이 없을 때만", () => {
  const { w, u, v, cafe } = town(3); putIn(w, u, cafe, "enter"); putIn(w, v, cafe, "enter");
  w.shiftStart(cafe); assert.equal(w.shiftAct("prep"), null, "손님이 있으면 컵 닦기 안 됨");
  const o = waitOrder(w), other = SH.DRINK_IDS.find(d => d !== o.drink);
  assert.equal(w.shiftAct("cup", other).judge, "wrong"); assert.equal(w.shift.order, o, "주문은 그대로"); assert.equal(w.shift.miss, 1);
  w.shift.t = o.t0 + SH.ORDER_GOOD + 0.5; assert.equal(w.shiftAct("cup", o.drink).judge, "ok"); assert.equal(w.shift.order, null);
  const o2 = waitOrder(w); assert.notEqual(o2.id, o.id, "다음 손님 차례");
  w.shift.t = o2.t0 + SH.ORDER_SECS; w.stepShift(0.01); assert.equal(w.shift.late, 1); assert.equal(w.shift.order, null);
  const o3 = waitOrder(w), gone = w.units.find(x => x.unitId === o3.id); gone.state = "Idle"; gone.insideBuildingId = null; w.stepShift(0.01); assert.equal(w.shift.order, null, "나간 손님 주문은 지움"); assert.equal(w.shift.late, 1, "셈 안 함");
  assert.equal(w.shiftAct("cup", "tea"), null, "주문이 없으면 잔을 못 냄");
  w.shiftEnd("leave");
  for (const x of [u, v]) { x.state = "Idle"; x.insideBuildingId = null; } cafe.occupants = [];
  w.shiftStart(cafe); for (let i = 0; i < 10; i++) assert.equal(w.shiftAct("prep"), true); w.shift.t = 40; w.stepShift(0.01); assert.equal(w.shift.order, null, "손님이 없으면 주문 없음");
  const r = w.shiftEnd("stop"); assert.equal(r.stars, 1); assert.equal(r.guests, 0); assert.equal(r.coins, SH.SHIFT_PAY[1]);
});

test("빵집 판: 막대가 차오름 · 일찍은 아직 · 덜 익음 ok · 노릇 good · 탐 · 그냥 두면 타서 새 판 · 판마다 빨라짐", () => {
  const { w, u, bakery } = town(4); putIn(w, u, bakery, "enter");
  w.shiftStart(bakery); assert.equal(w.shift.oven, 0);
  w.stepShift(1); assert.ok(Math.abs(w.shift.oven - 1 / SH.trayPeriod(0)) < 1e-9);
  w.shift.oven = 0.2; assert.equal(w.shiftAct("bake").judge, "wait"); assert.equal(w.shift.tray, 0, "셈 안 함");
  w.shift.oven = 0.6; assert.equal(w.shiftAct("bake").judge, "ok"); assert.equal(w.shift.tray, 1); assert.equal(w.shift.oven, 0);
  assert.equal(w.shiftAct("bake").judge, "wait", "쉬는 틈엔 꺼낼 빵 없음");
  w.shift.ovenGap = 0; w.shift.oven = 0.85; assert.equal(w.shiftAct("bake").judge, "good"); assert.equal(w.shift.guests[u.unitId].good, 1, "안의 손님이 냄새를 맡음");
  w.shift.ovenGap = 0; w.shift.oven = 1.0; assert.equal(w.shiftAct("bake").judge, "burnt"); assert.equal(w.shift.burnt, 1);
  w.shift.ovenGap = 0; w.shift.oven = SH.BAKE_LOST - 0.001; w.stepShift(0.1); assert.equal(w.shift.burnt, 2, "그냥 두면 탐"); assert.equal(w.shift.lost, 1); assert.equal(w.shift.oven, 0);
  const t3 = w.shift.tray; w.shift.ovenGap = 0; const o0 = w.shift.oven; w.stepShift(0.5); assert.ok(Math.abs(w.shift.oven - o0 - 0.5 / SH.trayPeriod(t3)) < 1e-9);
  assert.equal(w.shiftAct("cup", "tea"), null); w.shiftEnd("leave");
});

test("보상: 별 3개 카페·빵집 8 · 1단계 병원과 합쳐 하루 36까지 · 짧은 판 0 · 수고비는 금고로", () => {
  const { w, u, v, cafe, bakery, cl } = town(6); putIn(w, u, cafe, "enter"); putIn(w, v, bakery, "enter");
  const v0 = w.bank.vault, r1 = perfectCafe(w, cafe, [u]); assert.equal(r1.stars, 3); assert.equal(r1.coins, 8); assert.equal(r1.made, SH.CAFE_GOAL); assert.equal(w.bank.vault, v0 + 8);
  const r2 = perfectBakery(w, bakery); assert.equal(r2.stars, 3); assert.equal(r2.coins, 8); assert.equal(r2.made, SH.BAKE_GOAL);
  const sick = u; cafe.occupants = []; sick.sick = HL.newSick(); putIn(w, sick, cl, "sick");
  w.shiftStart(cl); w.shift.t = 40; w.shiftEnd("stop");                                   // 병원 판(별 0개 → 2)
  assert.equal(w.shiftBook.coins, 18, "1단계 판과 같은 장부");
  const got = []; for (let i = 0; i < 4; i++) got.push(perfectBakery(w, bakery).coins);
  assert.deepEqual(got, [8, 8, 2, 0], "건물 모두 합쳐 하루 36"); assert.equal(w.shiftBook.coins, SH.SHIFT_DAY_CAP);
  assert.match(resultHtml(w.shiftResult), /오늘 수고비는 다 받았어요/);
  w.daily.key = "2026-12-08"; w.shiftStart(cafe); w.shift.t = 5; const quick = w.shiftEnd("stop"); assert.equal(quick.coins, 0); assert.equal(quick.short, true);
});

test("정: 맞게 낸 잔 · 노릇한 빵 냄새를 맡은 손님에게 한 판 0.5 · 갈매미마다 하루 1.5(1단계 판과 같은 몫) · 틀리기만 하면 없음", () => {
  const { w, u, cafe, bakery } = town(8); putIn(w, u, cafe, "enter"); u.bond = 0;
  const got = []; for (let i = 0; i < 2; i++) { const b0 = u.bond; perfectCafe(w, cafe, [u]); got.push(Math.round((u.bond - b0) * 100) / 100); }
  u.state = "Idle"; u.insideBuildingId = null; cafe.occupants = []; putIn(w, u, bakery, "enter");
  for (let i = 0; i < 2; i++) { const b0 = u.bond; perfectBakery(w, bakery); got.push(Math.round((u.bond - b0) * 100) / 100); u.timer = 100; }
  assert.deepEqual(got, [0.5, 0.5, 0.5, 0], "카페 둘 + 빵집 하나로 하루 1.5");
  const t = town(9); putIn(t.w, t.u, t.bakery, "enter"); t.u.bond = 0; t.w.shiftStart(t.bakery);
  for (let i = 0; i < 5; i++) { t.w.shift.ovenGap = 0; t.w.shift.oven = 1.0; t.w.shiftAct("bake"); }
  t.w.shift.t = 40; const r = t.w.shiftEnd("stop"); assert.deepEqual(r.bonds, [], "탄 빵만이면 정 없음"); assert.equal(t.u.bond, 0);
});

test("바리스타가 있어도 거들기: 바리스타는 손님이 아니고 코코아 줄은 예전처럼 · 판이 마을 돈과 체온을 바꾸지 않음", () => {
  const run = withShift => {
    const { w, u, v, cafe } = town(10); w.setBarista(cafe.id, v.unitId); putIn(w, v, cafe, "barista"); putIn(w, u, cafe, "enter"); u.coins = 20; u.bodyT = 38.5;
    w.cafeArrive(u, cafe); assert.equal(u.cafeWait != null, true, "코코아 손님은 줄에 섬");
    if (withShift) { assert.ok(w.canShift(cafe), "바리스타가 있어도 거들 수 있음"); w.shiftStart(cafe); assert.deepEqual(w.shiftGuests().map(x => x.unitId), [u.unitId], "바리스타는 손님이 아님"); }
    for (let i = 0; i < 60; i++) { if (w.shift?.order) w.shiftAct("cup", w.shift.order.drink); w.stepCafes(0.05); w.stepShift(0.05); u.timer = 100; }
    return { coins: u.coins, bodyT: u.bodyT, cups: cafe.cups || 0, vault: w.bank.vault - (w.shiftBook.coins || 0) };
  };
  const a = run(true); assert.equal(a.cups, 1, "바리스타가 한 잔 내림"); assert.deepEqual(a, run(false), "바리스타 코코아 · 손님 돈 · 체온 · 금고(수고비 빼고) 같음");
  // 바리스타가 없을 때: 코코아 손님은 예전처럼 바로 삼(판이 있어도 줄을 세우지 않음)
  const { w, u, cafe } = town(11); putIn(w, u, cafe, "enter"); u.coins = 20; w.shiftStart(cafe); w.cafeArrive(u, cafe); assert.equal(u.cafeWait ?? null, null); assert.equal(u.coins, 18);
});

test("빵집 판은 빵 사 먹기를 바꾸지 않음 · 판이 없으면 붙잡기 없음", () => {
  const { w, u, bakery } = town(12); putIn(w, u, bakery, "enter"); u.coins = 5; u.full = 60;
  assert.equal(w.shiftHolds(u), false);
  perfectBakery(w, bakery); assert.equal(u.coins, 5, "구운 빵은 점수뿐"); assert.equal(u.full, 60);
  w.shiftStart(bakery); assert.equal(w.shiftHolds(u), true, "판 동안은 손님이 조금 더 머묾(1단계와 같은 30초 상한)"); w.shiftEnd("leave");
});

test("저장: 하루 장부만(판은 저장 안 함) — 카페·빵집 판 몫도 같은 장부", () => {
  const { w, u, cafe } = town(13); putIn(w, u, cafe, "enter"); perfectCafe(w, cafe, [u]); w.shiftStart(cafe);
  const j = JSON.parse(JSON.stringify(w.serialize())); assert.equal(j.shiftBook.coins, 8); assert.equal(j.shift, undefined);
  const w2 = World.fromJSON(j); assert.equal(w2.shift, null); assert.equal(w2.shiftBook.coins, 8); assert.equal(w2.shiftBook.bond[u.unitId], SH.SHIFT_BOND);
});

test("글 관례: 판 이름 · 안내 · 잔 · 대사 · 결과 카드 · 카페·빵집 카드 단추에 가운뎃점·괄호 없음", () => {
  const strip = h => h.replace(/<[^>]*>/g, " ");
  const texts = [shiftTitle("cafe"), shiftTitle("bakery"), shiftGuide("cafe", 0), shiftGuide("cafe", 1), shiftGuide("bakery", 0), shiftGuide("bakery", 2),
    ...Object.values(CUP_SAY), ...Object.values(BAKE_SAY), ...Object.values(SH.DRINKS).map(d => d.name), orderLine("보리", "tea"), orderLine("보리", null)];
  for (const r of [{ kind: "cafe", stars: 3, guests: 2, coins: 8, economy: true, made: 8, bonds: [{ name: "보리", amt: 0.5 }], say: SH.RESULT_SAY[3] },
    { kind: "bakery", stars: 1, guests: 0, coins: 4, economy: true, made: 5, bonds: [], say: SH.RESULT_SAY[1] }])
    for (const again of [true, false]) { const h = resultHtml(r, { canAgain: again }); texts.push(strip(h)); }
  for (const t of texts) { assert.ok(t.trim(), "빈 글"); assert.ok(!/[·()]/.test(t), t); }
  assert.match(resultHtml({ kind: "cafe", stars: 2, guests: 1, coins: 6, economy: true, made: 5, bonds: [], say: "x" }), /주문 5잔을 맞게 냈어요/);
  assert.match(resultHtml({ kind: "bakery", stars: 2, guests: 1, coins: 6, economy: true, made: 7, bonds: [], say: "x" }), /빵 7판을 구웠어요/);
  const { w, v, cafe, bakery } = town(14);
  assert.ok(cafeCardOf(cafe, w).parts.some(p => /data-act="help"/.test(p)), "카페 카드");
  w.setBarista(cafe.id, v.unitId); assert.ok(cafeCardOf(cafe, w).parts.some(p => /data-act="help"/.test(p)), "바리스타가 있어도 단추");
  assert.ok(roleCardOf(bakery, w).parts.some(p => /data-act="help"/.test(p)), "빵집 카드"); assert.match(helpBtn(bakery, w), /내가 맡아 볼래요/);
});

test("마구 누르기는 별 1개 이하: 빵집 꺼내기 연타 · 카페 잔 단추 셋 돌려 누르기 · 제대로 하면 별 3개", () => {
  const keep = (w, u) => { u.timer = 100; u.full = 90; };
  { const { w, u, bakery } = town(4); putIn(w, u, bakery, "enter"); w.shiftStart(bakery);
    while (w.shift) { w.shiftAct("bake"); keep(w, u); w.stepShift(0.05); }
    assert.ok(w.shiftResult.stars <= 1, `빵집 연타 별 ${w.shiftResult.stars}`); }
  { const { w, u, cafe } = town(3); putIn(w, u, cafe, "enter"); w.shiftStart(cafe); let i = 0;
    while (w.shift) { if (w.shift.order) w.shiftAct("cup", SH.DRINK_IDS[i++ % 3]); keep(w, u); w.stepShift(0.1); }
    assert.ok(w.shiftResult.stars <= 1, `카페 돌려 누르기 별 ${w.shiftResult.stars}`); }
  { const { w, u, cafe } = town(3); putIn(w, u, cafe, "enter"); w.shiftStart(cafe); let i = 0, next = 0;   // 잠김이 풀리길 기다렸다 돌려 누르기
    while (w.shift) { if (w.shift.order && w.shift.t >= next) { w.shiftAct("cup", SH.DRINK_IDS[i++ % 3]); next = w.shift.t + SH.CUP_LOCK + 0.01; } keep(w, u); w.stepShift(0.05); }
    assert.ok(w.shiftResult.stars <= 1, `카페 잠김 기다려 돌려 누르기 별 ${w.shiftResult.stars}`); }
  { const { w, u, bakery } = town(4); putIn(w, u, bakery, "enter"); w.shiftStart(bakery);
    while (w.shift) { if (w.shift.ovenGap === 0 && w.shift.oven >= SH.BAKE_GOLD + 0.02) w.shiftAct("bake"); keep(w, u); w.stepShift(1 / 60); }
    assert.equal(w.shiftResult.stars, 3, "빵집 제대로"); }
  { const { w, u, cafe } = town(3); putIn(w, u, cafe, "enter"); w.shiftStart(cafe);
    while (w.shift) { if (w.shift.order && w.shift.t - w.shift.order.t0 > 0.6) w.shiftAct("cup", w.shift.order.drink); keep(w, u); w.stepShift(1 / 60); }
    assert.equal(w.shiftResult.stars, 3, "카페 제대로"); }
});

test("카페: 틀리면 잔 단추가 잠깐 잠김 · 주문이 뜨면 손님 머리 위에 주문 그림 · 빵집: 반죽일 때 누르면 분모에만 듦", () => {
  const { w, u, cafe, bakery } = town(3); putIn(w, u, cafe, "enter"); w.shiftStart(cafe);
  const o = waitOrder(w); assert.equal(u.emoteText, `💭 ${SH.DRINKS[o.drink].icon}`, "머리 위 주문 그림"); assert.equal(u.emoteT, SH.ORDER_SECS);
  const other = SH.DRINK_IDS.find(d => d !== o.drink);
  assert.equal(w.shiftAct("cup", other).judge, "wrong"); assert.equal(w.shiftAct("cup", o.drink).judge, "lock", "잠김"); assert.equal(w.shift.miss, 1, "잠김은 셈 안 함"); assert.equal(w.shift.order, o);
  w.stepShift(SH.CUP_LOCK + 0.01); assert.equal(w.shiftAct("cup", o.drink).judge, "good", "풀리면 다시 고름");
  w.shiftEnd("leave"); u.state = "Idle"; u.insideBuildingId = null; cafe.occupants = [];
  putIn(w, u, bakery, "enter"); w.shiftStart(bakery);
  w.shift.oven = 0.2; assert.equal(w.shiftAct("bake").judge, "wait"); assert.equal(w.shift.early, 1); assert.equal(w.shift.tray, 0);
  w.shift.oven = 0.6; w.shiftAct("bake"); assert.equal(w.shiftAct("bake").judge, "wait"); assert.equal(w.shift.early, 1, "꺼낸 뒤 쉬는 틈의 톡은 셈 안 함");
  const r = SH.newRun("bakery", 1); r.guests = { a: { good: 1 } }; r.good = SH.BAKE_GOAL; r.early = SH.BAKE_GOAL; assert.ok(SH.scoreRun(r).stars < 3, "일찍 누른 톡이 많으면 별이 줆");
});

test("들여다보기: 카페 판의 주문 그림 · 받은 잔 · 넘김이 그 손님 말풍선 사건으로 쌓임(판이 없으면 이 알림은 안 남)", () => {
  const { w, u, cafe } = town(3); const log = new PeekLog(); log.attach(w); putIn(w, u, cafe, "enter");
  for (let i = 0; i < 40; i++) w.stepShift?.(0.05); assert.equal(log.of(cafe.id).filter(e => e.ev.startsWith("shift")).length, 0, "판이 없으면 없음");
  w.shiftStart(cafe); const o = waitOrder(w);
  const ev = log.of(cafe.id).at(-1); assert.equal(ev.ev, "shiftOrder"); assert.equal(ev.uId, u.unitId); assert.equal(ev.say, `💭 ${SH.DRINKS[o.drink].icon}`);
  w.shiftAct("cup", o.drink); assert.equal(log.of(cafe.id).at(-1).ev, "shiftCup");
  const o2 = waitOrder(w); w.shift.t = o2.t0 + SH.ORDER_SECS; w.stepShift(0.01); assert.equal(log.of(cafe.id).at(-1).ev, "shiftPass");
  for (const e of log.of(cafe.id)) { const line = peekLine(e); assert.ok(line && !/[·()]/.test(line + e.say), line); }
});
