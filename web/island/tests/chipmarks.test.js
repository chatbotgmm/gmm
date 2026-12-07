// 🧭 정신없음 정리: 위 네비 칸의 낱말 대신 그림·모양·색(ui/chipMarks.js) · 섬 위 덧칠 줄이기(이름표·건물 표시·알림 줄) · 개발용 알림은 콘솔로
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { splitBig, vaultMark, priceMark, moodMark, VAULT_LV, PRICE_ARROW } from "../src/ui/chipMarks.js";
import { vaultCellOf, priceCellOf, popCellOf } from "../src/ui/topNav.js";
import { toastParts } from "../src/ui/appViews.js";
import { tagAlpha } from "../src/ui/nameTagRules.js";
import { NEAR_VIEW } from "../src/systems/viewCam.js";

const src = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("큰 값은 아이콘과 숫자 두 조각(세로 폰은 시각·물가 숫자를 접음)", () => {
  assert.deepEqual(splitBig("🏦 1,240"), ["🏦", "1,240"]); assert.deepEqual(splitBig("🌙 06:29"), ["🌙", "06:29"]); assert.deepEqual(splitBig("☀️ 12:30"), ["☀️", "12:30"]);
  assert.deepEqual(splitBig(priceCellOf({ index: 104, pi: 0.02 }).big), ["📈", "104"]); assert.deepEqual(splitBig("글만"), ["", "글만"]); assert.deepEqual(splitBig(undefined), ["", ""]);
});

test("금고: 막대 칸 수(바닥 0 · 모자람 1 · 알맞음 2 · 남아돎 3) + 바닥·모자람엔 「!」 — 색이 안 보여도 칸 수와 모양으로", () => {
  assert.deepEqual(VAULT_LV, { empty: 0, low: 1, ok: 2, plenty: 3 });
  assert.deepEqual(vaultMark(vaultCellOf({ vault: 1240 }).tone), { lv: 3, alert: "" });
  assert.deepEqual(vaultMark(vaultCellOf({ vault: 261 }).tone), { lv: 2, alert: "" });
  assert.deepEqual(vaultMark(vaultCellOf({ vault: 30, state: "low" }).tone), { lv: 1, alert: "!" });
  assert.deepEqual(vaultMark(vaultCellOf({ vault: 0, state: "empty" }).tone), { lv: 0, alert: "!!" });
  assert.deepEqual(vaultMark(vaultCellOf({ economy: false, coins: 4 }).tone), { lv: null, alert: "" }, "은행 없는 옛 섬은 막대 없음");
});

test("물가는 화살표 방향, 기분은 얼굴 표정(모양이 서로 다름)", () => {
  assert.equal(priceMark("up"), "↑"); assert.equal(priceMark("down"), "↓"); assert.equal(priceMark("flat"), "→"); assert.equal(priceMark(undefined), "");
  assert.equal(new Set(Object.values(PRICE_ARROW)).size, 3);
  const faces = [80, 60, 40, 20].map(s => moodMark(popCellOf(9, s).word));
  assert.deepEqual(faces, ["😄", "🙂", "😐", "😣"]); assert.equal(moodMark(popCellOf(0).word), "", "갈매미가 없으면 얼굴 없음");
  assert.match(src("src/ui/hud.js"), /markPut\(this\.chipPop, hungry \? "🍗" : moodMark\(c\.word\)\)/, "배고픔은 속상함(😣)과 다른 그림");
});

test("칸 낱말은 화면에서 접고 읽어 주는 글(aria-label)에는 남김", () => {
  const html = src("index.html"), hud = src("src/ui/hud.js");
  assert.match(html, /#stat \.tn-s, #stat \.tn-s:not\(:empty\) \{ display: none; \}/);
  for (const k of ["this.chipPop, `주민", "this.chipTime, `", "this.chipPrice, `물가", "labelPut(c, `"]) assert.ok(hud.includes(`labelPut(${k}`) || hud.includes(k), k);
  assert.match(html, /#topNav \.tn-r1 > button \{ min-height: max\(44px, var\(--hit-sm\)\); min-width: max\(44px, var\(--hit-sm\)\);/, "누르는 칸 44px 이상");
});

test("섬 위 덧칠: 갈매미 이름표는 기본 시점에선 숨김(고른 갈매미·확대만) · 건물 이름표·안의 수는 가까이만", async () => {
  assert.equal(tagAlpha(NEAR_VIEW.dist.portrait, "near"), 0); assert.equal(tagAlpha(NEAR_VIEW.dist.portrait, "near", true), 1, "고른 갈매미는 보임");
  const life = src("src/render/life.js"), views = src("src/render/views.js");
  assert.match(life, /export const ZONE_NEAR = 20;/); assert.match(life, /const close = edit \|\| camera\.position\.distanceTo/, "건물 이름표는 건설 중이나 가까이 확대했을 때만");
  assert.match(views, /export const OCC_NEAR = 20;/);
  const occDots = n => "●".repeat(Math.min(3, Math.max(0, n | 0))) + (n > 3 ? "+" : "");
  assert.match(views, /export const occDots = n => "●"\.repeat\(Math\.min\(3, Math\.max\(0, n \| 0\)\)\) \+ \(n > 3 \? "\+" : ""\);/);
  assert.equal(occDots(1), "●"); assert.equal(occDots(3), "●●●"); assert.equal(occDots(7), "●●●+");
});

test("알림 줄: 마을 소식은 아이콘 + 머리 낱말만 짧게(3~3.8초), 개발용 오류 글은 콘솔에만", () => {
  const hud = src("src/ui/hud.js"), main = src("src/main.js");
  assert.match(hud, /export const TOAST_NEWS_MS = \[3000, 3800\];/);
  const p = toastParts("🌧️ 비가 와요 · 갈매미들이 처마 밑으로 들어가요", { keepTail: false }); assert.equal(`${p.icon} ${p.head}`, "🌧️ 비가 와요");
  assert.ok(!/hud\.status\(`모델 \$\{loadProgress\.failed\}/.test(main), "모델 못 불러옴은 알림 줄에 안 띄움");
  assert.match(main, /console\.warn\(`모델 \$\{loadProgress\.failed\}개를 못 불러와 임시 모양으로 보여요`\)/);
  assert.ok(!/잠깐 문제가 있었지만 계속할게요/.test(main), "프레임 오류는 콘솔에만");
  assert.ok(!/status\([^)]*e\.message/.test(main), "오류 글(e.message)을 알림에 넣지 않음");
});
