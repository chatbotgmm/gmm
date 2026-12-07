// 👉 목표 줄 「다음 한 가지」(world/nextGoal.js · ui/hud.js drawGoal·goalClick): 고르는 차례 · 수고비 상한 찬 날 빼기 · 결정성 · 누르기 연결 · 글 규칙. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as SH from "../src/world/shift.js";
import * as HL from "../src/world/health.js";
import { PET_BOND_DAILY, PET_COOL_MS, giftKnown, giftTier } from "../src/world/bond.js";
import { josa } from "../src/util.js";
import { nextOne, nextLineText, isWaitGoal, shiftCapped, NEXT_SOURCES, SHIFT_SPOTS, NEXT_EVERY } from "../src/world/nextGoal.js";
import { pickGoal } from "../src/ui/goalLine.js";
import { nowCardHtml } from "../src/ui/topNav.js";
import { atKey } from "../src/ui/qolViews.js";
import { ITEMS } from "../src/data/catalog.js";
import { isNightSparkle } from "../src/world/sparkles.js";

const NOW = 1_800_000_000_000;
const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 2000; w.bank.mon = null; w.realNow = () => NOW;
  const u = w.units[0], v = w.addUnitByName("목수"), cl = placeNear(w, "clinic", u.x - 6, u.z - 6), bath = placeNear(w, "bathhouse", u.x + 8, u.z + 8);
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  w.daily = { key: "2026-12-06", reqs: [], stamped: false }; w.wishes.length = 0; w.sparkles.length = 0;
  return { w, u, v, cl, bath };
}
function putIn(w, u, b, act) { u.state = "Inside"; u.insideBuildingId = b.id; u.insideAct = act; u.timer = 100; u.path = null; if (!b.occupants.includes(u.unitId)) b.occupants.push(u.unitId); }
/** 글 규칙: 괄호·가운뎃점 없음 · 휴대폰 한 줄에 들어가게 22자 안(부탁 글은 부탁 이름이 길어 뺌) */
const tidy = (t, max = 22) => { assert.doesNotMatch(t, /[()·]/, t); assert.ok([...t].length <= max, `${t} ${[...t].length}`); };
const NIGHT_K = ITEMS.find(i => i.sparkle && i.sparkleTime === "night").id;
const petDone = (w, u) => { u.petDay = w.petKey(); u.petN = PET_BOND_DAILY; };

