// 🙋 옆에서 거들기 3단계 갈래 가(world/shift.js · World shiftAct/stepShift/shiftEnd · ui/shiftPanel.js): 📚 도서관 「책 제자리 꽂기」 · 🎭 야외공연장 「박자 맞추기」.
//  판정 · 점수 · 별 · 마구 누르기 별 1개 이하와 제대로 하면 별 3개 · 보상과 하루 상한(1·2단계와 합산) · 정 · 당번 없음(늘 혼자) · 판이 마을 값을 바꾸지 않음 ·
//  저장 · 글 관례 · 다음 한 가지 후보 · 들여다보기 사건. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as SH from "../src/world/shift.js";
import { DUTY_ROLES } from "../src/world/duty.js";
import { resultHtml, shiftGuide, shiftTitle, SHELF_SAY, NOTE_SAY, bookLine, stageLine, COUNT_ROW3A } from "../src/ui/shiftPanel.js";
import { helpBtn, roleCardOf } from "../src/ui/bldView.js";
import { PeekLog, peekLine } from "../src/world/peekLog.js";
import { nextOne, nextLineText, SHIFT_SPOTS } from "../src/world/nextGoal.js";
import { PET_BOND_DAILY } from "../src/world/bond.js";

const NOW = 1_800_000_000_000;
const placeNear = (w, defId, x0, z0) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, 1e9); if (q.ok) return q.building; } return null; };
function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true; w.bank.vault = 2000; w.bank.mon = null; w.realNow = () => NOW;
  const u = w.units[0], v = w.addUnitByName("목수"), lib = placeNear(w, "library", u.x - 6, u.z - 6), st = placeNear(w, "stage", u.x + 8, u.z + 8), cafe = placeNear(w, "cafe", u.x + 8, u.z - 8);
  for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  w.daily = { key: "2026-12-07", reqs: [], stamped: false };
  return { w, u, v, lib, st, cafe };
}
function putIn(w, u, b, act = "enter") { u.state = "Inside"; u.insideBuildingId = b.id; u.insideAct = act; u.timer = 100; u.path = null; if (!b.occupants.includes(u.unitId)) b.occupants.push(u.unitId); }
function putOut(w, u, b) { u.state = "Idle"; u.insideBuildingId = null; u.insideAct = null; b.occupants = b.occupants.filter(id => id !== u.unitId); }
const keep = us => { for (const u of us) { u.timer = 100; u.full = 90; } };
/** 수레에 책이 올 때까지 걸음 */
function waitBook(w) { for (let i = 0; i < 40 && !w.shift.book; i++) w.stepShift(0.05); assert.ok(w.shift.book, "책이 옴"); return w.shift.book; }
/** 판을 끝까지(손 policy를 프레임마다) → 결과 */
function play(w, b, policy, dt = 1 / 60, us = []) { assert.ok(w.shiftStart(b)); while (w.shift) { policy(w); keep(us); w.stepShift(dt); } return w.shiftResult; }
/** 제대로: 책이 오고 조금 뒤 맞는 칸 */
const goodLib = w => { const bk = w.shift.book; if (bk && w.shift.t - bk.t0 > 0.6) w.shiftAct("shelf", bk.kind); };
/** 제대로: 음표가 줄에 닿는 때 톡 */
const goodStage = w => { const r = w.shift, at = r.notes[r.ni]; if (at != null && r.t >= at - 0.005) w.shiftAct("note"); };
/** 별 3개 판을 빨리(시계를 당겨) → 시간 끝 */
function perfectLib(w, lib, us = []) {
  assert.ok(w.shiftStart(lib));
  for (let i = 0; i < SH.LIB_GOAL; i++) { const bk = waitBook(w); assert.equal(w.shiftAct("shelf", bk.kind).judge, "good"); keep(us); }
  w.shift.t = w.shift.secs; w.stepShift(0.01); return w.shiftResult;
}
function perfectStage(w, st, us = []) {
  assert.ok(w.shiftStart(st));
  while (w.shift.ni < w.shift.notes.length) { w.shift.t = w.shift.notes[w.shift.ni]; assert.equal(w.shiftAct("note").judge, "good"); keep(us); }   // 노래 끝까지 모든 음표
  w.shift.t = w.shift.secs; w.stepShift(0.01); return w.shiftResult;
}

