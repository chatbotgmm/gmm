// 🧳 떠나는 갈매미(leaving.js · World): 적응 기간 · 정이 멀어짐 · 살기 힘듦 → 떠날 마음(하루 틈, 돌보면 풀림) → 떠남(집·일·빚·친구 정리) · 다녀온 사이 · 저장(three.js 없이)
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as LV from "../src/world/leaving.js";
import * as N from "../src/world/news.js";
import { gullPills } from "../src/ui/gullView.js";

const H = 3600_000, T0 = 1_800_000_000_000, NOON = new Date("2026-11-28T13:00:00");
const DAY = LV.DAY;
/** 순수 판정을 secs초 동안 STEP씩 돌림 → 나온 일들 */
const run = (u, secs, ctx = {}, each = null) => { const evs = []; for (let t = 0; t < secs; t += LV.LEAVE_STEP) { each?.(u, t); const e = LV.stepLeave(u, LV.LEAVE_STEP, ctx); if (e) evs.push(e); } return evs; };
const fine = (o = {}) => ({ full: 80, sat: 60, home: "h1", wageOwed: 0, state: "Idle", bond: 0, bondGifts: 0, ...o });
const village = () => { const w = World.create(7, seededRandom(33)); let t = T0; w.realNow = () => t; w.setDay("2026-11-28"); return { w, at: v => { t = v; }, now: () => t }; };
const named = (w, n) => w.units.find(u => u.name === n);
const site = (w, defId = "house") => { const c = w.center; for (let r = 4; r < 40; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const x = Math.floor(c.x) + dx, z = Math.floor(c.z) + dz; if (w.check(defId, x, z, 0).ok) { const b = w.placeBuilding(defId, x, z, 0).building; b.hits = b.need; return b; } } return null; };

test("적응 기간(순수): 밥·집이 괜찮으면 사흘을 잘 넘김 · 굶주리고 집 없고 속상하면 '섬 생활이 안 맞았대요' → 하루 틈 뒤 떠남", () => {
  const ok = fine(); LV.startAdjust(ok);
  assert.deepEqual(run(ok, LV.ADJUST_DAYS * DAY + 60), []); assert.equal(ok.lv.adj, null, "적응 기간을 넘기면 adj가 지워짐"); assert.equal(ok.lv.warn, null);
  // 집 없이 지내도 밥만 잘 먹으면 넘김(새 갈매미는 처음에 집이 없는 게 보통)
  const homeless = fine({ home: null, sat: 45 }); LV.startAdjust(homeless); assert.deepEqual(run(homeless, LV.ADJUST_DAYS * DAY + 60), []);
  const bad = fine({ full: 20, home: null, sat: 20 }); LV.startAdjust(bad);
  const evs = run(bad, LV.ADJUST_DAYS * DAY + 20);
  assert.equal(evs.length, 1); assert.equal(evs[0].kind, "worry"); assert.equal(evs[0].why, "adjust"); assert.equal(evs[0].detail, "hungry", "가장 힘들었던 살림 = 배고픔");
  assert.equal(LV.worryText(bad.lv.warn), "섬 생활이 아직 낯설대요. 자꾸 배가 고프대요"); assert.ok(LV.helpText(bad.lv.warn).length > 4);
  const go = run(bad, LV.GRACE_DAYS * DAY + 20); assert.ok(go.length >= 1 && go.every(e => e.kind === "go"), "틈이 끝나면 떠남(월드가 빼 갈 때까지 go)"); assert.equal(go[0].why, "adjust");
  assert.match(LV.goneText("조개", "adjust", "hungry"), /^조개가 섬을 떠났어요\. .*섬 생활이 안 맞.*배가 고팠/);
  // 오늘 이미 누가 떠났으면 기다림(LEAVE_PER_DAY)
  const wait = fine({ full: 20, home: null, sat: 20 }); LV.startAdjust(wait); run(wait, LV.ADJUST_DAYS * DAY + 20);
  assert.deepEqual(run(wait, LV.GRACE_DAYS * DAY + 60, { leave: false }), [], "떠나도 되는 날까지 기다림"); assert.ok(wait.lv.warn);
});

