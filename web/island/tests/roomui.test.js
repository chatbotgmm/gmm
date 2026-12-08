// 방 화면 개편: 계단 자리 규칙(world/furniture.js stairsIssues) · 옛 저장 옮기기 · 방 판 글·단추·빈 칸 계산(ui/roomUi.js) · CSS 규칙. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as F from "../src/world/furniture.js";
import { FURNITURE } from "../src/data/catalog.js";
import { roomHeadOf, roomActsOf, furniCardOf, roomSelLine, roomFreeRect, roomFitStep } from "../src/ui/roomUi.js";

const src = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const cellsOf = s => { const out = []; for (let x = s.x; x < s.x + s.w; x++) for (let z = s.z; z < s.z + s.d; z++) out.push(`${x},${z}`); return out.sort(); };

test("계단 자리: 모든 집 구조에서 꼭대기가 벽에 붙고, 왼쪽·뒤 벽을 따라, 창문·문과 떨어짐 · 위아래 층 계단 칸이 같음", () => {
  for (const [id, plan] of Object.entries(F.LAYOUTS)) plan.forEach((L, i) => {
    if (!L.stairs) return;
    assert.deepEqual(F.stairsIssues(L), [], `${id} ${L.name}`);
    const to = plan[L.stairs.to]; assert.ok(to?.stairs, `${id} ${L.name} → 이어지는 층에도 계단`);
    assert.equal(to.stairs.to, i, "돌아오는 계단"); assert.notEqual(to.stairs.dir, L.stairs.dir, "한쪽은 오르고 한쪽은 구멍");
    assert.deepEqual(cellsOf(to.stairs), cellsOf(L.stairs), `${id}: 아래층 계단과 위층 구멍이 같은 칸`);
  });
});

test("계단 자리(원인): 예전 2층집 계단(오른쪽 뒤 x4~5, 가로로 긴 계단)은 꼭대기가 방 가운데 창문 옆에 떠 있고 잘리는 오른쪽 벽 쪽 — 규칙이 잡아냄", () => {
  const old = { ...F.LAYOUTS.cottage[0], stairs: { x: 4, z: 0, w: 2, d: 1, dir: "up", to: 1 } };
  const bad = F.stairsIssues(old);
  assert.ok(bad.includes("top"), "꼭대기(−x 끝 x=4)가 벽에 안 붙음"); assert.ok(bad.includes("seen"), "기본 시점에서 잘리는 오른쪽 벽에 붙음 → 「위층」 글씨가 오른쪽 위 판 뒤로");
  assert.equal(F.stairsTop({ w: 2, d: 1 }), "W"); assert.equal(F.stairsTop({ w: 1, d: 2 }), "N");
  // 창문·문 규칙도 따로 잡아냄
  assert.ok(F.stairsIssues({ w: 6, d: 5, doors: [], stairs: { x: 2, z: 0, w: 2, d: 1, dir: "down" } }).includes("window"), "뒤 벽 창문(가운데) 앞");
  assert.ok(F.stairsIssues({ w: 6, d: 5, doors: [{ wall: "W", at: 2, to: "exit" }], stairs: { x: 0, z: 0, w: 1, d: 2, dir: "down" } }).includes("door"), "문 앞 칸과 맞닿음");
  assert.deepEqual(F.windowsOf({ w: 6, d: 5, doors: [{ wall: "E", at: 3 }] }).map(w => [w.side, +w.a.toFixed(2), +w.b.toFixed(2)]), [["N", 2.35, 3.65]], "room.js 창문과 같은 자리");
});

test("옛 저장(LAYOUT_V 2, 예전 계단 자리): 처음 열 때 계단을 옮기고, 새 계단 칸에 있던 가구는 같은 방 빈자리로(창고로 안 감), 나머지는 그대로", () => {
  const plan = F.LAYOUTS.cottage, oldSt = [{ x: 4, z: 0, w: 2, d: 1, dir: "up", to: 1 }, { x: 4, z: 0, w: 2, d: 1, dir: "down", to: 0 }, null];
  const chair = { id: "chair", x: 0, z: 1, rot: 0, hand: true }, plant = { id: "plant", x: 0, z: 2, rot: 0, hand: true }, sofa = { id: "sofa", x: 2, z: 4, rot: 2, hand: true }, bed = { id: "bed", x: 0, z: 0, rot: 0, hand: true };
  const lv = plan.map((p, i) => ({ ...p, stairs: oldSt[i] && { ...oldSt[i] }, doors: (p.doors || []).map(d => ({ ...d })), walls: [], wallH: 2.4, floor: i === 0 ? "dark" : "wood", wallpaper: "cream", furniture: [] }));
  lv[0].furniture.push(chair, plant, sofa); lv[1].furniture.push(bed);
  const b = { defId: "cottage", interior: { layoutV: 2, arrangeV: F.ARRANGE_V, stash: {}, levels: lv } };
  const it = F.room(b);
  assert.equal(it.layoutV, F.LAYOUT_V); assert.equal(F.LAYOUT_V, 3);
  assert.deepEqual(it.levels[0].stairs, plan[0].stairs); assert.deepEqual(it.levels[1].stairs, plan[1].stairs);
  assert.equal(it.levels[0].floor, "dark", "바닥·벽지는 그대로");
  assert.deepEqual(it.stash, {}, "창고로 간 가구 없음");
  for (const [li, o] of [[0, chair], [0, plant], [0, sofa], [1, bed]]) { const L = it.levels[li]; assert.ok(L.furniture.includes(o), `${o.id}는 같은 층에(같은 객체)`); assert.equal(o.hand, true);
    assert.ok(F.fits(L, o.id, o.x, o.z, o.rot, L.furniture.indexOf(o)), `${o.id} 자리가 맞음`); }
  assert.deepEqual([sofa.x, sofa.z, sofa.rot], [2, 4, 2], "계단과 상관없는 가구는 제자리");
  assert.ok(!(chair.x === 0 && chair.z === 1), "계단 칸에서 비켜남"); assert.ok(!(plant.x === 0 && plant.z === 2), "디딤 칸에서 비켜남");
  assert.ok(!(bed.x === 0 && bed.z <= 1), "2층 계단 구멍에서 비켜남");
  F.room(b); assert.deepEqual([sofa.x, sofa.z], [2, 4], "두 번 열어도 그대로");
});