test("차례(한 표): 🥚 → 떠날 마음 → 거들기 → 🔨 → 📌 → 🎮 → 평판 목표 → 소원 → 반짝이 → 밭 → 오늘의 부탁 → 좋아하는 선물 → 쓰다듬기 → 🧹 → 없음", () => {
  const { w, u, v, cl } = town();
  const field = placeNear(w, "field", u.x + 12, u.z - 10), plots = w.fieldPlots(field); for (const p of plots) { p.stage = "growing"; p.t = 999; p.moisture = 1; } plots[0].stage = "ripe";   // 🌱 밭: 다 자란 칸 하나
  // 다 갖춘 상황
  u.sick = HL.newSick(); putIn(w, u, cl, "sick");
  v.lv = { ...(v.lv || {}), warn: { why: "bond", detail: null, left: 300 } };
  w.wishes.push({ id: "market", unitId: v.unitId, base: 0, age: 0 });
  w.sparkles.push({ id: 900, k: "shell", x: 3, z: 4, t: 0 });
  w.daily.reqs = [{ id: "road", icon: "🖌️", text: "돌길이나 나무 데크 5칸 깔기", need: 5, have: 1 }];
  const star = { id: "star:s1.deco", kind: "star", icon: "🌷", label: "장식 짓기", have: 0, need: 1, act: true };   // pickGoal이 고른 평판 목표(손쓸 수 있음)
  const ctx = { now: NOW, goal: star };
  const seen = [];
  let n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "leave"); assert.deepEqual(n.at, { u: v.unitId });
  assert.match(n.text, /떠나려 해요\. 이야기해 봐요$/);
  v.lv.warn = null; n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "shift"); assert.deepEqual(n.at, { b: cl.id });
  assert.equal(nextLineText(n), "🙋 일반병원 환자를 거들어 볼까요? ›");
  u.sick = null; u.state = "Idle"; u.insideBuildingId = null; cl.occupants = [];
  n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "fame", "평판 목표는 떠날 마음·거들기 뒤, 소원·반짝이 앞"); assert.equal(n.goal, star); assert.equal(n.at, undefined, "at 없음 → 누르면 할 일 앱");
  ctx.goal = { id: "wait:s2.forms", kind: "wait", icon: "🌱", label: "변신을 기다리는 중", star: 2, left: 1 };   // 기다림이면 평판 줄은 건너뜀
  n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "wish"); assert.deepEqual(n.at, { app: "msg" });
  w.wishes.length = 0; n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "spark"); assert.deepEqual(n.at, { x: 3, z: 4 });
  w.sparkles.length = 0; n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "farm"); assert.deepEqual(n.at, { b: field.id, farm: true });
  plots[0].stage = "growing"; n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "daily"); assert.deepEqual(n.at, { app: "wish" });
  assert.equal(n.text, "부탁 1/5 돌길이나 나무 데크 5칸 깔기");
  w.daily.reqs[0].have = 5;
  v.bondGifts = 1; const liked = ITEMS.find(i => i.gift && !i.stampGift && giftKnown(v, i.id) === 2); w.items[liked.id] = 2;
  n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "gift"); assert.deepEqual(n.at, { app: "bag", item: liked.id });
  assert.equal(n.text, `${josa(v.name, "이", "가")} 좋아하는 ${josa(liked.name, "이", "가")} 있어요`);
  delete w.items[liked.id]; n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "pet");
  for (const o of w.units) petDone(w, o); assert.equal(nextOne(w, ctx), null, "할 것이 없으면 null → 목표 줄 숨김");
  assert.deepEqual(seen, NEXT_SOURCES.filter(s => !s.stage).map(s => s.id), "자리만 있는 원천을 뺀 나머지가 표 순서대로 나옴");
  assert.deepEqual(NEXT_SOURCES.map(s => s.id), ["nest", "leave", "shift", "rush", "slot", "pilot", "fame", "wish", "spark", "farm", "daily", "gift", "pet", "prep"], "plan.md 1-1의 차례");
});

test("자리만 있는 원천(🥚 A1 · 🔨 C8 · 📌 B4 · 🎮 A7 · 🧹 C6)은 늘 null · 어느 단계가 채울지 표에 적혀 있음", () => {
  const holes = NEXT_SOURCES.filter(s => s.stage);
  assert.deepEqual(holes.map(s => [s.id, s.icon, s.stage]), [["nest", "🥚", "A1"], ["rush", "🔨", "C8"], ["slot", "📌", "B4"], ["pilot", "🎮", "A7"], ["prep", "🧹", "C6"]]);
  const { w, u, v, cl } = town(21); u.sick = HL.newSick(); putIn(w, u, cl, "sick"); v.lv = { ...(v.lv || {}), warn: { why: "bond", detail: null, left: 300 } };
  w.sparkles.push({ id: 1, k: "shell", x: 1, z: 1, t: 0 });
  const g = { id: "star:x", kind: "star", icon: "⭐", label: "x", act: true };
  for (const s of holes) for (const [ww, c] of [[w, { now: NOW, goal: g }], [town(22).w, { now: NOW }], [{}, {}]]) assert.equal(s.pick(ww, c), null, s.id);
});

test("아무것도 없으면 숨김: 기다림 평판 목표만 남은 섬은 null(빈 글이 아니라 줄이 없음) · 기다림 글을 대신 내지 않음", () => {
  const { w } = town(23); for (const o of w.units) petDone(w, o);
  for (const goal of [null, { id: "wait:s3.chapter", kind: "wait", icon: "🗝️", label: "비밀 수첩 조각을 찾는 중", star: 3, left: 1 },
    { id: "rep", kind: "wait", icon: "⭐", label: "손님을 더 맞이해요", star: 2 }, { id: "top", kind: "wait", icon: "⭐", label: "유명한 마을이 됐어요" },
    { id: "story:wait:2", kind: "story", icon: "🗝️", label: "비밀 수첩 조각을 찾는 중", act: false }])
    assert.equal(nextOne(w, { now: NOW, goal }), null, JSON.stringify(goal));
  const ready = { id: "ready", kind: "wait", icon: "⭐", label: "★2 준비됐어요", star: 2 };
  assert.equal(nextOne(w, { now: NOW, goal: ready })?.src, "fame", "별이 막 오를 「준비됨」은 기다림이 아님");
  assert.equal(nextOne(null), null);
});

