// 길 테두리 곡선(EDGE_STYLE 3, render/groundPattern.js curveEdge = 셰이더 gpEdge의 JS 거울):
// 계단 → 곧은 대각선, 한 칸 길 폭 유지, 대각선 사슬은 이어진 띠, 외딴 한 칸도 보임, 칸·청크 사이 이음매 없음, 물·절벽 쪽은 안 깎음
import { test } from "node:test";
import assert from "node:assert/strict";
import { curveEdge, curveParts, curveCover, CORE_AA, EDGES, EDGE_STYLE } from "../src/render/groundPattern.js";
import { Grid } from "../src/world/Grid.js";
import { GroundType as G } from "../src/data/types.js";
import { edgeMask } from "../src/world/groundLook.js";

/** 칸 글자 그림("#" 돌길, "~" 물, "^" 한 단 높은 잔디, 나머지 잔디) → Grid(청크 16칸) */
function gridOf(rows) {
  const H = rows.length, W = rows[0].length, g = new Grid(W, H, 16);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const c = g.get(x, z), ch = rows[z][x];
    c.groundType = ch === "#" ? G.Cobble : G.Grass; c.elevation = ch === "~" ? -1 : ch === "^" ? 1.15 : 0.15;
  }
  return g;
}
/** 격자 좌표 (px, pz)에서 길 쪽까지 거리(칸): 그 점이 든 칸이 셰이더처럼 제 칸 테두리 정보로 계산. 테두리 칸이 아니면 ±1 */
function dist(g, px, pz, parts = false) {
  const x = Math.min(g.w - 1, Math.floor(px)), z = Math.min(g.h - 1, Math.floor(pz)), e = edgeMask(g, x, z);
  const self = g.get(x, z).groundType === G.Cobble ? 1 : 0;
  if (!e) return parts ? [self ? 1 : -1, -1] : self ? 1 : -1;
  return (parts ? curveParts : curveEdge)(e.self, e.mask, px - x, pz - z);
}
/** 0 넘는 곳 사이를 잘게 나눠 테두리 찾기(lo 안, hi 밖) */
function cross(f, lo, hi) { for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return lo; }
const blank = (W, H) => Array.from({ length: H }, () => Array(W).fill("."));

test("곡선 테두리가 기본(EDGE_STYLE 3), 1안도 남아 있음", () => {
  assert.equal(EDGE_STYLE, 3); assert.ok(EDGES[3].curve && EDGES[1].blend);
  assert.ok(EDGES[3].core + CORE_AA < 0.5 && EDGES[3].bridge + CORE_AA < 0.5);   // 심·다리는 맞닿은 칸 밖으로 안 번짐(이음매 없음의 전제)
});

test("45° 계단 → 곧은 대각선: 대각선에 수직으로 잰 테두리 흔들림이 칸 계단(±0.35칸)의 1/8 아래", () => {
  const N = 24, R = blank(N, N); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (x + z <= N - 1) R[z][x] = "#";
  const g = gridOf(R.map(r => r.join("")));
  const ds = [];
  for (let c = -5; c <= 5; c += 0.01) {                                          // c = x − z, t = x + z
    const t = cross(t => dist(g, (t + c) / 2, (t - c) / 2), N - 4, N + 4); ds.push(t / Math.SQRT2);
  }
  const mean = ds.reduce((a, b) => a + b) / ds.length, dev = Math.max(...ds.map(d => Math.abs(d - mean)));
  assert.ok(Math.abs(mean - (N + 0.5) / Math.SQRT2) < 0.01, "테두리 = 계단 가운데 선 " + mean);
  assert.ok(dev < 0.045, "흔들림 " + dev.toFixed(4));                            // 잰 값 ≈ 0.041칸
});

test("한 칸 폭 곧은 길은 폭 0.6칸 넘게(곧은 변은 칸 선 그대로 = 1칸), 길 끝은 둥글게", () => {
  const R = blank(20, 9); for (let x = 3; x < 17; x++) R[4][x] = "#";
  const g = gridOf(R.map(r => r.join("")));
  for (const x of [5.1, 8.5, 10.37, 14.9]) {
    const top = cross(z => dist(g, x, z), 4.5, 2), bot = cross(z => dist(g, x, z), 4.5, 7);
    assert.ok(bot - top >= 0.6 && Math.abs(bot - top - 1) < 0.02, `폭 ${x}: ${(bot - top).toFixed(3)}`);
  }
  const end = cross(x => dist(g, x, 4.5), 16.5, 18);
  assert.ok(end > 16.8 && end <= 17.0, "길 끝 " + end);                             // 칸 끝(17)에서 조금 둥글게 들어감
});

