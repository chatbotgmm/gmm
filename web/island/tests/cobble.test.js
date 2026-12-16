// 돌길(시안의 둥근 돌 광장): 분수 둘레 둥근 줄 자리 고르기(render/groundPattern.js plazaSlots·setPlazas)
import { test } from "node:test";
import assert from "node:assert/strict";
import { plazaSlots, setPlazas, PLAZA_MAX, PLAZA_RING, PLAZA_RINGS, PATTERN } from "../src/render/groundPattern.js";

test("분수 둘레 둥근 돌길: 분수 가운데·안쪽/바깥 반지름, 보는 곳에서 가까운 PLAZA_MAX개만", () => {
  assert.equal(PLAZA_RING, 1 / PATTERN.stones);                                   // 둥근 줄 폭 = 곧은 돌 줄 폭(돌 크기가 같게)
  const [s] = plazaSlots([{ x: 10, z: 20, w: 2, d: 2 }]);
  assert.deepEqual(s.slice(0, 3), [11, 21, 0.95]);                                 // 2×2 분수: 가운데 = 차지 칸 가운데, 안쪽 = 모델 반지름(0.95 m)
  assert.ok(Math.abs(s[3] - (0.95 + PLAZA_RINGS / PATTERN.stones)) < 1e-9 && s[3] > 5 && s[3] < 7);   // 바깥은 줄 경계에서 끝남(약 6 m)
  const many = Array.from({ length: 12 }, (_, i) => ({ x: i * 20, z: 0, w: 2, d: 2 }));
  const near = plazaSlots(many, { x: 221, z: 1 });
  assert.equal(near.length, PLAZA_MAX);
  assert.equal(near[0][0], 221);                                                   // 가장 가까운 것부터
  assert.ok(!near.some(a => a[0] < 221 - 20 * (PLAZA_MAX - 1)));                   // 먼 것은 빠짐
  assert.equal(setPlazas(near), true); assert.equal(setPlazas(near), false);       // 같은 값이면 안 바뀜
  assert.equal(setPlazas([]), true);
});

