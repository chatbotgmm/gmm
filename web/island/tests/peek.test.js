// 🚪 들여다보기(카페·병원 안): 안 모양 표(world/interiors.js) · 사건 버퍼(world/peekLog.js) · 안 갈매미 자리·동작(render/peekLife.js). node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS, FURNITURE } from "../src/data/catalog.js";
import { INTERIORS, PEEKABLE, interiorOf, canPeek, walkMap, pathOn, entrySpot, sizeMatches, exhibitsOf } from "../src/world/interiors.js";
import { enterBuilding } from "../src/units/unitBrain.js";
import { DONATE_KINDS } from "../src/world/aquarium.js";
import { BREAD_PRICE } from "../src/world/World.js";
import { PeekLog, PEEK_EVENTS, PEEK_KEEP, peekLine } from "../src/world/peekLog.js";
import { PeekLife, peekRole, PL, ateOf, staffStepH } from "../src/render/peekLife.js";

const placeNear = (w, defId, x0, z0, hits = 1e9) => { for (let r = 3; r < 40; r++) for (let k = 0; k < 64; k++) { const a = k / 64 * 6.28, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r); const q = w.placeBuilding(defId, x, z, 0, null, hits); if (q.ok) return q.building; } return null; };
function town(seed = 5) {
  const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.isNight = false; w.instantBuild = true;
  return { w, u: w.units[0] };
}

test("안 모양 표: 카페·일반병원·종합병원·시장·은행 · 크기는 catalog와 같음 · 가구 id가 있고 방 안 · 모든 자리에 문에서 걸어갈 수 있음", () => {
  assert.deepEqual([...PEEKABLE].sort(), ["aquarium", "bakery", "bank", "bathhouse", "cafe", "clinic", "hospital", "library", "market", "museum", "stage"]);
  assert.equal(interiorOf("house"), null); assert.equal(interiorOf("bank").w, 8); assert.equal(interiorOf("market").w, 6);
  for (const [id, L] of Object.entries(INTERIORS)) {
    assert.ok(sizeMatches(id), `${id} 크기`); assert.ok(BUILDINGS[id]);
    for (const o of L.furniture) { const f = FURNITURE[o.id]; assert.ok(f, o.id); const s = o.rot % 2 ? { w: f.footprint.d, d: f.footprint.w } : f.footprint; assert.ok(o.x >= 0 && o.z >= 0 && o.x + s.w <= L.w && o.z + s.d <= L.d, `${id} ${o.id} 방 안`); }
    const m = walkMap(L), e = entrySpot(L), sp = L.spots;
    const all = [...(sp.staff || []), ...(sp.queue || []), ...(sp.seats || []), ...(sp.stand || []), ...(sp.bedside || []), ...(sp.tub || []), ...(sp.sing || []), ...(sp.shelf || []), ...(L.view || []), sp.serve, sp.cabinet, sp.desk, sp.work].filter(Boolean);
    for (const p of all) assert.ok(pathOn(m, e[0], e[1], p[0], p[1]), `${id} 자리 ${p.slice(0, 2)}에 갈 수 있음`);
    for (const [bx, bz] of sp.beds || []) assert.ok(L.furniture.some(o => o.id === "bed" && o.x === bx && o.z === bz), `${id} 침대 칸`);
  }
});

test("들여다보기는 저장을 바꾸지 않음: 공공 건물 b.interior는 그대로 · F.room을 안 부름 · 저장 JSON 같음 · 다 지은 건물만", () => {
  const { w, u } = town(); w.instantBuild = false; const site = placeNear(w, "cafe", u.x, u.z, 0); assert.equal(canPeek(w, site), false, "공사 중이면 못 봄"); w.removeBuilding(site.id); w.instantBuild = true;
  const cafe = placeNear(w, "cafe", u.x, u.z), cl = placeNear(w, "clinic", u.x - 6, u.z - 6), bank = [...w.buildings.values()].find(b => b.defId === "bank");
  assert.ok(canPeek(w, cafe) && canPeek(w, cl) && canPeek(w, bank), "다 지은 은행도 볼 수 있음(2단계)");
  const j0 = JSON.stringify(w.serialize()), i0 = JSON.stringify(cafe.interior ?? null);
  const log = new PeekLog(); log.attach(w); const life = new PeekLife(interiorOf("cafe"), "cafe");
  for (let k = 0; k < 5; k++) { life.sync(w.units.filter(o => o.insideBuildingId === cafe.id), { kind: "cafe", bar: null, queue: [] }, log.of(cafe.id)); life.step(0.1); }
  assert.equal(JSON.stringify(cafe.interior ?? null), i0); assert.equal(JSON.stringify(w.serialize()), j0, "저장 그대로");
});

