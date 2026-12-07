// 📌 마을 규칙판 순수 모듈(src/world/rules.js) 시험: 칸 이름·여는 조건 · 하루 한 번 · 다음 날 적용 · 바꾸는 값 · 돈 카드 문턱 · 얻기 · 저장 왕복·깨진 저장 · 카드 글
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../src/world/rules.js";
import { BUILDINGS } from "../src/data/catalog.js";

const OPEN = { eco: 2, pol: 2, liv: 0, sea: 0 };
const withCards = (...ids) => ids.reduce((s, id) => R.grant(s, id, "test", 1).state, R.startRules());

test("칸 이름이 사용자 결정과 같음: 경제 · 정책 · 마을살이 · 바다", () => {
  assert.deepEqual(R.SLOT_ORDER.map(k => R.SLOT_KINDS[k].name), ["경제", "정책", "마을살이", "바다"]);
  assert.deepEqual(R.SLOT_ORDER.map(k => R.SLOT_KINDS[k].max), [3, 3, 2, 2]);
  assert.deepEqual(R.SLOT_ORDER.map(k => R.SLOT_KINDS[k].colorName), ["금빛", "파랑", "분홍", "청록"]);
});

test("카드 25장: ⛵ 오후 작은 배는 없음, 칸마다 8·7·6·4장, 1차 8장", () => {
  assert.equal(R.CARD_LIST.length, 25);
  assert.ok(!R.CARD_LIST.some(c => c.icon === "⛵" || /작은 배/.test(c.name)));
  const by = k => R.CARD_LIST.filter(c => c.slot === k).length;
  assert.deepEqual(R.SLOT_ORDER.map(by), [8, 7, 6, 4]);
  const first = R.CARD_LIST.filter(c => c.first).map(c => c.id).sort();
  assert.deepEqual(first, ["busyBuild", "deepPlant", "fastLearn", "granaryShare", "market", "saveUp", "taxBreak", "wagePlus"]);
  assert.ok(first.every(id => ["eco", "pol"].includes(R.CARDS[id].slot)), "1차 카드는 경제·정책 칸");
  assert.deepEqual(R.CARD_LIST.filter(c => c.money).map(c => c.id).sort(), ["festFund", "freeClinic", "market", "penPal", "tidyUp"]);
});

test("카드 글: 괄호·가운뎃점 없고 폰 한 줄 22자 안, 빈 글 없음", () => {
  for (const c of R.CARD_LIST) for (const t of [c.name, c.good, c.cost, c.howText]) {
    assert.equal(typeof t, "string"); assert.ok(t.length > 0, c.id);
    assert.ok(!/[()（）[\]·・]/.test(t), `${c.id}: 「${t}」 괄호·가운뎃점`);
    assert.ok([...t].length <= 22, `${c.id}: 「${t}」 ${[...t].length}자`);
  }
  for (const t of Object.values(R.RULE_WHY)) assert.ok(!/[()（）[\]·・]/.test(t) && [...t].length <= 22, t);
});

test("그림 겹침 없음: 카드끼리, 카드와 칸 그림끼리", () => {
  const icons = [...R.CARD_LIST.map(c => c.icon), ...R.SLOT_ORDER.map(k => R.SLOT_KINDS[k].icon)];
  assert.equal(new Set(icons).size, icons.length);
  assert.equal(new Set(R.CARD_LIST.map(c => c.id)).size, 25);
  assert.equal(new Set(R.CARD_LIST.map(c => c.name)).size, 25);
});

test("얻는 법 건물은 실제 건물 id, 손잡이는 숫자 짝 표", () => {
  for (const c of R.CARD_LIST) {
    if (c.how.kind === "build") assert.ok(BUILDINGS[c.how.b], `${c.id}: ${c.how.b}`);
    assert.ok(Object.keys(c.knobs).length >= 1, c.id);
    for (const [k, v] of Object.entries(c.knobs)) assert.ok(Array.isArray(v) && v.length === 2 && v.every(Number.isFinite), `${c.id}.${k}`);
  }
  assert.deepEqual(R.CARDS.fastLearn.knobs.jobDays, [3, 2]);
  assert.deepEqual(R.CARDS.wagePlus.knobs.wage, [2, 3], "품삯은 닢 단위");
  assert.deepEqual(R.CARDS.market.knobs.buyStepFloor, [0, 45]);
});

