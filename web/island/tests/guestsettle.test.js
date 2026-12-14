// 🏠 손님에서 주민으로(World.guestSettle · guests.js settleCheck): 반했어요 + 보통 집 자리 + 갈매미 상한 미만(별 조건에 주민 손님이 모자라면 상한 + 2까지) + 실제 하루에 한 명.
// 모습·이름 그대로 · 기본 모습이면 소환과 같은 성향 덱(gullsMade 차례)을 받고 자라서 변신 · 변신한 모습이면 이미 변신한 셈(evo.via = "guest") ·
// 집 없는 주민으로 시작(돈 0) · 월드 난수를 안 씀 · 돈의 합 그대로 · 도감 「만남 / 우리 마을」 · ★4부터 못 본 모습 보정
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as GU from "../src/world/guests.js";
import * as EV from "../src/world/evolve.js";
import * as P from "../src/world/population.js";
import { knownForms, nextStarRows } from "../src/world/fame.js";
import { guestCardOf } from "../src/ui/guestView.js";
import { dexHtml } from "../src/ui/summonView.js";
import { SETTLE_TEXT, DEX_TEXT } from "../src/data/guests.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; w.boatClock = { key: "2026-11-28", hour: 14 }; w.stepBoats(0); w.fame.firstBoat = true; w.maxGuests = 4; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 50; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, Math.floor(cx) + dx, Math.floor(cz) + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };
const run = (w, secs, dt = 0.25) => { for (let t = 0; t < secs; t += dt) w.update(dt); };
const love = g => { for (const x of g.wishes) x.done = true; g.delight = true; return g; };
const M = w => w.bank.vault + w.units.reduce((a, u) => a + (u.coins || 0) + (u.saved || 0), 0) + [...w.buildings.values()].reduce((a, b) => a + (b.order?.left || 0), 0);
const next = w => [w.rnd(), w.wrnd(), w.hrnd(), w.skyRnd(), w.sparkRnd()];

test("조건: 반해야 하고 · 보통 집 자리가 남아야 하고 · 갈매미 상한 미만 · 실제 하루에 한 명(다음 날 다시)", () => {
  const w = fresh(); placeNear(w, "house"); placeNear(w, "house");
  const [g] = w.boatArrive("a", 1); assert.ok(g.bed);
  assert.equal(GU.settleCheck(w, g).why, "notYet", "아직 안 반함");
  love(g); assert.deepEqual(GU.settleCheck(w, g), { ok: true, why: "" });
  w.fame.settled = 2; w.maxGulls = w.units.length; assert.equal(GU.settleCheck(w, g).why, "full", "갈매미 상한(별 조건의 주민 손님을 다 채운 섬)"); w.maxGulls = 20; w.fame.settled = 0;   // 모자랄 때는 상한을 넘을 수 있음: 아래 「상한 넘기」
  w.summon(); w.summon(); const done = [...w.buildings.values()].filter(b => w.isDone(b));
  assert.equal(P.houseSlots(done) - P.ordinaryGulls(w.units, done), 0); assert.equal(GU.settleCheck(w, g).why, "room", "집 자리가 없으면 못 삶(침대도 없어 당일 손님)");
  placeNear(w, "house"); GU.assignBeds(w); assert.ok(GU.settleCheck(w, g).ok, "집을 지으면 다시");
  const u = w.guestSettle(g.gid); assert.ok(u);
  const [g2] = w.boatArrive("b", 1); placeNear(w, "house"); placeNear(w, "house"); GU.assignBeds(w); love(g2);
  assert.equal(GU.settleCheck(w, g2).why, "today", "오늘은 벌써 한 명"); assert.equal(w.guestSettle(g2.gid), null);
  w.boatClock = { key: "2026-11-29", hour: 10 }; assert.ok(GU.settleCheck(w, g2).ok, "다음 날(기기 날짜)엔 다시");
  // 카드 글: 될 때는 [좋아요] [다음에], 안 될 때는 까닭 한 줄 · 괄호 없음
  let html = guestCardOf(w, g2.gid).parts.join(""); assert.match(html, /data-act="settle"/); assert.match(html, new RegExp(SETTLE_TEXT.yes)); assert.match(html, new RegExp(SETTLE_TEXT.later));
  w.boatClock = { key: "2026-11-28", hour: 10 }; html = guestCardOf(w, g2.gid).parts.join(""); assert.doesNotMatch(html, /data-act="settle"/); assert.match(html, /내일 다시/);
  for (const t of Object.values(SETTLE_TEXT)) { assert.doesNotMatch(t, /[()]/, t); assert.ok((t.match(/·/g) || []).length <= 1, t); }
  assert.doesNotMatch(SETTLE_TEXT.bubble, /요[!?.~…]*$/, "손님 말풍선은 반말"); assert.doesNotMatch(SETTLE_TEXT.hello, /요[!?.~…]*$/);
});