test("사건 버퍼: 듣는 알림만 · 건물마다 최근 PEEK_KEEP개 · 새 마을이면 비움 · 알림이 없으면 사건도 없음(가짜 활동 없음)", () => {
  const { w, u } = town(); const cafe = placeNear(w, "cafe", u.x, u.z), log = new PeekLog(); log.attach(w); log.attach(w);
  assert.equal(log.of(cafe.id).length, 0);
  for (let k = 0; k < 120; k++) w.update(0.1);
  assert.equal(log.of(cafe.id).length, 0, "아무 일도 없으면 빈 버퍼");
  for (let k = 0; k < PEEK_KEEP + 3; k++) w.emit("cocoa", { u, price: 2, b: cafe, barista: null });
  const ev = log.of(cafe.id); assert.equal(ev.length, PEEK_KEEP, "최근 것만"); assert.equal(ev.filter(e => e.ev === "cocoa").length, PEEK_KEEP);
  assert.equal(log.after(cafe.id, ev.at(-2).id).length, 1);
  w.emit("healed", { u, where: "home" }); assert.equal(log.of(cafe.id).length, PEEK_KEEP, "집에서 나은 건 안 셈");
  w.emit("tax", { u, b: cafe }); assert.ok(log.of(cafe.id).every(e => e.ev in PEEK_EVENTS));
  assert.equal(peekLine({ ev: "cocoa", name: "꽃", by: "목수" }), "꽃이 목수에게 코코아를 받았어요");
  assert.equal(peekLine({ ev: "medicine", name: "기본" }), "기본이 약을 먹었어요");
  const w2 = town(6).w; log.attach(w2); assert.equal(log.of(cafe.id).length, 0, "새 마을이면 비움");
  w.emit("cocoa", { u, price: 2, b: cafe }); assert.equal(log.of(cafe.id).length, 0, "예전 마을 알림은 버림");
});

test("실제 시뮬 사건: 바리스타 줄·한 잔·의사 약이 버퍼에 쌓임 · 줄 선 손님 → 줄 자리 · 바리스타 → 카운터 뒤 · 환자 → 침대", () => {
  const { w, u } = town(5); w.setSeason("winter"); w.setWeather("snow"); w.weather.t = 1e9; w.snow = 1;
  const h = [...w.buildings.values()].find(b => BUILDINGS[b.defId].house); h.owner = null; u.home = null;
  const bar = w.addUnitByName("목수"); for (const o of w.units) { o.full = 90; o.needs.energy = 90; }
  const cafe = placeNear(w, "cafe", u.x, u.z); w.setBarista(cafe.id, bar.unitId); const log = new PeekLog(); log.attach(w);
  u.coins = 10; u.bodyT = 38.95; u.state = "Idle"; u.timer = 0; bar.bodyT = 40; bar.state = "Idle"; bar.timer = 0.5; bar.home = null;
  const life = new PeekLife(interiorOf("cafe"), "cafe"); let sawQ = false, sawStaff = false;
  for (let t = 0; t < 240 && !log.of(cafe.id).some(e => e.ev === "serve"); t += 0.1) {
    for (const o of w.units) o.full = 90; w.update(0.1);
    const inside = w.units.filter(o => o.insideBuildingId === cafe.id), ctx = { kind: "cafe", bar: w.baristaIn(cafe), queue: w.units.filter(o => o.insideBuildingId === cafe.id && o.cafeWait != null) };
    life.sync(inside, ctx, log.of(cafe.id)); life.step(0.1);
    const G = life.get(u.unitId); if (G?.role === "queue") { sawQ = true; assert.deepEqual(G.home, interiorOf("cafe").spots.queue[0]); }
    const B = life.get(bar.unitId); if (B?.role === "staff") { sawStaff = true; assert.deepEqual(B.home, interiorOf("cafe").spots.staff[0]); }
  }
  const evs = log.of(cafe.id).map(e => e.ev); assert.ok(evs.includes("cafeQueue") && evs.includes("cocoa") && evs.includes("serve"), evs.join(","));
  assert.ok(sawQ && sawStaff);
  assert.deepEqual(peekRole({ sick: { kind: "cold" } }, { kind: "clinic", doc: null }), { role: "bed", icon: "🤒", label: "누워 쉬는 중" });
  assert.equal(peekRole({ sick: { kind: "cold", med: true } }, { kind: "clinic" }).icon, "💊");
  const d = {}; assert.equal(peekRole(d, { kind: "clinic", doc: d }).role, "staff");
});