test("칸 여는 조건: 별·건물", () => {
  const z = { eco: 0, pol: 0, liv: 0, sea: 0 };
  assert.deepEqual(R.slotsOf({ stars: 0 }), z);
  assert.deepEqual(R.slotsOf({ stars: 1 }), { eco: 1, pol: 1, liv: 0, sea: 0 });
  assert.deepEqual(R.slotsOf({ stars: 1, board: false }), z, "★1 다음 날 아침 전에는 닫힘");
  assert.deepEqual(R.slotsOf({ stars: 2 }), { eco: 2, pol: 1, liv: 0, sea: 0 });
  assert.deepEqual(R.slotsOf({ stars: 1, built: ["townHall"] }), { eco: 1, pol: 2, liv: 0, sea: 0 });
  assert.deepEqual(R.slotsOf({ stars: 1, built: new Set(["tradePort"]) }), { eco: 2, pol: 1, liv: 0, sea: 0 });
  // 1차: 칸마다 2칸까지, 마을살이·바다는 닫힘
  const all = { stars: 5, built: { tradePort: 1, townHall: 1, stage: 1, embassy: 1 }, festivals: 1, hosted: 3 };
  assert.deepEqual(R.slotsOf(all), { eco: 2, pol: 2, liv: 0, sea: 0 });
  // 2차: 다 열면 3·3·2·2
  assert.deepEqual(R.slotsOf(all, { phase: 2 }), { eco: 3, pol: 3, liv: 2, sea: 2 });
  assert.deepEqual(R.slotsOf({ stars: 1, festivals: 1, hosted: 1 }, { phase: 2 }), { eco: 1, pol: 1, liv: 1, sea: 1 });
  assert.deepEqual(R.slotsOf({ stars: 4, built: ["embassy"], hosted: 1 }, { phase: 2 }), { eco: 2, pol: 2, liv: 0, sea: 2 });
  assert.deepEqual(R.slotsOf({ stars: "x", built: null }), z, "깨진 값은 0");
});

test("시작 카드 2장이 꽂힌 채로 나오고 첫날부터 듦", () => {
  const s = R.startRules(3);
  assert.deepEqual([...R.owned(s)].sort(), ["fastLearn", "market"]);
  assert.equal(s.owned.market.from, "start");
  assert.deepEqual(R.activeCards(s, 1).map(a => a.id), ["market", "fastLearn"]);
  assert.deepEqual(R.activeCards(s, 3).map(a => `${a.kind}${a.i}`), ["eco0", "pol0"]);
  assert.deepEqual(R.pendingFor(s, 3), []);
  assert.ok(R.canPlace(s, "eco1", "market", 3, { open: OPEN }).why === "dup");
});

test("다음 날 적용: 오늘 꽂은 카드는 내일 active", () => {
  const s0 = withCards("taxBreak");
  const r = R.placeCard(s0, "eco1", "taxBreak", 5, { open: OPEN });
  assert.ok(r.ok); assert.equal(r.cost, 0, "빈 칸 채우기는 무료");
  assert.ok(!R.activeIds(r.state, 5).has("taxBreak"), "오늘은 아직");
  assert.ok(R.activeIds(r.state, 6).has("taxBreak"), "내일 아침부터");
  assert.deepEqual(R.pendingFor(r.state, 5), [{ kind: "eco", i: 1, id: "taxBreak", prev: null }]);
  assert.deepEqual(R.pendingFor(r.state, 6), [], "내일이 되면 더는 기다리지 않음");
  assert.ok(!R.activeIds(s0, 6).has("taxBreak"), "받은 상태는 그대로(순수)");
  // 빼기도 다음 날부터
  const rm = R.removeCard(r.state, "eco0", 5);
  assert.ok(rm.ok); assert.equal(rm.cost, 0);
  assert.ok(R.activeIds(rm.state, 5).has("market")); assert.ok(!R.activeIds(rm.state, 6).has("market"));
  // 닫힌 칸은 activeCards에서 빠짐
  assert.ok(!R.activeIds(r.state, 6, { eco: 1, pol: 1 }).has("taxBreak"));
});

