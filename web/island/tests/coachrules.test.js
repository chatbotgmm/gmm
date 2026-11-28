// 「처음이에요」 말풍선 규칙(편의성 점검 13번): 몇 초 뒤 접힘 · 건설 모드·방 안에서는 숨김. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { COACH_FOLD_MS, momentShowable, pickMoment, momentFolded, coachTopic, coachDodge } from "../src/ui/coachRules.js";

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

test("접힌 알약은 주제로(가독성 개편 #31): 선물·입질·방·처음 안내 끝 · 모르는 안내는 글 맨 앞 그림 + 「안내」", () => {
  assert.equal(coachTopic("gift"), "🎁 선물 안내"); assert.equal(coachTopic("tug"), "🎣 낚시 안내"); assert.equal(coachTopic("room"), "🛋 방 꾸미기 안내"); assert.equal(coachTopic("done"), "🔨 첫 공사 안내");
  assert.equal(coachTopic("night", "🌙 밤에는 가로등 밑으로 다녀요."), "🌙 안내", "새 안내가 생겨도 「처음이에요」 대신 그림으로");
  assert.equal(coachTopic("x", "글만 있는 안내"), "처음이에요"); assert.equal(coachTopic(null), "처음이에요");
});

test("카드·선물 판을 가리면: 펼친 안내는 그 위로 올리고, 자리가 없거나 접힌 알약이면 숨김", () => {
  const card = { left: 12, right: 512, top: 117, bottom: 316 }, gift = { left: 520, right: 850, top: 188, bottom: 316 };
  assert.deepEqual(coachDodge({ left: 600, right: 800, top: 96, bottom: 150 }, [card, null]), { top: 96, hide: false }, "안 겹치면 그대로");
  assert.deepEqual(coachDodge({ left: 202, right: 642, top: 96, bottom: 178 }, [card, gift], false), { top: 117 - 82 - 8, hide: false }, "가로 폰 펼친 안내: 카드 위로");
  assert.deepEqual(coachDodge({ left: 202, right: 642, top: 96, bottom: 178 }, [{ ...card, top: 60 }], false), { top: 96, hide: true }, "올릴 자리가 없으면 숨김");
  assert.deepEqual(coachDodge({ left: 300, right: 520, top: 96, bottom: 148 }, [card], true), { top: 96, hide: true }, "접힌 알약은 올리지 않고 숨김(위쪽 칩을 덮지 않게)");
  const low = { left: 12, right: 348, top: 300, bottom: 560 }, high = { left: 12, right: 348, top: 180, bottom: 290 };
  assert.equal(coachDodge({ left: 40, right: 320, top: 150, bottom: 250 }, [low, high], false).top, 180 - 100 - 8, "쌓인 둘(선물 판 위·카드 아래) 중 위의 것 위로");
});