test("순수 규칙: 건물 → 판 · 판 길이 · 반납 책은 늘 같음 · 취향 · 칸 판정 · 노래 무늬 · 놓친 음표 · 박자 판정 · 점수와 별", () => {
  assert.equal(SH.shiftKindOf("library"), "library"); assert.equal(SH.shiftKindOf("stage"), "stage"); assert.equal(SH.shiftKindOf("cafe"), "cafe"); assert.equal(SH.shiftKindOf("museum"), null);
  for (const k of ["library", "stage"]) { const s = SH.shiftSecs(k); assert.ok(s >= 30 && s <= 90); assert.equal(SH.newRun(k, 1).secs, s); }
  assert.equal(SH.bookOf("a", 3, "기본"), SH.bookOf("a", 3, "기본"));
  for (let n = 0; n < 20; n++) assert.ok(SH.BOOK_IDS.includes(SH.bookOf("u" + n, n, null)));
  const fav = Array.from({ length: 40 }, (_, n) => SH.bookOf("x", n, "그림자")).filter(b => b === "star").length; assert.ok(fav >= 17, `그림자는 별 책을 골고루보다 자주 ${fav}`);   // 골고루면 40권 중 13권쯤
  assert.equal(SH.judgeShelf("sea", "sea", 1), "good"); assert.equal(SH.judgeShelf("sea", "sea", SH.BOOK_GOOD + 1), "ok"); assert.equal(SH.judgeShelf("sea", "star", 1), "wrong");
  // 노래: 마디마다 정박 둘 · 엇박 둘 · 쉬는 정박 둘(한 박마다 같은 톡이 다 맞지 않게) · 음표 사이는 반 박 이상 · 판 안
  for (const bar of SH.STAGE_BARS) { assert.equal(bar.length, 4); assert.equal(bar.filter(s => s % 2 === 0).length, 2, `${bar}`); }
  const notes = SH.songNotes(SH.shiftSecs("stage"));
  assert.ok(notes.length >= SH.STAGE_GOAL + 10, `음표 ${notes.length}`); assert.equal(notes[0], SH.STAGE_LEAD); assert.ok(notes.at(-1) <= SH.shiftSecs("stage") - 0.3);
  for (let i = 1; i < notes.length; i++) assert.ok(notes[i] - notes[i - 1] >= SH.STAGE_HALF - 1e-9 && notes[i] - notes[i - 1] > 2 * SH.NOTE_OK);
  assert.deepEqual(SH.songNotes(50), notes, "늘 같은 노래");
  assert.equal(SH.notesPassed([1, 2, 3], 0, 2.1), 1); assert.equal(SH.notesPassed([1, 2, 3], 0, 2.3), 2); assert.equal(SH.notesPassed([1, 2, 3], 3, 9), 0);
  assert.deepEqual([1.0, 1.1, 0.85, 1.3].map(t => SH.judgeNote(1, t)), ["good", "good", "ok", "empty"]); assert.equal(SH.judgeNote(undefined, 3), "empty");
  const l = SH.newRun("library", 1); Object.assign(l, SH.runExtra3a("library", l.secs)); l.guests = { a: { good: 10 } }; l.good = 10; assert.equal(SH.scoreRun(l).stars, 3);
  l.miss = 2; assert.equal(SH.scoreRun(l).stars, 2, "틀린 칸이 많으면 별이 줆"); l.miss = 0; l.late = 9; assert.ok(SH.scoreRun(l).stars < 3, "넘긴 책이 많으면 별이 줆");
  const lp = SH.newRun("library", 1); Object.assign(lp, SH.runExtra3a("library", lp.secs)); lp.good = 20; assert.equal(SH.scoreRun(lp).stars, SH.PREP_STARS, "손님이 없으면 수레 정리 별 1개까지");
  const s = SH.newRun("stage", 1); Object.assign(s, SH.runExtra3a("stage", s.secs)); s.guests = { a: { good: 30 } }; s.good = 30; assert.equal(SH.scoreRun(s).stars, 3);
  s.empty = 4; assert.ok(SH.scoreRun(s).stars < 3, "빈 톡이 많으면 별이 줆"); s.empty = 0; s.pass = 20; assert.ok(SH.scoreRun(s).stars < 3, "놓친 음표가 많으면 별이 줆");
  const sp = SH.newRun("stage", 1); Object.assign(sp, SH.runExtra3a("stage", sp.secs)); sp.good = 40; assert.equal(SH.scoreRun(sp).stars, SH.PREP_STARS, "노래하는 손님이 없으면 혼자 연습 별 1개까지");
  assert.equal(SH.count3a(s), 30); assert.equal(SH.count3a(SH.newRun("cafe", 1)), 0);
});

