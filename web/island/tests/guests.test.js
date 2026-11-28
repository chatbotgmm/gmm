// 🧳 손님 만들기·바라는 것(world/guests.js · data/guests.js): 같은 씨앗과 배 열쇠 → 같은 손님 · ①은 늘 이미 참 · ②는 지금 할 수 있음 · ③은 지금 별 안 ·
// 이름은 마을 안에서 고유 · 별마다 종류와 모습 나누기 · 다 지은 섬에서도 ②③ 후보가 바닥나지 않음 · 「머무는 동안」 바람이 절반 넘음 · 종류마다 바람·말버릇이 다름 · 글 규칙
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as GU from "../src/world/guests.js";
import { GUEST_KINDS, HOMETOWNS, WISH_TEXT, BUILD_TEXT, GUEST_TEXT, BOAT_TEXT } from "../src/data/guests.js";
import { BUILDINGS } from "../src/data/catalog.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 50; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };
const strip = g => ({ name: g.name, home: g.home, kind: g.kind, form: g.form, wishes: g.wishes.map(x => [x.id, x.arg, x.slot]) });

test("결정성: 같은 섬 씨앗과 배 열쇠 → 같은 손님(이름·고향·종류·모습·바라는 것) · 월드 난수 상태와 상관없음 · 다른 열쇠는 다른 손님", () => {
  const a = fresh(3), b = fresh(3); for (let i = 0; i < 37; i++) b.rnd();                 // b는 월드 난수를 더 써 둠
  for (const w of [a, b]) { w.fame.stars = 2; w.rank = 2; placeNear(w, "market"); placeNear(w, "bench"); }
  const ga = a.boatArrive("2026-11-29", 2).map(strip), gb = b.boatArrive("2026-11-29", 2).map(strip);
  assert.deepEqual(ga, gb);
  const c = fresh(3); c.fame.stars = 2; c.rank = 2; placeNear(c, "market"); placeNear(c, "bench");
  const gc = c.boatArrive("2026-11-30", 2).map(strip); assert.notDeepEqual(gc.map(g => g.name), ga.map(g => g.name), "다른 날 배는 다른 손님");
  assert.notEqual(GU.guestHash(7, "2026-11-29"), GU.guestHash(8, "2026-11-29"), "섬 씨앗마다 다름");
});

test("이름은 주민·지금 손님 모두와 겹치지 않음 · 고향은 목록에서 · 손님 번호는 늘어남", () => {
  const w = fresh(); w.maxGuests = 4; for (const f of ["미니", "꽃"]) w.addGullOfForm(f);
  const list = [...w.boatArrive("2026-11-29", 2), ...w.boatArrive("2026-11-30", 2)], names = [...w.units.map(u => u.name), ...w.guests.map(g => g.name)];
  assert.equal(new Set(names).size, names.length, names.join(","));
  for (const g of list) assert.ok(HOMETOWNS.includes(g.home), g.home);
  assert.deepEqual(list.map(g => g.gid), ["g1", "g2", "g3", "g4"]);
});

test("바라는 것 칸: ①은 고를 때 이미 참(둘러보면 ✓) · ②는 지금 할 수 있고 아직 안 됨 · ③은 지금 별에서 열린 것만 · 묵는 손님 3개, 당일 손님 2개", () => {
  const w = fresh(); w.fame.stars = 1; w.rank = 1; for (const id of ["market", "cafe", "house", "house"]) placeNear(w, id);
  const unlockedNow = id => (BUILDINGS[id].rank || 0) <= w.rank;
  for (let k = 0; k < 40; k++) {
    w.guests.length = 0; const [g] = w.boatArrive(`2026-12-${String(k % 28 + 1).padStart(2, "0")}-${k}`, 1);
    const one = g.wishes.find(x => x.slot === 1); assert.ok(one, "① 하나");
    if (one.id === "see") assert.ok(GU.hasBuilt(w, one.arg), `① ${one.arg}는 마을에 있음`);
    if (one.id === "seeGull") assert.ok(w.units.some(u => (u.form ?? "기본") === one.arg));
    assert.equal(GU.checkWishes(w, { ...g, stayed: 0, wishes: g.wishes.map(x => ({ ...x })) }).some(x => x.slot === 1), false, "내리자마자는 아님");
    assert.ok(GU.checkWishes(w, { ...g, stayed: GU.SEE_SECS, wishes: g.wishes.map(x => ({ ...x })) }).some(x => x.slot === 1), "둘러보면 ✓");
    for (const x of g.wishes.filter(o => o.slot >= 2)) {
      assert.equal(GU.GUEST_WISHES[x.id].done(w, g, x), false, `${x.id}: 고를 때 아직 안 됨`);
      if (x.id === "build") { assert.ok(unlockedNow(x.arg), `${x.arg}는 지금 별에서 지을 수 있음`); assert.ok(!GU.hasBuilt(w, x.arg)); }
    }
    assert.equal(g.wishes.length, g.bed ? 3 : 2, `묵음=${!!g.bed}`);
  }
});

