// 게임 주스 곡선(ui/juiceEase.js): 끝값, NaN 없음, 넘침 크기, 스프링이 가라앉는 시간, 찌그러짐 부피 보존, 실제 dt 트윈. node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { JU_EASE, juSpring, juSpringSettle, juDecaySin, juSquash, juCurve, juCurveAt, JuTweens } from "../src/ui/juiceEase.js";

test("easing: f(0) = 0, f(1) = 1, t 밖·NaN 입력에도 NaN 없음, outBack 넘침 ≤ 1.11", () => {
  for (const [name, f] of Object.entries(JU_EASE)) {
    assert.ok(Math.abs(f(0)) < 1e-9, `${name}(0)`); assert.ok(Math.abs(f(1) - 1) < 1e-9, `${name}(1)`);
    for (const t of [-5, -0.1, 1.2, 9, NaN, Infinity, -Infinity, undefined]) assert.ok(Number.isFinite(f(t)), `${name}(${t})`);
    assert.equal(f(-1), f(0)); assert.equal(f(3), f(1));
  }
  let peak = 0; for (let i = 0; i <= 1000; i++) peak = Math.max(peak, JU_EASE.outBack(i / 1000)); assert.ok(peak > 1.05 && peak <= 1.11, `outBack 넘침 ${peak}`);
  for (let i = 1; i < 100; i++) assert.ok(JU_EASE.outCubic(i / 100) > JU_EASE.outCubic((i - 1) / 100), "outCubic 오름");
});

test("스프링: 0에서 시작해 넘쳤다가 정한 시간 안에 ±1 %로 가라앉음", () => {
  for (const [k, z] of [[220, 0.5], [260, 0.45], [200, 0.42], [120, 0.6]]) {
    assert.equal(juSpring(0, k, z), 0); assert.equal(juSpring(-1, k, z), 0);
    let peak = 0; for (let t = 0; t < 2; t += 0.001) peak = Math.max(peak, juSpring(t, k, z)); assert.ok(peak > 1.01, "넘침이 있음");
    const T = juSpringSettle(k, z, 0.01); assert.ok(T > 0.2 && T < 1.5, `가라앉는 시간 ${T}`);
    for (let t = T; t < T + 1; t += 0.003) assert.ok(Math.abs(juSpring(t, k, z) - 1) <= 0.0101, `t=${t} k=${k} 에서 ±1 %`);
  }
  assert.ok(Math.abs(juDecaySin(0, 3, 4)) < 1e-12); assert.ok(Math.abs(juDecaySin(3, 3, 4)) < 1e-4);
});

test("찌그러짐: 부피 보존 sy · sxz² = 1 ± 1e-9, 0이면 그대로", () => {
  for (let a = -0.3; a <= 0.3; a += 0.01) { const s = juSquash(a); assert.ok(Math.abs(s.sy * s.sxz * s.sxz - 1) < 1e-9, `a=${a}`); }
  assert.deepEqual(juSquash(0), { sy: 1, sxz: 1 }); assert.ok(juSquash(0.18).sy < 1 && juSquash(-0.14).sy > 1);
});

test("곡선: 키를 지나 스프링으로 0, 움직임 줄이기면 넘침 없음·같은 키 끝값 × 배율", () => {
  const c = juCurve([[0, 0], [45, 0.18]], [260, 0.45]);
  assert.equal(juCurveAt(c, 0), 0); assert.ok(Math.abs(juCurveAt(c, 45) - 0.18) < 1e-9); assert.equal(juCurveAt(c, c.end + 1), 0);
  let under = 0; for (let ms = 45; ms < c.end; ms += 2) under = Math.min(under, juCurveAt(c, ms)); assert.ok(under < -0.01, "스프링 넘침(반대로 늘어남)");
  const calm = juCurve([[0, 0], [70, 0.1], [210, -0.12, "outBack"]], [200, 0.42], { amp: 0.35, calm: true });
  for (let ms = 0; ms <= calm.end + 10; ms += 3) assert.ok(Math.abs(juCurveAt(calm, ms)) <= 0.12 * 0.35 + 1e-9, `넘침 없음 ${ms}`);
  assert.equal(juCurveAt(calm, calm.end + 1), 0);
  for (let ms = -5; ms < 2000; ms += 7) assert.ok(Number.isFinite(juCurveAt(c, ms)));
});

test("JuTweens: 실제 dt를 쌓고(한 번 0.1초 상한) 끝나면 비워짐", () => {
  const tw = new JuTweens(), seen = []; let done = 0;
  tw.add({ dur: 200, onUpdate: v => seen.push(v), onDone: () => done++ }); tw.add({ dur: 200, delay: 50, ease: "linear", onDone: () => done++ });
  assert.equal(tw.size, 2);
  tw.step(0.05); tw.step(0.05); assert.equal(tw.size, 2); tw.step(5); assert.equal(tw.size, 1, "한 번에 0.1초만 셈");
  tw.step(0.1); assert.equal(tw.size, 0); assert.equal(done, 2); assert.equal(seen[seen.length - 1], 1);
  tw.add({ dur: 10 }); tw.clear(); assert.equal(tw.size, 0);
});
