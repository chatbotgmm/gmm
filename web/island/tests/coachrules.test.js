// 「처음이에요」 말풍선 규칙(편의성 점검 13번): 몇 초 뒤 접힘 · 건설 모드·방 안에서는 숨김. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { COACH_FOLD_MS, momentShowable, pickMoment, momentFolded, nightTipFits, coachTopic, coachDodge, builderFirst } from "../src/ui/coachRules.js";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { checkPlacement } from "../src/world/placement.js";

test("보일 곳: 선물·입질 안내는 둘러보기에서만, 방 안내는 방 안에서만", () => {
  assert.equal(momentShowable("gift", {}), true);
  assert.equal(momentShowable("gift", { editMode: true }), false);
  assert.equal(momentShowable("tug", { inRoom: true }), false);
  assert.equal(momentShowable("room", { inRoom: true }), true);
  assert.equal(momentShowable("room", {}), false);
});

test("대기열: 보일 수 없는 안내는 건너뛰고 다음 것을(방 안에서 선물 안내가 방 안내를 막지 않음)", () => {
  assert.equal(pickMoment(["gift", "room"], { inRoom: true }), "room");
  assert.equal(pickMoment(["gift", "tug"], { editMode: true }), null);
  assert.equal(pickMoment(["tug", "gift"], {}), "tug");
});

test("접힘: 처음 보인 뒤 몇 초(2~10초) 지나면 · 펼쳐 두기를 누른 안내는 안 접음", () => {
  assert.ok(COACH_FOLD_MS >= 2000 && COACH_FOLD_MS <= 10000);
  assert.equal(momentFolded(1000, 1000 + COACH_FOLD_MS - 1), false);
  assert.equal(momentFolded(1000, 1000 + COACH_FOLD_MS), true);
  assert.equal(momentFolded(1000, 1000 + COACH_FOLD_MS * 3, true), false);
  assert.equal(momentFolded(null, 99999), false);
});

test("첫 밤 안내: 목수가 있고 풍차가 하나도 없을 때만(짓는 중이면 안 띄움) · 둘러보기에서, 처음 안내 3단계가 끝난 뒤", () => {
  const isPower = id => !!BUILDINGS[id]?.power, w = World.create(7, seededRandom(3), { wild: true });
  const near = (defId, hits) => { const c = w.center; for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, q = w.placeBuilding(defId, Math.floor(c.x + Math.cos(a) * r), Math.floor(c.z + Math.sin(a) * r), 0, null, hits); if (q.ok) return q.building; } return null; };
  assert.equal(nightTipFits(w, isPower), false, "갈매미 없음");
  const b = World.create(7, seededRandom(3), { wild: true, firstGull: true }); assert.equal(b.units[0].job, "builder");   // 시험 받침 firstGull = 건축가 한 마리
  assert.equal(nightTipFits(b, isPower), false, "건축가뿐: 풍차를 지을 목수가 없어 고칠 길이 없음");
  w.summon(); assert.equal(w.units[0].job, "carpenter"); assert.equal(nightTipFits(w, isPower), true, "첫 갈매미가 목수: 첫 밤부터 풍차 안내");
  const mill = near("windmill", 0); assert.equal(w.isDone(mill), false); assert.equal(nightTipFits(w, isPower), false, "짓는 중인 풍차가 있으면 안 띄움(곧 켜짐)");
  w.removeBuilding(mill.id); assert.equal(nightTipFits(w, isPower), true);
  assert.equal(momentShowable("night", {}), true);
  assert.equal(momentShowable("night", { editMode: true }), false, "건설 모드에선 기다림");
  assert.equal(momentShowable("night", { stepping: true }), false, "처음 안내 3단계 중엔 기다림");
  assert.equal(momentShowable("gift", { stepping: true }), true, "다른 안내는 그대로");
  assert.equal(pickMoment(["night", "tug"], { stepping: true }), "tug");
});