test("다 지은 섬에서도 ②·③ 후보가 3개 이상(머무는 동안 일은 몇 번이고 다시 나옴)", () => {
  const w = fresh(); w.fame.stars = 3; w.rank = 3; w.bank.vault = 1e6;
  for (const id of Object.values(BUILDINGS).filter(d => d.menu !== false && !d.upgradeFrom && !d.forUnit && !d.bridge && !d.pier).map(d => d.id)) placeNear(w, id);
  for (const id of GU.BUILD_CHEAP.concat(GU.BUILD_BIG)) assert.ok(GU.hasBuilt(w, id) || id === "streetlamp", `${id} 지음`);
  const g = { gid: "gx", kind: "traveler", bed: null, wishes: [], stayed: 0 };
  for (const slot of [2, 3]) { const c = GU.wishCandidates(w, g, slot); assert.ok(c.length >= 3, `${slot}: ${c.map(x => x.key)}`); assert.ok(c.filter(x => x.stay).length >= 3, "머무는 동안 일만으로도 3개"); }
});

test("②③은 「머무는 동안」 바람이 절반 넘음 · 종류마다 좋아하는 바람이 더 자주 나옴", () => {
  const w = fresh(); w.fame.stars = 2; w.rank = 2; for (const id of ["market", "cafe", "house", "house", "house", "field", "dock"]) placeNear(w, id);
  w.addGullOfForm("기본", { job: "fisher" }); w.setSeason?.("autumn");
  let stay = 0, all = 0; const byKind = {};
  for (let k = 0; k < 120; k++) {
    w.guests.length = 0; const [g] = w.boatArrive(`s${k}`, 1);
    for (const x of g.wishes.filter(o => o.slot >= 2)) { all++; if (GU.GUEST_WISHES[x.id].stay) stay++; (byKind[g.kind] ||= []).push(x.arg ? `${x.id}:${x.arg}` : x.id); }
  }
  assert.ok(stay / all >= 0.5, `머무는 동안 ${stay}/${all}`);
  // 그 종류가 좋아하는 바람의 몫: 그 종류 손님에게서가 다른 종류 손님에게서보다 큼
  const share = (k, of) => { const likes = new Set(GUEST_KINDS.find(o => o.id === k).likes), l = of.flatMap(o => byKind[o] || []); return l.filter(x => likes.has(x) || likes.has(x.split(":")[0])).length / Math.max(1, l.length); };
  for (const k of ["gourmet", "angler", "photographer"]) if ((byKind[k] || []).length >= 6) { const own = share(k, [k]), rest = share(k, Object.keys(byKind).filter(o => o !== k)); assert.ok(own > rest, `${k}: ${own.toFixed(2)} > ${rest.toFixed(2)}`); }
  assert.ok(Object.keys(byKind).length >= 3, "처음부터 여러 종류");
});

test("별마다 종류와 모습: 처음부터 넷(★1 꽃 손님, ★2 이야기꾼) · ★0~1은 본 모습이 기본뿐이면 모두 기본 · ★2부터 못 본 모습 · ★3부터 자이언트·미니", () => {
  assert.deepEqual(GUEST_KINDS.filter(k => k.from === 0).map(k => k.id), ["traveler", "gourmet", "angler", "photographer"]);
  assert.equal(GUEST_KINDS.length, 6, "★5 「모든 손님 만나기」 6종");
  const kindsAt = s => { const w = fresh(); w.fame.stars = s; const seen = new Set(); for (let k = 0; k < 200; k++) seen.add(GU.guestKind(w, GU.guestRng(7, `k${k}`)).id); return seen; };
  assert.ok(!kindsAt(0).has("gardener") && !kindsAt(0).has("storyteller")); assert.ok(kindsAt(1).has("gardener")); assert.ok(kindsAt(2).has("storyteller"));
  const formsAt = (s, seen = ["기본"]) => { const w = fresh(); w.fame.stars = s; w.formsSeen = new Set(seen); const out = {}; for (let k = 0; k < 400; k++) { const f = GU.guestForm(w, GU.guestRng(7, `f${k}`)); out[f] = (out[f] || 0) + 1; } return out; };
  assert.deepEqual(Object.keys(formsAt(1)), ["기본"], "본 모습이 기본뿐 → 변신을 처음 보는 순간을 손님이 빼앗지 않음");
  const f1 = formsAt(1, ["기본", "물방울"]); assert.ok(f1["물방울"] > 100 && f1["기본"] > 150, JSON.stringify(f1));
  const f2 = formsAt(2); assert.ok(Object.keys(f2).length >= 4, "못 본 보통 모습"); assert.ok(!f2["자이언트"] && !f2["미니"]);
  const f3 = formsAt(3); assert.ok(f3["자이언트"] > 0 && f3["미니"] > 0, JSON.stringify(f3)); assert.ok(f3["자이언트"] < 40);
});

