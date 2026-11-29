// Kenney 장식(assets/deco, data/catalog.js deco + decoGroup): 카탈로그 빠짐없음 · glb 파일 모양 · 장식으로 셈 · 별 해금 · 갤러리 갈래. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BUILDINGS } from "../src/data/catalog.js";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import * as FA from "../src/world/fame.js";
import { FEE, DECO_FREE_MAX } from "../src/world/bank.js";
import { DECO_GROUPS, decoGroupOf, galleryOrder } from "../src/ui/hudParts.js";
import { decoNear } from "../src/world/guests.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const KENNEY = Object.values(BUILDINGS).filter(d => d.asset?.startsWith("assets/deco/"));
const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 40; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };

/** glb를 열어 { json, bin } (모양이 틀리면 assert로 멈춤) */
function readGlb(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.readUInt32LE(0), 0x46546c67, `${file}: glTF 머리`); assert.equal(b.readUInt32LE(4), 2); assert.equal(b.readUInt32LE(8), b.length, "전체 길이");
  const jl = b.readUInt32LE(12); assert.equal(b.readUInt32LE(16), 0x4e4f534a);
  const json = JSON.parse(b.subarray(20, 20 + jl).toString("utf8")), o = 20 + jl, bl = b.readUInt32LE(o);
  assert.equal(b.readUInt32LE(o + 4), 0x004e4942); assert.equal(o + 8 + bl, b.length);
  return { json, bin: b.subarray(o + 8, o + 8 + bl) };
}
const COMP = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }, NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

test("Kenney 장식 20가지: 모두 장식(deco) · 1~2칸 · 값싼 재료(나무·돌) · 짓는 이 · 이름은 짧고 괄호·가운뎃점 없음 · 갤러리 사진", () => {
  assert.equal(KENNEY.length, 20);
  const yearRound = Object.values(BUILDINGS).filter(d => d.deco && !d.festive && d.menu !== false);
  assert.ok(yearRound.length >= 24, `일 년 내내 놓는 장식 ${yearRound.length}가지(예전 4)`);
  const names = new Set(Object.values(BUILDINGS).map(d => d.name)); assert.equal(names.size, Object.keys(BUILDINGS).length, "이름 겹침 없음");
  for (const d of KENNEY) {
    assert.equal(d.deco, true, d.id); assert.ok(!d.festive, d.id); assert.equal(BUILDINGS[d.id], d);
    assert.ok(["builder", "carpenter"].includes(d.builtBy), d.id);
    assert.ok(d.footprint.w >= 1 && d.footprint.w <= 2 && d.footprint.d >= 1 && d.footprint.d <= 2, `${d.id} 크기`);
    const cost = Object.entries(d.cost); assert.ok(cost.length >= 1 && cost.every(([k, n]) => ["wood", "stone"].includes(k) && n >= 1 && n <= 3), `${d.id} 재료`);
    assert.ok(d.name.length <= 6 && !/[()（）·・]/.test(d.name), `${d.id} 이름 "${d.name}"`);
    assert.ok(d.height > 0.2 && d.height < 3, d.id); assert.ok(d.placeholder && d.interior, d.id);
    assert.ok((d.rank || 0) >= 0 && (d.rank || 0) <= 3, d.id);
    assert.ok(FEE[d.id] >= 2 && FEE[d.id] <= 8, `${d.id} 설계비 표`);
    if (d.footprint.w * d.footprint.d === 1 && !d.rank) assert.ok(FEE[d.id] <= DECO_FREE_MAX, `${d.id}: 금고가 말라도 놓는 값싼 장식`);
    assert.ok(fs.existsSync(path.join(ROOT, "assets/thumbs", d.id + ".webp")), `${d.id} 사진`);
    assert.ok(!d.asset.includes("{T}"), `${d.id}: 단계(LOD) 파일 없음 — 한 파일`);
  }
  for (const d of Object.values(BUILDINGS)) if (d.menu !== false) assert.ok(fs.existsSync(path.join(ROOT, "assets/thumbs", d.id + ".webp")), `건설 메뉴 ${d.id} 사진`);
  const atZero = KENNEY.filter(d => !d.rank).length; assert.ok(atZero >= 10, `대부분 처음부터(★0): ${atZero}`);
});