test("대각선으로만 맞닿은 한 칸 사슬은 구슬이 아니라 이어진 띠(가장 좁은 곳도 0.6칸 넘게)", () => {
  const R = blank(14, 14); for (let i = 2; i < 12; i++) R[i][i] = "#";
  const g = gridOf(R.map(r => r.join("")));
  let minW = Infinity, maxW = 0;
  for (let s = 4; s <= 10; s += 0.05) {                                          // 대각선 위 점 (s, s)에서 수직(1, −1)/√2 방향 폭
    const f = u => dist(g, s + u / Math.SQRT2, s - u / Math.SQRT2);
    assert.ok(f(0) > 0, "띠 가운데가 끊김 " + s);
    const w = cross(f, 0, 1) + cross(u => f(-u), 0, 1); minW = Math.min(minW, w); maxW = Math.max(maxW, w);
  }
  assert.ok(minW >= 0.6, "가장 좁은 폭 " + minW.toFixed(3));
  assert.ok(maxW - minW < 0.05, `폭이 고름 ${minW.toFixed(3)}~${maxW.toFixed(3)}`);
});

test("외딴 한 칸도 넓이 0.5칸 넘게 보임", () => {
  const R = blank(7, 7); R[3][3] = "#"; const g = gridOf(R.map(r => r.join("")));
  let n = 0; const S = 200;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (dist(g, 2 + 3 * (i + 0.5) / S, 2 + 3 * (j + 0.5) / S) > 0) n++;
  const area = n * 9 / (S * S);
  assert.ok(area >= 0.5 && area < 0.62, "넓이 " + area.toFixed(3));
});

test("칸·청크 사이 이음매 없음: 어지러운 칠하기에서 맞닿은 두 칸이 같은 경계 점을 같게 칠함(청크 경계 x = 16 포함)", () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const W = 32, H = 32, R = blank(W, H);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) R[z][x] = rnd() < 0.45 ? "#" : ".";
  const g = gridOf(R.map(r => r.join("")));
  const at = (x, z, fx, fz) => { const e = edgeMask(g, x, z); const self = g.get(x, z).groundType === G.Cobble ? 1 : 0; return e ? [curveParts(e.self, e.mask, fx, fz), curveCover(e.self, e.mask, fx, fz)] : [[self ? 1 : -1, -1], self]; };
  let worst = 0, checked = 0;
  for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 2; x++) for (const t of [0.03, 0.21, 0.5, 0.77, 0.97]) {
    for (const [a, b] of [[at(x, z, 1, t), at(x + 1, z, 0, t)], [at(z, x, t, 1), at(z, x + 1, t, 0)]]) {   // 세로 경계, 가로 경계
      worst = Math.max(worst, Math.abs(a[1] - b[1])); checked++;
      if (Math.abs(a[0][0]) < 1 && Math.abs(b[0][0]) < 1) assert.ok(Math.abs(a[0][0] - b[0][0]) < 1e-9, `B-스플라인 쪽 ${x},${z},${t}`);
    }
  }
  assert.ok(checked > 4000 && worst < 1e-9, "경계 칠함 차이 " + worst);
  for (const t of [0.1, 0.5, 0.9]) for (let z = 1; z < H - 1; z++) assert.ok(Math.abs(at(15, z, 1, t)[1] - at(16, z, 0, t)[1]) < 1e-9, "청크 경계");
});

test("물·절벽 쪽은 깎지 않음(지금처럼), 대신 잔디 쪽 모서리만 둥글게", () => {
  const g = gridOf(["......", ".~~~..", ".~##..", ".^##..", "......"]);
  assert.ok(dist(g, 2.02, 2.02) > 0 && dist(g, 2.5, 2.02) > 0, "물과 맞닿은 모서리·변은 그대로");
  assert.ok(dist(g, 2.02, 3.5) > 0, "높은 칸(절벽)과 맞닿은 변은 그대로");
  assert.ok(dist(g, 3.98, 3.98) < 0, "잔디 쪽 바깥 모서리는 둥글게 깎임");
});
