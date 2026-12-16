// 사용자 모델 15개(2026-12-05): 카탈로그 정리 · 모델 단계 파일(4k·2k·1k)과 갤러리 사진 · 별 해금 · 역할(게스트하우스 손님 침대 · 가구가게 · 들르는 곳 · 랜턴 전기 ·
// 도장가게·소환의 광장 바로 열기 · 기상 관측소 다음 날씨 · 역할 카드). node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { unlockOf } from "../src/world/fame.js";
import * as GU from "../src/world/guests.js";
import * as PW from "../src/world/power.js";
import { feeOf, FEE } from "../src/world/bank.js";
import { bldKindOf, roleCardOf, roleTapApp, forecastOf } from "../src/ui/bldView.js";
import { enterBuilding } from "../src/units/unitBrain.js";
import { galleryShows } from "../src/ui/hudParts.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const NEW = ["lantern2", "bakery", "stampShop", "guestHouse", "summonPlaza", "furnitureShop", "library", "bathhouse", "stage", "weatherStation", "townHall", "museum", "embassy", "tradePort", "airshipDock"];
const NAMES = { lantern2: "랜턴", bakery: "베이커리", stampShop: "도장가게", guestHouse: "게스트하우스", summonPlaza: "소환의 광장", furnitureShop: "가구가게", library: "도서관",
  bathhouse: "목욕탕", stage: "야외공연장", weatherStation: "기상 관측소", townHall: "마을회관", museum: "박물관", embassy: "외교대사관", tradePort: "무역 항구", airshipDock: "비행선 승강장" };
const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 50; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };

test("카탈로그: 15개 모두 있음 · 이름 = 사용자 파일 이름 · 모델 경로 {T} · 칸·높이·재료·설계비가 기존 건물과 비슷한 범위", () => {
  for (const id of NEW) {
    const d = BUILDINGS[id]; assert.ok(d, id); assert.equal(d.id, id); assert.equal(d.name, NAMES[id]);
    assert.match(d.asset, /^assets\/props\/[a-z0-9_]+_\{T\}\.glb$/, id);
    assert.ok(d.footprint.w >= 1 && d.footprint.w <= 5 && d.footprint.d >= 1 && d.footprint.d <= 5, id);
    assert.ok(d.height > 0.5 && d.height <= 5.1, `${id} 높이 ${d.height}: 우체국 5.1 m 이하`);
    assert.ok(Object.values(d.cost).every(n => n >= 1 && n <= 5), id);   // 상한 5: 원자재 쌓임 고치기로 rank1+ 건물 돌·철 ×1.5(마을회관·박물관·외교대사관·소환의 광장 돌 3 → 5)
    assert.ok(FEE[id] > 0 && feeOf(id) === FEE[id], `${id} 설계비 표`);
    assert.ok(d.footprint.w % 2 === 1, `${id}: 폭이 홀수(문 칸이 모델 가운데 — modelShift 없이)`);
    if (!d.deco) assert.ok(d.role?.line && !/[()·]/.test(d.role.line), `${id} 카드 한 줄(괄호·가운뎃점 없이): ${d.role?.line}`);
  }
});

test("모델 단계 파일 4k·2k·1k와 갤러리 사진이 모두 있음 · 1k가 가장 작음 · 압축 없는 glb(로더에 meshopt가 없어도 읽힘)", () => {
  for (const id of NEW) {
    const sz = ["4k", "2k", "1k"].map(t => { const p = path.join(ROOT, BUILDINGS[id].asset.replace("{T}", t)); assert.ok(fs.existsSync(p), p); return fs.statSync(p).size; });
    assert.ok(sz[0] > sz[1] && sz[1] > sz[2], `${id} ${sz}`);
    const b = fs.readFileSync(path.join(ROOT, BUILDINGS[id].asset.replace("{T}", "1k"))), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    assert.ok(!(j.extensionsUsed || []).includes("EXT_meshopt_compression"), `${id}: meshopt 없음`);
    assert.ok(fs.existsSync(path.join(ROOT, "assets/thumbs", `${id}.webp`)), `${id} 사진`);
  }
  const b = fs.readFileSync(path.join(ROOT, "assets/props/lantern2_1k.glb")), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  assert.equal(j.materials[0].name, "lampBody", "랜턴 유리 = 가로등과 같은 발광 재질 이름"); assert.ok(j.materials[0].emissiveTexture); assert.equal(j.materials[0].extras.lamp.length, 3);
});

