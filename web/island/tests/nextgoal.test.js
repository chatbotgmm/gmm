// 👉 목표 줄 「다음 한 가지」(world/nextGoal.js · ui/hud.js drawGoal·goalClick): 고르는 차례 · 수고비 상한 찬 날 빼기 · 결정성 · 누르기 연결 · 글 규칙. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as SH from "../src/world/shift.js";
import * as HL from "../src/world/health.js";
import { PET_BOND_DAILY, PET_COOL_MS } from "../src/world/bond.js";
import { nextOne, nextLineText, isWaitGoal, shiftCapped, NEXT_SOURCES, SHIFT_SPOTS, NEXT_EVERY } from "../src/world/nextGoal.js";
import { pickGoal } from "../src/ui/goalLine.js";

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
const petDone = (w, u) => { u.petDay = w.petKey(); u.petN = PET_BOND_DAILY; };

test("차례: 떠날 마음 → 거들기 → 소원 → 반짝이 → 오늘의 부탁 → 쓰다듬기 → 없음", () => {
  const { w, u, v, cl } = town();
  // 다 갖춘 상황
  u.sick = HL.newSick(); putIn(w, u, cl, "sick");
  v.lv = { ...(v.lv || {}), warn: { why: "bond", detail: null, left: 300 } };
  w.wishes.push({ id: "market", unitId: v.unitId, base: 0, age: 0 });
  w.sparkles.push({ id: 900, k: "shell", x: 3, z: 4, t: 0 });
  w.daily.reqs = [{ id: "road", icon: "🖌️", text: "돌길이나 나무 데크 5칸 깔기", need: 5, have: 1 }];
  const ctx = { now: NOW };
  const seen = [];
  let n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "leave"); assert.deepEqual(n.at, { u: v.unitId });
  assert.match(n.text, /떠나려 해요\. 이야기해 봐요$/);
  v.lv.warn = null; n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "shift"); assert.deepEqual(n.at, { b: cl.id });
  assert.equal(nextLineText(n), "🙋 일반병원 환자를 거들어 볼까요? ›");
  u.sick = null; u.state = "Idle"; u.insideBuildingId = null; cl.occupants = [];
  n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "wish"); assert.deepEqual(n.at, { app: "msg" });
  w.wishes.length = 0; n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "spark"); assert.deepEqual(n.at, { x: 3, z: 4 });
  w.sparkles.length = 0; n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "daily"); assert.deepEqual(n.at, { app: "wish" });
  assert.equal(n.text, "부탁 1/5 돌길이나 나무 데크 5칸 깔기");
  w.daily.reqs[0].have = 5; n = nextOne(w, ctx); seen.push(n.src); assert.equal(n.src, "pet");
  for (const o of w.units) petDone(w, o); assert.equal(nextOne(w, ctx), null, "할 것이 없으면 null → 기다림 글 그대로");
  assert.deepEqual(seen, NEXT_SOURCES.map(s => s.id));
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
  assert.deepEqual(SHIFT_SPOTS.map(s => s.kind), ["clinic", "bath"]);
  for (const s of SHIFT_SPOTS) assert.ok(SH.SHIFT_KINDS[s.kind], s.kind);
  assert.match(readFileSync(new URL("../src/world/nextGoal.js", import.meta.url), "utf8"), /2단계[^\n]*한 줄/, "2단계 건물을 더하는 길이 주석에 있음");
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
  w.isNight = true; texts.push(nextOne(w, { now: NOW }).text); w.sparkles.length = 0; w.isNight = false;
  texts.push(nextOne(w, { now: NOW }).text);
  for (const t of texts) tidy(t);
});

test("화면 연결: 목표 줄이 기다림이면 NEXT_EVERY마다 다음 한 가지를 고르고, 누르면 그곳으로(gotoAt) · 아니면 할 일 앱", () => {
  const hud = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8");
  assert.ok(NEXT_EVERY >= 2000, "매 프레임이 아니라 몇 초마다");
  assert.match(hud, /import \{ nextOne, nextLineText, isWaitGoal, NEXT_EVERY \} from "\.\.\/world\/nextGoal\.js"/);
  assert.match(hud, /isWaitGoal\(this\.goal\)[\s\S]{0,200}this\.nextAt = now \+ NEXT_EVERY; this\.nextGoal = nextOne\(w, \{ now: w\.nowMs\?\.\(\), dreamers: this\.dreamSleepers\?\.\(\) \|\| \[\] \}\)/);
  assert.match(hud, /this\.goalBtn\.onclick = \(\) => this\.goalClick\(\)/);
  assert.match(readFileSync(new URL("../src/main.js", import.meta.url), "utf8"), /hud\.dreamSleepers = \(\) => dreams\?\.sleepers \|\| \[\]/);
  // goalClick 몸통을 떼어 내 가짜 hud에서 돌려 봄
  const m = /\n  goalClick\(\) \{([\s\S]*?)\n  \}\n/.exec(hud); assert.ok(m, "goalClick");
  const goalClick = new Function(m[1]);
  const calls = [], fake = { nextGoal: { at: { b: 7 } }, nextAt: 99, gotoAt: at => calls.push(["go", at]), openPhone: () => calls.push(["phone"]), openApp: a => calls.push(["app", a]) };
  assert.deepEqual(goalClick.call(fake), { b: 7 }); assert.deepEqual(calls, [["go", { b: 7 }]]); assert.equal(fake.nextAt, 0, "누른 뒤 바로 다시 고름");
  calls.length = 0; fake.nextGoal = false; assert.equal(goalClick.call(fake), null); assert.deepEqual(calls, [["phone"], ["app", "wish"]]);
});
