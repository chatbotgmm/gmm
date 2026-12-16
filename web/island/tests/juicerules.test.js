// 게임 주스 규칙(ui/juiceRules.js) + 진동(ui/haptics.js) + 동시 소리 고르기(audio/sfx.js) + 주스 파일 정적 검사. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JU_LEVEL, JU_TIER, JU_PAL, JU_RECIPES, JU_RATES, JU_EVENTS, juLevelOf, juRecipe, juCam, juRate, juCombo, juRamp, JU_SCALE, juFatigue, JuSlots, JuQueue, juCoinCount, juCellsBox } from "../src/ui/juiceRules.js";
import { juCurveAt } from "../src/ui/juiceEase.js";
import { JU_HAPTIC, juHapticPattern, juMakeHaptics as makeHaptics } from "../src/ui/haptics.js";
import { juVoicePick } from "../src/audio/sfx.js";

const TIERS = Object.keys(JU_TIER), KEYS = Object.keys(JU_RECIPES);
const peakOf = sq => { let m = 0; for (let ms = 0; ms <= sq.end + 5; ms += 2) m = Math.max(m, Math.abs(juCurveAt(sq, ms))); return m; };

test("세기: 끄기면 모든 처방이 null, 모르는 값은 보통", () => {
  for (const k of KEYS) for (const tier of TIERS) assert.equal(juRecipe(k, { level: 0, tier }), null, k);
  assert.deepEqual(juLevelOf({ juice: "off" }), { name: "off", level: 0, calm: false });
  assert.equal(juLevelOf({}).name, "normal"); assert.equal(juLevelOf(null).level, 1); assert.equal(juLevelOf({ juice: "max" }).name, "normal"); assert.equal(juLevelOf({ juice: "__proto__" }).name, "normal");
  assert.equal(juLevelOf({ juice: "strong" }).level, JU_LEVEL.strong);
});

test("움직임 줄이기: 카메라·떨어짐·기울임 0, 찌그러짐은 보통의 0.35배 이하·넘침 없음, 파편은 반", () => {
  for (const tier of TIERS) for (const k of KEYS) {
    const n = juRecipe(k, { level: 1, tier }), c = juRecipe(k, { level: 1, calm: true, tier }), s = juRecipe(k, { level: 1.5, calm: true, tier });
    for (const r of [c, s]) { assert.equal(r.cam, null, k); assert.equal(r.drop, null); assert.equal(r.fall, null); assert.equal(r.tilt, 0); assert.equal(r.shake, 0); assert.equal(r.freeze, 0); }
    if (n.sq) { assert.ok(peakOf(c.sq) <= peakOf(n.sq) * 0.35 + 1e-9, `${k} ${peakOf(c.sq)} vs ${peakOf(n.sq)}`); assert.ok(peakOf(s.sq) <= peakOf(n.sq) * 0.35 + 1e-9, "강하게여도"); }
    n.bursts.forEach((b, i) => { const cb = c.bursts.find(x => x.kind === b.kind); assert.ok(!cb || cb.n <= Math.ceil(b.n / 2), `${k} 파편 반`); void i; });
  }
});