test("별 해금: ★0엔 랜턴 하나만 새로(지금은 건설 목록에 없음) · ★1 넷 · ★2 다섯(가구가게 포함) · ★3 다섯", () => {
  const at = n => NEW.filter(id => (BUILDINGS[id].rank || 0) === n);
  assert.deepEqual(at(0), ["lantern2"]);
  assert.deepEqual(at(1), ["bakery", "stampShop", "guestHouse", "summonPlaza"]);
  assert.deepEqual(at(2), ["furnitureShop", "library", "bathhouse", "stage", "weatherStation"]);
  assert.deepEqual(at(3), ["townHall", "museum", "embassy", "tradePort", "airshipDock"]);
  for (const n of [1, 2, 3]) for (const id of at(n)) assert.ok(unlockOf(n).includes(id), `★${n} 새로 생긴 것에 ${id}`);
  const w = fresh(); w.rank = 1; w.fame.stars = 1; const c = w.center; let spot = null;
  for (let r = 2; r < 30 && !spot; r++) for (let dz = -r; dz <= r && !spot; dz++) for (let dx = -r; dx <= r && !spot; dx++) { const x = Math.floor(c.x) + dx, z = Math.floor(c.z) + dz; if (/별/.test(w.check("bakery", x, z, 0).reason || "") === false && w.check("streetlamp", x, z, 0).ok) { w.rank = 0; w.fame.stars = 0; if (/별 1개/.test(w.check("bakery", x, z, 0).reason || "")) spot = [x, z]; w.rank = 1; w.fame.stars = 1; } }
  assert.ok(spot, "★0이면 베이커리 자리에 「별 1개 마을이 되면」"); w.rank = 0; w.fame.stars = 0;
  const lt = w.check("lantern2", spot[0], spot[1], 0); assert.ok(!lt.ok && /문 옆/.test(lt.reason), "랜턴은 이제 따로 못 지음(벽 등불로만, data/wallLanterns.js)");
});

test("게스트하우스: 손님 침대 3 · 갈매미 집 자리를 안 씀 · 새 손님은 게스트하우스부터 · 넷째는 빈 집이나 당일 · 방 꾸미기 바람은 안 나옴", () => {
  const w = fresh(); w.fame.stars = 1; w.rank = 1; w.maxGuests = 5;
  const inn = placeNear(w, "guestHouse"); assert.ok(inn && w.isDone(inn));
  const free0 = GU.bedsFree(w); assert.ok(GU.innFree(w) === 3 && free0 >= 3, `침대 ${free0}`);
  const gs = [...w.boatArrive("2026-12-05", 2), ...w.boatArrive("2026-12-06", 2)]; GU.assignBeds(w);
  const inInn = w.guests.filter(g => g.bed === inn.id); assert.equal(inInn.length, 3, gs.map(g => g.bed).join(","));
  assert.equal(GU.innFree(w), 0); assert.equal(inn.guest ?? null, null, "게스트하우스는 b.guest 한 칸을 안 씀");
  for (const g of inInn) assert.ok(!g.wishes.some(x => x.id === "bedFurni"), "게스트하우스 손님에겐 가구 바람 없음");
  const info = w.summonInfo(); assert.ok(info, "소환 셈은 그대로(집 자리는 보통 집만)");
});