test("떠날 마음은 거들기보다 앞(맨 앞) · 살기 힘듦은 까닭에 맞는 말 · 남은 시간이 짧은 갈매미 먼저", () => {
  const { w, u, v, cl } = town(6);
  u.sick = HL.newSick(); putIn(w, u, cl, "sick");
  u.lv = { ...(u.lv || {}), warn: { why: "hard", detail: "sleepOut", left: 500 } };
  v.lv = { ...(v.lv || {}), warn: { why: "adjust", detail: null, left: 200 } };
  let n = nextOne(w, { now: NOW }); assert.equal(n.src, "leave"); assert.equal(n.at.u, v.unitId, "남은 시간 200이 먼저");
  v.lv.warn = null; n = nextOne(w, { now: NOW }); assert.equal(n.at.u, u.unitId); assert.match(n.text, /집을 지어 줘요$/); tidy(n.text);
});

test("오늘 수고비 상한이 찬 날은 거들기를 빼고 다음 차례로 · 날짜가 바뀌면 다시", () => {
  const { w, u, cl } = town(7); u.sick = HL.newSick(); putIn(w, u, cl, "sick");
  for (const o of w.units) petDone(w, o);
  assert.equal(nextOne(w, { now: NOW })?.src, "shift");
  w.shiftBook = { day: w.petKey(), coins: SH.SHIFT_DAY_CAP, bond: {} }; assert.equal(shiftCapped(w), true);
  assert.equal(nextOne(w, { now: NOW }), null, "상한이 차면 거들기 없음");
  w.shiftBook.coins = SH.SHIFT_DAY_CAP - 1; assert.equal(nextOne(w, { now: NOW })?.src, "shift", "조금이라도 남으면 후보");
  w.shiftBook = { day: "2026-12-05", coins: SH.SHIFT_DAY_CAP, bond: {} }; assert.equal(shiftCapped(w), false, "어제 장부는 셈하지 않음");
  Object.defineProperty(w, "economy", { value: false }); w.shiftBook = { day: w.petKey(), coins: 999, bond: {} }; assert.equal(shiftCapped(w), false, "돈이 없는 섬은 상한도 없음");
});

test("거들기: 손님이 없는 건물·짓는 중인 건물·판이 이미 열렸으면 후보 아님 · 목욕탕 손님 · 표에 한 줄로 더할 수 있음", () => {
  const { w, u, cl, bath } = town(8); for (const o of w.units) petDone(w, o);
  assert.equal(nextOne(w, { now: NOW }), null, "빈 병원·빈 목욕탕은 아님(준비하기는 안내하지 않음)");
  putIn(w, u, bath, "bath"); let n = nextOne(w, { now: NOW });
  assert.equal(n.src, "shift"); assert.deepEqual(n.at, { b: bath.id }); assert.equal(nextLineText(n), "🙋 목욕탕 손님을 거들어 볼까요? ›");
  w.shiftStart(bath); assert.equal(nextOne(w, { now: NOW }), null, "판 중에는 안내 안 함"); w.shiftEnd("leave"); w.shiftBook = SH.emptyBook(null);
  assert.deepEqual(SHIFT_SPOTS.map(s => s.kind).slice(0, 4), ["clinic", "bath", "cafe", "bakery"], "1·2단계가 앞 — 3단계 건물은 뒤에 한 줄씩");
  for (const s of SHIFT_SPOTS) assert.ok(SH.SHIFT_KINDS[s.kind], s.kind);
  assert.match(readFileSync(new URL("../src/world/nextGoal.js", import.meta.url), "utf8"), /새 거들기 건물은[^\n]*한 줄/, "새 거들기 건물을 더하는 길이 주석에 있음");
  void cl;
});

