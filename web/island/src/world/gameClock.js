// 🕰️ 게임 시계(2026-12-14 사용자 결정: "실시간 기준으로 하면 안될거 같아" → 하루 10분 · 꺼 둔 동안은 멈춤 · 이번엔 하늘·시각만)
//  · 마을 시간(world.time, 초 — 켜 둔 동안만 흐르고 저장됨)에서 셈. 마을 하루 = NEWS_DAY_SECS(600초) = 게임 하루 24시간 → 실제 1초 = 게임 2.4분
//  · 하루는 DAY_START_H시(아침 8시)에 시작: 「n일」(news.js newsDay)이 바뀌는 때 = 아침 8시. 갓 만든 섬(time 0)은 1일 아침 8시
//  · 쓰는 곳: 하늘(render/daylight.js mode "game") → world.hour(영업시간·기온·잠) · world.clock(숙박비 하룻밤 키)
//  · 밤 길이는 계절과 상관없이 하루의 NIGHT_SHARE(40%, 2026-12-14 사용자 결정 "진행"): 게임 시각 DUSK_H~DAWN_H가 밤.
//    하늘은 그날(진짜 날짜)의 해넘이~해돋이를 이 구간에 늘이거나 줄여 맞춤(skyHour) → 해 높이·노을 색은 계절대로, 길이만 고정
//  · 진짜 날짜에 묶인 것(오늘의 부탁·첫 인사·배 시간표·계절 축제·계절)은 아직 기기 날짜 그대로(사용자: "하늘·시각만 먼저")
import { NEWS_DAY_SECS } from "./news.js";
import { sunPosition } from "./sun.js";

export const GAME_DAY_SECS = NEWS_DAY_SECS;
export const DAY_START_H = 8;   // 아침 8시: 한겨울에도 갓 만든 섬이 밝을 때 시작(게임 해 sun.js로 12월 14일 밤이 끝나는 때 = 해 고도 -2° 위 7시 2분 · 8시엔 7.8°)
/** 게임 시계 숙박 키 날짜의 기준(1일 0시). 실제 달력과 상관없는 고정 날짜 — 하룻밤마다 날짜가 하루씩 넘어가기만 하면 됨 */
const EPOCH = [2000, 0, 1];

/** 게임 안에서 흐른 시간(1일 0시부터, 시간 단위) */
export const gameHours = time => DAY_START_H + Math.max(0, time || 0) / GAME_DAY_SECS * 24;
/** 지금 게임 시각(0~24 소수) */
export const gameHour = time => gameHours(time) % 24;
/** 게임 시계 날짜(Date): 1일 0시 = 2000-01-01 0시 기준으로 날짜·시·분이 넘어감(숙박비 하룻밤 키 BK.stayKey용) */
export function gameDate(time) {
  const h = gameHours(time), day = Math.floor(h / 24), rest = (h - day * 24) * 3600;
  return new Date(EPOCH[0], EPOCH[1], EPOCH[2] + day, 0, 0, Math.floor(rest), Math.round((rest % 1) * 1000));
}
/** 밤 = 하루의 40% · 게임 시각 6시에 밤이 끝나고 20.4시(20시 24분)에 시작 */
export const NIGHT_SHARE = 0.4, DAWN_H = 6, DUSK_H = DAWN_H + 24 * (1 - NIGHT_SHARE);
/** 밤 판정 해 높이(도): world.isNight = daylight.night > 0.5 = 해 높이 -2° 아래(render/daylight.js) */
export const NIGHT_ELEV = -2;
const sunCache = new Map();
/** 그날(진짜 날짜)의 해 높이가 NIGHT_ELEV를 넘는 때(rise)·다시 내려가는 때(set), 시간 소수. 1분 간격으로 찾고 날짜마다 한 번만 셈 */
export function sunTimes(base) {
  const key = `${base.getFullYear()}-${base.getMonth()}-${base.getDate()}`; let r = sunCache.get(key); if (r) return r;
  let rise = null, set = null, prev = null;
  for (let m = 0; m <= 1440; m++) {
    const up = sunPosition(new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, m)).elev >= NIGHT_ELEV;
    if (prev !== null && up !== prev) { if (up && rise === null) rise = m / 60; else if (!up && rise !== null && set === null) set = m / 60; }
    prev = up;
  }
  r = rise !== null && set !== null && set > rise ? { rise, set } : { rise: DAWN_H, set: DUSK_H };   // 못 찾으면(극지 등) 게임 시각 그대로
  if (sunCache.size > 400) sunCache.clear(); sunCache.set(key, r); return r;
}
/** 게임 시각 → 하늘 시각: 낮(DAWN_H~DUSK_H)은 그날 해돋이~해넘이에, 밤은 해넘이~다음 해돋이에 고르게 맞춤 */
export function skyHour(h, { rise, set }) {
  const dayLen = DUSK_H - DAWN_H;
  if (h >= DAWN_H && h < DUSK_H) return rise + (h - DAWN_H) / dayLen * (set - rise);
  const k = ((h - DUSK_H) % 24 + 24) % 24 / (24 - dayLen);
  return (set + k * (rise + 24 - set)) % 24;
}
/** 바탕 날짜(계절·해 높이용 — 진짜 날짜)에 게임 시각을 하늘 시각으로 바꿔 얹은 Date(하늘 계산용) */
export function onDate(base, time) {
  const d = new Date(base.getTime()); d.setHours(0, 0, 0, 0);
  const s = skyHour(gameHour(time), sunTimes(base)) * 3600; d.setHours(0, 0, Math.floor(s), Math.round((s % 1) * 1000)); return d;
}
/** 「n일 hh:mm」 같은 글에 쓰는 시·분 */
export const gameClockText = time => { const h = gameHour(time), hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`; };
