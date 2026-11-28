// 🔔 손님 알림 예산(ui/newsAlerts.js · ui/rewardFx.js): 배 도착은 마을 하루 한 줄 · 다녀온 사이 편지에 적은 배는 줄 없음 · 바람 ✓마다 줄을 안 띄움(머리 위 ✨만) ·
// 반했어요·③ 꿈·떠나며 두고 간 선물은 띠(medium) · 숙박비는 금고 칩 +N(small) · ①② ✓는 띠도 없음(보상이 겹치지 않게)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ALERTS, SILENT, makeGate, quietAlert, alertTier, makeBudget, DAY_LINES } from "../src/ui/newsAlerts.js";
import { rewardOf, REWARD_EVENTS } from "../src/ui/rewardFx.js";
import { newsFor } from "../src/world/news.js";
import { NEWS_DAY_SECS } from "../src/world/news.js";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";

const MAIN = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const fresh = () => { const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.instantBuild = true; w.boatClock = { key: "2026-11-28", hour: 14 }; w.stepBoats(0); w.fame.firstBoat = true; return w; };

test("배 도착: 마을 하루에 한 줄만 · 소원과 같은 단계(2) · 다녀온 사이 편지에 적은 배는 줄 없음", () => {
  assert.equal(ALERTS.guestArrive.daily, true); assert.equal(alertTier("guestArrive"), 2);
  const pass = makeGate();
  assert.equal(pass("guestArrive", { n: 1 }, 10), true); assert.equal(pass("guestArrive", { n: 2 }, 300), false, "같은 마을 하루엔 한 줄");
  assert.equal(pass("guestArrive", { n: 2 }, NEWS_DAY_SECS + 5), true, "다음 마을 하루");
  assert.equal(quietAlert("guestArrive", { n: 2, away: true }), true, "편지에 적은 배"); assert.equal(quietAlert("guestArrive", { n: 2 }), false);
  assert.equal(quietAlert("guestArrive", { n: 0 }), true);
  const take = makeBudget(); for (let i = 0; i < DAY_LINES - 2; i++) assert.ok(take("fish", 1)); assert.ok(take("guestArrive", 1), "자리를 남겨 둔 단계");
});