test("반짝이·꿈방울: 먼저 생긴 반짝이 · 이야기 조각은 숨은 재미라 안내 안 함 · 밤에는 꿈방울 갈매미", () => {
  const { w, v } = town(9); for (const o of w.units) petDone(w, o);
  w.sparkles.push({ id: 12, k: "story", story: "p1", x: 9, z: 9, t: Infinity });
  assert.equal(nextOne(w, { now: NOW }), null);
  w.sparkles.push({ id: 31, k: "shell", x: 5, z: 6, t: 0 }, { id: 30, k: "shell", x: 1, z: 2, t: 0 });
  assert.deepEqual(nextOne(w, { now: NOW }).at, { x: 1, z: 2 });
  w.sparkles.length = 0; const n = nextOne(w, { now: NOW, dreamers: [v] });
  assert.equal(n.src, "dream"); assert.deepEqual(n.at, { u: v.unitId }); assert.match(n.text, /의 꿈방울을 톡 눌러 봐요$/);
  assert.equal(nextOne(w, { now: NOW, dreamers: [{ unitId: "x", name: "남" }] }), null, "마을에 없는 갈매미는 무시");
});

test("쓰다듬기: 쉬는 시간 중·오늘 정이 가득·집 안 갈매미는 빼고 정이 낮은 갈매미부터 · 오늘의 부탁은 지금 할 수 있는 것만", () => {
  const { w, u, v } = town(10); u.bond = 6; v.bond = 1;
  assert.deepEqual(nextOne(w, { now: NOW }).at, { u: v.unitId });
  v.petAt = NOW - PET_COOL_MS / 2; assert.deepEqual(nextOne(w, { now: NOW }).at, { u: u.unitId }, "쉬는 중이면 다음 갈매미");
  assert.deepEqual(nextOne(w, { now: NOW + PET_COOL_MS }).at, { u: v.unitId }, "쉬는 시간이 끝나면 다시");
  petDone(w, u); v.state = "Inside"; v.insideBuildingId = 1; assert.equal(nextOne(w, { now: NOW }), null);
  w.daily.reqs = [{ id: "wish", icon: "💭", text: "소원 하나 들어주기", need: 1, have: 0 }]; assert.equal(nextOne(w, { now: NOW }), null, "소원이 없으면 그 부탁은 지금 못 함");
});

test("결정성: 같은 상황이면 같은 답(난수·시계를 쓰지 않음) · 세계를 바꾸지 않음", () => {
  const a = town(11), b = town(11);
  for (const t of [a, b]) { t.u.sick = HL.newSick(); putIn(t.w, t.u, t.cl, "sick"); putIn(t.w, t.v, t.bath, "bath"); }
  const before = JSON.stringify(a.w.toSave ? a.w.toSave() : {});
  const r1 = nextOne(a.w, { now: NOW }), r2 = nextOne(a.w, { now: NOW }), r3 = nextOne(b.w, { now: NOW });
  assert.deepEqual(r1, r2); assert.deepEqual(r1, r3); assert.equal(r1.src, "shift"); assert.deepEqual(r1.at, { b: a.cl.id }, "표 순서대로 병원 먼저");
  assert.equal(JSON.stringify(a.w.toSave ? a.w.toSave() : {}), before, "고르기만 하고 아무것도 바꾸지 않음");
  assert.doesNotMatch(readFileSync(new URL("../src/world/nextGoal.js", import.meta.url), "utf8"), /Math\.random|Date\.now|performance/);
});

test("기다림 판정: 기다림 줄만(별이 막 오를 「준비됨」은 아님) · 새 섬 목표는 기다림이 아님", () => {
  assert.equal(isWaitGoal({ kind: "wait", id: "wait:s3.chapter" }), true);
  assert.equal(isWaitGoal({ kind: "wait", id: "rep" }), true);
  assert.equal(isWaitGoal({ kind: "wait", id: "ready" }), false);
  assert.equal(isWaitGoal({ kind: "star", id: "star:s1.deco" }), false);
  assert.equal(isWaitGoal(null), false);
  assert.equal(isWaitGoal({ kind: "story", id: "story:wait:2", act: false }), true, "고칠 수 없는 이야기(조각 찾는 중)도 기다림");
  assert.equal(isWaitGoal({ kind: "story", id: "story:door", act: true }), false);
  const { w } = town(12); assert.equal(isWaitGoal(pickGoal(w)), false);
});