test("적응 기간 돌봄: 쓰다듬기·좋아하는 선물·이야기가 점수를 올리지만 하루 상한(ADJ_CARE_DAY) · 꺼리는 선물은 깎음 · 떠날 마음 중 돌봐서 ADJUST_OK를 넘기면 풀림", () => {
  const u = fine(); LV.startAdjust(u); const s0 = u.lv.adj.score;
  assert.equal(LV.noteCare(u, "pet", 1), LV.ADJ_CARE.pet); assert.equal(LV.noteCare(u, "gift", 1), LV.ADJ_CARE.gift);
  for (let i = 0; i < 10; i++) LV.noteCare(u, "talk", 1);
  assert.equal(u.lv.adj.score, s0 + LV.ADJ_CARE_DAY, "하루 상한"); assert.equal(LV.noteCare(u, "pet", 2), LV.ADJ_CARE.pet, "다음 날은 다시");
  assert.equal(LV.noteCare(u, "badGift", 2), LV.ADJ_CARE.badGift);
  const bad = fine({ full: 20, home: null, sat: 20 }); LV.startAdjust(bad); run(bad, LV.ADJUST_DAYS * DAY + 20); assert.equal(bad.lv.warn?.why, "adjust");
  LV.noteCare(bad, "gift", 5); LV.noteCare(bad, "gift", 5); LV.noteCare(bad, "talk", 5);
  // 떠날 마음 중엔 adj가 남아 있어 돌봄이 점수를 올림 → 다음 판정에서 풀림
  bad.full = 80; bad.sat = 60; bad.home = "h";
  for (let d = 6; d < 9 && bad.lv.warn; d++) { LV.noteCare(bad, "gift", d); LV.noteCare(bad, "gift", d); LV.noteCare(bad, "talk", d); run(bad, 30); }
  assert.equal(bad.lv.warn, null, "마음을 고쳐 먹음"); assert.equal(bad.lv.adj, null); assert.ok(bad.lv.calm > 0, "하루 쉼");
});

test("정이 멀어짐(순수): 아는 사이였다가 정이 BOND_LOW 아래로 이틀 → 떠날 마음 · 한 번도 친해진 적 없는 갈매미는 정 0이어도 안 떠남", () => {
  const friend = fine({ bond: 1, bondGifts: 1 });
  const evs = run(friend, LV.BOND_LOW_DAYS * DAY + 20);
  assert.equal(evs.length, 1); assert.equal(evs[0].why, "bond"); assert.equal(evs[0].detail, null, "살림은 괜찮음");
  assert.match(LV.worryText(friend.lv.warn), /사이가 멀어/);
  // 살림도 힘들면 하루 만에
  const hard = fine({ bond: 0, bondGifts: 1, wageOwed: 5 }); const e2 = run(hard, LV.BOND_LOW_DAYS_HARD * DAY + 20);
  assert.equal(e2[0]?.why, "bond"); assert.equal(e2[0].detail, "owed");
  // 아는 사이였던 적 없음(정 0, bondGifts 0): 열흘이 지나도 안 떠남
  const stranger = fine({ bond: 0, bondGifts: 0 });
  assert.deepEqual(run(stranger, 10 * DAY), []); assert.equal(stranger.lv.low, 0);
  assert.equal(LV.wasClose({ bond: 5, bondGifts: 0 }), true, "정 5 이상이면 아는 사이"); assert.equal(LV.wasClose({ bond: 4.5 }), false);
});

