// 효과 세기 설정(「효과: 끄기 / 보통 / 강하게」): 저장값 없음·모르는 값은 보통, 움직임 줄이기와 합치기, 설정 화면·다른 설정과 같이 저장. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { juLevelOf, JU_LEVEL } from "../src/ui/juiceRules.js";

const src = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("juLevelOf: 저장값 없음·모르는 값 → 보통, 끄기 0 · 보통 1 · 강하게 1.5", () => {
  for (const p of [undefined, null, {}, { juice: "" }, { juice: "loud" }, { juice: 3 }, { juice: "toString" }]) assert.deepEqual(juLevelOf(p), { name: "normal", level: 1, calm: false }, JSON.stringify(p));
  assert.equal(juLevelOf({ juice: "off" }).level, 0); assert.equal(juLevelOf({ juice: "normal" }).level, 1); assert.equal(juLevelOf({ juice: "strong" }).level, 1.5);
  assert.deepEqual(Object.keys(JU_LEVEL), ["off", "normal", "strong"]);
});

test("움직임 줄이기: 설정 reduce 또는 기기 설정이면 늘 calm(설정 full이어도 기기 설정을 따름), 세기는 그대로", () => {
  assert.equal(juLevelOf({ juice: "strong", motion: "reduce" }).calm, true);
  assert.equal(juLevelOf({ juice: "normal", motion: "auto" }, true).calm, true);
  assert.equal(juLevelOf({ juice: "normal", motion: "full" }, true).calm, true, "기기 움직임 줄이기는 늘 따름");
  assert.equal(juLevelOf({ juice: "normal", motion: "full" }, false).calm, false);
  assert.equal(juLevelOf({ juice: "strong", motion: "reduce" }).level, 1.5);
});

test("설정 화면: 효과 세 칸이 있고 hud가 다른 설정과 같이 저장·html[data-juice]에 적음(기본 보통)", () => {
  const html = src("index.html"), hud = src("src/ui/hud.js");
  const seg = html.match(/<div class="seg" id="segJuice"[^>]*>(.*?)<\/div>/); assert.ok(seg, "segJuice");
  assert.deepEqual([...seg[1].matchAll(/data-v="(\w+)">([^<]+)</g)].map(m => [m[1], m[2]]), [["off", "끄기"], ["normal", "보통"], ["strong", "강하게"]]);
  assert.match(hud, /UI_PREFS_DEFAULT = \{[^}]*juice: "normal"/, "기본 보통 · 다른 설정과 같은 저장(UI_PREFS_KEY)");
  assert.match(hud, /set\("juice"/); assert.match(hud, /segJuice/);
  assert.ok(!/<button id="vibeBtn"[^>]*>칠할 때/.test(html), "진동 칸 이름을 넓힘");
  const p = html.slice(html.indexOf('id="segJuice"'), html.indexOf('id="motionBtn"'));
  assert.ok(!/[()]/.test(p.replace(/<[^>]+>/g, "")), "설정 글에 괄호 없음");
});