test("글 규칙: 짧고 쉬운 말 · 괄호와 가운뎃점 없음", () => {
  const { w, u, v, cl } = town(13);
  u.sick = HL.newSick(); putIn(w, u, cl, "sick");
  const texts = [nextOne(w, { now: NOW }).text];
  for (const why of ["bond", "adjust"]) { v.lv = { ...(v.lv || {}), warn: { why, detail: null, left: 100 } }; texts.push(nextOne(w, { now: NOW }).text); }
  for (const d of ["starve", "sleepOut", "noHome", "owed", "hungry", "sick", "gloom", null]) { v.lv.warn = { why: "hard", detail: d, left: 100 }; texts.push(nextOne(w, { now: NOW }).text); }
  v.lv.warn = null; u.sick = null; u.state = "Idle"; u.insideBuildingId = null; cl.occupants = [];
  w.wishes.push({ id: "market", unitId: v.unitId, base: 0, age: 0 }); texts.push(nextOne(w, { now: NOW }).text); w.wishes.length = 0;
  texts.push(nextOne(w, { now: NOW, dreamers: [v] }).text.replace(/^.*?(의 꿈)/, "가나다라$1"));
  w.sparkles.push({ id: 5, k: "shell", x: 1, z: 1, t: 0 }); texts.push(nextOne(w, { now: NOW }).text);
  w.sparkles.length = 0; w.sparkles.push({ id: 6, k: NIGHT_K, x: 1, z: 1, t: 0 }); texts.push(nextOne(w, { now: NOW }).text); w.sparkles.length = 0;
  texts.push(nextOne(w, { now: NOW }).text);
  for (const t of texts) tidy(t);
});