test("가구가게: 잡화점 없이도 가구를 팖(옷은 잡화점만) · 집에서 가까운 가게", () => {
  const w = fresh(); w.fame.stars = 2; w.rank = 2;
  const u = w.units[0], home = placeNear(w, "house"); u.home = home.id; home.owner = u.unitId; u.coins = 50;
  assert.equal(w.furnShopB(u), null); assert.equal(w.buyFurniture(u, "chair"), false, "가게가 없으면 못 삼");
  const fs1 = placeNear(w, "furnitureShop"); assert.ok(fs1); assert.equal(w.furnShopB(u), fs1);
  assert.equal(w.shopB(), null, "가구가게는 잡화점(옷) 노릇은 안 함");
  const v0 = w.bank.vault; assert.ok(w.buyFurniture(u, "chair")); assert.equal(u.coins, 44); assert.equal(w.bank.vault - v0, 6);
  assert.equal(w.buyClothes(u, "scarf"), false, "옷은 잡화점에서만");
  assert.equal(bldKindOf(fs1, w), "role"); const card = roleCardOf(fs1, w); assert.match(card.parts.join(""), /의자/);
});

test("들르는 곳: 누구나 들어감 · 안에서 재미·친구·기력·체온이 오름 · 들어갈 때 성장 키 · 베이커리 빵 한 조각은 🪙1 → 금고", () => {
  const w = fresh(); w.fame.stars = 3; w.rank = 3; const u = w.units[0];
  for (const id of ["bakery", "library", "bathhouse", "stage", "museum"]) {
    const b = placeNear(w, id); assert.ok(b, id); assert.ok(w.canEnter(u, b), `${id}에 들어감`);
  }
  const stage = [...w.buildings.values()].find(b => b.defId === "stage");
  u.needs.fun = 10; u.needs.social = 10; u.disp = "sea"; u.evo = null; const g0 = u.growth?.social || 0;
  enterBuilding(u, stage, () => 0.5, w); assert.ok((u.growth?.social || 0) > g0, "야외공연장: 친구 성장 키");
  for (let i = 0; i < 20; i++) w.update(0.1);
  assert.ok(u.needs.fun > 10 && u.needs.social > 10, `재미 ${u.needs.fun} 친구 ${u.needs.social}`);
  const bak = [...w.buildings.values()].find(b => b.defId === "bakery"), u2 = w.units[0];
  u2.insideBuildingId = null; u2.coins = 3; u2.full = 50; const v0 = w.bank.vault;
  enterBuilding(u2, bak, () => 0.5, w); assert.equal(u2.coins, 2); assert.equal(u2.full, 58); assert.equal(w.bank.vault - v0, 1);
  u2.insideBuildingId = null; u2.coins = 0; u2.full = 50; enterBuilding(u2, bak, () => 0.5, w); assert.equal(u2.full, 50, "돈이 없으면 구경만");
});

test("예전 저장에 있던 랜턴: 가로등처럼 전기가 있어야 켜짐(전기 없음 배지 · 불빛 곁)", () => {
  const w = fresh(); const l = placeNear(w, "lantern2"); assert.ok(l);
  assert.ok(PW.usesPower(BUILDINGS.lantern2)); assert.ok(PW.powerOpen(w), "랜턴을 놓으면 전기 안내가 열림"); assert.ok(PW.lacksPower(w, l), "풍차가 없으면 전기 없음");
  const u = w.units[0]; u.insideBuildingId = null; u.x = l.door.x + 0.5; u.z = l.door.z + 0.5; assert.ok(w.nearLight(u));
});

