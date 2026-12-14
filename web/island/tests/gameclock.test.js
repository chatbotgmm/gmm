// 🕰️ 게임 시계: 하루 10분(마을 하루 600초) · 1일은 아침 6시에 시작 · 날짜는 하룻밤마다 넘어감 · 꺼 둔 동안은 마을 시간이 안 흐르므로 같이 멈춤
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as GC from "../src/world/gameClock.js";
import { newsDay, NEWS_DAY_SECS } from "../src/world/news.js";

test("하루 = 마을 하루 600초 · 1일 0초 = 아침 8시 · 100초 = 정오 · 400초 = 자정", () => {
  assert.equal(GC.GAME_DAY_SECS, NEWS_DAY_SECS); assert.equal(GC.GAME_DAY_SECS, 600);
  assert.equal(GC.gameHour(0), 8); assert.equal(GC.gameHour(100), 12); assert.equal(GC.gameHour(400), 0); assert.equal(GC.gameHour(600), 8);
  assert.equal(GC.gameHour(null), 8); assert.equal(GC.gameClockText(325), "21:00");
});

test("「n일」이 바뀌는 때 = 게임 아침 8시", () => {
  assert.equal(newsDay(599.9), 1); assert.equal(newsDay(600), 2); assert.equal(GC.gameHour(600), 8);
});

test("게임 날짜: 자정을 넘으면 하루가 넘어감(숙박 키) · 시각은 게임 시각과 같음", () => {
  const a = GC.gameDate(399), b = GC.gameDate(401);
  assert.equal(a.getDate(), 1); assert.equal(b.getDate(), 2); assert.equal(b.getHours(), 0);
  const d = GC.gameDate(850); assert.equal(d.getDate(), 2); assert.equal(d.getHours(), 18); assert.equal(d.getHours() + d.getMinutes() / 60, GC.gameHour(850));   // 850초 = 8시 + 34시간 = 둘째 날 18시
});

test("하늘용 날짜: 진짜 날짜(계절)는 그대로, 시각만 게임 시각", () => {
  const base = new Date(2026, 11, 14, 3, 7), d = GC.onDate(base, 325);
  assert.equal(d.getFullYear(), 2026); assert.equal(d.getMonth(), 11); assert.equal(d.getDate(), 14); assert.equal(d.getHours(), 21); assert.equal(d.getMinutes(), 0);
});

test("기기 시계를 더는 시각으로 쓰지 않음: daylight 기본 mode가 game, main.js가 world.clock에 gameDate를 씀", () => {
  const dl = readFileSync(new URL("../src/render/daylight.js", import.meta.url), "utf8"), mn = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(dl, /this\.mode = "game";/); assert.match(dl, /return this\.world \? onDate\(base, this\.world\.time\) : base;/);
  assert.doesNotMatch(dl, /mode === "fast"/);
  assert.match(mn, /world\.clock = daylight\.mode === "game" \? gameDate\(world\.time\) : t;/);
  assert.match(mn, /daylight\.world = world;/);
});