test("하루 한 번: 칸마다 하루 한 번, 다른 칸은 따로", () => {
  const s0 = withCards("taxBreak", "saveUp", "busyBuild");
  const a = R.placeCard(s0, "eco1", "taxBreak", 5, { open: OPEN }); assert.ok(a.ok);
  assert.equal(R.placeCard(a.state, "eco1", "saveUp", 5, { open: OPEN }).why, "today");
  assert.equal(R.removeCard(a.state, "eco1", 5).why, "today");
  assert.ok(R.placeCard(a.state, "pol1", "busyBuild", 5, { open: OPEN }).ok, "다른 칸은 됨");
  assert.ok(R.placeCard(a.state, { kind: "eco", i: 0 }, "saveUp", 5, { open: OPEN }).ok, "같은 종류 다른 칸도 됨");
  const b = R.placeCard(a.state, "eco1", "saveUp", 6, { open: OPEN, P: 1 });
  assert.ok(b.ok, "다음 날은 다시 됨"); assert.equal(b.cost, 10);
  assert.ok(R.activeIds(b.state, 6).has("taxBreak")); assert.ok(R.activeIds(b.state, 7).has("saveUp"));
  assert.ok(!R.activeIds(b.state, 7).has("taxBreak"));
});

test("바꾸는 값: 꽂힌 카드를 바꾸면 10×물가, 채우기·빼기는 무료", () => {
  assert.equal(R.swapCost(1), 10); assert.equal(R.swapCost(1.46), 15); assert.equal(R.swapCost(0.86), 9);
  assert.equal(R.swapCost(undefined), 10); assert.equal(R.swapCost(-3), 10); assert.equal(R.swapCost(0.01), 1);
  const s = withCards("taxBreak");
  const r = R.canPlace(s, "eco0", "taxBreak", 4, { open: OPEN, P: 1.2 });
  assert.deepEqual(r, { ok: true, why: null, cost: 12 });
  assert.deepEqual(R.canPlace(s, "eco0", "taxBreak", 4, { open: OPEN, P: 1.2, vault: 11 }), { ok: false, why: "money", cost: 12 });
  assert.ok(R.canPlace(s, "eco1", "taxBreak", 4, { open: OPEN, P: 1.2, vault: 0 }).ok, "빈 칸은 금고 0이어도 됨");
});

test("꽂기 거절: 모름·없음·칸 다름·잠김·같음·다른 칸·2차", () => {
  const s = withCards("taxBreak", "tidyUp", "festFund");
  const why = (slot, id) => R.canPlace(s, slot, id, 4, { open: OPEN }).why;
  assert.equal(why("eco1", "nope"), "unknown");
  assert.equal(why("eco1", "saveUp"), "notOwned");
  assert.equal(why("pol1", "taxBreak"), "wrongKind");
  assert.equal(why({ kind: "eco", i: 2 }, "taxBreak"), "closed");
  assert.equal(R.canPlace(s, "eco1", "taxBreak", 4, { open: { eco: 1, pol: 1 } }).why, "closed");
  assert.equal(why("eco0", "market"), "same");
  assert.equal(why("eco1", "market"), "dup");
  assert.equal(why("eco1", "tidyUp"), "later", "2차 카드는 1차에 못 꽂음");
  assert.equal(why("liv0", "festFund"), "later");
  assert.equal(why("eco9", "taxBreak"), "badSlot"); assert.equal(why("xx0", "taxBreak"), "badSlot");
  assert.ok(R.canPlace(s, "eco1", "tidyUp", 4, { open: { eco: 3 }, phase: 2 }).ok);
  assert.equal(R.removeCard(s, "eco1", 4).why, "empty");
  const bad = R.placeCard(s, "eco1", "nope", 4, { open: OPEN }); assert.equal(bad.state, s, "안 되면 상태 그대로");
  assert.equal(R.place, R.placeCard); assert.equal(R.remove, R.removeCard);
  // 오늘 빼는 카드는 다른 칸으로 옮길 수 있고, 두 칸에 같이 드는 날은 없음
  const t = R.removeCard(s, "eco0", 4).state, m = R.placeCard(t, "eco1", "market", 4, { open: OPEN });
  assert.ok(m.ok);
  for (const d of [4, 5]) assert.equal(R.activeCards(m.state, d).filter(a => a.id === "market").length, 1);
});

test("돈 카드 문턱: 띠 가운데 이상일 때만 일함", () => {
  const band = { lo: 100, hi: 300 };
  assert.equal(R.workingWhen(199, band), false);
  assert.equal(R.workingWhen(200, band), true);
  assert.equal(R.workingWhen(1000, band), true);
  assert.equal(R.workingWhen(150, band), false, "아랫선 위여도 가운데 밑이면 쉼");
  assert.equal(R.workingWhen(500, null), false); assert.equal(R.workingWhen(NaN, band), false);
  assert.equal(R.cardWorks("market", 150, band), false); assert.equal(R.cardWorks("market", 250, band), true);
  assert.equal(R.cardWorks("fastLearn", 0, band), true, "돈 카드가 아니면 늘 일함");
  assert.equal(R.cardWorks("nope", 999, band), false);
});

