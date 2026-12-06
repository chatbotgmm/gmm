// 💬 이야기 카메라 자리 고르기(순수 계산, three 없이 node로 시험 → tests/talkspot.test.js).
//  · 거리: 갈매미 키가 화면 높이의 TALK_FRAC 안팎(폰 세로·PC 가로 모두 25~40%), 세로 화면은 날개까지 가로에 들어가게
//  · 자리: 처음 방향에서 덜 바뀐 자리부터(옆으로 돌기 · 위에서 내려다보기 · 더 가까이) 보고, 눈과 몸 가운데에서 카메라까지 막는 것이 없는 첫 자리.
//    몸은 가려도 얼굴은 보이는 자리가 다음, 그것도 없으면 처음 자리(그때는 talkFocus가 막는 것을 흐리게 함)
export const TALK_FRAC = 0.30;                    // 갈매미 키 / 화면 높이
export const TALK_WIDE = 0.62;                    // 날개 폭(키의 0.8배) / 화면 폭 상한
const TS_RAD = Math.PI / 180;

/** 갈매미 키 h(m) · 세로 화각 fov(도) · 화면 비 aspect → 카메라 거리(m) */
export function talkDistFor(h, fov = 45, aspect = 1, frac = TALK_FRAC) {
  h = Math.max(0.15, +h || 0.8); const t = Math.tan((Number.isFinite(fov) && fov > 1 ? fov : 45) * TS_RAD / 2), a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const byH = h / (2 * frac * t), byW = (0.8 * h) / (2 * TALK_WIDE * t * a);
  return Math.min(40, Math.max(0.6, byH, byW));
}
/** 이 거리에서 갈매미 키가 화면 높이에서 차지하는 비율 */
export const talkFrac = (h, d, fov = 45) => h / (2 * d * Math.tan(fov * TS_RAD / 2));

/** 볼 점과 카메라 자리: pos 발(월드) · yaw 갈매미에서 카메라 쪽 방향(라디안, x = sin, z = cos) · d 거리 · e 위로 더 올림(키 배수) */
export function talkCam(pos, h, yaw, d, e = 0) {
  const t = { x: pos.x, y: pos.y + h * 0.6, z: pos.z }, dy = h * 0.18 + 0.06 + e * h, hz = Math.sqrt(Math.max(d * d - dy * dy, (0.3 * d) ** 2));
  return { t, c: { x: t.x + Math.sin(yaw) * hz, y: t.y + dy, z: t.z + Math.cos(yaw) * hz } };
}
/** 살펴볼 자리 차례(덜 바뀐 자리가 먼저): 옆으로 30°마다 1점 · 위에서 보기 한 칸 0.8점(키의 0.45 · 0.9 · 1.4배 위) · 가까이 한 칸 1점.
 *  still = 앉았거나 기대어 몸을 못 돌림 → 얼굴 쪽 ±50°만, 옆으로 돌기는 두 배로 비쌈(옆얼굴보다 위에서 보는 쪽) */
export function talkCandidates(yaw0, { still = false } = {}) {
  const turns = still ? [0, 20, -20, 35, -35, 50, -50] : [0, 30, -30, 60, -60, 90, -90, 125, -125, 180];
  const out = [];
  for (const [di, dk] of [1, 0.86, 0.75].entries()) for (const [ei, e] of [0, 0.45, 0.9, 1.4].entries()) for (const a of turns)
    out.push({ yaw: yaw0 + a * TS_RAD, dk, e, cost: (Math.abs(a) / 30) * (still ? 2 : 1) + ei * 0.8 + di });
  return out.sort((p, q) => p.cost - q.cost).map(({ yaw, dk, e }) => ({ yaw, dk, e }));
}
/** 첫 맑은 자리. clear(cam, t) → { head, chest } (막는 것이 없으면 true). 돌려주는 값 { yaw, d, e, cam, t, ok: "clear" | "face" | "none", tries } */
export function findTalkSpot({ pos, h, yaw0, dist, still = false, clear, e0 = 0 }) {   // e0 = 모든 자리를 더 위로(누운 갈매미는 얼굴이 위를 봄)
  let face = null, tries = 0;
  for (const k of talkCandidates(yaw0, { still })) {
    const e = k.e + e0, d = dist * k.dk, { t, c } = talkCam(pos, h, k.yaw, d, e); tries++;
    const r = clear ? clear(c, t) : { head: true, chest: true };
    if (r.head && r.chest) return { yaw: k.yaw, d, e, cam: c, t, ok: "clear", tries };
    if (r.head && !face) face = { yaw: k.yaw, d, e, cam: c, t, ok: "face" };
  }
  if (face) return { ...face, tries };
  const { t, c } = talkCam(pos, h, yaw0, dist, e0); return { yaw: yaw0, d: dist, e: e0, cam: c, t, ok: "none", tries };
}
