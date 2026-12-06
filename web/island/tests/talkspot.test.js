// 💬 이야기 카메라 자리(render/talkSpot.js, three 없이): 화면에서 갈매미 크기 25~40% · 가리면 다른 자리 · 얼굴만 보이는 자리 · 다 막히면 처음 자리(흐리게 하기)
import { test } from "node:test";
import assert from "node:assert/strict";
import { talkDistFor, talkFrac, talkCam, talkCandidates, findTalkSpot, TALK_FRAC } from "../src/render/talkSpot.js";

const FOVS = [["폰 섬", 62, 390 / 844], ["폰 섬 가까이", 50, 390 / 844], ["폰 방", 55, 390 / 844], ["폰 들여다보기", 36, 390 / 844], ["PC 섬", 45, 1440 / 900], ["PC 방", 40, 1440 / 900], ["PC 들여다보기", 38, 1440 / 900]];

test("거리: 갈매미 키가 화면 높이의 25~40% (폰 390x844 · PC 1440x900, 작은 갈매미부터 자이언트까지)", () => {
  for (const [name, fov, a] of FOVS) for (const h of [0.6, 0.9, 1.2, 2.4]) {
    const d = talkDistFor(h, fov, a), f = talkFrac(h, d, fov);
    assert.ok(f >= 0.25 && f <= 0.40, `${name} 키 ${h}: ${(f * 100).toFixed(1)}%`);
    if (a < 1) { const wfrac = (0.8 * h) / (2 * d * Math.tan(fov * Math.PI / 360) * a); assert.ok(wfrac <= 0.63, `${name} 폭 ${(wfrac * 100).toFixed(0)}%`); }
  }
  assert.ok(Math.abs(talkFrac(0.9, talkDistFor(0.9, 45, 1.6), 45) - TALK_FRAC) < 1e-9);
});

test("카메라 자리: 보는 점은 갈매미 몸 위쪽, 거리는 정한 그대로, 위에서 보면 더 높음", () => {
  const p = { x: 2, y: 1, z: -3 }, { t, c } = talkCam(p, 1, 0, 3, 0), e = talkCam(p, 1, 0, 3, 0.9);
  assert.ok(Math.abs(t.y - 1.6) < 1e-9); assert.ok(Math.abs(Math.hypot(c.x - t.x, c.y - t.y, c.z - t.z) - 3) < 1e-9); assert.ok(c.z > t.z);
  assert.ok(e.c.y > c.y + 0.8); assert.ok(Math.abs(Math.hypot(e.c.x - e.t.x, e.c.y - e.t.y, e.c.z - e.t.z) - 3) < 1e-9);
});

test("자리 차례: 처음 방향이 먼저 · 앉은 갈매미는 얼굴 쪽 반원만", () => {
  const all = talkCandidates(1), still = talkCandidates(1, { still: true });
  assert.deepEqual(all[0], { yaw: 1, dk: 1, e: 0 });
  assert.ok(all.length >= 60);
  for (const k of still) assert.ok(Math.abs(k.yaw - 1) <= 50 * Math.PI / 180 + 1e-9);
  assert.ok(still.findIndex(k => k.e > 0) < still.findIndex(k => Math.abs(k.yaw - 1) > 0.5), "앉은 갈매미는 옆으로 많이 돌기보다 위에서 먼저");
});

test("가림: 처음 자리가 막히면 옆이나 위의 맑은 자리 · 얼굴만 보이면 그다음 · 다 막히면 처음 자리(none)", () => {
  const pos = { x: 0, y: 0, z: 0 }, h = 0.9, dist = 3;
  const open = findTalkSpot({ pos, h, yaw0: 0, dist, clear: () => ({ head: true, chest: true }) }); assert.equal(open.ok, "clear"); assert.equal(open.yaw, 0); assert.equal(open.tries, 1);
  // 판매대(앞쪽 z>0.5, 높이 0.6 m까지): 낮은 카메라에선 가슴이 막힘. 위에서 보거나 옆으로 돌면 맑음
  const counter = c => { const front = c.z > 1 && Math.abs(c.x) < 1.5 && c.y < 1.3; return { head: true, chest: !front }; };
  const s = findTalkSpot({ pos, h, yaw0: 0, dist, clear: counter }); assert.equal(s.ok, "clear"); assert.ok(s.tries > 1);
  // 벽 뒤(모든 방향 가슴이 막힘, 머리는 위에서만 보임) → 얼굴 자리
  const face = findTalkSpot({ pos, h, yaw0: 0, dist, clear: (c) => ({ head: c.y > 1.2, chest: false }) }); assert.equal(face.ok, "face"); assert.ok(face.cam.y > 1.2);
  const none = findTalkSpot({ pos, h, yaw0: 0.5, dist, clear: () => ({ head: false, chest: false }) }); assert.equal(none.ok, "none"); assert.equal(none.yaw, 0.5); assert.equal(none.d, dist);
});

test("누운 갈매미(e0): 모든 자리를 더 위로 · 맑은 자리가 없을 때도 위에서", async () => {
  const S = await import("../src/render/talkSpot.js");
  const pos = { x: 0, y: 0, z: 0 }, low = S.findTalkSpot({ pos, h: 0.4, yaw0: 0, dist: 2 }), high = S.findTalkSpot({ pos, h: 0.4, yaw0: 0, dist: 2, e0: 4 });
  assert.ok(high.cam.y > low.cam.y + 1, `${high.cam.y} > ${low.cam.y}`); assert.equal(high.e, 4);
  const none = S.findTalkSpot({ pos, h: 0.4, yaw0: 0, dist: 2, e0: 4, clear: () => ({ head: false, chest: false }) });
  assert.equal(none.ok, "none"); assert.equal(none.e, 4);
});
