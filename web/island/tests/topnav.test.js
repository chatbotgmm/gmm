// 🧭 위 네비 카드와 「지금 할 일 하나」(개편 R3, ui/topNav.js): 네 칸 값과 낱말 · 할 일 말투(소원 띠 없앰) · 실제 월드 상태에서 고름 · 할 일 앱 카드 · 글 규칙
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { pickGoal } from "../src/ui/goalLine.js";
import { atKey } from "../src/ui/qolViews.js";
import * as T from "../src/ui/topNav.js";

const fresh = () => { const w = World.create(7, seededRandom(3), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const wishOf = (w, u, id = "market") => { const x = { id, unitId: u.unitId, base: 0, age: 0 }; w.wishes.push(x); return x; };
/** 플레이어 글 규칙: 괄호와 가운뎃점 없음 */
const tidy = t => { assert.doesNotMatch(t, /[()·]/, t); };
const src = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("🏦 칸: 금고 값 + 빠듯함·알맞음·남아돎 낱말(색만으로 알리지 않게 바닥·빠듯함엔 그림 글자) · 띠 모자람은 경고 아님 · 은행 없는 옛 섬은 동전", () => {
  assert.deepEqual(T.vaultCellOf({ vault: 1240, look: { key: "idle" } }), { big: "🏦 1,240", word: "남아돎", tone: "plenty" });
  assert.deepEqual(T.vaultCellOf({ vault: 1240 }), { big: "🏦 1,240", word: "알맞음", tone: "ok" }, "큰 금고라도 띠가 남아돎이라고 해야 남아돎(예전 1,000 문턱 없앰)");
  assert.deepEqual(T.vaultCellOf({ vault: 261, look: { key: "ok" } }), { big: "🏦 261", word: "알맞음", tone: "ok" });
  assert.deepEqual(T.vaultCellOf({ vault: 29, state: "low" }), { big: "🏦 29", word: "⚠️ 빠듯함", tone: "low" }, "금고 30 미만(main 기준)");
  assert.deepEqual(T.vaultCellOf({ vault: 40, look: { key: "tight" } }), { big: "🏦 40", word: "⚠️ 빠듯함", tone: "low" }, "품삯 몫 60 × P 아래(main 「빠듯함」 되살림)");
  assert.deepEqual(T.vaultCellOf({ vault: 300, look: { key: "short" } }), { big: "🏦 300", word: "알맞음", tone: "ok" }, "띠 「모자람」은 위 칸 경고가 아님(은행 앱 띠 카드에만, vault-fix 검토 권고 b)");
  assert.equal(T.vaultCellOf({ vault: 0, state: "empty" }).word, "🚨 바닥");
  assert.equal(T.vaultCellOf({ vault: 0, state: "empty", owed: 12 }).word, "💸 품삯 밀림");
  assert.equal(T.vaultCellOf({ vault: 123456 }).big, "🏦 12.3만", "큰 수는 줄여서 칸 폭을 지킴");
  assert.deepEqual(T.vaultCellOf({ economy: false, coins: 40 }), { big: "🪙 40", word: "가진 동전", tone: null });
});

test("📈 칸: 물가 지수 + 방향 낱말(하루 1% 넘게 움직일 때만 오르는·내리는 중) · 중앙은행이 없으면 null(칸 숨김)", () => {
  assert.equal(T.priceCellOf(null), null);
  assert.deepEqual(T.priceCellOf({ index: 104, pi: 0.02 }), { big: "📈 104", word: "오르는 중", tone: "up" });
  assert.deepEqual(T.priceCellOf({ index: 97, pi: -0.015 }), { big: "📉 97", word: "내리는 중", tone: "down" });
  assert.deepEqual(T.priceCellOf({ P: 1, pi: 0.004 }), { big: "📊 100", word: "그대로", tone: "flat" });
  const w = fresh(); if (w.monOn?.()) { const c = T.priceCellOf(w.monInfo()); assert.ok(c && /^📊 \d+$/.test(c.big), "새 섬은 물가가 그대로"); }
});

test("🐦 칸: 마릿수 + 기분 낱말 · 배고프면 「😣 배고파요」(예전 따로 뜨던 띠) · 자세히 보기면 만족도 숫자", () => {
  assert.deepEqual(T.popCellOf(0), { big: "🐦 0", word: "아직 없음", tone: null });
  assert.equal(T.popCellOf(9, 80).word, "😄 아주 좋음"); assert.equal(T.popCellOf(9, 60).word, "🙂 만족"); assert.equal(T.popCellOf(9, 40).word, "😐 그저 그럼");
  assert.deepEqual(T.popCellOf(9, 20), { big: "🐦 9", word: "😣 속상함", tone: "warn" });
  assert.deepEqual(T.popCellOf(3, 60, { hungry: true }), { big: "🐦 3", word: "😣 배고파요", tone: "warn" });
  assert.equal(T.popCellOf(9, 61.6, { adv: true }).word, "🙂 만족 62");
});

test("1줄: 섬 이름(아직 안 지었으면 갈매미섬) · 마을 n일째 · 별 다섯 칸", () => {
  const w = fresh(); assert.deepEqual(T.isleOf(w), { name: "갈매미섬", day: 1, stars: 0 });
  w.fame.islandName = "솔섬"; w.fame.stars = 2; w.time = 600 * 14 + 3; assert.deepEqual(T.isleOf(w), { name: "솔섬", day: 15, stars: 2 });
  assert.equal(T.starRow(2), "★★☆☆☆"); assert.equal(T.starRow(9), "★★★★★"); assert.equal(T.starRow(-1), "☆☆☆☆☆");
});

test("지금 할 일 하나 = pickGoal이 실제 월드에서 고른 것(famesim과 같은 차례) · 별 조건은 남은 수와 가기 단추", () => {
  const w = fresh(), g = pickGoal(w); assert.equal(g.req, "s1.gulls");
  const t = T.nowTaskOf(w, g);
  assert.equal(t.title, "갈매미 식구 늘리기"); assert.equal(t.have, 1); assert.equal(t.need, 2); assert.match(t.sub, /^★1까지 남은 목표 \d+개$/);
  assert.equal(w.summonInfo().needHouse, true, "새 섬은 집 한 채에 갈매미 한 마리: 빈 집이 없음");
  assert.deepEqual(t.go, { label: "🔨 집 지으러 가기", build: "house" }, "빈 집이 없으면 부를 수 없으니 집 짓기부터"); assert.equal(t.talk, null);
  w.summonInfo = () => ({ can: true, needHouse: false });
  assert.deepEqual(T.nowTaskOf(w, g).go, { label: "🥚 갈매미 부르러 가기", at: { app: "phone" } }, "부를 수 있으면 🥚 소환"); delete w.summonInfo;
  assert.equal(T.nowLineText(w, g), "🐦 갈매미 식구 늘리기  1/2 ›"); assert.equal(T.nowLineText(w, g, { done: true }), "✓ 🐦 갈매미 식구 늘리기  2/2 ›");
  w.fame.met["s1.gulls"] = true; const d = pickGoal(w); assert.equal(d.req, "s1.deco");
  assert.deepEqual(T.nowTaskOf(w, d).go, { label: "🔨 장식 놓으러 가기", build: "" });
  tidy(T.nowLineText(w, d)); tidy(T.nowTaskOf(w, d).sub);
});

test("소원 띠 없앰: 소원이 고른 목표면 인용 대신 할 일 말(「시장 짓기」) + 누가 부탁했는지 + 지으러 가기 + 그 갈매미와 대화(대화방)", () => {
  const w = fresh(), u = w.units[0]; w.fame.met["s1.gulls"] = true; wishOf(w, u, "market");
  const g = pickGoal(w); assert.equal(g.kind, "wish");
  const line = T.nowLineText(w, g); assert.equal(line, "🛒 시장 짓기 ›"); assert.ok(!line.includes(u.name), "위 줄엔 소원 인용 띠가 없음"); assert.doesNotMatch(line, /장 볼 데가/);
  const t = T.nowTaskOf(w, g);
  assert.equal(t.sub, `🐦 ${u.name}의 부탁`, "부탁 글은 제목과 겹쳐 이름만");
  assert.equal(t.talk.thread, `u:${u.unitId}`); assert.match(t.talk.label, new RegExp(`^💬 ${u.name}[와과] 대화$`));
  assert.ok(t.go.build === "market" || t.go.at, "지을 수 있으면 건설, 아니면 보러 가기");
  for (const id of Object.keys(T.WISH_TODO)) tidy(T.WISH_TODO[id]);
});

test("할 일 앱 맨 위 카드: 큰 제목 · 막대 · 왜 하는지 한 줄 · 단추 둘(가기 = 건설/바로 가기 열쇠, 대화 = 대화방) · 이스케이프 · 목표가 없으면 빈 글", () => {
  const w = fresh(), u = w.units[0]; u.name = "<b>꼬마"; w.fame.met["s1.gulls"] = true; wishOf(w, u, "bench");
  const g = pickGoal(w), h = T.nowCardHtml(w, g, { atKey });
  assert.match(h, /class="nowCard"/); assert.match(h, /지금 할 일 하나/); assert.match(h, /class="nw-t">.*벤치 짓기/);
  assert.match(h, /data-nthread="u:/); assert.ok(/data-nbuild="bench"/.test(h) || /data-ngo="u:/.test(h)); assert.doesNotMatch(h, /<b>꼬마/, "이름 이스케이프");
  const s = T.nowCardHtml(w, { kind: "star", id: "star:s1.deco", req: "s1.deco", reqKind: "deco", star: 1, icon: "🌷", label: "장식 짓기", have: 0, need: 1 }, { atKey });
  assert.match(s, /class="rbar"/); assert.match(s, /0\/1/); assert.match(s, /data-nbuild=""/); assert.doesNotMatch(s, /nw-talk/);
  const wt = T.nowCardHtml(w, { kind: "wait", id: "wait:x", icon: "🌱", label: "변신을 기다리는 중", star: 2, left: 1 }, { atKey });
  assert.match(wt, /class="nowCard wait"/); assert.match(wt, /data-ngo="a:town"/);
  assert.equal(T.nowCardHtml(w, null), "");
});

test("화면 연결: 카드 세 줄 마크업 · 마을 돈 칩·배고픔 띠·소원 띠(#alert) 없음 · 할 일 앱 차례(지금 할 일 → 오늘의 부탁 → 별 목표 → 소원 접기)", () => {
  const html = src("index.html"), hud = src("src/ui/hud.js");
  assert.match(html, /<div id="topNav" role="group" aria-label="마을 한눈에"><div class="tn-r1">/);
  for (const id of ["chipTime", "chipVault", "chipPrice", "chipPop"]) assert.match(html, new RegExp(`<button id="${id}" class="tn-c"`));
  assert.ok(!/id="(chipTown|chipWeather|alert)"/.test(html), "옛 칩과 띠 없음");
  assert.match(html, /<div id="pageWish" class="page" hidden><div id="nowBody"><\/div><div id="dailyBody"><\/div><div id="goalBody"><\/div><div id="wishBody"><\/div><\/div>/);
  assert.match(hud, /this\.goalText = [^;\n]*n\.src === "fame" \? nowLineText\(w, this\.goal\)/, "위 줄의 평판 목표는 pickGoal 그대로 + 할 일 말투(C1부터 다음 한 가지 표의 한 줄)");
  assert.match(hud, /const g = this\.goal \|\| pickGoal\(w\), html = nowCardHtml\(w, g,/, "할 일 앱 맨 위는 위 줄과 같은 것");
  assert.match(html, /#stat > \.tn-c \{[^}]*min-height: max\(44px, var\(--hit-sm\)\);/, "정신없음 정리: 칸은 낮게(예전 52) 하되 누르는 칸 44px 이상은 지킴"); assert.match(html, /\.nowCard \.nw-acts button \{[^}]*min-height: max\(44px, var\(--hit\)\);/, "큰 단추 44px 이상");
});