test("상한 넘기(사용자 결정 「정착만 상한 넘기」): 별 조건에 주민이 된 손님이 모자라는 동안만 손님은 상한 + SETTLE_OVER_CAP마리까지 주민이 됨 · 🥚 소환은 그대로 상한까지", () => {
  assert.equal(GU.SETTLE_OVER_CAP, 2); assert.equal(P.MAX_GULLS + GU.SETTLE_OVER_CAP, 22, "기본 상한 20 → 22(낮은 화질 14 → 16)");
  const w = fresh(); for (let i = 0; i < 4; i++) placeNear(w, "house");
  const cap = w.units.length; w.maxGulls = cap; let info = w.summonInfo();
  assert.deepEqual([info.can, info.left, info.cap], [false, 0, cap]); assert.match(info.reason, new RegExp(P.REASON_FULL)); assert.ok(info.free >= 3, "집 자리는 남음");
  assert.equal(GU.settleWanted(w), true, "★4 조건: 손님이 주민으로 2명");
  const day = d => { w.boatClock = { key: `2026-12-${String(d).padStart(2, "0")}`, hour: 10 }; };
  day(1); const [g1] = w.boatArrive("a1", 1); love(g1); assert.deepEqual(GU.settleCheck(w, g1), { ok: true, why: "" }, "상한에 닿았어도 주민이 될 수 있음");
  assert.ok(w.guestSettle(g1.gid)); assert.equal(w.units.length, cap + 1);
  assert.equal(w.summon(), null, "소환은 그대로 상한까지"); assert.equal(w.summonInfo().can, false); assert.equal(w.units.length, cap + 1);
  day(2); const [g2] = w.boatArrive("a2", 1); love(g2); assert.ok(GU.settleCheck(w, g2).ok); assert.ok(w.guestSettle(g2.gid)); assert.equal(w.units.length, cap + 2); assert.equal(w.fame.settled, 2);
  day(3); const [g3] = w.boatArrive("a3", 1); love(g3);
  assert.equal(GU.settleWanted(w), false, "주민 손님 2명을 채움"); assert.equal(GU.settleCheck(w, g3).why, "full", "더는 안 넘김");
  w.fame.settled = 1; assert.equal(GU.settleWanted(w), true); assert.equal(GU.settleCheck(w, g3).why, "full", "모자라도 상한 + 2마리까지만");
  w.maxGulls = cap + 1; assert.ok(GU.settleCheck(w, g3).ok, "상한 + 2 아래면 다시");
  w.fame.stars = 4; assert.equal(GU.settleWanted(w), false, "★4를 이미 땄으면(★5엔 이 조건이 없음) 안 넘김"); assert.equal(GU.settleCheck(w, g3).why, "full");
  w.fame.stars = 0; w.maxGulls = 20; assert.ok(GU.settleCheck(w, g3).ok, "상한 아래면 예전처럼");
  // 집 자리는 그대로 봄: 넘길 수 있어도 빈 보통 집 자리가 없으면 room
  for (let i = 0; i < 9 && w.summonInfo().free > 0; i++) assert.ok(w.addGullOfForm("기본"));
  w.maxGulls = w.units.length; assert.equal(w.summonInfo().free, 0); assert.equal(GU.settleCheck(w, g3).why, "room");
});

test("상한 넘기 · 공식은행이 없는 예전 섬(집 수 규칙 없음, 상한 9): 모자라면 9 → 11마리까지", () => {
  const w = World.create(7, seededRandom(3)); w.instantBuild = true; w.boatClock = { key: "2026-12-01", hour: 10 }; w.stepBoats(0); w.fame.firstBoat = true; w.maxGuests = 4;
  assert.equal(w.economy, false); while (w.units.length < P.UNGATED_CAP) assert.ok(w.addUnitByName("기본"));
  let info = w.summonInfo(); assert.deepEqual([info.gated, info.can, info.count, info.cap], [false, false, 0, P.UNGATED_CAP]);
  const [g] = w.boatArrive("o1", 1); love(g); assert.ok(GU.settleCheck(w, g).ok, "모자라면 상한을 넘김"); assert.ok(w.guestSettle(g.gid)); assert.equal(w.units.length, P.UNGATED_CAP + 1);
  w.fame.settled = 2; w.boatClock = { key: "2026-12-02", hour: 10 }; const [h] = w.boatArrive("o2", 1); love(h); assert.equal(GU.settleCheck(w, h).why, "full", "채웠으면 예전처럼 꽉 참");
});