test("처음 안내 3단계: 첫 갈매미가 목수라 건축가가 없으면 「짓기」 대신 소환부터(구제 규칙으로 집이 없어도 옴) · 건축가가 오면 짓기 안내", () => {
  const w = World.create(7, seededRandom(3), { wild: true });
  assert.equal(builderFirst(w), false, "갈매미 없음: 2단계가 소환을 안내함");
  w.summon(); assert.deepEqual(w.units.map(u => u.job), ["carpenter"]);
  const spot = (() => { const c = w.center; for (let r = 4; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(c.x + Math.cos(a) * r), z = Math.floor(c.z + Math.sin(a) * r); if (checkPlacement(w.grid, BUILDINGS.house, x, z, 0, w.units).ok) return [x, z]; } return null; })();
  assert.match(w.placeBuilding("house", spot[0], spot[1], 0).reason, /건축 갈매미가 있어야/, "목수뿐이면 놓을 자리가 있어도 집을 못 놓음");
  assert.equal(builderFirst(w), true, "목수뿐: 집을 지을 건축가부터");
  w.summon(); assert.deepEqual(w.units.map(u => u.job), ["carpenter", "builder"], "구제 규칙으로 건축가");
  assert.equal(builderFirst(w), false, "건축가가 왔으면 짓기 안내");
  const b = World.create(7, seededRandom(3), { wild: true, firstGull: true }); assert.equal(builderFirst(b), false, "시험 받침 건축가 한 마리");
  const full = World.create(7, seededRandom(3), { wild: true }); full.summon(); full.maxGulls = 1;
  assert.equal(full.summonInfo().can, false); assert.equal(builderFirst(full), false, "부를 수 없으면 예전처럼 짓기 안내");
  const src = readFileSync(new URL("../src/ui/coach.js", import.meta.url), "utf8"), i = src.indexOf("builderFirst(h.world)"), j = src.indexOf("이제 집을 한 채 지어 봐요");
  assert.ok(i > 0 && i < j, "짓기 안내보다 먼저 봄");
  const line = src.split("\n").find(l => l.includes("builderFirst(h.world)")), text = line.match(/text: "([^"]*)"/)[1];
  assert.ok(!/[()（）·]/.test(text), "한 줄 UI 글엔 괄호·가운뎃점 없음"); assert.match(text, /건축가/); assert.match(text, /📞 전화 → 🥚 새 갈매미/, "개편 R1: 소환은 전화의 연락처에서");
});