test("glb 파일: 한 파일 안에 다 들어 있음(바깥 텍스처 없음) · 접근자가 버퍼 안 · 면 수 · 쓰지 않는 확장 없음 · README와 라이선스 사본", () => {
  const readme = fs.readFileSync(path.join(ROOT, "assets/deco/README.md"), "utf8");
  for (const k of ["pirate-kit", "fantasy-town-kit", "holiday-kit", "nature-kit"]) assert.match(fs.readFileSync(path.join(ROOT, `assets/deco/LICENSE-kenney-${k}.txt`), "utf8"), /CC0/);
  assert.match(readme, /CC0/); assert.match(readme, /opengameart\.org\/content\/pirate-kit/);
  let total = 0;
  for (const d of KENNEY) {
    const file = path.join(ROOT, d.asset), { json, bin } = readGlb(file); total += fs.statSync(file).size;
    assert.ok(readme.includes(path.basename(d.asset)), `README에 ${d.asset}`);
    assert.ok(!(json.extensionsUsed || []).includes("KHR_materials_unlit"), `${d.id}: 밤에도 혼자 밝은 재질 없음`);
    assert.ok(!json.animations, d.id); assert.equal(json.buffers.length, 1); assert.ok(!json.buffers[0].uri, `${d.id}: 버퍼가 glb 안`);
    for (const im of json.images || []) { assert.ok(!im.uri, `${d.id}: 텍스처가 glb 안`); const v = json.bufferViews[im.bufferView]; assert.deepEqual([...bin.subarray(v.byteOffset, v.byteOffset + 4)], [0x89, 0x50, 0x4e, 0x47], "PNG"); }
    let tris = 0;
    for (const m of json.meshes) for (const p of m.primitives) {
      const pos = json.accessors[p.attributes.POSITION]; assert.ok(p.attributes.NORMAL !== undefined, d.id); assert.ok(!("TANGENT" in p.attributes), d.id);
      for (const ai of [...Object.values(p.attributes), p.indices]) {
        const a = json.accessors[ai], v = json.bufferViews[a.bufferView], len = COMP[a.componentType] * NUM[a.type] * a.count;
        assert.ok((a.byteOffset || 0) + len <= v.byteLength && v.byteOffset + v.byteLength <= bin.length, `${d.id}: 접근자 ${ai}가 버퍼 안`);
      }
      const ia = json.accessors[p.indices], iv = json.bufferViews[ia.bufferView], W = COMP[ia.componentType];
      let max = 0; for (let i = 0; i < ia.count; i++) { const o = iv.byteOffset + (ia.byteOffset || 0) + i * W; max = Math.max(max, W === 2 ? bin.readUInt16LE(o) : W === 4 ? bin.readUInt32LE(o) : bin[o]); }
      assert.ok(max < pos.count, `${d.id}: 꼭짓점 번호`); tris += ia.count / 3;
    }
    assert.ok(tris >= 30 && tris <= 700, `${d.id} 삼각형 ${tris}`);
  }
  assert.ok(total < 600 * 1024, `합계 ${total} B`);
});

test("장식으로 셈: 집 둘레 장식 수 · 장식 셈(★1 조건) · 꾸민 광장(★2: 한 무리 4개) · 손님의 장식 둘레 바람", () => {
  const w = fresh(), c = w.center, d0 = FA.decoCount(w), ids = ["barrel", "hedge", "signpost", "woodpile"];
  const placed = ids.map(id => placeNear(w, id, c.x + 8, c.z + 8)); assert.ok(placed.every(Boolean), "놓임");
  w.finishAll?.(); for (const b of placed) b.hits = b.need;
  assert.equal(FA.decoCount(w), d0 + 4); assert.ok(FA.plazaCount(w) >= 1, "새 장식 넷으로 광장 하나");
  assert.ok(decoNear(w, c.x + 8, c.z + 8) >= 4);
});

test("별 해금: ★1 나룻배·노점·텐트 · ★2 보물 상자·돌탑·돌 고리 · ★3 돌 얼굴상 · 나머지는 처음부터", () => {
  for (const id of ["rowboat", "stallRed", "stallGreen", "tent"]) assert.ok(FA.STARS[1].unlock.includes(id), id);
  for (const id of ["treasureChest", "obelisk", "stoneRing"]) assert.ok(FA.STARS[2].unlock.includes(id), id);
  assert.ok(FA.STARS[3].unlock.includes("stoneHead"));
  const w = fresh(); assert.equal(w.rank, 0);
  const locked = w.check("stoneHead", w.center.x + 6, w.center.z + 6, 0); assert.equal(locked.ok, false); assert.match(locked.reason, /별 3개/);
  for (const d of KENNEY.filter(d => !d.rank)) assert.ok(placeNear(w, d.id, w.center.x + 6, w.center.z + 6), `★0 ${d.id}은 바로 놓임`);
  for (const d of KENNEY.filter(d => !d.rank)) { const r = w.check(d.id, w.center.x + 6, w.center.z + 6, 0); assert.doesNotMatch(r.reason || "", /별/, `★0 ${d.id}은 별 잠금 없음`); }
});

test("갤러리 갈래: 장식은 마당·바닷가·석상·축제로 나뉨(갈래마다 12가지 밑 — 휴대폰에서 옆으로 덜 밈) · 장식 카드는 갈래 차례로 모임 · 다른 카드 차례는 그대로", () => {
  const defs = Object.values(BUILDINGS).filter(d => d.menu !== false), order = galleryOrder(defs);
  assert.equal(order.length, defs.length); assert.deepEqual(new Set(order), new Set(defs));
  assert.deepEqual(order.filter(d => !d.deco), defs.filter(d => !d.deco), "장식 아닌 카드 차례 그대로");
  const dg = order.filter(d => d.deco).map(decoGroupOf), idx = dg.map(g => DECO_GROUPS.findIndex(([id]) => id === g));
  assert.ok(idx.every((v, i) => !i || v >= idx[i - 1]), "갈래 차례");
  const first = order.findIndex(d => d.deco), last = order.length - 1 - [...order].reverse().findIndex(d => d.deco);
  assert.ok(order.slice(first, last + 1).every(d => d.deco), "장식 카드는 한데 모임");
  for (const [id] of DECO_GROUPS.slice(1)) { const n = dg.filter(g => g === id).length; assert.ok(n >= 4 && n <= 12, `${id}: ${n}가지`); }
  assert.equal(decoGroupOf(BUILDINGS.bench), "yard"); assert.equal(decoGroupOf(BUILDINGS.bunting), "fest"); assert.equal(decoGroupOf(BUILDINGS.house), null);
  assert.equal(decoGroupOf(BUILDINGS.rowboat), "sea"); assert.equal(decoGroupOf(BUILDINGS.stoneHead), "stone");
});