test("도서관 판: 손님이 반납한 책 · 틀리면 잠깐 잠김 · 맞으면 good · 늦으면 나중에 꽂을 책 · 손님이 나가도 책은 수레에 · 손님이 없으면 수레 책", () => {
  const { w, u, v, lib } = town(3); putIn(w, u, lib); putIn(w, v, lib);
  w.shiftStart(lib); assert.equal(w.shift.book, null); assert.equal(w.shiftAct("shelf", "sea"), null, "책이 없으면 못 꽂음");
  const bk = waitBook(w); assert.ok([u.unitId, v.unitId].includes(bk.id)); const who = w.units.find(x => x.unitId === bk.id);
  assert.equal(who.emoteText, `${SH.BOOKS[bk.kind].icon} 다 읽었어요`, "머리 위 책 그림");
  const other = SH.BOOK_IDS.find(k => k !== bk.kind);
  assert.equal(w.shiftAct("shelf", other).judge, "wrong"); assert.equal(w.shift.miss, 1); assert.equal(w.shift.book, bk, "책은 그대로");
  assert.equal(w.shiftAct("shelf", bk.kind).judge, "lock", "잠김"); assert.equal(w.shift.miss, 1, "잠김은 셈 안 함");
  w.stepShift(SH.SHELF_LOCK + 0.01); assert.equal(w.shiftAct("shelf", bk.kind).judge, "good"); assert.equal(w.shift.book, null); assert.equal(w.shift.guests[bk.id].good, 1);
  assert.equal(who.emoteText, "📖 고마워요");
  const b2 = waitBook(w); assert.notEqual(b2.id, bk.id, "다음 손님 차례");
  w.shift.t = b2.t0 + SH.BOOK_GOOD + 0.5; assert.equal(w.shiftAct("shelf", b2.kind).judge, "ok");
  const b3 = waitBook(w); w.shift.t = b3.t0 + SH.BOOK_SECS; w.stepShift(0.01); assert.equal(w.shift.late, 1); assert.equal(w.shift.book, null);
  const b4 = waitBook(w), gone = w.units.find(x => x.unitId === b4.id); putOut(w, gone, lib); w.stepShift(0.01);
  assert.equal(w.shift.book, b4, "나간 손님 책도 수레에 남음"); assert.equal(w.shiftAct("shelf", b4.kind).judge, "good");
  w.shiftEnd("leave");
  for (const x of [u, v]) putOut(w, x, lib);
  w.shiftStart(lib); const c = waitBook(w); assert.equal(c.id, null, "손님이 없으면 수레에 쌓인 책"); assert.equal(w.shiftAct("shelf", c.kind).judge, "good");
  w.shift.t = 40; const r = w.shiftEnd("stop"); assert.equal(r.guests, 0); assert.equal(r.stars, 0, "한 권만 꽂으면 별 0개"); assert.equal(r.coins, SH.SHIFT_PAY[0]);
  const p = play(w, lib, goodLib); assert.equal(p.stars, SH.PREP_STARS, "손님 없이 잘해도 별 1개"); assert.equal(p.guests, 0); assert.ok(p.count >= SH.LIB_GOAL);
});

test("공연장 판: 음표가 줄에 닿을 때 good · 조금 어긋나면 ok · 멀면 빈 톡 · 지나간 음표는 놓침 · 연속 박자에 손님이 신남 · 노래하는 손님이 없으면 혼자 연습", () => {
  const { w, u, st } = town(4); putIn(w, u, st);
  w.shiftStart(st); const n0 = w.shift.notes[0];
  w.shift.t = n0 - 0.6; assert.equal(w.shiftAct("note").judge, "empty"); assert.equal(w.shift.empty, 1); assert.equal(w.shift.ni, 0);
  w.shift.t = n0 + 0.05; assert.equal(w.shiftAct("note").judge, "good"); assert.equal(w.shift.ni, 1); assert.equal(w.shift.guests[u.unitId].good, 1, "노래하던 손님 몫");
  w.shift.t = w.shift.notes[1] - 0.16; assert.equal(w.shiftAct("note").judge, "ok"); assert.equal(w.shift.combo, 2);
  w.shift.t = w.shift.notes[3] + SH.NOTE_OK + 0.01; w.stepShift(0.001); assert.equal(w.shift.pass, 2, "줄을 지나간 음표 둘"); assert.equal(w.shift.ni, 4); assert.equal(w.shift.combo, 0);
  for (let i = 0; i < SH.STAGE_CHEER; i++) { w.shift.t = w.shift.notes[w.shift.ni]; w.shiftAct("note"); }
  assert.equal(u.emoteText, "🎶 신나요", "연속 박자에 노래하던 손님이 신남"); assert.equal(w.shift.combo, SH.STAGE_CHEER);
  assert.equal(w.shiftAct("shelf", "sea"), null, "다른 판 손은 안 됨"); w.shiftEnd("leave");
  putOut(w, u, st);
  const r = play(w, st, goodStage); assert.equal(r.guests, 0); assert.equal(r.stars, SH.PREP_STARS, "노래하는 손님 없이 잘해도 별 1개"); assert.ok(r.count >= SH.STAGE_GOAL);
});

