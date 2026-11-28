// 진동(햅틱) 한 곳: 흩어져 있던 navigator.vibrate를 모음(tools·unitControl·rewardView·hud). 순수 판단(makeHaptics)은 node 시험.
//  · 「진동 끄기」(html[data-vibe="off"])면 늘 조용히(예전에 길게 누르기 진동은 이 설정을 무시했음)
//  · 효과 「끄기」(data-juice="off")면 예전 진동(legacy 패턴)만, 새 패턴·규칙 없음
//  · 효과가 켜져 있으면: 패턴 표 JU_HAPTIC, 진동 사이 120 ms 이상, 플레이어가 2초 안에 화면을 만졌을 때만(책상 위 폰이 알림처럼 울리지 않게),
//    손이 직접 한 일(hand)이 아닌 진동은 10초에 3번까지. 「강하게」는 펄스 ×1.4(한 번 40 ms 이하). exempt(큰 보상 카드)는 시간 규칙을 건너뜀
//  · 진동이 없는 기기(아이폰·PC)나 막힌 iframe이면 아무것도 안 함(모든 호출을 try로)
export const JU_HAPTIC = {
  tick: [5], tap: [8], pat: [6, 50, 6], lift: [6, 24, 14], thud: [24], pop: [12],
  tug: [18, 30, 28], success: [12, 40, 18], big: [18, 40, 30], warn: [18, 50, 18],
};
export const JU_HAPTIC_GAP = 120, JU_HAPTIC_TOUCH = 2000, JU_HAPTIC_IDLE = [3, 10000];
/** 패턴 늘이기: 펄스(짝수 칸)만 ×(강하게 1.4) × k, 한 번 40 ms 이하·3 ms 이상. 쉼(홀수 칸)은 그대로 */
export function juHapticPattern(kind, strong = false, k = 1) {
  const p = JU_HAPTIC[kind]; if (!p) return null;
  return p.map((ms, i) => i % 2 ? ms : Math.max(3, Math.min(40, Math.round(ms * (strong ? 1.4 : 1) * k))));
}
/** env: { now(), canVibrate(), vibrate(p), vibeOff(), level() → "off"|"normal"|"strong", lastTouch() } → juHaptic(kind, { hand, exempt, k, legacy, force }) → 낸 패턴 또는 null */
export function juMakeHaptics(env) {
  let last = -1e15, lastLegacy = -1e15; const idle = new Float64Array(JU_HAPTIC_IDLE[0]).fill(-1e15); let ii = 0;
  return (kind, { hand = false, exempt = false, k = 1, legacy = null, force = false } = {}) => {
    try {
      if (!env.canVibrate() || env.vibeOff()) return null;
      const now = env.now(), lv = env.level();
      if (force) { const p = legacy ?? juHapticPattern(kind); env.vibrate(p); last = now; return p; }
      if (lv === "off") {                                                         // 예전 그대로(예전 칠하기 진동의 60 ms 간격만)
        if (legacy == null || now - lastLegacy < 60) return null;
        lastLegacy = now; env.vibrate(legacy); return legacy;
      }
      if (!exempt) {
        if (now - env.lastTouch() > JU_HAPTIC_TOUCH || now - last < JU_HAPTIC_GAP) return null;
        if (!hand) { if (now - idle[ii] < JU_HAPTIC_IDLE[1]) return null; idle[ii] = now; ii = (ii + 1) % idle.length; }
      }
      const p = juHapticPattern(kind, lv === "strong", k); if (!p) return null;
      env.vibrate(p); last = now; return p;
    } catch { return null; }
  };
}
let juLastTouch = -1e15;
if (typeof addEventListener === "function") for (const ev of ["pointerdown", "pointermove", "pointerup"]) addEventListener(ev, e => { if (ev !== "pointermove" || e.buttons || e.pointerType === "touch") juLastTouch = typeof performance !== "undefined" ? performance.now() : Date.now(); }, { capture: true, passive: true });   // 누르고·끌고·뗀 때 모두 「만짐」(들고 2초 넘게 끌다 놓아도 착지 진동)
const juRoot = () => (typeof document !== "undefined" ? document.documentElement : null);
/** 화면에 묶인 기본 진동(main·tools·unitControl·rewardView·hud가 씀) */
export const juHaptic = juMakeHaptics({
  now: () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
  canVibrate: () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function",
  vibrate: p => navigator.vibrate(p),
  vibeOff: () => juRoot()?.dataset.vibe === "off",
  level: () => juRoot()?.dataset.juice || "normal",
  lastTouch: () => juLastTouch,
});