test("화질: 파편 수 ≤ JU_TIER 상한(강하게 포함), 성능 우선은 펀치·흔들기 없음, 강하게 찌그러짐 ≤ 0.22", () => {
  for (const tier of TIERS) for (const k of KEYS) for (const level of [1, 1.5]) {
    const r = juRecipe(k, { level, tier });
    for (const b of r.bursts) assert.ok(b.n <= JU_TIER[tier].points && b.n > 0, `${tier} ${k} ${b.n}`);
    if (tier === "perf") { assert.equal(r.cam, null); assert.equal(r.shake, 0); }
    if (r.sq) assert.ok(peakOf(r.sq) <= 0.2201, `${k} ${peakOf(r.sq)}`);
  }
  assert.ok(juRecipe("done", { level: 1, tier: "high" }).bursts[0].n > juRecipe("done", { level: 1, tier: "low" }).bursts[0].n, "높음 > 낮음");
  assert.ok(juRecipe("done", { level: 1.5, tier: "medium" }).bursts[0].n > juRecipe("done", { level: 1, tier: "medium" }).bursts[0].n, "강하게 > 보통");
  for (const hex of Object.values(JU_PAL)) assert.match(hex, /^#[0-9a-f]{6}$/);
});

test("카메라: 손가락이 닿음·건설 모드·방 안·화면 밖이면 null, 펀치 1.5 %(강하게 2.5 %), 따라가면 반", () => {
  const base = { level: 1, tier: "medium" };
  assert.equal(juRecipe("done", base).cam, 1.5); assert.equal(juRecipe("crack", base).cam, 1.5); assert.equal(juRecipe("done", { ...base, level: 1.5 }).cam, 2.5);
  for (const ban of ["touching", "buildMode", "room"]) for (const k of KEYS) assert.equal(juRecipe(k, { ...base, [ban]: true }).cam, null, `${ban} ${k}`);
  assert.equal(juCam("mid", { ...base, onScreen: false }), null); assert.equal(juCam("mid", { ...base, following: true }), 0.75);
  assert.equal(juCam(null, base), null); assert.equal(juRecipe("place", base).cam, null, "짓기는 카메라 안 씀");
  assert.equal(juRecipe("land", { level: 1, tier: "high" }).shake, 0, "보통은 흔들기 없음"); assert.ok(juRecipe("land", { level: 1.5, tier: "high" }).shake > 0 && juRecipe("land", { level: 1.5, tier: "high" }).shake <= 0.3);
  assert.equal(juRecipe("land", { level: 1.5, tier: "high", touching: true }).shake, 0);
});

test("초당 예산: ⏩ ×3 흉내로 1초에 300건이 와도 통과는 상한 이하, 펀치 1.5초·비네트 2초에 한 번", () => {
  const ok = juRate();
  for (const [kind, [n, ms]] of Object.entries(JU_RATES)) {
    let pass = 0; for (let i = 0; i < 300; i++) if (ok(kind, 10000 + i * (ms / 300))) pass++;
    assert.ok(pass <= n, `${kind}: ${pass} > ${n}`); assert.ok(pass >= 1);
  }
  const p = juRate(); let vig = 0, pun = 0; for (let t = 0; t < 10000; t += 16) { if (p("vignette", t)) vig++; if (p("punch", t)) pun++; }
  assert.ok(vig <= 5, `비네트 ${vig}`); assert.ok(pun <= 7, `펀치 ${pun}`); assert.ok(p("모름", 0) && p("모름", 0), "표에 없는 종류는 통과");
});

test("콤보: 창 안이면 n + 1, 7칸에서 멈춤, 끊기면 0 · 오음 음계는 단조 증가하고 도·레·미·솔·라", () => {
  const c = juCombo(1200, 7); const ns = []; for (let i = 0; i < 10; i++) ns.push(c("u1", i * 500)); assert.deepEqual(ns, [0, 1, 2, 3, 4, 5, 6, 7, 7, 7]);
  assert.equal(c("u1", 4500 + 1201), 0, "끊김"); assert.equal(c("u2", 4500), 0, "갈매미마다 따로");
  assert.deepEqual(JU_SCALE, [0, 2, 4, 7, 9]); assert.equal(juRamp(0), 1); assert.ok(Math.abs(juRamp(5) - 2) < 1e-12, "5칸 = 한 옥타브");
  for (let n = 1; n <= 7; n++) assert.ok(juRamp(n) > juRamp(n - 1));
  assert.equal(juRamp(9), juRamp(7)); assert.equal(juRamp(-3), 1); assert.equal(juRamp(NaN), 1);
  const semis = [0, 1, 2, 3, 4, 5, 6, 7].map(n => Math.round(12 * Math.log2(juRamp(n)))); assert.deepEqual(semis, [0, 2, 4, 7, 9, 12, 14, 16]);
});

test("피로: 같은 처방이 8초 안에 되풀이되면 ×0.7씩 0.4까지, 8초 쉬면 1", () => {
  const f = juFatigue(); const ks = [0, 1000, 2000, 3000, 4000, 5000].map(t => f("done", t));
  assert.deepEqual(ks.map(k => +k.toFixed(3)), [1, 0.7, 0.49, 0.4, 0.4, 0.4]);
  assert.equal(f("done", 5000 + 8001), 1); assert.equal(f("place", 5000), 1, "처방마다 따로");
});

test("JuSlots: 용량을 넘으면 가장 오래된 칸을 다시 쓰고 배열 길이는 그대로, 다 끝나면 alive 0", () => {
  const s = new JuSlots(4), got = []; for (let i = 0; i < 6; i++) got.push(s.alloc());
  assert.deepEqual(got, [0, 1, 2, 3, 0, 1]); assert.equal(s.alive, 4); assert.equal(s.live.length, 4);
  for (let i = 0; i < 4; i++) s.free(i); s.free(2); assert.equal(s.alive, 0);
  s.alloc(); s.clear(); assert.equal(s.alive, 0);
});

test("JuQueue: 넘치면 오래된 것을 버리고(예외·새 칸 없음) 순서대로 꺼냄 · ⏩ ×3 300건", () => {
  const q = new JuQueue(64), buf = q.buf;
  for (let i = 0; i < 300; i++) q.push("buildingDone", `b${i}`, i, i, i);
  assert.equal(q.size, 64); assert.equal(q.dropped, 236); assert.equal(q.buf, buf); assert.equal(buf.length, 64);
  const first = q.shift(); assert.equal(first.id, "b236"); let n = 1; while (q.shift()) n++; assert.equal(n, 64); assert.equal(q.shift(), null);
  q.push("unitAdded", "u1", "x", null, 5); const r = q.shift(); assert.deepEqual([r.key, r.id, r.x, r.z], ["unitAdded", "u1", 0, 0]);
});

test("진동: 진동 끄기·효과 끄기(예전 패턴만)·진동 없는 기기면 조용히, 120 ms 간격, 2초 안에 만졌을 때만, 손 아닌 진동 10초에 3번, 강하게 ×1.4·40 ms 상한", () => {
  let now = 0, touch = -1e9, vibeOff = false, level = "normal", can = true; const got = [];
  const h = makeHaptics({ now: () => now, canVibrate: () => can, vibrate: p => got.push(p), vibeOff: () => vibeOff, level: () => level, lastTouch: () => touch });
  assert.equal(h("thud", { hand: true }), null, "2초 안에 만진 적 없음"); touch = 0;
  assert.deepEqual(h("thud", { hand: true }), [24]); now = 60; assert.equal(h("tap", { hand: true }), null, "120 ms 간격"); now = 130; assert.deepEqual(h("tap", { hand: true }), [8]);
  now = 3000; assert.equal(h("success", {}), null, "만진 지 2초 넘음"); assert.deepEqual(h("big", { exempt: true, legacy: [18, 40, 30] }), [18, 40, 30], "큰 카드는 예외");
  touch = 3500; let idle = 0; for (let t = 3600; t < 5400; t += 150) { now = t; touch = t - 10; if (h("success", {})) idle++; } assert.equal(idle, 3, "손 아닌 진동 10초에 3번");
  vibeOff = true; now += 500; touch = now; assert.equal(h("thud", { hand: true }), null); assert.equal(h("tap", { force: true }), null, "진동 끄기는 맛보기도 막음"); vibeOff = false;
  level = "off"; now += 500; assert.equal(h("thud", { hand: true }), null, "효과 끄기: 새 진동 없음"); assert.deepEqual(h("lift", { hand: true, legacy: 12 }), 12, "예전 진동은 그대로");
  now += 30; assert.equal(h("tick", { legacy: 6 }), null, "예전 칠하기 60 ms 간격"); level = "strong"; now += 500; touch = now;
  assert.deepEqual(h("thud", { hand: true }), [34]); assert.deepEqual(juHapticPattern("big", true), [25, 40, 40]); assert.deepEqual(juHapticPattern("tug", true), [25, 30, 39]);
  can = false; now += 500; assert.equal(h("thud", { hand: true }), null, "아이폰·PC");
  assert.deepEqual(JU_HAPTIC, { tick: [5], tap: [8], pat: [6, 50, 6], lift: [6, 24, 14], thud: [24], pop: [12], tug: [18, 30, 28], success: [12, 40, 18], big: [18, 40, 30], warn: [18, 50, 18] });
  for (const p of Object.values(JU_HAPTIC)) for (let i = 0; i < p.length; i += 2) assert.ok(p[i] <= 40);
  const boom = makeHaptics({ now: () => 0, canVibrate: () => true, vibrate: () => { throw new Error("iframe"); }, vibeOff: () => false, level: () => "normal", lastTouch: () => 0 });
  assert.equal(boom("thud", { hand: true }), null, "막힌 iframe에서도 예외 없음");
});

test("동시 소리: 상한 안이면 그냥, 넘치면 낮은 우선순위·오래된 것부터 끄고, 더 낮은 새 소리는 버림", () => {
  const V = (pri, t0) => ({ pri, t0, end: 99 });
  assert.equal(juVoicePick([V(2, 0)], 14, 0), -2);
  const full = [V(3, 0), V(2, 1), V(0, 5), V(2, 0.5), V(0, 2)];
  assert.equal(juVoicePick(full, 5, 3), 4, "발소리 중 오래된 것"); assert.equal(juVoicePick(full, 5, 0), 4, "같은 우선순위면 오래된 것");
  assert.equal(juVoicePick([V(3, 0), V(2, 1)], 2, 1), -1, "새 소리가 더 낮으면 안 냄"); assert.equal(juVoicePick([V(3, 0), V(3, 1)], 2, 3), 0);
});

test("정적 검사: 주스 파일은 월드 난수·emit·몸짓 값을 안 쓰고, 월드 메서드는 읽기만 · main.js world.on 수 그대로", () => {
  const files = ["src/ui/juiceEase.js", "src/ui/juiceRules.js", "src/ui/haptics.js", "src/render/juiceBurst.js", "src/render/juice.js"];
  const READ_OK = new Set(["on", "standHeight", "summonInfo"]);
  for (const f of files) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    for (const bad of ["world.rnd", "wrnd", ".emit(", "emote(", ".once =", ".anim =", ".heading =", ".lookAt =", ".curious =", "u.once", "u.anim", "u.heading", "u.lookAt", "u.curious", "Math.random() *  world"]) assert.ok(!src.includes(bad), `${f}에 ${bad}`);
    const calls = [...src.matchAll(/\b(?:world|w)\.(\w+)\(/g)].map(m => m[1]); for (const c of calls) assert.ok(READ_OK.has(c), `${f}: world.${c}() 는 읽기 목록 밖`);
    for (const line of src.split("\n")) { const m = line.match(/^(?:export\s+)?(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/); if (m) assert.match(m[1], /^(JU_|_?ju|Ju)/, `${f}: 최상위 이름 ${m[1]}에 JU_/ju 접두`); }
  }
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  // 주스 구독은 주스 파일 안에서(juBind) — main.js에는 주스 구독·사건 표가 없고 world.on 줄에서 주스를 부르지 않음(newsalerts 시험이 main.js world.on을 긁음).
  // 예전엔 world.on 수(43)를 그대로 셌는데, 다른 가지가 main.js에 구독을 하나 더하면 주스와 상관없이 깨져서 뺌
  assert.ok(!/juBind|JU_EVENTS|juiceRules/.test(main), "main.js에 주스 구독 없음");
  assert.ok(!/\b(?:world|w)\.on\("[^"]+",[^\n]*juice\.(?!on\b)/.test(main), "main.js world.on 줄에서 주스를 부르지 않음(효과가 켜졌는지 juice.on만 읽음)");
  assert.match(readFileSync(new URL("../src/render/juice.js", import.meta.url), "utf8"), /juBind\(world,/, "juice.js가 구독");
});

test("🪙 동전 연속: 금액 1 → 1개, 2~3 → 2, 4~7 → 3 … 화질 칸 L/M/H 3·5·7과 JU_TIER.coins(DOM 풀 8) 안", () => {
  assert.deepEqual([1, 2, 3, 4, 7, 8, 15, 16].map(n => juCoinCount(n)), [1, 2, 2, 3, 3, 4, 4, 5]);
  assert.equal(juCoinCount(0), 1); assert.equal(juCoinCount(NaN), 1); assert.equal(juCoinCount(-5), 1);
  for (const tier of TIERS) for (const level of [1, 1.5]) { const c = juCoinCount(1e6, { tier, level }); assert.ok(c >= 1 && c <= JU_TIER[tier].coins && c <= 8, `${tier} ${level} ${c}`); }
  assert.equal(juCoinCount(1e6, { tier: "low" }), 3); assert.equal(juCoinCount(1e6, { tier: "medium" }), 5); assert.equal(juCoinCount(1e6, { tier: "high" }), 7);
  assert.ok(juCoinCount(1e6, { tier: "high", level: 1.5 }) > juCoinCount(1e6, { tier: "high" }), "강하게는 더 많이");
});

test("철거·망치질 사건: 칸 상자(가운데·큰 변), 문 칸 · 쓰다듬기·철거 처방(하트·먼지 구름·고개 저음)", () => {
  assert.deepEqual(juCellsBox({ id: "b", cells: [[10, 20], [11, 20], [12, 20], [10, 21], [11, 21], [12, 21]] }), ["b", 11.5, 21, 3]);
  assert.deepEqual(juCellsBox({ id: "c", x: 4, z: 6 }), ["c", 4.5, 6.5, 1], "칸이 없으면 앵커 한 칸");
  assert.deepEqual(JU_EVENTS.buildingProgress({ id: "p", x: 1, z: 2, door: { x: 3, z: 4 } }), ["p", 3, 4]);
  for (const ev of ["buildingAdded", "buildingMoved", "buildingDone", "buildingRemoved", "buildingProgress", "unitAdded"]) assert.ok(JU_EVENTS[ev], ev);
  const pet = juRecipe("pet", { level: 1, tier: "medium" }); assert.equal(pet.bursts[0].kind, "heart"); assert.equal(pet.bursts[0].n, 5); assert.ok(pet.wig.deg === 6 && pet.wig.n === 2);
  assert.equal(juRecipe("pet", { level: 1, calm: true, tier: "medium" }).wig, null, "움직임 줄이기: 기울임 없음");
  assert.equal(juRecipe("petNo", { level: 1, calm: true, tier: "medium" }).wig, null);
  const d = juRecipe("demolish", { level: 1, tier: "medium" }); assert.deepEqual(d.bursts.map(b => [b.kind, b.n]), [["cloud", 18], ["chip", 6]]); assert.equal(d.cam, null, "철거는 카메라 안 씀"); assert.equal(d.shake, 0);
  assert.ok(juRecipe("demolish", { level: 1.5, tier: "high" }).shake > 0, "강하게만 흔들기");
  assert.deepEqual(juRecipe("saw", { level: 1, tier: "low" }).bursts.map(b => b.kind), ["saw"], "낮음은 불꽃 없음");
  const q = new JuQueue(2); const r = q.push("buildingRemoved", "b", 1.5, 2, 9, 3, 2.4); assert.deepEqual([r.s, r.h, r.t], [3, 2.4, 9]); q.push("x", 1, 0, 0, 0); assert.equal(q.shift().s, 3);
});

test("CSS(index.html 끝 주스 묶음): 단추 규칙은 :where() + 낱 속성뿐(.rwBox 카드 날기를 덮지 않음), 끄기·움직임 줄이기·기기 설정이면 안 걸림", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8"), i = html.indexOf("✨ 게임 주스(render/juice.js)"); assert.ok(i > 0, "주스 CSS 묶음");
  const block = html.slice(i, html.indexOf("</style>", i));
  const media = block.indexOf("@media (prefers-reduced-motion: no-preference)"); assert.ok(media > 0, "기기 움직임 줄이기면 통째로 빠짐");
  const rules = block.split("\n").filter(l => /\bbutton\b/.test(l) && /\{/.test(l) && !/^\s*\/\*/.test(l));
  assert.ok(rules.length >= 2, "단추 규칙");
  for (const l of rules) {
    assert.match(l, /^\s*:where\(html:not\(\[data-juice="off"\]\):not\(\[data-motion="reduce"\]\)\) button/, `특이도 0,0,1: ${l.trim().slice(0, 80)}`);
    const body = l.slice(l.indexOf("{") + 1, l.lastIndexOf("}")); assert.ok(!/(^|[;\s])transition\s*:/.test(body), `줄임 글 transition: 금지(낱 속성만) ${body.trim().slice(0, 60)}`);
    assert.ok(!/(^|[;\s])transition-property\s*:/.test(body), "속성 목록은 기본 button 것을 그대로");
  }
  assert.ok(block.indexOf("button {") > media && block.indexOf("#phone:not([hidden])") > media, "단추·폰 열림은 media 안");
  for (const l of block.split("\n").filter(l => /^\s*:where\(/.test(l))) assert.match(l, /data-juice="off"/, "주스 규칙은 모두 끄기를 봄");
  assert.match(html, /\.rwBox \{[^}]*transition: transform \.5s cubic-bezier\(\.5,0,\.8,\.4\), opacity \.5s ease-in;/, ".rwBox 날기 전환은 그대로");
  assert.match(html, /^\s*button \{[^}]*transition: transform var\(--t-fast\) var\(--ease\), filter var\(--t-fast\) var\(--ease\);/m, "기본 button 속성 목록(transform, filter) 그대로");
});

test("따라가기 글만 빼기(quiet)가 다가가기를 막지 않음: setFollow(u)는 글 여부와 상관없이 「그만두기」 갈래로 가지 않음", () => {
  const src = readFileSync(new URL("../src/systems/unitControl.js", import.meta.url), "utf8"), i = src.indexOf("setFollow(u, keepDist = false) {"), body = src.slice(i, src.indexOf("\n  }", i));
  assert.ok(i > 0); assert.match(body, /if \(u\) \{ if \(!this\.quiet\?\.\("follow"\)\)/, "u가 있으면 글만 고름");
  assert.ok(!/if \(u && !this\.quiet/.test(body), "예전 꼴(u && !quiet → else 그만두기)이면 효과가 켜진 채 따라갈 때 10 m로 다가가지 않고 backLen으로 물러났음");
});
