// 벽 등불: 랜턴은 따로 짓지 않고 건물 문 옆 벽에 작게 붙음(data/wallLanterns.js · render/wallLanterns.js · assets/props/wall_lantern.glb)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { BUILDINGS } from "../src/data/catalog.js";
import { galleryShows } from "../src/ui/hudParts.js";
import * as PW from "../src/world/power.js";
import { WALL_LANTERNS, WALL_LANTERN_ASSET, LANTERN_MODEL, LANTERN_GAP, wallLanternsOf, wallLanternCount, lanternPose } from "../src/data/wallLanterns.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 50; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };
const glb = rel => { const b = fs.readFileSync(path.join(ROOT, rel)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };
const NEW14 = ["bakery", "stampShop", "guestHouse", "summonPlaza", "furnitureShop", "library", "bathhouse", "stage", "weatherStation", "townHall", "museum", "embassy", "tradePort", "airshipDock"];
const BUILT_IN = ["house", "cafe", "shop", "post", "aquarium", "hospital", "giantHouse"];   // 모델에 문 옆 등불이 이미 있음(lanternGlow 또는 자이언트의 집 등불 모양)

test("랜턴은 건설 목록에 없음 · 새로 못 놓음(까닭 글에 괄호·가운뎃점 없음) · 부탁 장식 목록에도 없음", () => {
  const d = BUILDINGS.lantern2; assert.equal(d.menu, false); assert.equal(d.retired, true);
  const gallery = Object.values(BUILDINGS).filter(x => x.menu !== false && galleryShows(x, 3)).map(x => x.id);   // hud.js 갤러리와 같은 거름
  assert.ok(!gallery.includes("lantern2")); assert.ok(gallery.includes("streetlamp"), "가로등은 그대로");
  const w = fresh(); let r = null;
  for (let k = 0; k < 400 && !(r && r.reason && /문 옆/.test(r.reason)); k++) r = w.check("lantern2", Math.floor(w.center.x) + (k % 20) - 10, Math.floor(w.center.z) + Math.floor(k / 20) - 10, 0);
  assert.ok(!r.ok); assert.match(r.reason, /랜턴은 이제 따로 짓지 않고 건물 문 옆에 달려요/); assert.ok(!/[()·]/.test(r.reason));
  const n0 = w.buildings.size; assert.equal(w.placeBuilding("lantern2", r.cells[0][0], r.cells[0][1], 0).ok, false); assert.equal(w.buildings.size, n0);
});

test("예전 저장의 랜턴은 그대로 불러옴: 저장 → 불러오기 뒤에도 있고, 전기·불빛 곁·철거가 예전처럼", () => {
  const w = fresh(); const l = placeNear(w, "lantern2"); assert.ok(l && w.isDone(l));
  const w2 = World.fromJSON(JSON.parse(JSON.stringify(w.serialize())), seededRandom(1));
  const l2 = [...w2.buildings.values()].find(b => b.defId === "lantern2"); assert.ok(l2, "불러온 섬에 랜턴이 있음");
  assert.ok(PW.usesPower(BUILDINGS.lantern2)); assert.ok(PW.lacksPower(w2, l2), "풍차가 없으면 전기 없음 배지");
  const u = w2.units[0]; u.insideBuildingId = null; u.x = l2.door.x + 0.5; u.z = l2.door.z + 0.5; assert.ok(w2.nearLight(u), "불빛 곁");
  assert.equal(PW.lightSourcesOf(w2).filter(s => s.kind === "lamp").length, 1);
  assert.equal(wallLanternCount(BUILDINGS.lantern2), 0, "예전 랜턴 자체엔 벽 등불이 안 붙음");
});

test("어느 건물에 붙나: 집·불 달린 건물·새 건물 14개는 벽 등불이 있거나 모델에 이미 등불이 있음 · 불 없는 건물엔 없음 · def.wallLanterns = false면 끔", () => {
  const want = Object.values(BUILDINGS).filter(d => (d.house || d.lit || NEW14.includes(d.id)) && !d.deco).map(d => d.id);
  for (const id of want) assert.ok(wallLanternCount(BUILDINGS[id]) > 0 || BUILT_IN.includes(id), `${id}: 벽 등불도, 모델 등불도 없음`);
  for (const id of BUILT_IN) assert.equal(wallLanternCount(BUILDINGS[id]), 0, `${id}: 모델 등불과 겹치지 않게`);
  for (const id of NEW14) assert.ok(wallLanternCount(BUILDINGS[id]) >= 1 && wallLanternCount(BUILDINGS[id]) <= 2, id);
  for (const id of ["storehouse", "market", "bank", "windmill", "clinic", "streetlamp", "lantern2"]) assert.equal(wallLanternCount(BUILDINGS[id]), 0, id);
  assert.deepEqual(wallLanternsOf({ ...BUILDINGS.bakery, wallLanterns: false }), []);
  assert.deepEqual(wallLanternsOf(null), []);
});

test("자리 데이터: 표의 건물은 모두 있음 · 칸 안 · 문 쪽 벽(+z) · 건물 높이 아래 · 랜턴 크기는 문에 맞게 작게", () => {
  for (const [id, e] of Object.entries(WALL_LANTERNS)) {
    const d = BUILDINGS[id]; assert.ok(d && d.asset, id); assert.ok(e.s >= 0.18 && e.s <= 0.32, `${id} 크기 ${e.s}`);
    assert.ok(e.at.length >= 1 && e.at.length <= 2, id);
    for (const [x, y, z] of e.at) {
      assert.ok([x, y, z].every(Number.isFinite), `${id}: 벽 앞면 z를 쟀어야 함`);
      assert.ok(Math.abs(x) < d.footprint.w / 2, `${id} x ${x}`); assert.ok(z >= 0 && z <= d.footprint.d / 2 + 0.05, `${id} z ${z}`);
      assert.ok(y - e.s / 2 > 0.15 && y + e.s / 2 < d.height, `${id} y ${y}`);
    }
    if (e.at.length === 2) assert.ok(Math.abs(e.at[0][0] - e.at[1][0]) > e.s * 1.5, `${id}: 두 등불이 겹침`);
  }
});

test("붙이는 자리 셈: 유리 가운데가 적힌 높이 · 고리판이 벽 앞면에 닿음(떠 있지 않음) · 앞을 봄", () => {
  for (const sp of wallLanternsOf(BUILDINGS.townHall).concat(wallLanternsOf(BUILDINGS.bakery))) {
    const p = lanternPose(sp);
    assert.ok(Math.abs(p.glass[1] - sp.y) < 1e-9); assert.ok(Math.abs(p.glass[0] - sp.x) < 1e-9);
    assert.ok(Math.abs(p.back - (sp.z + LANTERN_GAP)) < 1e-9, "고리판 = 벽 앞면 + 4 mm");
    assert.ok(p.glass[2] > p.back, "유리는 벽보다 앞"); assert.ok(p.pos[2] - p.back < sp.s * 0.4, "벽에서 랜턴 반 폭쯤만 나옴");
    assert.equal(p.scale, sp.s / LANTERN_MODEL.height);
  }
});

test("벽 등불 모델: 한 메시 · 면 2,000개 아래 · 재질 wallLantern(가로등 lampBody 규칙에 안 걸림) · 발광 마스크 · 작은 파일", () => {
  const j = glb(WALL_LANTERN_ASSET), pr = j.meshes[0].primitives[0];
  assert.equal(j.meshes.length, 1); assert.equal(j.meshes[0].primitives.length, 1);
  assert.ok(j.accessors[pr.indices].count / 3 < 2000, `면 ${j.accessors[pr.indices].count / 3}`);
  const m = j.materials[pr.material]; assert.equal(m.name, "wallLantern"); assert.ok(m.emissiveTexture); assert.deepEqual(m.extras.lamp, LANTERN_MODEL.glass);
  const a = j.accessors[pr.attributes.POSITION]; assert.ok(Math.abs(a.min[0] - LANTERN_MODEL.back) < 0.01, "고리판 = 원본 -x 끝"); assert.ok(Math.abs(a.max[1] - a.min[1] - LANTERN_MODEL.height) < 0.01);
  assert.ok(!(j.extensionsUsed || []).includes("EXT_meshopt_compression"));
  assert.ok(fs.statSync(path.join(ROOT, WALL_LANTERN_ASSET)).size < 300e3);
});

test("불빛 자리 목록(lightSourcesOf): 기본은 지금 규칙과 같은 수 · wall이면 벽 등불 건물도 · 전기 따라 on", () => {
  const w = fresh(); const lamp = placeNear(w, "streetlamp"), cafe = placeNear(w, "cafe"), bak = placeNear(w, "bakery"), lib = placeNear(w, "library");
  const base = PW.lightSourcesOf(w);
  const old = [...w.buildings.values()].filter(b => { const d = BUILDINGS[b.defId]; return (d.lit || d.lamp || b.defId === "streetlamp") && w.isDone(b); });   // World.nearLight가 세는 것
  assert.deepEqual(base.map(s => s.b.id).sort(), old.map(b => b.id).sort());
  assert.ok(base.some(s => s.b === lamp && s.kind === "lamp") && base.some(s => s.b === cafe && s.kind === "lit"));
  const all = PW.lightSourcesOf(w, { wall: true }), wb = all.filter(s => s.kind === "wall");
  assert.deepEqual(wb.map(s => s.b.id).sort(), [bak.id, lib.id].sort()); assert.ok(wb.every(s => s.n === 2 && s.on === false), "풍차 없으면 꺼짐");
  const wm = placeNear(w, "windmill", bak.door.x, bak.door.z); assert.ok(wm); w.powerRev = (w.powerRev || 0) + 1;
  assert.ok(PW.lightSourcesOf(w, { wall: true }).find(s => s.b === bak).on, "풍차 범위 안이면 켜짐");
  bak.hits = 0; assert.ok(!PW.lightSourcesOf(w, { wall: true }).some(s => s.b === bak), "짓는 중이면 없음");
});