test("첫 밤 안내 글: 주어진 한 줄 그대로 · 괄호 없음 · 🔨 풍차 놓기 지름길이 풍차를 고른 채 건설 모드로 · 밤에만 살핌", () => {
  const src = readFileSync(new URL("../src/ui/coach.js", import.meta.url), "utf8"), main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const line = src.split("\n").find(l => /^\s*night: \{/.test(l)); assert.ok(line, "night 안내");
  assert.ok(line.includes('"🌙 밤이 깜깜하죠? 풍차를 지으면 창과 가로등이 켜져요"')); assert.ok(line.includes('label: "🔨 풍차 놓기", build: "windmill"'));
  assert.ok(!/[()（）]/.test(line.match(/"🌙[^"]*"/)[0]), "한 줄 UI 글엔 괄호 없음");
  assert.ok(/tools\?\.setMode\("build", go\.build\)/.test(src), "지름길 → 건설 모드");
  assert.ok(/if \(world\.isNight && ready\) hud\?\.coach\?\.night\(world\);/.test(main), "밤에만, 불러오기가 끝난 뒤");
});

test("접힌 알약은 주제로(가독성 개편 #31): 선물·입질·방·처음 안내 끝 · 모르는 안내는 글 맨 앞 그림 + 「안내」", () => {
  assert.equal(coachTopic("gift"), "🎁 선물 안내"); assert.equal(coachTopic("tug"), "🎣 낚시 안내"); assert.equal(coachTopic("room"), "🛋️ 방 꾸미기 안내"); assert.equal(coachTopic("done"), "🔨 첫 공사 안내");
  assert.equal(coachTopic("night", "🌙 밤이 깜깜하죠?"), "🌙 첫 밤 안내", "첫 밤 풍차 안내(quickfix)도 주제로");
  assert.equal(coachTopic("새안내", "🌙 밤에는 가로등 밑으로 다녀요."), "🌙 안내", "새 안내가 생겨도 「처음이에요」 대신 그림으로");
  assert.equal(coachTopic("x", "글만 있는 안내"), "처음이에요"); assert.equal(coachTopic(null), "처음이에요");
});

test("카드·선물 판을 가리면: 펼친 안내는 그 위로 올리고(자리가 없으면 제자리), 접힌 알약은 숨김", () => {
  const card = { left: 12, right: 512, top: 117, bottom: 316 }, gift = { left: 520, right: 850, top: 188, bottom: 316 };
  assert.deepEqual(coachDodge({ left: 600, right: 800, top: 96, bottom: 150 }, [card, null]), { top: 96, hide: false }, "안 겹치면 그대로");
  assert.deepEqual(coachDodge({ left: 202, right: 642, top: 96, bottom: 178 }, [card, gift], false), { top: 117 - 82 - 8, hide: false }, "가로 폰 펼친 안내: 카드 위로");
  assert.deepEqual(coachDodge({ left: 202, right: 642, top: 96, bottom: 178 }, [{ ...card, top: 60 }], false), { top: 96, hide: false }, "올릴 자리가 없으면 제자리(펼친 안내는 숨기지 않음 — 「펼치기」를 눌렀는데 사라지면 안 되고, 처음 안내 단계는 꼭 보여야 함)");
  assert.deepEqual(coachDodge({ left: 300, right: 520, top: 96, bottom: 148 }, [card], true), { top: 96, hide: true }, "접힌 알약은 올리지 않고 숨김(위쪽 칩을 덮지 않게)");
  const low = { left: 12, right: 348, top: 300, bottom: 560 }, high = { left: 12, right: 348, top: 180, bottom: 290 };
  assert.equal(coachDodge({ left: 40, right: 320, top: 150, bottom: 250 }, [low, high], false).top, 180 - 100 - 8, "쌓인 둘(선물 판 위·카드 아래) 중 위의 것 위로");
  const chips = { left: 440, right: 736, top: 18, bottom: 50 }, tip = { left: 202, right: 642, top: 108, bottom: 200 };
  assert.deepEqual(coachDodge(tip, [card, gift], false, 8, [chips]), { top: 108, hide: false }, "가로 폰: 올린 자리가 위쪽 칩(금고·시간)을 덮으면 올리지 않고 제자리");
  assert.deepEqual(coachDodge({ ...tip, bottom: 164 }, [card, gift], true, 8, [chips]), { top: 108, hide: true }, "접힌 알약은 숨김");
  assert.deepEqual(coachDodge({ left: 202, right: 642, top: 96, bottom: 178 }, [card, gift], false, 8, [null, { left: 734, right: 832, top: 108, bottom: 152 }]), { top: 117 - 82 - 8, hide: false }, "옆에 있는 단추는 상관없음");
  class Rect { constructor(l, t, r, b) { this.l = l; this.t = t; this.r = r; this.b = b; } get left() { return this.l; } get top() { return this.t; } get right() { return this.r; } get bottom() { return this.b; } }
  assert.deepEqual(coachDodge(new Rect(202, 108, 642, 200), [new Rect(12, 118, 512, 316)], false, 8, [new Rect(440, 18, 736, 50)]), { top: 108, hide: false }, "DOMRect처럼 값이 게터여도(getBoundingClientRect) 올린 자리가 칩과 겹치는지 셈");
});