test("길 테두리 둥글게(groundLook.js edgeMask): 둘레 8칸 덮임 비트·너머 종류, 데크·물·절벽은 깎지 않음 + 셰이더 식(양선형)이 칸 사이에서 이어짐", async () => {
  const { Grid } = await import("../src/world/Grid.js");
  const { GroundType: G } = await import("../src/data/types.js");
  const { edgeMask, EDGE_DIRS } = await import("../src/world/groundLook.js");
  const { EDGE_STYLE, EDGES } = await import("../src/render/groundPattern.js");
  assert.ok([0, 1, 2, 3].includes(EDGE_STYLE));
  const EDGE = EDGES[1];                                                           // 아래 식은 1안(부드럽게)의 양선형 식 — 곡선(3안)은 curve.test.js
  const g = new Grid(12, 12, 16);
  for (let z = 0; z < 12; z++) for (let x = 0; x < 12; x++) { g.get(x, z).elevation = 0.15; g.get(x, z).groundType = G.Grass; }
  for (let z = 3; z < 7; z++) for (let x = 3; x < 7; x++) g.get(x, z).groundType = G.Cobble;   // 4×4 돌길
  const bit = (dx, dz) => 1 << EDGE_DIRS.findIndex(([a, b]) => a === dx && b === dz);
  assert.equal(edgeMask(g, 4, 4), null);                                          // 안쪽: 할 것 없음
  assert.equal(edgeMask(g, 8, 8), null);                                          // 먼 잔디
  const c = edgeMask(g, 3, 3);                                                     // 바깥 모서리 돌: +x·+z·(+x,+z)만 덮임
  assert.deepEqual([c.self, c.mask, c.other], [1, bit(1, 0) | bit(0, 1) | bit(1, 1), G.Grass]);
  const o = edgeMask(g, 2, 2);                                                     // 모서리 대각선 잔디: (+x,+z)만
  assert.deepEqual([o.self, o.mask, o.other], [0, bit(1, 1), G.Cobble]);
  g.get(7, 3).groundType = G.WoodDeck;                                             // 데크: 돌 쪽에선 덮인 것(안 깎음), 잔디 쪽에선 안 덮인 것(안 채움), 데크 칸은 안 다룸
  assert.ok(edgeMask(g, 6, 3).mask & bit(1, 0)); assert.equal(edgeMask(g, 7, 3), null);
  assert.equal(edgeMask(g, 8, 3)?.mask ?? 0, 0);
  g.get(2, 5).elevation = 1.15;                                                    // 높이가 다른 이웃(절벽)은 제 칸과 같게: 돌 칸 쪽으로는 덮인 것
  assert.ok(edgeMask(g, 3, 5).mask & bit(-1, 0));
  // 셰이더 gpEdge의 식(같은 식을 여기 옮김): 칸 가운데 넷의 덮임을 이은 값 f — 칸 경계 양쪽에서 같아야 이음매가 없음
  const B = EDGE?.blend ?? 0.4, SAD = EDGE?.saddle ?? 0, f = (self, m, fx, fz) => {
    const sx = fx >= 0.5 ? 1 : 0, sz = fz >= 0.5 ? 1 : 0, b = i => (m >> i) & 1;
    const h = b(1 - sx), v = b(3 - sz), d = b(7 - sx - 2 * sz), w = t => Math.min(1, Math.max(0, (Math.abs(t - 0.5) - 0.5) / (2 * B) + 0.5));
    const wx = w(fx), wz = w(fz), lerp = (a, c, t) => a + (c - a) * t;
    return lerp(lerp(self, h, wx), lerp(v, d, wx), wz) + SAD * 4 * wx * wz * (self * d * (1 - h) * (1 - v) + h * v * (1 - self) * (1 - d));
  };
  const at = (x, z, fx, fz) => { const e = edgeMask(g, x, z); return f(e.self, e.mask, fx, fz); };
  for (const t of [0.05, 0.3, 0.6, 0.95]) {
    assert.ok(Math.abs(at(3, 3, 1, t) - at(4, 3, 0, t)) < 1e-9, "돌 ↔ 돌(위 테두리) " + t);
    assert.ok(Math.abs(at(3, 3, t, 0) - at(3, 2, t, 1)) < 1e-9, "돌 칸 ↔ 위 잔디 칸 경계 " + t);
    assert.ok(Math.abs(at(2, 2, 1, t) - at(3, 2, 0, t)) < 1e-9, "잔디 ↔ 잔디(모서리) " + t);
  }
  assert.ok(Math.abs(at(4, 3, 0.5, 0) - 0.5) < 1e-9);                              // 곧은 변 가운데: 테두리가 칸 선 그대로
  assert.ok(at(3, 3, 0.02, 0.02) < 0.5 && at(3, 3, 0.5, 0.5) > 0.5);              // 바깥 모서리 끝은 깎임, 칸 가운데는 길
  // 대각선으로만 맞닿은 길(계단처럼 칠한 비스듬한 한 칸 길): 맞닿은 모서리에서 이어짐(0.5 넘게), 양쪽 잔디 칸에서 재도 같은 값
  for (let z = 0; z < 12; z++) for (let x = 0; x < 12; x++) { g.get(x, z).elevation = 0.15; g.get(x, z).groundType = G.Grass; }
  g.get(2, 2).groundType = G.Cobble; g.get(3, 3).groundType = G.Cobble;
  if (SAD) assert.ok(at(2, 2, 1, 1) > 0.5 && at(2, 2, 0.98, 0.98) > 0.5, String(at(2, 2, 1, 1)));
  for (const [ax, az, bx, bz, p, q] of [[2, 2, 3, 2, 1, 0], [3, 2, 3, 3, 0, 1], [2, 3, 2, 2, 1, 0]]) for (const t of [0.6, 0.8, 0.95])
    assert.ok(Math.abs(at(ax, az, p === 1 ? 1 : t, q === 1 ? 1 : t) - at(bx, bz, p === 1 ? 0 : t, q === 1 ? 0 : t)) < 1e-9, `대각선 이음 이음매 ${ax},${az}|${bx},${bz} ${t}`);
  // 돌길·흙길이 함께 닿은 잔디 칸: 한 가지(대표) 무늬로만 채우므로 다른 길 쪽은 덮이지 않은 것으로(흙빛이 돌 테두리에 묻지 않게)
  g.get(2, 2).groundType = G.Grass; g.get(3, 3).groundType = G.Grass;
  g.get(4, 5).groundType = G.Cobble; g.get(5, 4).groundType = G.Cobble; g.get(6, 5).groundType = G.Dirt;
  const mix = edgeMask(g, 5, 5);
  assert.equal(mix.other, G.Cobble); assert.ok(!(mix.mask & bit(1, 0)) && mix.mask & bit(-1, 0) && mix.mask & bit(0, -1));
  // 길 칸의 방향별 너머 종류(꼭짓점마다 가까운 쪽 색을 고름, groundChunks.js edgeOther): 모래와 잔디가 함께 닿으면 둘 다 기억
  g.get(4, 4).groundType = G.Sand; const tc = edgeMask(g, 4, 5);
  assert.equal(tc.types[EDGE_DIRS.findIndex(([a, b]) => a === 0 && b === -1)], G.Sand); assert.equal(tc.types[EDGE_DIRS.findIndex(([a, b]) => a === -1 && b === 0)], G.Grass);
});