test("보이는 갈매미 상한(폰 8): 일꾼·줄이 먼저 · 나머지는 hidden 수 · 처음 열 때 있던 갈매미는 제자리 · 지난 사건은 다시 안 함", () => {
  const L = interiorOf("cafe"), life = new PeekLife(L, "cafe"); assert.equal(life.max, PL.PHONE_MAX);
  const us = Array.from({ length: 11 }, (_, i) => ({ unitId: "u" + i, name: "g" + i, insideAct: "warm", bodyT: 39 }));
  const bar = us[10]; bar.insideAct = "barista"; const q = us[9]; q.cafeWait = 1;
  life.skipTo([{ id: 3 }]); life.sync(us, { kind: "cafe", bar, queue: [q] }, [{ id: 2, ev: "cocoa", uId: "u0", say: "x" }, { id: 3, ev: "serve", uId: "u10", say: "y" }]);
  assert.equal(life.g.size, 8); assert.equal(life.hidden, 3); assert.ok(life.get("u10") && life.get("u9"), "바리스타·줄 손님은 꼭 보임");
  const B = life.get("u10"); assert.equal(B.x, L.spots.staff[0][0]); assert.equal(B.sayT, 0, "지난 사건 말풍선 없음");
  life.sync(us, { kind: "cafe", bar, queue: [q] }, [{ id: 4, ev: "serve", uId: "u10", to: "u9", say: "☕ 나왔어요" }]);
  life.step(0.1); life.step(0.1); assert.equal(B.say, "☕ 나왔어요", "카운터 뒤(제자리)에서 말함"); assert.ok(B.sayT > 0); assert.equal(B.anim, "Attack", "한 잔 내리는 몸짓 한 번");
  life.sync(us.slice(0, 2), { kind: "cafe", bar: null, queue: [] }, []); const gone = life.get("u10"); assert.ok(gone.leaving, "나간 갈매미는 문으로 걸어감");
  for (let k = 0; k < 60; k++) life.step(0.1); assert.equal(life.get("u10"), undefined);
});

test("막 들어온 바리스타: 내림 사건은 카운터 뒤에 닿은 뒤에 말풍선(문 앞에서 「나왔어요」 하지 않음)", () => {
  const L = interiorOf("cafe"), life = new PeekLife(L, "cafe"), bar = { unitId: "b", name: "목수", insideAct: "barista" }, c = { unitId: "c", name: "꽃", insideAct: "warm", bodyT: 39, cafeWait: 1 };
  life.sync([c], { kind: "cafe", bar: null, queue: [c] }, []);                    // 처음 열 때: 손님만
  life.sync([c, bar], { kind: "cafe", bar, queue: [c] }, [{ id: 1, ev: "serve", uId: "b", to: "c", say: "☕ 나왔어요" }]);
  const B = life.get("b"), [hx, hz] = L.spots.staff[0]; assert.ok(Math.hypot(B.x - hx, B.z - hz) > 1, "문에서 들어옴");
  life.step(0.1); assert.equal(B.sayT, 0, "아직 걸어가는 중이면 말 안 함");
  for (let k = 0; k < 200 && !(B.sayT > 0); k++) life.step(0.1);
  assert.equal(B.say, "☕ 나왔어요"); assert.ok(Math.hypot(B.x - hx, B.z - hz) < 0.1, "카운터 뒤에서 말함");
  // 카운터에 닿기 전에 시뮬에서 나가도 그 사건의 말풍선은 띄움
  const l2 = new PeekLife(L, "cafe"); l2.sync([c], { kind: "cafe", bar: null, queue: [c] }, []);
  l2.sync([c, bar], { kind: "cafe", bar, queue: [c] }, [{ id: 1, ev: "serve", uId: "b", to: "c", say: "☕ 나왔어요" }]); l2.step(0.1);
  l2.sync([c], { kind: "cafe", bar: null, queue: [] }, []); assert.equal(l2.get("b").say, "☕ 나왔어요"); assert.ok(l2.get("b").sayT > 0);
});