test("살기 힘듦(순수): 내내 굶으면 HARD_DAYS일 뒤 떠날 마음 · 밥을 챙기면 풀리고 쌓인 것이 덜어짐 · 쓰다듬기로는 굶음을 못 덮음", () => {
  const u = fine({ full: 0 });
  const evs = run(u, LV.HARD_DAYS * DAY + 20); assert.deepEqual(evs.map(e => [e.kind, e.why, e.detail]), [["worry", "hard", "starve"]]);
  assert.match(LV.worryText(u.lv.warn), /배를 너무 오래/); assert.match(LV.helpText(u.lv.warn), /먹을 것/);
  u.full = 80; const fix = run(u, LV.HARD_FIX_SECS + 20); assert.deepEqual(fix.map(e => e.kind), ["stay"]);
  assert.ok(u.lv.hard < LV.HARD_DAYS * DAY, "쌓인 것이 줄어듦");
  const v = fine({ full: 0 }); run(v, LV.HARD_DAYS * DAY * 0.5); const h0 = v.lv.hard; LV.noteCare(v, "pet", 1); assert.equal(v.lv.hard, h0 - LV.HARD_CARE.pet);
  assert.ok(LV.HARD_CARE.pet < DAY * LV.HARD_W.starve / 4, "쓰다듬기 한 번은 굶음 한 시간 몫도 못 덮음");
});

test("월드: 떠날 마음 → 말풍선·소식·카드 알약 → 쓰다듬어 정이 오르면 마음을 고쳐 먹음", () => {
  const { w, at } = village(), u = named(w, "황금"); u.home = "x"; u.full = 80; u.sat = 60;
  u.bond = 1; u.bondGifts = 1; for (const o of w.units) if (o !== u) o.lv.calm = 99 * DAY;   // 다른 갈매미는 조용히
  const seen = []; w.on("leaveWorry", e => seen.push(["worry", e.u.name, e.text])); w.on("leaveStay", e => seen.push(["stay", e.u.name]));
  for (let t = 0; t < LV.BOND_LOW_DAYS * DAY + 30; t += LV.LEAVE_STEP) { u.full = 80; u.home = "x"; u.sat = 60; w.time += LV.LEAVE_STEP; w.stepLeaving(LV.LEAVE_STEP); }
  assert.equal(u.lv.warn?.why, "bond"); assert.equal(seen[0][0], "worry"); assert.equal(seen[0][1], "황금");
  assert.ok(w.newsLog.some(n => n.icon === "😟" && n.text.includes("황금") && n.text.includes("떠날까 고민")), "소식지에 걱정 한 줄");
  const pills = gullPills(u, w); assert.ok(pills.some(p => p.key === "leave" && p.tone === "danger" && /떠날까 고민 중: .*사이가 멀어/.test(p.text)), "카드: 까닭");
  assert.ok(pills.some(p => p.key === "leaveHelp" && /쓰다듬기/.test(p.text)), "카드: 도울 길");
  let t = T0; for (let i = 0; i < 4 && (u.bond || 0) < LV.BOND_OK; i++) { t += 10 * 60_000; at(t); assert.ok(w.pet(u).ok); }
  assert.ok(u.bond >= LV.BOND_OK, `쓰다듬어 정 ${u.bond}`);
  u.full = 80; u.home = "x"; w.time += LV.LEAVE_STEP; w.stepLeaving(LV.LEAVE_STEP);
  assert.equal(u.lv.warn, null); assert.deepEqual(seen.at(-1), ["stay", "황금"]); assert.ok(w.units.includes(u));
  assert.equal(gullPills(u, w).some(p => p.key === "leave"), false, "알약이 사라짐");
});