test("방 판 머리 줄: 집 이름 + 주인과 같이 사는 갈매미 + 알약(주민, 아늑함) · 가운뎃점과 괄호 없음", () => {
  const h = roomHeadOf("2층집", { owner: "뽀득", mates: ["김밥"], count: 2, cap: 2 }, 2);
  assert.equal(h.title, "2층집"); assert.equal(h.sub, "주인 뽀득, 같이 사는 김밥");
  assert.deepEqual(h.pills.map(p => [p.key, p.icon, p.text]), [["comfort", "🛋️", "2"]], "👥 주민 알약은 없앰(2026-12-08 화면 가림): 방 안 갈매미가 보임");
  const one = roomHeadOf("작은 집", { owner: null, mates: [], count: 0, cap: 1 }, 0);
  assert.equal(one.sub, "주인 없음"); assert.deepEqual(one.pills.map(p => p.key), ["comfort"]);
  for (const t of [h.sub, one.sub, ...h.pills.map(p => p.label), roomSelLine("표류목 의자", false), roomSelLine("의자", true)]) assert.ok(!/[·()]/.test(t), t);
});

test("방 판 행동: 고른 가구 = 옮기기(주요) 돌리기 치우기(위험) · 놓는 중 = 취소 돌리기 놓기(자리가 맞을 때만 주요) · 아무것도 안 고르면 정리하기만", () => {
  assert.deepEqual(roomActsOf({ sel: true }).map(a => [a.key, a.kind]), [["move", "main"], ["rotate", "plain"], ["stow", "danger"]]);
  assert.deepEqual(roomActsOf({ ghost: true, ghostOk: false }).map(a => [a.key, a.kind]), [["cancel", "plain"], ["rotate", "plain"], ["commit", "plain"]]);
  assert.equal(roomActsOf({ ghost: true, ghostOk: true })[2].kind, "main");
  assert.deepEqual(roomActsOf({ hasAuto: true }).map(a => a.key), ["tidy"]); assert.deepEqual(roomActsOf({}), []);
  for (const a of [...roomActsOf({ sel: true }), ...roomActsOf({ ghost: true })]) assert.ok(a.label.length <= 3 && !/[·()]/.test(a.label), a.label);
  const c = furniCardOf(FURNITURE.chair, 2, true);
  assert.deepEqual(c, { name: FURNITURE.chair.name, count: "2개", size: `${FURNITURE.chair.footprint.w}×${FURNITURE.chair.footprint.d}칸`, comfort: `+${FURNITURE.chair.comfort}`, bag: true });
});

test("빈 칸 계산: PC 오른쪽 판이면 그 왼쪽 전부, 세로 폰 머리 카드 + 아래 시트면 그 사이 · 맞추기 걸음", () => {
  const pc = roomFreeRect(1440, 900, [{ left: 1088, top: 12, right: 1428, bottom: 200 }, { left: 1088, top: 208, right: 1428, bottom: 888 }]);
  assert.deepEqual([pc.left, pc.top, pc.right, pc.bottom], [0, 0, 1088, 900]);
  const ph = roomFreeRect(390, 844, [{ left: 12, top: 12, right: 378, bottom: 150 }, { left: 12, top: 480, right: 378, bottom: 832 }]);
  assert.deepEqual([ph.left, ph.top, ph.right, ph.bottom], [0, 150, 390, 480]);
  assert.deepEqual(roomFreeRect(800, 600, []), { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 });
  const st = roomFitStep({ left: 100, top: 100, right: 500, bottom: 300 }, { left: 0, top: 0, right: 1000, bottom: 600, width: 1000, height: 600 }, 50);
  assert.equal(st.scale, 400 / 900); assert.deepEqual([st.dx, st.dy], [200, 100]);
});