test("화면 연결: 목표 줄은 NEXT_EVERY마다 한 표에서 다음 한 가지를 고르고(평판 목표도 ctx.goal로) · 없으면 숨김 · 누르면 그곳으로(gotoAt) · 평판 목표면 할 일 앱", () => {
  const hud = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8");
  assert.ok(NEXT_EVERY >= 2000, "매 프레임이 아니라 몇 초마다");
  assert.match(hud, /import \{ nextOne, nextLineText, isWaitGoal, NEXT_EVERY \} from "\.\.\/world\/nextGoal\.js"/);
  assert.match(hud, /this\.goal = pickGoal\(w, this\.goal\);[\s\S]{0,800}this\.nextAt = now \+ NEXT_EVERY; this\.nextGoal = this\.nextPick\(\)/);
  assert.doesNotMatch(hud, /if \(!this\.goalFlash && isWaitGoal\(this\.goal\)\)/, "기다림일 때만 다음 한 가지를 보는 옛 구조가 아님");
  assert.match(hud, /this\.goalText = !n \? "" : n\.src === "fame" \? nowLineText\(w, this\.goal\) : nextLineText\(n\)/, "없으면 빈 글 → 숨김");
  assert.match(hud, /\|\| !this\.goalText;\n\s+if \(btn\.hidden !== hide\) btn\.hidden = hide;/);
  assert.match(hud, /nextPick\(\) \{ this\.pickedGoalKey = this\.goalKeyOf\(this\.goal\); return nextOne\(this\.world, \{ now: this\.world\?\.nowMs\?\.\(\), dreamers: this\.dreamSleepers\?\.\(\) \|\| \[\], goal: this\.goal \}\) \|\| false; \}/);
  assert.match(hud, /this\.goalBtn\.onclick = \(\) => this\.goalClick\(\)/);
  assert.match(readFileSync(new URL("../src/main.js", import.meta.url), "utf8"), /hud\.dreamSleepers = \(\) => dreams\?\.sleepers \|\| \[\]/);
  // goalClick 몸통을 떼어 내 가짜 hud에서 돌려 봄
  const m = /\n  goalClick\(\) \{([\s\S]*?)\n  \}\n/.exec(hud); assert.ok(m, "goalClick");
  const nextLineText = n => `${n.icon} ${n.text} ›`;   // goalClick 몸통이 쓰는 이름(hud.js가 가져온 것과 같은 꼴)
  const run = new Function("nextLineText", `return function () {${m[1]}\n}`)(nextLineText);
  let fresh = { icon: "🙋", text: "새 것", at: { b: 7 } };
  const calls = [], fake = { nextGoal: { icon: "✨", text: "묵은 것", at: { x: 1, z: 1 } }, nextAt: 99, nextPick: () => fresh, gotoAt: at => calls.push(["go", at]), openPhone: () => calls.push(["phone"]), openApp: a => calls.push(["app", a]) };
  assert.deepEqual(run.call(fake), { b: 7 }, "누를 때 다시 골라 지금 맞는 곳으로(그새 주운 반짝이 칸으로 가지 않음)");
  assert.deepEqual(calls, [["go", { b: 7 }]]); assert.equal(fake.nextAt, 0, "누른 뒤 바로 다시 고름"); assert.equal(fake.goalText, "🙋 새 것 ›");
  calls.length = 0; fresh = false; fake.nextGoal = { at: { u: 3 } }; assert.equal(run.call(fake), null, "다시 고르니 없으면 할 일 앱"); assert.deepEqual(calls, [["phone"], ["app", "wish"]]);
  calls.length = 0; fake.nextGoal = false; assert.equal(run.call(fake), null); assert.deepEqual(calls, [["phone"], ["app", "wish"]]);
  calls.length = 0; fresh = { src: "fame", icon: "🌷", text: "장식 짓기", goal: {} }; fake.nextGoal = fresh; assert.equal(run.call(fake), null, "평판 목표(at 없음)는 할 일 앱"); assert.deepEqual(calls, [["phone"], ["app", "wish"]]);
  // 없음(false)은 null(아직 안 고름)과 달리 NEXT_EVERY를 기다림 · 한 일이 끝나면 main.js가 nextAt = 0
  assert.match(hud, /this\.nextGoal == null \|\| now >= \(this\.nextAt \|\| 0\)/);
  assert.match(readFileSync(new URL("../src/main.js", import.meta.url), "utf8"), /\["pet", "sparkleGone", "shiftStart", "shiftEnd", "dailyDone"\]\) world\.on\(ev, \(\) => \{ if \(hud\) hud\.nextAt = 0; \}\)/);
  // 할 일 앱 맨 위 카드도 같은 「다음 한 가지」
  assert.match(hud, /nowCardHtml\(w, g, \{ atKey, next: this\.nextGoal\?\.at \? this\.nextGoal : null \}\)/);
});

