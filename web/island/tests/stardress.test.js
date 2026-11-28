// ⭐ 별이 오르면 세상이 바뀜(fame.js starDress · guests.js pierShape · fame.js fireworksOn · render/pierDress.js · render/fireworks.js):
// 매인 배 단계(쪽배 → 돛단배 → 여객선) · ★1 섬 이름 간판 · ★2 등불 줄 · ★3 밤 불빛 · ★4 아치 · ★5 동상과 그날 밤 불꽃 · 큰 순간(main.js) · 글 규칙
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as FA from "../src/world/fame.js";
import * as GU from "../src/world/guests.js";
import { NEWS_DAY_SECS } from "../src/world/news.js";
import { STAR_CHANGES, STAR_MOMENT } from "../src/data/guests.js";
import { starNextHtml, starHeadHtml } from "../src/ui/starView.js";
import { pierCardOf } from "../src/ui/guestView.js";

const MAIN = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const DRESS = readFileSync(new URL("../src/render/pierDress.js", import.meta.url), "utf8");
const BOATS = readFileSync(new URL("../src/render/boats.js", import.meta.url), "utf8");

test("별마다 부두 꾸밈: 배 단계 0·2·3 · ★1 간판 · ★2 등불 줄 · ★3 밤 불빛 · ★4 아치 · ★5 동상", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(n => FA.starDress(n).boat), [0, 0, 2, 2 + 1, 3, 3]);
  const keys = ["sign", "lanterns", "glow", "arch", "statue"];
  for (let n = 0; n <= 5; n++) assert.deepEqual(keys.filter(k => FA.starDress(n)[k]), keys.slice(0, n), `★${n}`);
  for (const k of ["signModel", "bollardModel", "lanternModel", "archModel", "statueModel", "class PierDress"]) assert.match(DRESS, new RegExp(k), k);
  assert.match(DRESS, /starDress\(/, "그림은 starDress 표를 따름"); assert.doesNotMatch(DRESS, /world\.(rnd|wrnd|hrnd)\(/, "월드 난수를 안 씀");
  assert.match(BOATS, /부두에 매인 배/, "들어온 배는 되돌아가지 않고 매인 배가 됨");
  assert.match(BOATS, /export const berthOff = /, "뱃머리 길이만큼 바다 쪽으로 물려 댐"); assert.match(DRESS, /berthOff\(b\)/, "매인 배도 같은 거리"); assert.match(BOATS, /inc\.off/, "들어오는 배도 끝에서 같은 자리로");
  assert.match(BOATS, /userData\.front = new THREE\.Box3\(\)\.setFromObject\(g\)\.max\.z/); assert.match(BOATS, /굴뚝/, "★3 여객선은 굴뚝 달린 배(돛 없음)");
  assert.match(DRESS, /this\.pool\?\.get\?\.\(f\.statue\.form\) \? 1 : 0/, "동상 모습 모델이 늦게 오면(불러온 섬 첫 프레임) 받은 뒤 다시 놓음 → 둥근 돌 대신 갈매미 동상");
  assert.match(DRESS, /grow\(n\) \{ \(this\.pendingGrow \|\|= new Set\(\)\)\.add\(n\)/, "한 번에 별 둘이 오르면 둘 다 솟아남");
});

test("부두 모양: 부두 지형지물이면 들머리는 마을 쪽 첫 판자 한 칸 뒤 땅 · 판자는 마을 쪽부터 · 넓은 섬 바닷가면 손님이 서는 칸 · 부두가 없으면 null", () => {
  const w = World.create(7, seededRandom(2));                                   // 예전 섬: 광장 남쪽 나무 부두
  const pier = w.landmark("pier"); assert.ok(pier?.cells?.length >= 2);
  const sh = GU.pierShape(w); assert.ok(sh); const h = w.harbor();
  assert.deepEqual(sh.cells.at(-1), [h.x, h.z], "바다 쪽 끝 = 손님이 서는 칸"); assert.deepEqual(sh.berth, [h.bx, h.bz]);
  assert.ok(!w.grid.isWater(sh.gate[0], sh.gate[1]), "들머리는 땅"); assert.deepEqual(sh.dir, [h.dx, h.dz]); assert.equal(sh.perp[0] * sh.dir[0] + sh.perp[1] * sh.dir[1], 0, "옆 방향은 직각");
  const c = w.center; assert.ok(Math.hypot(sh.cells[0][0] - c.x, sh.cells[0][1] - c.z) <= Math.hypot(sh.cells.at(-1)[0] - c.x, sh.cells.at(-1)[1] - c.z));
  const ww = World.create(7, seededRandom(2), { wild: true }), s2 = GU.pierShape(ww), h2 = ww.harbor();
  if (h2) { assert.equal(s2.cells.length, ww.landmark("pier") ? s2.cells.length : 1); assert.deepEqual(s2.gate, s2.cells[0]); }
  assert.equal(GU.pierShape({ harbor: () => null }), null);
});

test("🎆 불꽃: ★5이고 밤이고 ★5가 된 마을 날이나 그다음 날만", () => {
  const w = { fame: { stars: 5, starDay: [null, 1, 2, 3, 4, 6] }, isNight: true, time: 5 * NEWS_DAY_SECS + 10 };
  assert.equal(FA.fireworksOn(w), true, "그날 밤");
  assert.equal(FA.fireworksOn({ ...w, time: 6 * NEWS_DAY_SECS + 10 }), true, "다음 날 밤까지");
  assert.equal(FA.fireworksOn({ ...w, time: 7 * NEWS_DAY_SECS + 10 }), false, "그 뒤로는 끝");
  assert.equal(FA.fireworksOn({ ...w, isNight: false }), false, "낮엔 안 함");
  assert.equal(FA.fireworksOn({ ...w, fame: { stars: 4, starDay: [] } }), false);
  assert.equal(FA.fireworksOn(null), false);
});

test("큰 순간(main.js): 그 별의 것이 솟아남 · 뱃고동 · 상태 줄 [보러 가기]는 부두로 · ★1은 섬 이름 바꾸는 법 · 카메라를 억지로 끌지 않음", () => {
  assert.match(MAIN, /pierDress\?\.grow\(e\.stars\)/); assert.match(MAIN, /STAR_MOMENT\.line, \{ kind: "good", at: h \?/); assert.match(MAIN, /e\.stars === 1\) hud\?\.status\(STAR_MOMENT\.name/);
  assert.match(MAIN, /fireworks\.update\(dt, world/); assert.match(STAR_MOMENT.line, /\[보러 가기\]$/);
  assert.doesNotMatch(MAIN.slice(MAIN.indexOf('world.on("starUp"'), MAIN.indexOf('world.on("starUp"') + 600), /onGotoXZ/, "카메라는 [보러 가기]를 눌러야 감");
});

test("글: 별마다 세상 변화 한 줄(괄호 없음, 가운뎃점 없음) · 별 화면 「다음 별이 되면」에 보임 · 섬 이름은 별 화면 머리와 부두 카드 제목", () => {
  assert.equal(STAR_CHANGES.length, 6);
  for (const t of [...STAR_CHANGES.slice(1), ...Object.values(STAR_MOMENT)]) { assert.ok(t.length > 0 && t.length <= 40, t); assert.doesNotMatch(t, /[()·]/, t); }
  const w = World.create(7, seededRandom(3), { wild: true, firstGull: true });
  assert.match(starNextHtml(w), new RegExp(STAR_CHANGES[1].slice(3, 12)), "★1이 되면: 간판");
  w.fame.stars = 4; assert.match(starNextHtml(w), new RegExp(`첫 갈매미 ${w.units[0].name} 동상`), "★5 미리 보기에 첫 갈매미 이름");
  w.fame.stars = 1; w.fame.islandName = "솔섬"; assert.match(starHeadHtml(w), /솔섬, 소문이 나기 시작한 마을/);
  assert.equal(pierCardOf(w).title, "⛵ 솔섬"); assert.match(pierCardOf(w).parts.join(""), /data-act="ren"/, "★1부터 이름 바꾸기 단추");
  assert.match(pierCardOf(w, { ren: true }).parts.join(""), /<form class="bc-ren" data-form="island"><input name="island" maxlength="8"/);
  w.fame.stars = 0; assert.doesNotMatch(pierCardOf(w).parts.join(""), /data-act="ren"/);
});