test("모습·이름 그대로 · 기본 손님은 소환과 같은 성향 덱을 받고 변신 대상 · 변신한 손님은 이미 변신한 셈(via guest) · 집 없는 주민(돈 0)으로 시작 · 저장", () => {
  const w = fresh(); placeNear(w, "house"); placeNear(w, "house"); placeNear(w, "house");
  const [g] = w.boatArrive("a", 1); g.form = EV.BASE_FORM; love(g);
  const made0 = w.gullsMade, deck = EV.dispFor(7, made0), name = g.name, units0 = w.units.length;
  const u = w.guestSettle(g.gid);
  assert.equal(u.name, name); assert.equal(EV.formOf(u), EV.BASE_FORM); assert.equal(u.disp, deck, "소환과 같은 덱 차례"); assert.equal(u.evo, null, "아직 변신 전 → 자라서 변신");
  assert.equal(w.gullsMade, made0 + 1); assert.equal(w.units.length, units0 + 1); assert.ok(!w.guests.includes(g)); assert.equal(w.fame.settled, 1);
  assert.equal(u.home, null, "집 없는 주민으로 시작"); if (u.job !== "merchant") assert.equal(u.coins, 0, "돈 0");
  assert.deepEqual(u.came, { home: g.home, kind: g.kind });
  assert.ok(EV.growthAdd(u, "sea", 1, "player", 1) > 0, "자란 방식이 쌓임(소환 갈매미처럼 변신 대상)");
  // 변신한 모습 손님
  w.boatClock = { key: "2026-11-29", hour: 10 };
  const [h] = w.boatArrive("b", 1); h.form = "물방울"; love(h);
  const made1 = w.gullsMade, v = w.guestSettle(h.gid);
  assert.equal(EV.formOf(v), "물방울"); assert.equal(v.evo.via, "guest"); assert.equal(v.evo.to, "물방울"); assert.equal(v.disp, EV.FORM_DISP["물방울"]);
  assert.equal(w.gullsMade, made1, "변신한 손님은 덱 차례를 안 씀"); assert.ok(w.formsSeen.has("물방울"), "도감 「우리 마을」");
  // 저장하고 다시 열어도 그대로
  const back = World.fromJSON(JSON.parse(JSON.stringify(w.serialize(Date.now()))), seededRandom(1));
  const bv = back.units.find(o => o.unitId === v.unitId), bu = back.units.find(o => o.unitId === u.unitId);
  assert.equal(bv.name, v.name); assert.equal(bv.evo.via, "guest"); assert.deepEqual(bu.came, u.came); assert.equal(bu.disp, u.disp);
  assert.equal(back.fame.settled, 2); assert.equal(back.fame.settleDay, "2026-11-29");
  // 같은 이름 주민이 그새 생겼으면(옛 저장) 새 이름
  const w2 = fresh(); placeNear(w2, "house"); placeNear(w2, "house"); const [k] = w2.boatArrive("c", 1); love(k); w2.units[0].name = k.name;
  assert.notEqual(w2.guestSettle(k.gid).name, k.name);
});

test("주민 되기는 월드 난수를 안 쓰고 · 돈의 합이 그대로 · 소환 이름은 머무는 손님 이름을 피함", () => {
  const mk = () => { const w = fresh(5); placeNear(w, "house"); placeNear(w, "house"); return w; };
  const a = mk(), b = mk(); const [g] = a.boatArrive("a", 1); b.boatArrive("a", 1); love(g);
  const m0 = M(a), u = a.guestSettle(g.gid); assert.ok(u);
  assert.equal(M(a), m0, "돈의 합(금고 + 주머니 + 예금 + 맡긴 돈) 그대로 · 상인이면 창업금이 금고에서 주머니로");
  assert.deepEqual(next(a), next(b), "w.rnd · wrnd · hrnd · skyRnd · sparkRnd 다음 값이 같음");
  const w = mk(); const [x] = w.boatArrive("z", 1); placeNear(w, "house"); const s = w.summon(); assert.ok(s); assert.notEqual(s.name, x.name, "소환 이름이 손님과 안 겹침");
});

test("자이언트 손님: 빈 자이언트의 집에서 묵고, 주민이 되면 그 집으로 이사(보통 집 자리를 안 씀)", () => {
  const w = fresh(); w.fame.stars = 3; w.rank = 3; const gh = placeNear(w, "giantHouse"); assert.ok(gh);
  const [g] = w.boatArrive("a", 1); g.form = "자이언트"; GU.assignBeds(w); assert.equal(g.bed, gh.id, "자이언트의 집에 묵음"); love(g);
  assert.ok(GU.settleCheck(w, g).ok);
  const u = w.guestSettle(g.gid); assert.equal(u.home, gh.id, "자이언트의 집으로 이사"); assert.equal(gh.owner, u.unitId);
  const w2 = fresh(); w2.fame.stars = 3; w2.rank = 3; placeNear(w2, "house"); placeNear(w2, "house"); const [k] = w2.boatArrive("b", 1); k.form = "자이언트"; love(k);
  assert.equal(GU.settleCheck(w2, k).why, "giant", "빈 자이언트의 집이 없으면 못 삶");
});

