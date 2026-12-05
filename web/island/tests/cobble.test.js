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
