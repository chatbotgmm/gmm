// 🛋️ 방 가구 3D 모델(Tripo, 2026-12-08·16): 기본 가구 9종이 {T2} 경로로 2k·1k 파일을 가짐(원본 텍스처 2048px라 최고 단계도 2k — render/assets.js load)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { FURNITURE } from "../src/data/catalog.js";

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const WITH_MODEL = ["chair", "sofa", "table", "bed", "bookshelf", "wardrobe", "oven", "plant", "rug"];

test("가구 모델: 9종 모두 {T2} 경로 · 2k·1k 파일이 있고 glb · 스탠드(갓 발광)는 아직 상자", () => {
  for (const id of WITH_MODEL) {
    const a = FURNITURE[id].asset; assert.match(a, /^assets\/props\/\w+_\{T2\}\.glb$/, id);
    for (const t of ["2k", "1k"]) { const p = path.join(ROOT, a.replace("{T2}", t)); assert.ok(fs.existsSync(p), p); assert.equal(fs.readFileSync(p).subarray(0, 4).toString(), "glTF", p); }
  }
  assert.equal(FURNITURE.floorLamp.asset, undefined);
});

test("모양만 빌린 변형(표류목 의자 등)은 모델을 안 씀 · 침대·깔개는 modelH로 맞춤 높이를 따로 둠", () => {
  for (const f of Object.values(FURNITURE)) if (f.shape && !WITH_MODEL.includes(f.id)) assert.equal(f.asset, undefined, f.id);
  assert.equal(FURNITURE.bed.modelH, 0.83); assert.equal(FURNITURE.bed.height, 0.5); assert.equal(FURNITURE.rug.modelH, 0.03);
});
