// 🎒 배낭(ui/bagView.js · hud.js 연결): 물건 갈래 · 그림이 서로 다름 · 취향 얼굴 줄(아는 취향만) · 바로 건네기 = World.giveGift와 같은 결과와 상한 ·
//  저장고 넣기 · 가구 집 고르기 · 기증 · 새로 생김 · 글 규칙. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { ITEMS, FISH, MATERIAL_ITEMS } from "../src/data/catalog.js";
import { BOND_MAX, giftTier, giftDef, learnTaste } from "../src/world/bond.js";
import { donatable } from "../src/world/aquarium.js";
import * as B from "../src/ui/bagView.js";
import { atKey, atParse } from "../src/ui/qolViews.js";

const hud = readFileSync(new URL("../src/ui/hud.js", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const coach = readFileSync(new URL("../src/ui/coach.js", import.meta.url), "utf8");
const town = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true }); w.summon(); w.addUnitByName("목수"); w.realNow = () => 1_800_000_000_000; return w; };
const text = h => h.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ");
/** 글 규칙: 가운뎃점·괄호 없음 · 빈 값 없음 */
const clean = (h, what) => { const t = text(h); assert.ok(!/[·()（）]/.test(t), `${what}: ${t}`); assert.ok(!/undefined|NaN|null|\[object/.test(h), `${what}: ${h}`); };
const likedBy = u => ITEMS.find(i => i.gift && !i.stampGift && giftTier(u, i.id) === 2);
const dislikedBy = u => ITEMS.find(i => i.gift && !i.stampGift && giftTier(u, i.id) === 0);

test("갈래: 선물거리 · 재료 · 가구 · 기증거리(수족관이 받는 보물 물고기만) · 순서는 선물 → 재료 → 가구", () => {
  const w = town();
  assert.equal(B.bagKind("seaglass", w), "gift"); assert.equal(B.bagKind("pearl", w), "gift", "값 있는 옛 물건도 선물 갈래가 있으면 선물");
  assert.equal(B.bagKind("crownCookie", w), "gift"); assert.equal(B.bagKind("firewood", w), "mat"); assert.equal(B.bagKind("chair", w), "furni"); assert.equal(B.bagKind("dreamBed", w), "furni");
  w.treasures.flatfish = 2;
  assert.equal(w.canDonate("flatfish"), false, "수족관이 없으면 기증 못 함"); assert.equal(B.bagKind("flatfish", w), "gift", "그때는 선물(귀한 물고기)");
  w.aquariumB = () => ({ id: "aq" });
  assert.equal(B.bagKind("flatfish", w), "donate"); assert.equal(w.canDonate("anchovy"), false);
  w.items = { firewood: 8, chair: 1, seaglass: 3, shell: 10 };
  assert.deepEqual(B.bagEntries(w).map(e => e.kind), ["gift", "gift", "mat", "furni", "donate"]);
  // 기증: donateFish 규칙 그대로(한 종류 한 번) · 알림
  const N = []; w.on("donate", e => N.push(e));
  assert.ok(Array.isArray(w.donateTreasure("flatfish"))); assert.equal(w.treasures.flatfish, 1); assert.equal(w.donated.flatfish, true); assert.equal(N.length, 1);
  assert.equal(w.donateTreasure("flatfish"), null, "이미 기증한 종류는 다시 안 함"); assert.equal(B.bagKind("flatfish", w), "gift");
});

test("그림: 물건마다 서로 다른 그림 · 선물에 같은 🎁를 쓰지 않음", () => {
  const ids = [...ITEMS.map(i => i.id), ...MATERIAL_ITEMS.map(i => i.id), ...FISH.filter(donatable).map(f => f.id)];
  const icons = ids.map(B.bagIcon);
  for (const [i, id] of ids.entries()) { assert.ok(B.BAG_ICON[id], `${id} 그림이 있음`); assert.notEqual(icons[i], "🎁", id); }
  const dup = icons.filter((c, i) => icons.indexOf(c) !== i); assert.deepEqual(dup, [], "겹치는 그림 없음");
});

test("🎁 얼굴 줄: 아는 취향만(모르면 ❔) · ♥ → ❔ → 그냥 → 🙅 차례 · 하트 1개에 닿아 봤으면 다 앎", () => {
  const w = town(), [a, b] = w.units, it = likedBy(a); w.items[it.id] = 3;
  let f = B.giftFaces(w, it.id); assert.ok(f.every(o => o.know === null), "처음엔 아무 취향도 모름");
  let h = B.bagViewHtml(w, { sel: it.id }); assert.match(h, /🎁 누구에게\?/); assert.ok(!/class="bag-fm"[^>]*>♥/.test(h), "모르면 ♥를 보이지 않음"); assert.match(h, /❔/);
  learnTaste(a, giftDef(it.id).cat, 2); f = B.giftFaces(w, it.id); assert.equal(f[0].u, a); assert.equal(f[0].know, 2, "건네 보고 알게 된 갈래");
  assert.equal(B.likersKnown(w, it.id), 1);
  h = B.bagViewHtml(w, { sel: it.id }); assert.match(h, /bag-f k2[^"]*" data-bag-give="[^"]+"[^>]*aria-label="[^"]*좋아해요/); assert.match(h, /bag-use" aria-hidden="true">♥1</, "격자 칸에 ♥ 좋아하는 갈매미 수");
  b.bondGifts = 1; f = B.giftFaces(w, it.id); assert.equal(f.find(o => o.u === b).know, giftTier(b, it.id), "아는 사이면 다 앎");
  const order = f.map(o => (o.know === 2 ? 0 : o.know == null ? 1 : o.know === 1 ? 2 : 3)); assert.deepEqual(order, [...order].sort((x, y) => x - y));
  const bad = dislikedBy(b); if (bad) { w.items[bad.id] = 1; const fb = B.giftFaces(w, bad.id); assert.equal(fb.at(-1).u, b); assert.equal(fb.at(-1).know, 0); assert.match(B.bagViewHtml(w, { sel: bad.id }), /🙅/);
    assert.match(B.bagViewHtml(w, { sel: bad.id, confirm: b.unitId }), /한 번 더/, "싫어하는 갈매미는 한 번 더 눌러야"); }
  { const plain = ITEMS.find(i => i.gift && !i.stampGift && giftTier(b, i.id) === 1); if (plain) { w.items[plain.id] = 1; const hp = B.bagViewHtml(w, { sel: plain.id });
    assert.match(hp, /class="bag-f k1[^"]*"[^>]*>[^]*?<i class="bag-fm" aria-hidden="true">−<\/i>/, "그냥인 얼굴에도 − 표시"); } }
  { const hk = B.bagViewHtml(w, { sel: it.id }); assert.match(hk, /− 그냥/); assert.match(hk, /💔 좋아하는 게 아니면 정이 조금 줄어요/, "정이 줄 수 있다고 알려 줌"); clean(hk, "얼굴 줄"); }
  b.sailing = true; assert.ok(!B.giftFaces(w, it.id).some(o => o.u === b), "배 타고 나간 갈매미는 줄에 없음");
});

test("바로 건네기: World.giveGift와 같은 결과 · 정 상한 · 취향 배우기 · 안에 있으면 건네지 않고 따라가기로", () => {
  const w1 = town(5), w2 = town(5), u1 = w1.units[0], u2 = w2.units[0], it = likedBy(u1);
  for (const w of [w1, w2]) w.items[it.id] = 3;
  const r1 = w1.giveGift(u1, it.id), r2 = B.bagGive(w2, u2, it.id);
  assert.equal(r2.ok, true); assert.deepEqual({ ...r2.r, item: r2.r.item.id }, { ...r1, item: r1.item.id });
  const pick = (w, u) => JSON.stringify({ bond: u.bond, taste: u.taste, fun: u.needs.fun, careAt: u.careAt, items: w.items, keep: w.keep, gifts: u.bondGifts });
  assert.equal(pick(w2, u2), pick(w1, u1));
  // 상한: 정이 가득이면 둘 다 BOND_MAX에서 멈춤
  u1.bond = u2.bond = BOND_MAX - 1; u1.bondGifts = u2.bondGifts = 3; w1.giveGift(u1, it.id); B.bagGive(w2, u2, it.id);
  assert.equal(u1.bond, BOND_MAX); assert.equal(u2.bond, BOND_MAX); assert.equal(pick(w2, u2), pick(w1, u1));
  // 싫어하는 것도 같은 함수(정이 줄어듦 — 값은 bond.js 그대로)
  const bad = dislikedBy(u1); if (bad) { for (const w of [w1, w2]) w.items[bad.id] = 1; const a = w1.giveGift(u1, bad.id), b = B.bagGive(w2, u2, bad.id).r; assert.equal(a.delta, b.delta); assert.equal(u1.bond, u2.bond); }
  // 안에 있음 · 배 · 선물 아님 · 다 씀
  w2.items[it.id] = 1; u2.insideBuildingId = 9; assert.deepEqual(B.bagGive(w2, u2, it.id), { ok: false, why: "inside" }); assert.equal(w2.items[it.id], 1, "건네지 않음");
  u2.insideBuildingId = null; u2.sailing = true; assert.equal(B.bagGive(w2, u2, it.id).why, "sail"); u2.sailing = false;
  assert.equal(B.bagGive(w2, u2, "chair").why, "notGift"); assert.equal(B.bagGive(w2, u2, "firewood").why, "notGift");
  delete w2.items[it.id]; assert.equal(B.bagGive(w2, u2, it.id).why, "none");
  // 넘긴 함수로 건넴(hud는 onGift = giveGift + 고개 젓기 연출)
  w2.items[it.id] = 1; let called = 0; B.bagGive(w2, u2, it.id, (x, k) => { called++; return w2.giveGift(x, k); }); assert.equal(called, 1);
});

test("행동 칸: 재료는 🏚️ 저장고에 넣기 한 번에 · 가구는 🏠 집 고르기(그 가구 열쇠) · 집이 없으면 막힘 · 고른 게 없으면 👆", () => {
  const w = town(); w.items = { firewood: 4, chair: 1, shell: 2 };
  assert.match(B.bagViewHtml(w), /id="bagAct" class="bag-act idle"><span aria-hidden="true">👆<\/span> 물건을 톡 눌러요/);
  let h = B.bagViewHtml(w, { sel: "firewood", wood: { ok: true, have: 4, room: 3, reason: "" } }); assert.match(h, /data-wood="all">🏚️ 저장고에 넣기 3개</); clean(h, "장작");
  assert.match(h, /🏚️ 지금은 3개까지 들어가요/, "다 안 들어가면 까닭");
  assert.ok(!/지금은/.test(B.bagViewHtml(w, { sel: "firewood", wood: { ok: true, have: 4, room: 9, reason: "" } })), "다 들어가면 줄 없음");
  h = B.bagViewHtml(w, { sel: "firewood", wood: { ok: true, have: 4, room: 9, reason: "" }, shake: { wood: 2, gave: 0, left: 4 } }); assert.match(h, /🌲 오늘 나무를 흔들면 4개 더 모아요/); clean(h, "장작 힌트");
  assert.ok(!/🌲 오늘/.test(B.bagViewHtml(w, { sel: "firewood", wood: { ok: true, have: 4, room: 9, reason: "" }, shake: { left: 0 } })));
  h = B.bagViewHtml(w, { sel: "firewood", wood: { ok: false, have: 4, room: 0, reason: "🏚️ 저장고를 지으면 넣을 수 있어요" } }); assert.match(h, /disabled/); assert.match(h, /저장고를 지으면/);
  const houses = [{ id: 7, name: "작은 집", who: "미니", comfort: 3 }, { id: 8, name: "2층집", who: "솔", comfort: 5 }];
  h = B.bagViewHtml(w, { sel: "chair", houses }); assert.match(h, /🏠 어느 집에 놓을까요\?/); assert.match(h, /data-bag-house="7" data-furn="driftChair"/); assert.match(h, /data-bag-house="8" data-furn="driftChair"/);
  assert.match(h, /🏠 집 꾸미기/, "아래에 그냥 꾸미기도"); clean(h, "가구");
  assert.match(B.bagViewHtml(w, { sel: "chair" }), /disabled>🏠 집을 다 지으면 놓아요/);
  assert.match(B.bagViewHtml(w, { sel: "chair", houses }), /class="bag-t on" data-bag-item="chair" aria-pressed="true"/);
  assert.match(B.bagViewHtml({ items: {}, units: [] }), /가방이 비었어요/);
});

test("격자: 이름만 작게 · 개수 배지 · 새로 생김 ✨ · 처음 여는 기기는 새 것 없음", () => {
  const w = town(); w.items = { shell: 10, seaglass: 1, firewood: 8 };
  const h = B.bagViewHtml(w, { fresh: B.bagFresh(w, { shell: 10, firewood: 3 }) });
  assert.match(h, /data-bag-item="shell"[^>]*aria-label="조개껍데기 10개"[^>]*><span class="bag-ic" aria-hidden="true">🐚<\/span><b class="bag-n" aria-hidden="true">10<\/b>/);
  assert.match(h, /class="bag-t new" data-bag-item="seaglass"/); assert.match(h, /class="bag-t new" data-bag-item="firewood"/); assert.ok(!/class="bag-t new" data-bag-item="shell"/.test(h));
  assert.match(h, /aria-label="바다 유리 1개 새로 생김"/); assert.ok(!/data-bag-item="seaglass"[^>]*>[^]*?<b class="bag-n"[^>]*>1</.test(h.slice(h.indexOf('data-bag-item="seaglass"'), h.indexOf('data-bag-item="firewood"'))), "1개면 배지 없음");
  assert.equal(B.bagFresh(w, null).size, 0); assert.deepEqual(B.bagCounts(w), { shell: 10, seaglass: 1, firewood: 8 });
  assert.ok(!/선물, 갈매미를 따라가며 건네요|저장고에 넣어 공사에 써요/.test(h), "읽기만 하던 긴 설명 줄 없음"); clean(h, "격자");
});

test("연결과 글: hud가 누름을 받음 · 바로 건넬 때 카메라가 그 갈매미로 · 가구는 놓기부터 · 안내 글은 짧게 · 알림 글 규칙", () => {
  for (const sel of ["[data-bag-item]", "[data-bag-give]", "[data-bag-donate]", "[data-wood]", "[data-bag-house]"]) assert.ok(hud.includes(`closest?.("${sel}")`), sel);
  assert.match(hud, /this\.onUnitFollow\?\.\(u\);\s*\n\s*if \(f\.why\)/, "건네기 전에 따라가기(카메라)");
  assert.match(hud, /bagGive\(w, u, id, \(x, k\) => this\.onGift \? this\.onGift\(x, k\) : w\.giveGift\(x, k\)\)/, "카드 선물 판과 같은 onGift");
  assert.match(main, /hud\.onDecorate = \(b, furn = null\) => \{[^\n]*roomView\.startPlace\(furn\)/);
  const hint = /bag: "([^"]+)"/.exec(coach)[1]; assert.ok([...hint].length <= 40, hint); assert.ok(!/[·()]/.test(hint));
  for (const [k, f] of Object.entries(B.BAG_SAY)) { const t = f("솔"); assert.ok(!/[·()]/.test(t), k); assert.ok(!/undefined/.test(t)); }
  assert.equal(B.BAG_SAY.inside("솔"), "🏠 솔은 안에 있어요. 나오면 카드의 🎁로 건네요");
});

test("할 일 앱의 「가 볼래요」: 배낭 열쇠에 고를 물건까지 담김 · 다른 앱 열쇠는 그대로 · 건넨 뒤 남은 물고기는 고름 유지", () => {
  const at = { app: "bag", item: "seaglass" }; assert.equal(atKey(at), "a:bag:seaglass"); assert.deepEqual(atParse(atKey(at)), at);
  for (const a of [{ app: "bank" }, { app: "wish" }, { app: "bag" }]) assert.deepEqual(atParse(atKey(a)), a);
  assert.match(hud, /const at = atParse\(g\.dataset\.ngo\)[^\n]*this\.gotoAt\(at\)/, "할 일 앱 단추도 gotoAt으로 → at.item으로 고름");
  assert.ok(!/r\.ok && !\(w\.items\[id\] > 0\)\) this\.bagSel = null/.test(hud), "고름 풀기는 bagEntries로(보물 물고기도 셈)");
  assert.match(hud, /if \(at\.app === "wish"\) this\.moreOpen\.set\("wish\.list", true\);\s*\/\/ 소원 메시지/, "소원 주석은 소원 줄에");
});
