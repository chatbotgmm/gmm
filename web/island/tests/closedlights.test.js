// 🕘 문 닫은 공공건물은 밤에 불(건물 등불·벽 등불)을 끔: world/hours.js lightsOpen → render/daylight.js hasPower · render/wallLanterns.js powered
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lightsOpen, openAt } from "../src/world/hours.js";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";

test("lightsOpen: world.isOpen을 따름 · isOpen이 없으면(예전 저장·시험) 켬", () => {
  assert.equal(lightsOpen({ isOpen: () => false }, {}), false);
  assert.equal(lightsOpen({ isOpen: () => true }, {}), true);
  assert.equal(lightsOpen({}, {}), true);
  assert.equal(lightsOpen(null, {}), true);
});

test("진짜 World: 도서관은 23:30에 불 끔, 12시엔 켬 · 시각을 모르면(시험·시뮬) 켬", () => {
  const w = World.create(7, seededRandom(1), { wild: true, firstGull: true }); const b = { defId: "library" };
  w.hour = 23.5; assert.equal(lightsOpen(w, b), false);
  w.hour = 12; assert.equal(lightsOpen(w, b), true);
  w.hour = null; assert.equal(lightsOpen(w, b), true);
  assert.equal(openAt("library", 23.5), false);
});

test("daylight.js·wallLanterns.js가 전기와 함께 lightsOpen을 실제 코드로 봄(주석에 묻히지 않음)", () => {
  for (const [f, re] of [["daylight.js", /return u\.powerOn && lightsOpen\(w, w\.buildings\.get\(u\.buildingId\)\);/], ["wallLanterns.js", /return it\.pw && lightsOpen\(w, b\);/]]) {
    const src = readFileSync(new URL(`../src/render/${f}`, import.meta.url), "utf8");
    const line = src.split("\n").find(l => re.test(l)); assert.ok(line, f); assert.ok(line.indexOf("lightsOpen") < (line.indexOf("//") < 0 ? Infinity : line.indexOf("//")), f);
    assert.match(src, /import \{ lightsOpen \} from "\.\.\/world\/hours\.js";/);
  }
});