test("월드: 떠나면 집·당번·빚·밀린 품삯·친구·소원이 정리되고 작별 갈매미가 부두로 걸어감 · 별은 그대로", () => {
  const { w } = village(), u = named(w, "황금"), mate = named(w, "꽃"), pal = named(w, "불씨");
  const house = site(w); assert.ok(house); house.owner = u.unitId; house.mates = [mate.unitId]; u.home = house.id; mate.home = house.id;
  u.loan = { left: 40, rate: 0.02 }; u.wageOwed = 6; w.bank.owed = (w.bank.owed || 0) + 6; u.coins = 12; u.saved = 8;
  pal.friends = { ...(pal.friends || {}), [u.unitId]: 60 }; pal.needs.fun = 80; pal.needs.social = 80;
  w.wishes.push({ id: "test", unitId: u.unitId, age: 0 }); const stars0 = w.fame?.stars, forgiven0 = w.bank.forgiven || 0, n0 = w.units.length;
  const removed = [], left = []; w.on("unitRemoved", e => removed.push(e.index)); w.on("gullLeft", e => left.push(e));
  const idx = w.units.indexOf(u), r = w.gullLeave(u, "hard", "owed");
  assert.equal(r.name, "황금"); assert.equal(w.units.length, n0 - 1); assert.ok(!w.units.includes(u)); assert.deepEqual(removed, [idx]);
  assert.equal(house.owner, mate.unitId, "같이 살던 갈매미가 집주인"); assert.deepEqual(house.mates, []); assert.equal(mate.home, house.id);
  assert.equal(w.bank.forgiven, forgiven0 + 40, "남은 빚은 금고가 떠안음"); assert.equal(left[0].debt, 40); assert.equal(left[0].took, 20, "주머니+예금을 들고 감"); assert.equal(w.bank.leftOut, 20, "섬 밖으로 나간 돈(돈의 합 보존의 예외)");
  assert.equal(w.bank.owed, 0, "밀린 품삯 장부에서 빠짐"); assert.equal(pal.friends[u.unitId], undefined); assert.ok(pal.needs.fun < 80 && pal.needs.social < 80, "친구가 쓸쓸해짐");
  assert.equal(left[0].friend, "불씨"); assert.equal(w.wishes.some(x => x.unitId === u.unitId), false);
  assert.equal(w.fame?.stars, stars0, "별은 그대로"); assert.equal(w.leftLog.at(-1).name, "황금"); assert.equal(w.leftLog.at(-1).why, "hard");
  assert.ok(w.newsLog.some(n => n.text.includes("황금가 섬을 떠났어요") || n.text.includes("황금이 섬을 떠났어요")), "소식지");
  assert.equal(w.leavers.length, 1, "작별 갈매미"); const g = w.leavers[0]; assert.equal(g.leaver, true); assert.equal(g.name, "황금");
  let sailed = 0; w.on("leaverSail", () => sailed++); for (let i = 0; i < (LV.WALK_MAX + 5) * 10 && w.leavers.length; i++) w.stepLeavers(0.1);
  assert.equal(w.leavers.length, 0); assert.equal(sailed, 1, "부두에서(늦어도 WALK_MAX초 뒤) 쪽배를 탐");
  // 마을이 MIN_GULLS마리면 더 떠나지 않음
  const s = village().w; while (s.units.length > LV.MIN_GULLS) s.gullLeave(s.units.at(-1), "hard"); const c = s.leaveCtx(); assert.equal(c.worry, false); assert.equal(c.leave, false);
});

test("다녀온 사이: 먹은 떠날 마음의 남은 날이 지나면 편지에 '떠났어요' · 같은 마을은 같은 결과(난수 없음) · 새 걱정은 틈을 다 둔 채 시작", () => {
  const make = () => { const { w } = village(), u = named(w, "황금"); u.lv.warn = { why: "hard", detail: "starve", left: 200 }; const v = named(w, "꽃"); v.bond = 0; v.bondGifts = 1; v.lv.low = LV.BOND_LOW_DAYS * DAY; return w; };
  const a = make(), b = make();
  const ra = a.applyAway(8 * H, seededRandom(5), NOON), rb = b.applyAway(8 * H, seededRandom(5), NOON);
  assert.deepEqual(ra.left.map(x => x.name), ["황금"]); assert.deepEqual(rb.left, ra.left, "같은 결과");
  assert.ok(!a.units.some(u => u.name === "황금")); assert.equal(a.leavers.length, 0, "다녀온 사이엔 걷는 모습 없음");
  assert.deepEqual(ra.worry.map(x => x.name), ["꽃"]); assert.equal(named(a, "꽃").lv.warn.left, LV.GRACE_DAYS * DAY, "새 걱정은 하루 틈을 다 둠");
  const lines = N.awayLetter(ra).lines.join("\n"); assert.match(lines, /🧳 .*황금.*섬을 떠났어요/); assert.match(lines, /😟 .*꽃/);
});