test("종류마다 바람·반응이 다름 · 글 규칙: 바람 글 18자 안쪽·괄호·숫자 없음 · 말풍선은 반말 · 화면 글은 괄호 없고 가운뎃점 적게", () => {
  const likes = GUEST_KINDS.map(k => k.likes.join(",")), arrive = GUEST_KINDS.map(k => k.arrive.join(","));
  assert.equal(new Set(likes).size, GUEST_KINDS.length); assert.equal(new Set(arrive).size, GUEST_KINDS.length);
  for (const k of GUEST_KINDS) {
    for (const id of k.likes) assert.ok(GU.GUEST_WISHES[id.split(":")[0]], `${k.id}: ${id}`);
    for (const t of [...k.arrive, ...k.happy, ...k.leave]) { assert.doesNotMatch(t, /요[!?.~]?$/, `${k.id} 반말: ${t}`); assert.doesNotMatch(t, /[()]/); }
    assert.ok(k.gifts.length >= 2);
  }
  for (const [id, t] of Object.entries(WISH_TEXT)) { assert.ok(t.label.replace("{name}", "").length <= 18, id); assert.doesNotMatch(t.label, /[()\d]/, id); assert.doesNotMatch(t.say, /요[!?.~]?$/, `${id} 말풍선 반말`); }
  for (const [id, t] of Object.entries(BUILD_TEXT)) { assert.ok(t.length <= 18, id); assert.doesNotMatch(t, /[()\d]/); }
  for (const t of [...Object.values(GUEST_TEXT), ...Object.values(BOAT_TEXT)]) { assert.doesNotMatch(t, /[()]/, t); assert.ok((t.match(/·/g) || []).length <= 1, t); }
  assert.doesNotMatch(GUEST_TEXT.dayGuest, /요[!?.~…]*$/, "당일 손님 첫마디도 반말");
});

test("바람 판정: 새 장식 · 장식 둘레 · 새 건물 · 건물 짓기 · 카페는 들르거나 오래 머물면 · 떠날 때 평판(① +1 ② +1 ③ +2 · 반했어요 +1)", () => {
  const w = fresh(); w.fame.stars = 1; w.rank = 1;
  const g = { gid: "g9", kind: "traveler", bed: null, stayed: 0, been: {}, met: {}, wishes: [] };
  const nd = { id: "newDeco", slot: 2 }; GU.GUEST_WISHES.newDeco.init(w, nd); assert.equal(GU.GUEST_WISHES.newDeco.done(w, g, nd), false);
  placeNear(w, "bench"); assert.equal(GU.GUEST_WISHES.newDeco.done(w, g, nd), true);
  const nb = { id: "newBuild", slot: 2 }; GU.GUEST_WISHES.newBuild.init(w, nb); placeNear(w, "market"); assert.equal(GU.GUEST_WISHES.newBuild.done(w, g, nb), true);
  const bd = { id: "build", arg: "cafe", slot: 3 }; assert.equal(GU.GUEST_WISHES.build.done(w, g, bd), false); placeNear(w, "cafe"); assert.equal(GU.GUEST_WISHES.build.done(w, g, bd), true);
  const co = { id: "cocoa", slot: 2 }; assert.equal(GU.GUEST_WISHES.cocoa.done(w, g, co), false); g.been.cafe = true; assert.equal(GU.GUEST_WISHES.cocoa.done(w, g, co), true);
  const dn = { id: "decoNear", slot: 2 }; assert.notEqual(GU.GUEST_WISHES.decoNear.init(w, dn, g, GU.guestRng(1, "x")), false); assert.equal(dn.need, 2);
  const p0 = GU.wishProg(w, g, dn); assert.ok(p0[0] < 2 && p0[1] === 2);
  for (let i = 0; i < 2; i++) placeNear(w, "flowerbed", dn.spot.x, dn.spot.z); assert.equal(GU.GUEST_WISHES.decoNear.done(w, g, dn), true);
  assert.equal(GU.guestRep({ wishes: [{ slot: 1, done: true }, { slot: 2, done: true }, { slot: 3, done: true }], delight: true }), 5, "손님 하나 최대 5");
  assert.equal(GU.guestRep({ wishes: [{ slot: 1, done: true }, { slot: 3, done: false }], delight: false }), 1, "못 이뤄도 벌은 없음");
  assert.match(GU.wishLabel(w, g, { id: "build", arg: "cafe" }).label, /카페/); assert.match(GU.wishLabel(w, g, { id: "see", arg: "market" }).label, /^시장 구경$/);
});