test("마구 누르기는 별 1개 이하: 도서관 칸 셋 돌려 누르기 · 잠김 기다려 돌려 누르기 · 한 칸만 · 공연장 매 프레임 톡 · 같은 간격으로 톡 · 제대로 하면 별 3개", () => {
  const lib3 = (policy, dt) => { const { w, u, lib } = town(3); putIn(w, u, lib); return play(w, lib, policy, dt, [u]).stars; };
  const st3 = (policy, dt) => { const { w, u, st } = town(4); putIn(w, u, st); return play(w, st, policy, dt, [u]).stars; };
  let i = 0; assert.ok(lib3(w => { if (w.shift.book) w.shiftAct("shelf", SH.BOOK_IDS[i++ % 3]); }, 0.1) <= 1, "도서관 돌려 누르기");
  i = 0; let next = 0;
  assert.ok(lib3(w => { if (w.shift.book && w.shift.t >= next) { w.shiftAct("shelf", SH.BOOK_IDS[i++ % 3]); next = w.shift.t + SH.SHELF_LOCK + 0.01; } }, 0.05) <= 1, "도서관 잠김 기다려 돌려 누르기");
  for (const k of SH.BOOK_IDS) assert.ok(lib3(w => { if (w.shift.book) w.shiftAct("shelf", k); }, 0.05) <= 1, `도서관 한 칸만 ${k}`);
  assert.ok(st3(w => w.shiftAct("note")) <= 1, "공연장 매 프레임 톡");
  // 같은 간격 톡: 반 박 · 한 박 · 두 박 간격, 박자에 딱 맞춘 위상(정박 · 엇박)도 포함 · 그 밖의 빠른 간격
  for (const p of [0.1, 0.2, SH.STAGE_HALF, 2 * SH.STAGE_HALF, 4 * SH.STAGE_HALF]) for (const ph of [0, 0.1, 0.2, SH.STAGE_LEAD % p, (SH.STAGE_LEAD + SH.STAGE_HALF) % p]) {
    let at = ph; const s = st3(w => { if (w.shift.t >= at) { w.shiftAct("note"); at += p; } }); assert.ok(s <= 1, `공연장 ${p}초마다 위상 ${ph} 별 ${s}`);
  }
  assert.equal(lib3(goodLib, 1 / 60), 3, "도서관 제대로"); assert.equal(st3(goodStage, 1 / 60), 3, "공연장 제대로");
  // 조금 서툴러도: 음표마다 0.08초 늦게 · 열 개 중 하나는 놓침 → 별 2개 이상
  assert.ok(st3(w => { const r = w.shift, at = r.notes[r.ni]; if (at != null && r.t >= at + 0.08 && r.ni % 10 !== 9) w.shiftAct("note"); }, 1 / 60) >= 2, "조금 서툴러도 별 2개 이상");
});