test("저장: 떠남 상태·떠난 기록이 그대로 · 예전 저장(leftLog 없음)은 모두 하루 쉼, 불러오자마자 아무도 안 떠남", () => {
  const { w } = village(), u = named(w, "황금"); LV.startAdjust(u); u.lv.adj.score = 30; u.lv.hard = 500; u.lv.warn = { why: "bond", detail: null, left: 123 };
  w.gullLeave(named(w, "꽃"), "adjust", "noHome");
  const j = JSON.parse(JSON.stringify(w.serialize())), w2 = World.fromJSON(j, seededRandom(1)), u2 = named(w2, "황금");
  assert.deepEqual(u2.lv.warn, { why: "bond", detail: null, left: 123 }); assert.equal(u2.lv.adj.score, 30); assert.equal(u2.lv.hard, 500);
  assert.equal(w2.leftLog.at(-1).name, "꽃"); assert.equal(w2.leftLog.at(-1).detail, "noHome"); assert.equal(named(w2, "물방울").lv.calm, 0);
  // 예전 저장: leftLog·lv 없음
  const old = JSON.parse(JSON.stringify(village().w.serialize())); delete old.leftLog; for (const s of old.units) delete s.lv;
  const w3 = World.fromJSON(old, seededRandom(1)); assert.deepEqual(w3.leftLog, []);
  for (const g of w3.units) { assert.ok(g.lv && g.lv.calm >= LV.CALM_DAYS * DAY, `${g.name} 하루 쉼`); assert.equal(g.lv.warn, null); g.full = 0; g.bondGifts = 1; g.bond = 0; }
  for (let t = 0; t < DAY - 20; t += LV.LEAVE_STEP) w3.stepLeaving(LV.LEAVE_STEP);
  assert.ok(w3.units.every(g => !g.lv.warn), "하루 동안은 새 떠날 마음 없음"); assert.equal(LV.lvToSave({ lv: LV.newLeave() }), null, "아무 일 없으면 저장에 안 적음");
});

test("떠남 검토: 들고 간 돈은 반올림 없이 돈의 합에서 정확히 빠짐 · 모임 말 차례(meet.ids 번호)는 남은 갈매미를 그대로 가리킴", () => {
  const { w } = village(), u = named(w, "황금"), M = () => w.bank.vault + w.units.reduce((a, o) => a + (o.coins || 0) + (o.saved || 0), 0);
  u.coins = 7.5; u.saved = 3; u.loan = { left: 12.4, rate: 0.02 }; const m0 = M(), l0 = w.bank.leftOut || 0, f0 = w.bank.forgiven || 0;
  const a = named(w, "꽃"), b = named(w, "불씨"); w.meet = { t: 30, age: 0, ids: [u.unitId, a.unitId, b.unitId], plan: [] };
  w.gullLeave(u, "bond");
  assert.equal(M() - m0, -((w.bank.leftOut || 0) - l0), "돈의 합 = 이전 − 들고 간 돈(정확히)"); assert.equal(w.bank.leftOut - l0, 10.5);
  assert.ok(Math.abs(w.bank.forgiven - f0 - 12.4) < 1e-9, "빚도 그대로"); assert.equal(w.leftLog.at(-1).took, 11, "기록엔 반올림");
  assert.deepEqual(w.meet.ids, [null, a.unitId, b.unitId], "번호가 당겨지지 않음");
});
