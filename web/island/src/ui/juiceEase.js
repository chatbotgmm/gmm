// 게임 주스 움직임 곡선(순수: DOM·three 없음 → node 시험). 모든 easing은 t ∈ [0,1] → 값, t 밖은 0·1로 자르고 NaN을 내지 않음.
//  · juCurve: 찌그러짐·떨어짐 같은 "키 → 스프링" 곡선 하나를 실제 ms로 계산(render/juice.js가 프레임마다 부름)
//  · JuTweens: 실제 dt를 쌓는 트윈 목록(DOM 쪽 작은 연출용)
const juClamp01 = t => (t > 0 ? (t < 1 ? t : 1) : 0);   // NaN → 0

export const JU_EASE = {
  linear: t => juClamp01(t),
  inQuad: t => (t = juClamp01(t), t * t),
  outQuad: t => (t = juClamp01(t), 1 - (1 - t) * (1 - t)),
  outCubic: t => (t = juClamp01(t), 1 - (1 - t) ** 3),
  inOutSine: t => (t = juClamp01(t), -(Math.cos(Math.PI * t) - 1) / 2),
  outBack: (t, s = 1.70158) => (t = juClamp01(t), 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2),   // 넘침 약 10 %(s 1.70158)
  inBack: (t, s = 1.70158) => (t = juClamp01(t), (s + 1) * t ** 3 - s * t * t),
  outElastic: (t, p = 0.35) => (t = juClamp01(t), t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t - p / 4) * 2 * Math.PI / p) + 1),
};

/** 덜 감쇠 스프링의 닫힌 꼴: t초 뒤 0 → 1(넘쳤다가 가라앉음). k = 강성(ω²), zeta < 1 */
export function juSpring(t, k = 220, zeta = 0.5) {
  if (!(t > 0)) return 0;
  const w = Math.sqrt(Math.max(1e-6, k)), z = Math.min(0.999, Math.max(0.01, zeta)), wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t));
}
/** 스프링이 ±tol 안으로 가라앉는 데 걸리는 시간(초, 덮개 e^(−ζωt)/√(1−ζ²) 기준) */
export function juSpringSettle(k = 220, zeta = 0.5, tol = 0.01) {
  const w = Math.sqrt(Math.max(1e-6, k)), z = Math.min(0.999, Math.max(0.01, zeta));
  return Math.log(1 / (tol * Math.sqrt(1 - z * z))) / (z * w);
}
export function juDecaySin(t, hz, decay) { return Math.exp(-decay * t) * Math.sin(2 * Math.PI * hz * t); }
/** 찌그러짐: a > 0 눌림, a < 0 늘임. 부피 보존(sy · sxz² = 1) */
export function juSquash(a, out = { sy: 1, sxz: 1 }) { const sy = Math.max(0.05, 1 - a); out.sy = sy; out.sxz = 1 / Math.sqrt(sy); return out; }

/** 곡선 하나: keys = [[ms, 값, ease?], …](첫 키는 [0, 시작값]), 그 뒤 spring = [k, zeta]면 마지막 값에서 0으로 가라앉음.
 *  calm(움직임 줄이기)이면 넘침 없이: outBack·outElastic → outQuad, 스프링 → outQuad로 같은 시간에 0 */
export function juCurve(keys, spring = null, { amp = 1, calm = false } = {}) {
  const ks = keys.map(([ms, v, e]) => [ms, v * amp, calm && (e === "outBack" || e === "outElastic") ? "outQuad" : e || "outQuad"]);
  const last = ks[ks.length - 1], sk = spring ? juSpringSettle(spring[0], spring[1], 0.02) * 1000 : 0;
  return { ks, spring: spring && !calm ? spring : null, settle: sk, end: last[0] + (spring ? sk : 0), calm };
}
/** 곡선 값(ms 시각). 끝나면 0(스프링이 없으면 마지막 값) */
export function juCurveAt(c, ms) {
  const ks = c.ks; if (!(ms > 0)) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    const a = ks[i - 1], b = ks[i];
    if (ms <= b[0]) { const f = (JU_EASE[b[2]] || JU_EASE.outQuad)((ms - a[0]) / Math.max(1, b[0] - a[0])); return a[1] + (b[1] - a[1]) * f; }
  }
  const last = ks[ks.length - 1]; if (!c.settle) return last[1];
  const t = ms - last[0]; if (t >= c.settle) return 0;
  if (c.spring) return last[1] * (1 - juSpring(t / 1000, c.spring[0], c.spring[1]));
  return last[1] * (1 - JU_EASE.outQuad(t / c.settle));          // calm: 넘침 없이 0으로
}

/** 실제 dt로 도는 트윈 목록. add({ dur(ms), delay, ease, onUpdate(v), onDone }) */
export class JuTweens {
  constructor() { this.list = []; }
  add({ dur = 200, delay = 0, ease = "outCubic", onUpdate = null, onDone = null }) { const t = { dur: Math.max(1, dur), t: -delay, ease, onUpdate, onDone }; this.list.push(t); return t; }
  /** realDt: 초. 끝난 트윈은 빠짐 */
  step(realDt) {
    const L = this.list; if (!L.length) return;
    const d = Math.min(0.1, Math.max(0, realDt || 0)) * 1000;
    for (let i = L.length - 1; i >= 0; i--) {
      const t = L[i]; t.t += d; if (t.t < 0) continue;
      const f = Math.min(1, t.t / t.dur); t.onUpdate?.((JU_EASE[t.ease] || JU_EASE.outCubic)(f));
      if (f >= 1) { L.splice(i, 1); t.onDone?.(); }
    }
  }
  get size() { return this.list.length; }
  clear() { this.list.length = 0; }
}