test("바람 ✓·반했어요·떠남은 알림 줄 없이(SILENT · 소식지엔 실림) · 숙박비는 소식 문장 없이 금고 칩", () => {
  for (const ev of ["guestWish", "guestDelight", "guestLeave"]) { assert.ok(SILENT.includes(ev), ev); assert.equal(ALERTS[ev], undefined, ev); assert.equal(makeGate()(ev, {}, 0), false, ev); }
  const w = fresh(), [g] = w.boatArrive("a", 1), x = g.wishes[0];
  assert.equal(newsFor("guestWish", { g, wish: x }, w).weight, 1, "소식지에 작게");
  assert.ok(newsFor("guestLeave", { g, rep: 2, item: null }, w).weight > 0);
  assert.ok(newsFor("guestDelight", { g }, w).weight > 0);
  assert.equal(newsFor("guestPay", { g, n: 4 }, w), null, "숙박비 한 번마다 소식 줄 없음");
  assert.doesNotMatch(MAIN, /world\.on\("guest(Wish|Delight|Leave|Arrive)"/, "main.js가 손님 소식을 줄로 직접 띄우지 않음(ALERTS·보상 길로만)");
});

test("보상 띠: ③ 꿈 ✨과 반했어요만 띠 · ①② ✓는 없음(머리 위 ✨) · 숙박비 small → 금고 · 두고 간 선물은 내 주머니 띠 · 다녀온 사이에 떠났으면 띠 없음", () => {
  const w = fresh(), [g] = w.boatArrive("a", 1);
  for (const ev of ["guestPay", "guestWish", "guestDelight", "guestLeave"]) assert.ok(REWARD_EVENTS.includes(ev), ev);
  assert.equal(rewardOf("guestWish", { g, wish: { id: "see", slot: 1 } }, w), null);
  assert.equal(rewardOf("guestWish", { g, wish: { id: "newDeco", slot: 2 } }, w), null);
  assert.equal(rewardOf("guestWish", { g, wish: { id: "night", slot: 3 } }, w).tier, "medium");
  assert.equal(rewardOf("guestDelight", { g }, w).tier, "medium");
  const pay = rewardOf("guestPay", { g, n: 4 }, w); assert.equal(pay.tier, "small"); assert.equal(pay.to, "vault"); assert.equal(pay.n, 4);
  const item = { id: "shell", name: "조개껍데기" };
  assert.equal(rewardOf("guestLeave", { g, item }, w).to, "bag"); assert.equal(rewardOf("guestLeave", { g, item, away: true }, w), null); assert.equal(rewardOf("guestLeave", { g, item: null }, w), null);
  for (const r of [rewardOf("guestDelight", { g }, w), rewardOf("guestLeave", { g, item }, w)]) { assert.doesNotMatch(`${r.title} ${r.line}`, /[()]/); assert.ok((`${r.title} ${r.line}`.match(/·/g) || []).length <= 2); }
});

test("실제 섬: 배 두 척(같은 마을 하루) → 도착 알림 한 줄 · 바람이 여럿 이뤄져도 알림 줄은 늘지 않음", () => {
  const w = fresh(), pass = makeGate(), lines = []; w.maxGuests = 4;
  for (const ev of Object.keys(ALERTS)) w.on(ev, a => { if (!quietAlert(ev, a) && pass(ev, a, w.time)) lines.push(ev); });
  let wishes = 0; w.on("guestWish", () => wishes++);
  w.boatClock = { key: "2026-11-29", hour: 8 }; w.update(0.1); w.boatClock = { key: "2026-11-29", hour: 10 }; for (let t = 0; t < 60; t += 0.1) w.update(0.1);
  w.boatArrive("extra", 1); for (let t = 0; t < 60; t += 0.1) w.update(0.1);
  assert.ok(wishes >= 2, `바람 ${wishes}개 ✓`); assert.equal(lines.filter(e => e === "guestArrive").length, 1, lines.join(","));
});

test("main.js 알림 표 고리도 quietAlert를 거침: 다녀온 사이 편지에 적은 배는 섬을 불러올 때(📂·☁️) 알림 줄에 다시 안 뜨고 하루 한 줄도 안 씀", () => {
  const loop = MAIN.match(/for \(const \[ev, a\] of Object\.entries\(ALERTS\)\) world\.on\(ev, arg => \{\n([^\n]*)\n/);
  assert.ok(loop, "알림 표 고리"); assert.match(loop[1], /quietAlert\(ev, arg\)[^\n]*gate\(ev, arg/, "quietAlert가 gate보다 먼저");
});

test("③ 꿈이 마지막 바람이면 꿈 띠 대신 반했어요 띠 하나(같은 손님 띠 두 장 겹침 막기) · 다른 바람이 남았으면 꿈 띠", () => {
  const w = fresh(), g = { gid: "gz", name: "몽돌", kind: "traveler", wishes: [{ id: "see", slot: 1, done: true }, { id: "newDeco", slot: 2, done: false }, { id: "night", slot: 3, done: true }] };
  assert.equal(rewardOf("guestWish", { g, wish: g.wishes[2] }, w).tier, "medium", "② 남음 → 꿈 띠");
  g.wishes[1].done = true; assert.equal(rewardOf("guestWish", { g, wish: g.wishes[2] }, w), null, "다 이룸 → 반했어요 띠가 맡음");
  assert.equal(rewardOf("guestDelight", { g }, w).tier, "medium");
});

test("배 도착 소리는 뱃고동 하나(알림 줄 종과 겹치지 않음) · 편지에 적은 배는 조용 · 바람 소식 글은 받침에 맞는 을/를", () => {
  assert.equal(ALERTS.guestArrive.snd, undefined, "알림 표엔 종 없음");
  assert.match(MAIN, /w\.on\("guestArrive", e => \{ if \(e\.n && !e\.away\) sfx\.chime/, "뱃고동: 편지에 적은 배만 빼고 늘(화질 낮음도)");
  const w = fresh(), g = { gid: "gq", name: "몽돌", kind: "traveler", wishes: [] };
  const a = newsFor("guestWish", { g, wish: { id: "newDeco", slot: 2 } }, w).text, b = newsFor("guestWish", { g, wish: { id: "cocoa", slot: 2 } }, w).text;
  assert.match(a, /「새 장식 구경」을 들어줬어요$/); assert.match(b, /「카페 코코아 마시기」를 들어줬어요$/);
});