test("검토 반영: 같은 손님 수면 먼저 지은 건물 · 밤 반짝이는 종류로 · 병원이 있으면 아픈 갈매미에게 쉬게 · 부탁 글은 「:」 앞까지", () => {
  // 거들기: 손님 수가 같으면 buildings에 먼저 들어간 건물(id 글자 순 "b10" < "b9"가 아님)
  const { w, u, v, cl } = town(14); for (const o of w.units) petDone(w, o);
  const cl2 = placeNear(w, "clinic", u.x + 12, u.z - 10); assert.ok(cl2);
  const fakeBs = new Map([["b9", { ...cl, id: "b9" }], ["b10", { ...cl2, id: "b10" }]]);
  const fw = Object.create(w); fw.buildings = fakeBs; fw.canShift = () => true; fw.shiftGuests = () => [1]; fw.shift = null;
  assert.deepEqual(nextOne(fw, { now: NOW }).at, { b: "b9" }, "먼저 지은 b9");
  // 반짝이: 밤이어도 낮 반짝이는 「반짝이가 있어요」 · 밤 반짝이는 자리를 말하지 않음
  w.isNight = true; w.sparkles.push({ id: 1, k: "shell", x: 1, z: 1, t: 0 });
  assert.equal(isNightSparkle({ k: "shell" }), false); let n = nextOne(w, { now: NOW }); assert.equal(n.icon, "✨"); assert.match(n.text, /^반짝이가 있어요/);
  w.sparkles.length = 0; w.isNight = false; w.sparkles.push({ id: 2, k: NIGHT_K, x: 1, z: 1, t: 0 });
  n = nextOne(w, { now: NOW }); assert.equal(n.icon, "🌙"); assert.equal(n.text, "밤 반짝이를 주우러 가요"); assert.doesNotMatch(n.text, /가로등/); w.sparkles.length = 0;
  // 떠날 마음 sick: 다 지은 병원이 있으면 「병원을 지어요」 대신 쉬게
  v.lv = { ...(v.lv || {}), warn: { why: "hard", detail: "sick", left: 100 } };
  n = nextOne(w, { now: NOW }); assert.match(n.text, /푹 쉬게 해 줘요$/); tidy(n.text);
  const bare = town(15); for (const b of [...bare.w.buildings.values()]) if (b.defId === "clinic") bare.w.buildings.delete(b.id);
  bare.v.lv = { ...(bare.v.lv || {}), warn: { why: "hard", detail: "sick", left: 100 } };
  assert.match(nextOne(bare.w, { now: NOW }).text, /병원을 지어요$/); v.lv.warn = null;
  // 부탁 글: 첫 「:」 앞까지
  w.daily.reqs = [{ id: "road", icon: "🖌️", text: "길 깔기: 돌길, 나무 데크, 모래길 아무거나", need: 5, have: 0 }];
  assert.equal(nextOne(w, { now: NOW }).text, "부탁 0/5 길 깔기");
});

test("할 일 앱 맨 위 카드: 기다림인데 다음 한 가지가 있으면 그것을 크게 + 가 볼래요 단추 · 기다림 글은 작게 남김 · 없으면 예전 카드", () => {
  const { w } = town(16), g = { kind: "wait", id: "wait:x", icon: "🌱", label: "변신을 기다리는 중", star: 2, left: 1 };
  const nx = { id: "pet:1", src: "pet", icon: "♥", text: "물방울을 쓰다듬어 줄까요?", at: { u: 1 } };
  const h = nowCardHtml(w, g, { atKey, next: nx });
  assert.match(h, /class="nw-t">.*물방울을 쓰다듬어 줄까요\?/); assert.match(h, /data-ngo="u:1">가 볼래요</); assert.match(h, /class="nw-s">/);
  assert.doesNotMatch(h.replace(/<[^>]*>/g, ""), /[()·]/);
  assert.equal(nowCardHtml(w, g, { atKey, next: null }), nowCardHtml(w, g, { atKey }), "다음 한 가지가 없으면 예전 그대로");
  const d = nowCardHtml(w, g, { atKey, next: { icon: "📝", text: "부탁 0/5 길 깔기", at: { app: "wish" } } });
  assert.match(d, /부탁 0\/5 길 깔기/); assert.doesNotMatch(d, /data-ngo/, "부탁은 이 앱 바로 아래 목록에 있으니 가는 단추 없음");
});