test("약: 바삐 걷는 의사는 환자가 침대에 누운 뒤에 「이 약 먹어요」(빈 침대에 말하지 않음)", () => {
  const L = interiorOf("clinic"), life = new PeekLife(L, "clinic"), doc = { unitId: "d", name: "꽃", insideAct: "doctor" }, pt = { unitId: "p", name: "기본", insideAct: "sick", sick: { kind: "cold", med: false } };
  life.sync([doc], { kind: "clinic", doc }, []);                                  // 처음 열 때: 의사만
  pt.sick.med = true; life.sync([doc, pt], { kind: "clinic", doc }, [{ id: 1, ev: "clinicVisit", uId: "p", say: "🏥 접수했어요" }, { id: 2, ev: "medicine", uId: "p", say: "💊 약값 🪙4" }]);
  const D = life.get("d"), P = life.get("p"); let saidAt = null;
  for (let k = 0; k < 400 && saidAt == null; k++) { life.step(0.05); if (D.say === "💊 이 약 먹어요" && D.sayT > 0) saidAt = { busy: life.busy("p"), pose: P.pose }; }
  assert.ok(saidAt, "말함"); assert.equal(saidAt.busy, false, "환자가 자리에 닿은 뒤"); assert.equal(saidAt.pose, "bed");
});

// ---- 3단계: 들르는 곳(베이커리·도서관·목욕탕·야외공연장·박물관) + 수족관
test("3단계 알림: 빵 한 조각은 bread 사건(값·금고는 예전과 같음) · 들르는 곳에 들어오면 visitIn · 빵을 못 사면 bread 없음", () => {
  const { w, u } = town(); const bk = placeNear(w, "bakery", u.x, u.z), lib = placeNear(w, "library", u.x + 6, u.z + 6), log = new PeekLog(); log.attach(w);
  assert.ok(canPeek(w, bk) && canPeek(w, lib));
  const j0 = JSON.stringify(bk.interior ?? null);
  u.coins = 5; u.full = 50; const v0 = w.bank.vault; enterBuilding(u, bk, () => 0.5, w);
  assert.equal(u.coins, 5 - BREAD_PRICE); assert.equal(w.bank.vault, v0 + BREAD_PRICE, "빵 값은 금고로(예전과 같음)");
  const ev = log.of(bk.id).map(e => e.ev); assert.deepEqual(ev, ["bread"], "빵을 산 갈매미는 bread 하나(visitIn 말풍선과 겹치지 않게)");
  assert.equal(log.of(bk.id)[0].say, `🥐 빵 한 조각 🪙${BREAD_PRICE}`);
  const o = w.addUnitByName("꽃"); o.coins = 0; o.full = 50; enterBuilding(o, bk, () => 0.5, w);
  assert.deepEqual(log.of(bk.id).map(e => e.ev), ["bread", "visitIn"], "돈이 없으면 빵 없이 들어옴만");
  enterBuilding(w.addUnitByName("목수"), lib, () => 0.5, w); assert.equal(log.of(lib.id).at(-1).say, "📚 책 읽으러 왔어요");
  assert.equal(peekLine({ ev: "bread", name: "꽃" }), "꽃이 빵을 한 조각 샀어요");
  assert.equal(JSON.stringify(bk.interior ?? null), j0, "b.interior 그대로(F.room 안 씀)");
});
test("3단계 빵 먹는 중: 이번에 들어와 실제로 산 갈매미만(나갔다가 빵 없이 다시 들어오면 빵 구경)", () => {
  const { w, u } = town(); const bk = placeNear(w, "bakery", u.x, u.z), log = new PeekLog(); log.attach(w);
  u.coins = 5; u.full = 50; enterBuilding(u, bk, () => 0.5, w);
  const o = w.addUnitByName("꽃"); o.coins = 0; o.full = 50; enterBuilding(o, bk, () => 0.5, w);
  assert.deepEqual([...ateOf(log.of(bk.id))], [u.unitId], "산 갈매미만");
  u.full = 99; enterBuilding(u, bk, () => 0.5, w);                                  // 배가 불러 이번엔 안 삼(진짜 buyBread가 false)
  assert.equal(log.of(bk.id).at(-1).ev, "visitIn"); assert.equal(ateOf(log.of(bk.id)).size, 0, "다시 들어와 못 샀으면 빵 먹는 중이 아님");
  assert.equal(peekRole(u, { kind: "bakery", ate: ateOf(log.of(bk.id)) }).label, "빵 구경하는 중");
});