test("방 판 CSS·HTML: 누르는 칸 44px(--hit) · 글자 토큰 · 층·탭은 나눔 단추 · 판 크기를 뺀 빈 칸에 방을 맞춤", () => {
  const html = src("index.html"), room = src("src/render/room.js");
  const rules = html.split("\n").filter(l => /^\s*(html[^{]*)?#room\b/.test(l));
  assert.ok(rules.length > 20);
  for (const l of rules) for (const m of l.matchAll(/font-size:\s*([^;]+);/g)) assert.match(m[1], /^var\(--fs-(cap|sm|body|title)\)$/, l.trim().slice(0, 80));
  for (const l of rules) assert.ok(!/\b\d+px\b/.test(l.replace(/1px solid|1px rgba|inset 0 0 0 1px|999px/g, "")), `px 숫자 대신 토큰: ${l.trim().slice(0, 80)}`);
  assert.match(html, /#room \.rexit \{[^}]*min-height: var\(--hit\)/); assert.match(html, /#room \.rbtns button \{[^}]*min-height: var\(--hit\)/);
  assert.match(html, /#room \.fcard \{[^}]*min-height: max\(var\(--hit\)/);
  assert.match(html, /<div class="rlevels k-seg" role="tablist"/); assert.match(html, /<div class="rtabs k-seg" role="tablist"[^>]*><button type="button" class="k-segb" role="tab" data-tab="furniture">/);
  assert.match(html, /html:not\(\[data-form="portrait"\]\) #room \{[^}]*width: var\(--room-w\)/, "PC·가로 폰: 오른쪽 세로 판");
  assert.match(html, /#room \.rbottom \{[^}]*height: min\(42dvh/, "세로 폰: 아래 시트는 화면 아래쪽 42 % 안");
  const seg = html.match(/^\s*\.k-segb \{[^}]*\}/m)[0]; assert.match(seg, /min-height: var\(--hit-sm\)/, "나눔 단추도 터치 44px(--hit-sm)");
  assert.match(room, /roomFreeRect\(W, H, this\.panelRects\(\)\)/); assert.match(room, /setViewOffset\(W, H, -off\.x, -off\.y, W, H\)/);
  assert.match(room, /querySelectorAll\("\.rhead, \.rbottom"\)/);
  assert.match(html, /html\[data-form="landscape"\] #room \.rbottom \{[^}]*overflow-y: auto/, "가로 폰: 낮은 판은 통째로 밀어 봄(가구 목록이 0에 가깝게 눌리지 않게)");
  assert.match(html, /html\[data-form="landscape"\] #room \.racts \{[^}]*position: sticky/, "밀어 내려도 놓기·취소·돌리기는 판 위에 붙어 보임");
  assert.match(html, /#room \.rlevels\.many \{[^}]*grid-template-columns: 1fr 1fr/, "방이 넷 이상이면 층 단추 두 줄(잘리지 않게)"); assert.match(room, /lvBox\.classList\.toggle\("many", ls\.length > 3\)/);
  assert.ok(!/옮기기·돌리기·치우기/.test(room), "가운뎃점 안내 줄 없앰");
  assert.ok(!/class="rexit rx2/.test(html), "나가기는 머리 카드 하나");
  // 2026-12-08 「UI가 화면을 너무 가림」: 문·계단 위 글씨 대신 그림 동그라미, 들어올 때 안내 글 없음, 세로 폰 아래 판은 접힌 한 줄이 기본
  assert.ok(!/밖으로"|위층"\)|아래층"\)|에 들어왔어요/.test(room.replace(/userData\.tip = [^;]*;/g, "")), "문 글씨 「🚪 밖으로」 「⬆ 위층」·들어온 안내 글 없음");
  assert.match(room, /glyph\(exit \? "🌳" : levelIcon\(to\)/); assert.match(room, /glyph\(st\.dir === "up" \? "⬆" : "⬇"\)/);
  assert.match(html, /html\[data-form="portrait"\] #room \.rlist \{ display: none;/, "세로 폰: 가구 목록은 접힘이 기본");
  assert.match(html, /html\[data-form="portrait"\] #room \.rbottom\.open \.rlist:not\(\.empty\) \{ display: flex; flex-wrap: nowrap; overflow-x: auto;/, "펼치면 한 줄 가구 띠");
  assert.match(html, /<button type="button" class="rmore ghost" aria-expanded="false"/);
});
test("방 이름 → 그림 · 층 숫자(층 탭 · 문 위 그림)", async () => {
  const { levelIcon, levelFloor } = await import("../src/ui/roomUi.js");
  assert.equal(levelIcon("1층 부엌"), "🍳"); assert.equal(levelIcon("2층 큰 침실"), "🛏️"); assert.equal(levelIcon("1층 거실"), "🛋️"); assert.equal(levelIcon("원룸"), "🏠"); assert.equal(levelIcon("작은 방"), "🧸"); assert.equal(levelIcon("천장 높은 큰 방"), "🏠");
  assert.equal(levelFloor("2층 침실"), 2); assert.equal(levelFloor("원룸"), 0);
});