test("🎁 좋아하는 선물: 알려진 취향만 · 간직한 물건은 권하지 않음 · 안에 있는 갈매미는 빼고 정이 낮은 갈매미부터 · 누르면 배낭을 그 물건을 고른 채로", () => {
  const { w, u, v } = town(14); for (const o of w.units) petDone(w, o);
  const likedBy = g => ITEMS.find(i => i.gift && !i.stampGift && giftTier(g, i.id) === 2);
  const it = likedBy(v); w.items[it.id] = 1;
  assert.equal(nextOne(w, { now: NOW }), null, "취향을 아직 모르면 넘겨짚지 않음");
  v.bondGifts = 1;   // 하트 1개에 닿아 봤으면 취향을 다 앎(bond.js giftKnown)
  let n = nextOne(w, { now: NOW }); assert.equal(n.src, "gift"); assert.deepEqual(n.at, { app: "bag", item: it.id }); tidy(n.text.replace(it.name, "가나다"));
  w.keep[it.id] = true; assert.equal(nextOne(w, { now: NOW })?.src, "gift", "답례로 저절로 붙은 간직 표시가 있어도 권함(끄는 단추가 없음)"); delete w.keep[it.id];
  v.state = "Inside"; v.insideBuildingId = 1; assert.equal(nextOne(w, { now: NOW }), null, "안에 있으면 빼기"); v.state = "Idle"; v.insideBuildingId = null;
  // 둘 다 좋아하면 정이 낮은 갈매미
  if (giftTier(u, it.id) === 2) { u.bondGifts = 1; u.bond = 0; v.bond = 9; assert.equal(nextOne(w, { now: NOW }).id, `gift:${u.unitId}:${it.id}`); }
  assert.match(readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8"), /at\.app === "bag" && at\.item\) \{ this\.bagSel = at\.item/, "누르면 배낭이 그 물건을 고름");
});

test("화면 연결(동작): drawGoal을 가짜 hud에서 돌림 · 새로 손쓸 수 있게 된 평판 목표는 NEXT_EVERY를 기다리지 않고 다음 1초 갱신에서 뜸 · 이룸 ✓ 뒤 다음 목표 · 기다림이면 숨김", () => {
  const src = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8");
  const body = name => { const m = new RegExp(`\\n  ${name}\\(([^)]*)\\) \\{(.*)\\}\\n`).exec(src) || new RegExp(`\\n  ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n  \\}\\n`).exec(src); assert.ok(m, name); return m; };   // 한 줄 몸통 먼저
  const dg = body("drawGoal"), np = body("nextPick"), gk = body("goalKeyOf");
  let T = 0, goals = [], status = {}, extra = null;
  const stubNext = (w, ctx) => extra || (ctx.goal && !isWaitGoal(ctx.goal) ? { src: "fame", icon: "⭐", text: ctx.goal.label, goal: ctx.goal } : null);
  const drawGoal = new Function("performance", "document", "pickGoal", "goalStatus", "nowLineText", "isWaitGoal", "nextLineText", "NEXT_EVERY", "cardPut",
    `return function (small) {${dg[2]}\n}`)({ now: () => T }, { body: { dataset: { mode: "" } } }, () => goals[0], (w, g) => status[g.id] || "ok",
    (w, g, o) => (o?.done ? "✓ " : "") + g.label, isWaitGoal, nextLineText, NEXT_EVERY, (b, t) => { b.text = t; });
  const hud = { world: {}, goalBtn: { hidden: true }, phone: { hidden: true }, coach: null,
    nextPick: new Function("nextOne", `return function () {${np[2]}}`)(stubNext), goalKeyOf: new Function("isWaitGoal", `return function (g) {${gk[2]}}`)(isWaitGoal) };
  const run = () => { drawGoal.call(hud, false); return hud.goalBtn.hidden ? null : hud.goalText; };
  goals = [{ id: "rep", kind: "wait", label: "기다리는 중" }]; assert.equal(run(), null, "기다림만이면 숨김(기다림 글 없음)");
  T += 1000; goals = [{ id: "star:a", kind: "star", label: "A 짓기", act: true }]; assert.equal(run(), "A 짓기", "새로 생긴 평판 목표는 다음 1초 갱신에서 바로(NEXT_EVERY를 기다리지 않음)");
  T += 1000; status["star:a"] = "done"; assert.equal(run(), "✓ A 짓기", "이루면 ✓");
  T += 1200; goals = [{ id: "star:b", kind: "star", label: "B 짓기", act: true }]; assert.equal(run(), "B 짓기", "✓ 뒤 다음 목표로 바로");
  T += 1000; goals = [{ id: "top", kind: "wait", label: "유명" }]; assert.equal(run(), null, "목표가 기다림이 되면 바로 숨김");
  T += 1000; goals = [{ id: "wait:x", kind: "wait", label: "다른 기다림" }]; extra = { src: "pet", icon: "♥", text: "쓰다듬기", at: { u: 1 } };
  assert.equal(run(), null, "기다림 글만 바뀐 것으로는 다시 고르지 않음(NEXT_EVERY 묶음 그대로)");
  T += NEXT_EVERY; assert.equal(run(), "♥ 쓰다듬기 ›", "NEXT_EVERY 뒤 아래 칸");
});