test("3단계 자리: 목욕탕 체온(진짜 bodyT) · 공연장은 둘 이상일 때만 노래 · 박물관·수족관은 기증한 물고기만", () => {
  assert.deepEqual(peekRole({ bodyT: 38.5, insideAct: "warm" }, { kind: "bath" }), { role: "tub", icon: "🥶", label: "탕에서 몸 녹이는 중" });
  assert.equal(peekRole({ bodyT: 39.8 }, { kind: "bath" }).icon, "♨️");
  assert.equal(peekRole({ bodyT: 40 }, { kind: "bath" }).label, "탕에서 기운 차리는 중");
  assert.equal(peekRole({}, { kind: "stage", n: 1 }).role, "seat", "혼자면 노래 안 함");
  assert.equal(peekRole({}, { kind: "stage", n: 2 }).role, "sing");
  assert.equal(peekRole({ sick: { kind: "cold" } }, { kind: "stage", n: 3 }).role, "seat", "아픈 갈매미는 노래 안 함");
  assert.equal(peekRole({ insideAct: "warm", bodyT: 38.5 }, { kind: "aquarium", exhibits: [] }).icon, "🥶", "수족관에서 몸 녹이는 갈매미는 그대로");
  assert.equal(peekRole({ unitId: "a" }, { kind: "bakery", ate: new Set(["a"]) }).icon, "🥐"); assert.equal(peekRole({ unitId: "b" }, { kind: "bakery", ate: new Set(["a"]) }).icon, "😊");
  assert.deepEqual(exhibitsOf("museum", {}, DONATE_KINDS), [], "기증이 없으면 전시도 없음");
  const don = { tuna: true, crab: true, anchovy: true }, ex = exhibitsOf("museum", don, DONATE_KINDS);
  assert.deepEqual(ex.map(e => e.fish.id), ["tuna", "crab"], "기증한 희귀 물고기만(흔한 물고기는 기증 안 됨)");
  assert.equal(peekRole({}, { kind: "museum", exhibits: [] }).role, "seat"); assert.equal(peekRole({}, { kind: "museum", exhibits: ex }).role, "view");
  const L = interiorOf("museum"), life = new PeekLife(L, "museum"), us = [{ unitId: "a", name: "꽃" }, { unitId: "b", name: "기본" }];
  life.sync(us, { kind: "museum", n: 2, exhibits: ex }, []);
  assert.deepEqual([...life.g.values()].map(G => G.label).sort(), ["꽃게 구경 중", "참치 구경 중"], "서로 다른 진열대 앞");
  assert.deepEqual(life.get("a").home, ex[0].spot);
});

test("3단계 공연장: 두 번째가 들어오면 무대로 올라가 노래(말풍선 한 번) · 나가는 갈매미는 👋", () => {
  const L = interiorOf("stage"), life = new PeekLife(L, "stage"), a = { unitId: "a", name: "꽃" }, b = { unitId: "b", name: "기본" };
  life.sync([a], { kind: "stage", n: 1 }, []); assert.equal(life.get("a").role, "seat");
  life.sync([a, b], { kind: "stage", n: 2 }, []); const A = life.get("a"); assert.equal(A.role, "sing"); assert.equal(A.say, "🎵 같이 노래해요");
  assert.deepEqual(A.home, L.spots.sing[0]);
  for (let k = 0; k < 200; k++) life.step(0.05);
  assert.ok(Math.hypot(A.x - A.home[0], A.z - A.home[1]) < 0.05, "무대 자리에 닿음");
  let hop = false; for (let k = 0; k < 80; k++) { life.step(0.05); if (A.anim === "Jump") hop = true; } assert.ok(hop, "노래하며 폴짝");
  life.sync([a], { kind: "stage", n: 1 }, []); assert.equal(A.role, "seat", "혼자 남으면 객석으로");
  const B = life.get("b"); assert.ok(B.leaving); assert.equal(life.iconOf(B), "👋");
});