test("역할 카드 · 바로 열기: 도장가게·소환의 광장은 카드 없이 그 화면 · 다른 건물은 한 줄 + 단추 · 짓는 중엔 공사장 카드", () => {
  const w = fresh(); w.fame.stars = 3; w.rank = 3;
  const st = placeNear(w, "stampShop"), sp = placeNear(w, "summonPlaza"), th = placeNear(w, "townHall"), ws = placeNear(w, "weatherStation"), ad = placeNear(w, "airshipDock");
  assert.equal(roleTapApp(st, w), "stamp"); assert.equal(roleTapApp(sp, w), "summon");
  assert.equal(roleTapApp(st, w, "build"), null, "건설 모드에선 안 엶"); assert.equal(roleTapApp(th, w), null, "마을회관은 카드");
  const c = roleCardOf(th, w); assert.match(c.title, /마을회관/); assert.match(c.parts.join(""), /data-app="mon"/);
  const f = forecastOf(w); assert.ok(f.next.length >= 2 && f.next.reduce((a, x) => a + x.p, 0) >= 97, JSON.stringify(f));
  assert.match(roleCardOf(ws, w).parts.join(""), /다음 맑음|다음 흐림|다음 비/);
  assert.match(roleCardOf(ad, w).parts.join(""), /비행선으로 받아요/); assert.match(roleCardOf(ad, w).parts.join(""), /data-app="parcel"/, "비행선 승강장 → 🎈 하늘 택배 앱(#104)");
  const s2 = placeNear(w, "library"); s2.hits = 0; assert.ok(!w.isDone(s2)); assert.equal(bldKindOf(s2, w), "site"); assert.equal(roleTapApp(st, w), "stamp");
  st.hits = 0; assert.equal(roleTapApp(st, w), null, "짓는 중인 도장가게는 공사장 카드");
});

test("갤러리: ★0엔 새 건물 중 ★1 넷만 보임(잠금 카드) · 별이 오를 때마다 다음 별 것까지 · 예전 건물은 그대로", () => {
  const shown = r => NEW.filter(id => BUILDINGS[id].menu !== false && galleryShows(BUILDINGS[id], r));   // hud.js 갤러리와 같은 거름
  assert.deepEqual(shown(0), ["bakery", "stampShop", "guestHouse", "summonPlaza"], "랜턴은 건설 목록에서 빠짐");
  assert.equal(shown(1).length, 9); assert.equal(shown(2).length, 14);
  assert.ok(galleryShows(BUILDINGS.manor, 0), "큰 집(★3)은 예전처럼 ★0에도 잠금 카드로");
});

test("역할 카드 글: 플레이어에게 보이는 글에 괄호·가운뎃점 없음 · 쉬운 보기의 마을회관 단추는 은행 금고라고 말함", async () => {
  const { VIEW } = await import("../src/ui/viewPrefs.js");
  const w = fresh(); w.fame.stars = 3; w.rank = 3;
  for (const id of NEW) { if (BUILDINGS[id].deco) continue; const b = placeNear(w, id); assert.ok(b, id);
    const txt = roleCardOf(b, w).parts.join("").replace(/<[^>]+>/g, " ");
    assert.doesNotMatch(txt, /[()·（）]/, `${id}: ${txt}`); }
  const th = [...w.buildings.values()].find(b => b.defId === "townHall"), adv = VIEW.adv;
  VIEW.adv = false; assert.match(roleCardOf(th, w).parts.join(""), /은행 금고 열기/);
  VIEW.adv = true; assert.match(roleCardOf(th, w).parts.join(""), /중앙은행 열기/); VIEW.adv = adv;
});

test("부두 카드: 게스트하우스가 있으면 「빈 집 N채」가 아니라 손님 몇 명이 더 묵을 수 있는지로 말함", async () => {
  const { pierCardOf } = await import("../src/ui/guestView.js");
  const w = fresh(); w.fame.stars = 1; w.rank = 1;
  const txt0 = pierCardOf(w).parts.join("");
  placeNear(w, "guestHouse"); const n = GU.bedsFree(w); assert.ok(n >= 3);
  const txt = pierCardOf(w).parts.join(""); assert.match(txt, new RegExp(`손님이 ${n}명 더 묵을 수 있어요`)); assert.doesNotMatch(txt, /빈 집 \d+채/, txt0);
});
