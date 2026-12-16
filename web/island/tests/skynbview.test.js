// 🎈 하늘 택배 · 🕊️ 이웃 섬 앱 화면(ui/townWorksView.js, #104). node --test tests/skynbview.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "../src/world/World.js";
import { seededRandom } from "../src/util.js";
import { parcelAppHtml, nbAppHtml, hearts } from "../src/ui/townWorksView.js";

const fresh = (seed = 3) => { const w = World.create(7, seededRandom(seed), { wild: true, firstGull: true }); w.instantBuild = true; return w; };
const placeNear = (w, defId, cx = w.center.x, cz = w.center.z) => { for (let rr = 0; rr < 50; rr++) for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== rr) continue; const r = w.placeBuilding(defId, cx + dx, cz + dz, 0, null, 1e9); if (r.ok) return r.building; } return null; };

test("짓기 전: 빈 화면에 무엇을 지으면 열리는지", () => {
  const w = fresh();
  assert.match(parcelAppHtml(w.parcelInfo()), /비행선 승강장을 지으면/);
  assert.match(nbAppHtml(w.nbInfo()), /외교대사관을 지으면/);
});

test("하늘 택배 화면: 고르기 단추 · 담은 것 합계 · 주문 단추 · 오는 중 · 도착하면 짐 받기", () => {
  const w = fresh(); placeNear(w, "airshipDock"); w.bank.vault = 1000;
  let h = parcelAppHtml(w.parcelInfo()); assert.match(h, /data-pick="seedStrawberry"/); assert.match(h, /물건을 골라요/); assert.match(h, /data-parcel="order"[^>]*disabled/);
  h = parcelAppHtml(w.parcelInfo(), ["propChair"], w.parcelOrder(["propChair"], { dry: true })); assert.match(h, /담은 것 1개/); assert.doesNotMatch(h, /data-parcel="order"[^>]*disabled/);
  w.parcelOrder(["propChair"]); h = parcelAppHtml(w.parcelInfo()); assert.match(h, /1일 뒤 도착/); assert.doesNotMatch(h, /data-pick=/);
  w.time += 600; w.stepParcel(); h = parcelAppHtml(w.parcelInfo()); assert.match(h, /data-parcel="take"/);
});

test("이웃 섬 화면: 섬 셋 · 편지 · 보내기 단추 · 단계마다 열리는 것 · 교역은 3단계부터", () => {
  const w = fresh(); placeNear(w, "embassy"); w.res.wood = 50;
  const h = nbAppHtml(w.nbInfo());
  for (const n of ["솔바람섬", "몽돌섬", "산호섬"]) assert.match(h, new RegExp(n));
  assert.match(h, /data-nb="send" data-id="solbaram"/); assert.match(h, /✉️/); assert.match(h, /🔒 🎁 특산 가구 선물/); assert.doesNotMatch(h, /data-nb="trade"/);
  assert.equal(hearts(2), "💛💛🤍🤍");
});