test("3단계 저장: 들여다보기 전후 저장 JSON 같음(목욕탕·수족관·박물관)", () => {
  const { w, u } = town(); const bh = placeNear(w, "bathhouse", u.x, u.z), aq = placeNear(w, "aquarium", u.x - 7, u.z), ms = placeNear(w, "museum", u.x + 7, u.z - 7);
  w.donated.tuna = true; const j0 = JSON.stringify(w.serialize()), log = new PeekLog(); log.attach(w);
  for (const [b, k] of [[bh, "bath"], [aq, "aquarium"], [ms, "museum"]]) { assert.ok(canPeek(w, b)); const life = new PeekLife(interiorOf(b.defId), k); life.sync(w.units.filter(o => o.insideBuildingId === b.id), { kind: k, n: 0, exhibits: exhibitsOf(b.defId, w.donated, DONATE_KINDS) }, log.of(b.id)); life.step(0.1); }
  assert.equal(JSON.stringify(w.serialize()), j0);
});

test("🧑‍🍳 당번은 당번처럼: 근무 내내 카운터·창구 뒤 제자리에 서서 손님 쪽을 봄(Idle · 앉기·돌아다니기 없음) · 손님이 오면 잠깐 그쪽을 봤다가 돌아옴(벽 쪽으론 안 돎)", () => {
  for (const kind of ["cafe", "market", "bank", "clinic"]) {
    const L = interiorOf(kind), life = new PeekLife(L, kind), s = { unitId: "s", name: "당번", insideAct: { cafe: "barista", market: "keeper", bank: "banker", clinic: "doctor" }[kind] };
    const ctx = (q = []) => kind === "clinic" ? { kind, doc: s } : { kind, bar: s, queue: q };
    life.sync([s], ctx(), []); const S = life.get("s"), home = L.spots.staff[0];
    for (let k = 0; k < 300; k++) { life.step(0.1); if (k % 10 === 0) life.sync([s], ctx(), []); }
    assert.equal(S.role, "staff", kind); assert.ok(Math.hypot(S.x - home[0], S.z - home[1]) < 0.01, `${kind}: 제자리`); assert.equal(S.anim, "Idle", `${kind}: 서 있음`); assert.equal(S.pose, "stand");
    assert.ok(Math.abs(S.yaw - home[2]) < 0.01, `${kind}: 제자리 방향`); assert.ok(Math.cos(home[2]) > 0, `${kind}: 앞(손님·카메라) 쪽을 봄 — 벽을 보지 않음`);
    if (kind === "clinic") continue;
    const c = { unitId: "c", name: "손님", insideAct: "deal", deal: { kind: "sell" }, cafeWait: 1 };   // 손님이 문에서 들어옴 → 당번이 그쪽을 봄
    life.sync([s, c], ctx([c]), []); assert.equal(S.look?.id, "c", `${kind}: 들어온 손님을 봄`);
    let maxOff = 0; for (let k = 0; k < 12; k++) { life.step(0.1); maxOff = Math.max(maxOff, Math.abs(S.yaw - home[2])); }
    assert.ok(maxOff > 0.1 && maxOff <= PL.LOOK_MAX + 1e-6, `${kind}: 고개만 살짝(${maxOff.toFixed(2)})`); assert.ok(Math.hypot(S.x - home[0], S.z - home[1]) < 0.01, "자리는 그대로");
    for (let k = 0; k < 60; k++) life.step(0.1); assert.equal(S.look, null); assert.ok(Math.abs(S.yaw - home[2]) < 0.02, `${kind}: 다시 제자리 방향`);
    const C = life.get("c"); assert.ok(Math.hypot(C.x - home[0], C.z - home[1]) > 1.2, `${kind}: 손님은 카운터 앞 줄(당번과 안 겹침)`);
  }
});

test("🧑‍🍳 작은 당번은 카운터 뒤 발판에 올라섬(얼굴이 카운터 위로) · 보통·큰 갈매미는 발판 없음 · 카운터 없는 자리(병원 가운데)도 없음", () => {
  for (const kind of ["cafe", "market", "bank"]) { const L = interiorOf(kind), h = staffStepH(L, L.spots.staff[0], 0.27);
    assert.ok(h > 0.3 && h <= PL.STEP_MAX, `${kind} 미니 ${h}`); assert.equal(staffStepH(L, L.spots.staff[0], 0.91), 0); assert.equal(staffStepH(L, L.spots.staff[0], 1.37), 0);
    assert.ok(0.27 + h > 0.62, "머리가 카운터 위"); }
  assert.equal(staffStepH(interiorOf("clinic"), interiorOf("clinic").spots.staff[0], 0.27), 0);
});