test("도감 「만남 / 우리 마을」: 손님 모습은 fame.forms · 주민 모습은 formsSeen · 별 조건 「모습 N종」은 둘을 합쳐 셈 · 처음 보는 모습은 guestMeet 한 번", () => {
  const w = fresh(); w.fame.stars = 2; w.rank = 2; const meets = []; w.on("guestMeet", e => meets.push(e.form));
  const before = knownForms(w).size;
  const list = GU.makeGuests(w, "x", 3); assert.ok(list.length === 3);
  w.fame.forms["그림자"] = true; assert.equal(knownForms(w).size, before + (w.formsSeen.has("그림자") ? 0 : 1), "합쳐 셈");
  delete w.fame.forms["그림자"];
  const g1 = w.boatArrive("2026-12-01", 2); for (const g of g1) assert.ok(w.fame.forms[g.form], "만난 모습 기록");
  const novel = g1.filter(g => g.form !== EV.BASE_FORM && !w.formsSeen.has(g.form)).map(g => g.form);
  assert.deepEqual([...new Set(meets)].sort(), [...new Set(novel)].sort(), "처음 보는 모습만 guestMeet");
  const fr = nextStarRows(w).find(r => r.kind === "forms"); assert.equal(fr.have, Math.min(fr.need, knownForms(w).size), "★3 「여러 모습」 진행도 = 만남 + 우리 마을");
  // 도감 칸: 🏠 우리 마을 · ⛵ 만남 · 범례
  const html = dexHtml(new Set(["기본", "꽃"]), new Set(["꽃", "황금"]));
  assert.match(html, /꽃<em><b class="mk" title="우리 마을">🏠<\/b><b class="mk" title="만남">⛵<\/b><\/em>/); assert.match(html, /class="on met" title="황금"/); assert.match(html, new RegExp(DEX_TEXT.legend));
  assert.doesNotMatch(dexHtml(new Set(["기본"])), /sm-legend/, "만난 모습이 없으면 범례 없음"); assert.doesNotMatch(DEX_TEXT.legend, /[()]/);
  // 저장
  const back = World.fromJSON(JSON.parse(JSON.stringify(w.serialize(Date.now()))), seededRandom(1)); assert.deepEqual(back.fame.forms, w.fame.forms);
});

test("★4부터 못 본 모습 보정: 못 본 모습 손님이 다섯 명 이어서 안 오면 다음 손님은 못 본 모습 · 같은 열쇠는 같은 손님", () => {
  const w = fresh(); w.fame.stars = 4; w.rank = 3; w.formsSeen = new Set(["기본", "물방울", "그림자", "불씨", "목수", "꽃", "황금"]);
  const UNSEEN = EV.FORMS.filter(f => !w.formsSeen.has(f));   // 자이언트·미니 + 새 모습 다섯(정령·어인·고블린·노움·도깨비, 2026-12-12)
  w.fame.dry = GU.FORM_PITY; const [g] = GU.makeGuests(w, "p1", 1);
  assert.ok(UNSEEN.includes(g.form), `못 본 모습: ${g.form}`); assert.equal(w.fame.dry, 0);
  let streak = 0, worst = 0; w.fame.dry = 0;
  for (let i = 0; i < 60; i++) { const [x] = GU.makeGuests(w, `s${i}`, 1); if (UNSEEN.includes(x.form)) { worst = Math.max(worst, streak); streak = 0; w.fame.forms = {}; } else streak++; }
  assert.ok(Math.max(worst, streak) <= GU.FORM_PITY, `연속 ${Math.max(worst, streak)}명`);
  const a = fresh(); a.fame.stars = 4; a.fame.dry = 3; const b = fresh(); b.fame.stars = 4; b.fame.dry = 3;
  assert.deepEqual(GU.makeGuests(a, "k", 2).map(x => x.form), GU.makeGuests(b, "k", 2).map(x => x.form));
  const all = fresh(); all.fame.stars = 4; all.formsSeen = new Set(EV.FORMS); all.fame.dry = 9; GU.makeGuests(all, "q", 1); assert.equal(all.fame.dry, 9, "다 본 섬은 보정 없음");
});

test("반한 손님은 「여기 살고 싶어…」를 한 번 말함(살 수 있을 때만)", () => {
  const w = fresh(); placeNear(w, "house"); placeNear(w, "house");
  const [g] = w.boatArrive("a", 1); run(w, 2); g.wishes.forEach(x => { x.done = true; });
  const says = []; for (let t = 0; t < 12; t += 0.25) { w.update(0.25); if (g.say && g.sayT > 0) says.push(g.say); }
  assert.ok(g.delight); assert.ok(says.some(s => s.includes(SETTLE_TEXT.bubble)), says.join("|")); assert.ok(g.asked);
});