test("책을 보지 않고 손님 체질 취향 칸부터 누르기는 별 1개 이하: 순수 탐침 id 2000가지 · 마을 판", () => {
  // 꾀: 새 책이 오면 그 손님 체질의 취향 칸을 먼저 톡, 틀리면 잠김이 풀리자마자 나머지 칸을 차례로(책 색은 안 봄). 빨리 반응할수록 책이 많이 와서 꾀에 유리 → 0.25초
  const cheat = (id, form, react = 0.25) => {
    const fav = SH.LIB_FAV[form], order = [fav, ...SH.BOOK_IDS.filter(k => k !== fav)], run = { good: 0, ok: 0, miss: 0, late: 0 }, secs = SH.shiftSecs("library");
    for (let t = SH.BOOK_GAP, n = 0; ; n++) {
      const want = SH.bookOf(id, n, form); let tt = t + react;
      for (const k of order) { if (tt >= secs) break; if (k === want) { run[SH.judgeShelf(want, k, tt - t)]++; break; } run.miss++; tt += SH.SHELF_LOCK + 0.01; }
      if (tt >= secs) break; t = tt + SH.BOOK_GAP;
    }
    return SH.SCORE3A.library(run);
  };
  let max = 0; for (let i = 0; i < 500; i++) for (const f of Object.keys(SH.LIB_FAV)) max = Math.max(max, cheat("u" + i, f));
  assert.ok(max < 0.5, `취향 칸부터 누르기 가장 높은 점수 ${max.toFixed(3)}`);
  // 마을 판(World): 손님 체질을 바꿔 가며
  for (const f of Object.keys(SH.LIB_FAV)) {
    const { w, u, lib } = town(3); u.form = f; putIn(w, u, lib); const fav = SH.LIB_FAV[f], order = [fav, ...SH.BOOK_IDS.filter(k => k !== fav)]; let seen = null, k = 0;
    const r = play(w, lib, w => { const bk = w.shift.book; if (!bk) return; if (bk !== seen) { seen = bk; k = 0; } if (w.shift.t - bk.t0 < 0.25 || w.shift.t < (w.shift.shelfLock || 0)) return; w.shiftAct("shelf", order[k++ % 3]); }, 0.05, [u]);
    assert.ok(r.stars <= 1, `${f} 취향 칸부터 별 ${r.stars} 점수 ${r.score.toFixed(3)}`);
  }
});

test("보상: 별 3개 도서관·공연장 8 · 카페와 합쳐 하루 36까지 · 짧은 판 0 · 수고비는 금고로", () => {
  const { w, u, v, lib, st, cafe } = town(6); putIn(w, u, lib); putIn(w, v, st);
  const v0 = w.bank.vault, r1 = perfectLib(w, lib, [u]); assert.equal(r1.stars, 3); assert.equal(r1.coins, 8); assert.equal(r1.count, SH.LIB_GOAL); assert.equal(w.bank.vault, v0 + 8);
  const r2 = perfectStage(w, st, [v]); assert.equal(r2.stars, 3); assert.equal(r2.coins, 8); assert.equal(r2.count, SH.songNotes(SH.shiftSecs("stage")).length);
  putOut(w, u, lib); putIn(w, u, cafe); w.shiftStart(cafe); w.shift.t = 40; w.shiftEnd("stop");   // 카페 판(별 0개 → 2)
  assert.equal(w.shiftBook.coins, 18, "2단계 판과 같은 장부");
  const got = []; for (let i = 0; i < 4; i++) got.push(perfectStage(w, st, [v]).coins);
  assert.deepEqual(got, [8, 8, 2, 0], "건물 모두 합쳐 하루 36"); assert.equal(w.shiftBook.coins, SH.SHIFT_DAY_CAP);
  assert.match(resultHtml(w.shiftResult), /오늘 수고비는 다 받았어요/);
  w.daily.key = "2026-12-08"; w.shiftStart(lib); w.shift.t = 5; const quick = w.shiftEnd("stop"); assert.equal(quick.coins, 0); assert.equal(quick.short, true);
});