test("얻기: 같은 카드 한 장, 이유와 날 기록", () => {
  const s = R.startRules();
  const a = R.grant(s, "busyBuild", "b:townHall", 7);
  assert.ok(a.added); assert.deepEqual(a.state.owned.busyBuild, { d: 7, from: "b:townHall" });
  assert.ok(!s.owned.busyBuild, "순수");
  const b = R.grant(a.state, "busyBuild", "star3", 9);
  assert.ok(!b.added); assert.equal(b.state, a.state); assert.equal(b.state.owned.busyBuild.from, "b:townHall");
  assert.ok(!R.grant(s, "nope", "x").added);
  assert.equal(R.owned(a.state).size, 3);
  assert.ok(R.grant(null, "market", "star2", 1).added, "상태가 없어도 됨");
});

test("저장 왕복", () => {
  let s = withCards("taxBreak", "busyBuild");
  s = R.placeCard(s, "eco1", "taxBreak", 5, { open: OPEN }).state;
  s = R.placeCard(s, "pol0", "busyBuild", 5, { open: OPEN, P: 1 }).state;
  const j = JSON.parse(JSON.stringify(R.toSave(s))), back = R.fromSave(j);
  assert.deepEqual(back, s);
  assert.deepEqual(R.toSave(back), R.toSave(s));
  for (const d of [5, 6]) assert.deepEqual([...R.activeIds(back, d)], [...R.activeIds(s, d)]);
  assert.equal(R.placeCard(back, "eco1", "market", 5, { open: OPEN }).why, "today", "하루 한 번 기록도 저장됨");
  assert.deepEqual(R.fromSave(R.toSave(R.startRules())), R.startRules());
});

test("깨진 저장·예전 저장 견딤", () => {
  for (const j of [undefined, null, 3, "x", [], true]) assert.equal(R.fromSave(j), null, String(j));
  assert.equal(R.toSave(null), null);
  const e = R.fromSave({}); assert.deepEqual(e, R.emptyRules());
  const j = {
    v: 99,
    owned: { market: { d: 2, from: "start" }, ghost: { d: 1 }, taxBreak: null, busyBuild: { d: "x", from: 5 } },
    slots: {
      eco: [{ id: "market", prev: null, day: 2.7 }, { id: "market", prev: null, day: 3 }, { id: "ghost", day: 1 }, { id: "taxBreak" }],
      pol: [{ id: "taxBreak", day: 1 }, { id: "busyBuild", prev: "ghost", day: -5 }, "junk"],
      liv: "nope", sea: [null, 7],
    },
  };
  const r = R.fromSave(j);
  assert.deepEqual(Object.keys(r.owned).sort(), ["busyBuild", "market", "taxBreak"], "모르는 카드 id는 버림");
  assert.deepEqual(r.owned.busyBuild, { d: 0, from: "" });
  assert.deepEqual(r.slots.eco, [{ id: "market", prev: null, day: 2 }, null, null], "같은 카드 두 칸이면 앞 칸만, 모르는 카드·최대 넘는 칸은 버림");
  assert.deepEqual(r.slots.pol, [null, { id: "busyBuild", prev: null, day: 0 }, null], "다른 칸 카드는 빼고 날짜는 0 이상");
  assert.deepEqual(r.slots.liv, [null, null]); assert.deepEqual(r.slots.sea, [null, null]);
  assert.equal(r.v, R.RULES_VERSION);
  assert.deepEqual(R.activeIds(r, 3), new Set(["market", "busyBuild"]));
  const notOwned = R.fromSave({ owned: {}, slots: { eco: [{ id: "market", day: 0 }] } });
  assert.deepEqual(notOwned.slots.eco, [null, null, null], "얻지 않은 카드는 칸에서 뺌");
});