test("정: 꽂아 준 책의 손님 · good 박자에 함께 노래한 손님에게 한 판 0.5 · 갈매미마다 하루 1.5(다른 판과 같은 몫) · 빈 톡만이면 없음 · 쓰다듬기 몫과 따로", () => {
  const { w, u, lib, st } = town(8); putIn(w, u, lib); u.bond = 0;
  const got = []; for (let i = 0; i < 2; i++) { const b0 = u.bond; perfectLib(w, lib, [u]); got.push(Math.round((u.bond - b0) * 100) / 100); }
  putOut(w, u, lib); putIn(w, u, st);
  for (let i = 0; i < 2; i++) { const b0 = u.bond; perfectStage(w, st, [u]); got.push(Math.round((u.bond - b0) * 100) / 100); }
  assert.deepEqual(got, [0.5, 0.5, 0.5, 0], "도서관 둘 + 공연장 하나로 하루 1.5"); assert.equal(w.shiftBook.bond[u.unitId], SH.SHIFT_BOND_DAILY);
  assert.notEqual(u.petN, PET_BOND_DAILY, "쓰다듬기 몫은 그대로");
  const t = town(9); putIn(t.w, t.u, t.st); t.u.bond = 0; t.w.shiftStart(t.st);
  for (let i = 0; i < 20; i++) { t.w.shift.t = 1 + i * 0.05; t.w.shiftAct("note"); }
  t.w.shift.t = 40; const r = t.w.shiftEnd("stop"); assert.deepEqual(r.bonds, [], "빈 톡만이면 정 없음"); assert.equal(t.u.bond, 0);
  const o = town(10); putIn(o.w, o.u, o.st); o.u.bond = 0; o.w.shiftStart(o.st);   // ok 박자만: 손님은 있었지만 정은 good 박자에서만
  for (let i = 0; i < 30; i++) { o.w.shift.t = o.w.shift.notes[o.w.shift.ni] + 0.15; o.w.shiftAct("note"); }
  o.w.shift.t = 40; assert.deepEqual(o.w.shiftEnd("stop").bonds, []);
});

test("당번 없음: 도서관·공연장엔 당번 자리가 없어 늘 혼자 거듦 · 판은 손님 돈·재미·체온·금고를 바꾸지 않음 · 판이 없으면 붙잡기 없음", () => {
  const acts = Object.values(DUTY_ROLES).map(r => r.act);
  for (const id of ["library", "stage"]) assert.ok(!acts.includes(id), `${id} 당번 없음`);
  const { w, u, v, lib, st } = town(12); putIn(w, u, lib); putIn(w, v, st); u.coins = 7; v.coins = 9;
  assert.equal(w.shiftHolds(u), false, "판이 없으면 붙잡지 않음"); assert.ok(w.canShift(lib) && w.canShift(st));
  const before = () => ({ u: { ...u.needs, coins: u.coins, bodyT: u.bodyT, full: u.full }, v: { ...v.needs, coins: v.coins, bodyT: v.bodyT, full: v.full } });
  const b0 = before(), vault0 = w.bank.vault;
  perfectLib(w, lib, []); perfectStage(w, st, []);
  assert.deepEqual(before(), b0, "판은 손님 값을 바꾸지 않음(정만 오름)"); assert.equal(w.bank.vault - vault0, w.shiftBook.coins, "금고는 수고비만큼만");
  assert.equal(w.shiftWarmMul(u), 1);
  w.shiftStart(st); assert.equal(w.shiftHolds(v), true, "판 동안은 노래하는 손님이 조금 더 머묾(1단계와 같은 30초 상한)"); assert.equal(w.shiftHolds(u), false, "다른 건물 손님은 아님"); w.shiftEnd("leave");
  // 판이 없을 때 마을 걸음은 판 코드가 건드리지 않음: 같은 씨앗 두 섬을 판 없이 걸으면 같고, 판 칸은 생기지 않음
  const sim = () => { const t = town(13); for (let i = 0; i < 400; i++) t.w.update(0.05); return { s: t.w.shift, r: t.w.shiftResult, book: t.w.shiftBook.coins, fun: t.w.units.map(o => Math.round(o.needs.fun * 1000)) }; };
  const a = sim(); assert.equal(a.s, null); assert.equal(a.r, null); assert.equal(a.book, 0); assert.deepEqual(a, sim());
});

test("저장: 하루 장부만(판은 저장 안 함) — 도서관·공연장 판 몫도 같은 장부", () => {
  const { w, u, lib, st } = town(13); putIn(w, u, lib); perfectLib(w, lib, [u]); w.shiftStart(st);
  const j = JSON.parse(JSON.stringify(w.serialize())); assert.equal(j.shiftBook.coins, 8); assert.equal(j.shift, undefined);
  const w2 = World.fromJSON(j); assert.equal(w2.shift, null); assert.equal(w2.shiftBook.coins, 8); assert.equal(w2.shiftBook.bond[u.unitId], SH.SHIFT_BOND);
});

test("글 관례: 판 이름 · 안내 · 칸 · 대사 · 결과 카드 · 도서관·공연장 카드 단추에 가운뎃점·괄호 없음", () => {
  const strip = h => h.replace(/<[^>]*>/g, " ");
  const texts = [shiftTitle("library"), shiftTitle("stage"), shiftGuide("library", 0), shiftGuide("library", 2), shiftGuide("stage", 0), shiftGuide("stage", 1),
    ...Object.values(SHELF_SAY), ...Object.values(NOTE_SAY), ...Object.values(SH.BOOKS).map(b => b.name), bookLine("보리", "sea"), bookLine("", "star"), bookLine("보리", null),
    stageLine(["보리", "솔"]), stageLine([]), COUNT_ROW3A.library(3), COUNT_ROW3A.stage(12), SH.SHIFT_KINDS.library.guest, SH.SHIFT_KINDS.stage.guest];
  for (const r of [{ kind: "library", stars: 3, guests: 2, coins: 8, economy: true, made: 0, count: 12, bonds: [{ name: "보리", amt: 0.5 }], say: SH.RESULT_SAY[3] },
    { kind: "stage", stars: 1, guests: 0, coins: 4, economy: true, made: 0, count: 20, bonds: [], say: SH.RESULT_SAY[1] }])
    for (const again of [true, false]) texts.push(strip(resultHtml(r, { canAgain: again })));
  for (const t of texts) { assert.ok(t.trim(), "빈 글"); assert.ok(!/[·()]/.test(t), t); }
  assert.match(resultHtml({ kind: "library", stars: 2, guests: 1, coins: 6, economy: true, made: 0, count: 9, bonds: [], say: "x" }), /책 9권을 제자리에 꽂았어요/);
  assert.match(resultHtml({ kind: "stage", stars: 2, guests: 1, coins: 6, economy: true, made: 0, count: 31, bonds: [], say: "x" }), /음표 31개를 맞혔어요/);
  assert.doesNotMatch(resultHtml({ kind: "stage", stars: 2, guests: 1, coins: 6, economy: true, made: 0, count: 31, bonds: [], say: "x" }), /주문|빵/, "카페·빵집 줄이 끼지 않음");
  const { w, lib, st } = town(14);
  for (const b of [lib, st]) { assert.ok(roleCardOf(b, w).parts.some(p => /data-act="help"/.test(p)), `${b.defId} 카드`); assert.match(helpBtn(b, w), /내가 맡아 볼래요/); }
});

test("다음 한 가지: 도서관·공연장이 후보 표에 한 줄씩 · 손님이 있으면 안내", () => {
  assert.ok(SHIFT_SPOTS.some(s => s.kind === "library") && SHIFT_SPOTS.some(s => s.kind === "stage"));
  for (const [defKey, k] of [["lib", "library"], ["st", "stage"]]) {
    const t = town(15); t.w.wishes.length = 0; t.w.sparkles.length = 0; for (const o of t.w.units) { o.petDay = t.w.petKey(); o.petN = PET_BOND_DAILY; }
    putIn(t.w, t.u, t[defKey]); const n = nextOne(t.w, { now: NOW });
    assert.equal(n?.src, "shift", k); assert.equal(n.kind, k); assert.deepEqual(n.at, { b: t[defKey].id });
    const line = nextLineText(n); assert.doesNotMatch(line, /[()·]/); assert.ok([...line].length <= 24, line);
  }
});

test("들여다보기: 도서관 반납 책 · 꽂아 준 책 · 공연장 신난 손님이 그 손님 말풍선 사건으로 쌓임(판이 없으면 안 남)", () => {
  const { w, u, lib, st } = town(3); const log = new PeekLog(); log.attach(w); putIn(w, u, lib);
  w.shiftStart(lib); const bk = waitBook(w);
  const ev = log.of(lib.id).at(-1); assert.equal(ev.ev, "shiftBook"); assert.equal(ev.uId, u.unitId); assert.equal(ev.say, `${SH.BOOKS[bk.kind].icon} 다 읽었어요`);
  w.shiftAct("shelf", bk.kind); assert.equal(log.of(lib.id).at(-1).ev, "shiftShelf"); w.shiftEnd("leave");
  putOut(w, u, lib); putIn(w, u, st); assert.equal(log.of(st.id).filter(e => e.ev.startsWith("shift")).length, 0, "판이 없으면 없음");
  w.shiftStart(st); for (let i = 0; i < SH.STAGE_CHEER; i++) { w.shift.t = w.shift.notes[w.shift.ni]; w.shiftAct("note"); }
  assert.equal(log.of(st.id).at(-1).ev, "shiftCheer");
  for (const e of [...log.of(lib.id), ...log.of(st.id)]) { const line = peekLine(e); assert.ok(line && !/[·()]/.test(line + e.say), line); }
});