test("날짜키는 0 이상 정수만: undefined·문자열·소수·NaN·음수는 거절", () => {
  const s = withCards("taxBreak");
  for (const d of [undefined, null, "5", NaN, 1.5, -1, Infinity]) {
    assert.equal(R.canPlace(s, "eco1", "taxBreak", d, { open: OPEN }).why, "badDay", String(d));
    const p = R.placeCard(s, "eco1", "taxBreak", d, { open: OPEN }); assert.equal(p.why, "badDay"); assert.equal(p.state, s);
    assert.equal(R.removeCard(s, "eco0", d).why, "badDay", String(d));
    assert.deepEqual(R.activeCards(s, d), [], String(d)); assert.deepEqual(R.pendingFor(s, d), [], String(d));
  }
  assert.ok(R.isDayKey(0) && R.isDayKey(7) && !R.isDayKey("7"));
  // 정수 날짜로 꽂은 카드는 저장 전후가 같게 듦
  const r = R.placeCard(s, "eco1", "taxBreak", 5, { open: OPEN }).state, back = R.fromSave(JSON.parse(JSON.stringify(R.toSave(r))));
  for (const d of [5, 6, 10]) assert.deepEqual([...R.activeIds(back, d)], [...R.activeIds(r, d)], String(d));
});

test("ctx 없이 불러도 1차 2칸 상한은 막음", () => {
  const s = withCards("taxBreak");
  assert.equal(R.canPlace(s, "eco2", "taxBreak", 3).why, "closed");
  assert.equal(R.canPlace(s, "eco2", "taxBreak", 3, null).why, "closed");
  assert.ok(R.canPlace(s, "eco1", "taxBreak", 3).ok, "칸 열림 검사 없이 1차 칸은 됨");
  assert.ok(R.canPlace(withCards("tidyUp"), "eco2", "tidyUp", 3, { phase: 2 }).ok, "2차면 셋째 칸도");
});

test("activeCards는 차례를 봄: 2차 카드·1차 2칸 넘는 칸은 open 없이도 빠지고 저장은 남음", () => {
  const j = { owned: { market: { d: 0 }, tidyUp: { d: 1 }, saveUp: { d: 1 } }, slots: { eco: [{ id: "market", day: 0 }, { id: "tidyUp", day: 0 }, { id: "saveUp", day: 0 }] } };
  const r = R.fromSave(j);
  assert.deepEqual([...R.activeIds(r, 3)], ["market"]);
  assert.deepEqual([...R.activeIds(r, 3, null, 2)], ["market", "tidyUp", "saveUp"], "2차가 열리면 그대로 듦");
  assert.equal(r.slots.eco[1].id, "tidyUp", "저장은 지우지 않음");
});

test("깨진 저장의 prev 겹침: 같은 카드는 하루에 한 칸에서만 듦", () => {
  const r = R.fromSave({ owned: { market: { d: 0 }, taxBreak: { d: 0 } }, slots: { eco: [{ id: "market", prev: null, day: 0 }, { id: null, prev: "market", day: 5 }] } });
  for (const d of [3, 5, 6]) assert.equal(R.activeCards(r, d).filter(a => a.id === "market").length, 1, String(d));
  // 정상으로 옮기기(오늘 빼고 다른 칸에 꽂기)는 저장 왕복 뒤에도 같음
  const s0 = R.startRules(), t = R.removeCard(s0, "eco0", 4).state, m = R.placeCard(t, "eco1", "market", 4, { open: OPEN }).state;
  const back = R.fromSave(JSON.parse(JSON.stringify(R.toSave(m))));
  assert.deepEqual(back, m);
  for (const d of [4, 5]) assert.deepEqual(R.activeCards(back, d).map(a => `${a.kind}${a.i}`), R.activeCards(m, d).map(a => `${a.kind}${a.i}`));
});

test("칸 이름은 칸 종류 표의 자기 이름만: constructor0 같은 이름은 없는 칸", () => {
  for (const n of ["constructor0", "toString0", "__proto__0", "hasOwnProperty:1"]) assert.equal(R.parseSlot(n), null, n);
  assert.equal(R.parseSlot({ kind: "constructor", i: 0 }), null);
  assert.equal(R.removeCard(R.startRules(), "constructor0", 3).why, "badSlot");
  assert.deepEqual(R.parseSlot("eco:1"), { kind: "eco", i: 1 });
});

test("공용 표는 얼어 있음", () => {
  for (const o of [R.SLOT_KINDS, R.SLOT_KINDS.eco, R.SLOT_KINDS.eco.moreText, R.SLOT_ORDER, R.RULE_WHY, R.CARDS.fastLearn.knobs.jobDays, R.CARDS.market.how, R.PROVISIONAL_KNOBS])
    assert.ok(Object.isFrozen(o));
  for (const k of R.PROVISIONAL_KNOBS) { const [id, knob] = k.split("."); assert.ok(R.CARDS[id]?.knobs[knob], k); }
  assert.notEqual(R.CARDS.petDay.icon, "🤲", "저장고 나눠 받음 그림과 겹치지 않게");
});
