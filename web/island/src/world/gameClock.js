// 🕰️ 게임 시계(2026-12-14 사용자 결정: "실시간 기준으로 하면 안될거 같아" → 하루 10분 · 꺼 둔 동안은 멈춤 · 이번엔 하늘·시각만)
//  · 마을 시간(world.time, 초 — 켜 둔 동안만 흐르고 저장됨)에서 셈. 마을 하루 = NEWS_DAY_SECS(600초) = 게임 하루 24시간 → 실제 1초 = 게임 2.4분
//  · 하루는 DAY_START_H시(아침 8시)에 시작: 「n일」(news.js newsDay)이 바뀌는 때 = 아침 8시. 갓 만든 섬(time 0)은 1일 아침 8시
//  · 쓰는 곳: 하늘(render/daylight.js mode "game") → world.hour(영업시간·기온·잠) · world.clock(숙박비 하룻밤 키)
//  · 진짜 날짜에 묶인 것(오늘의 부탁·첫 인사·배 시간표·계절 축제·계절)은 아직 기기 날짜 그대로(사용자: "하늘·시각만 먼저")
import { NEWS_DAY_SECS } from "./news.js";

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
/** 바탕 날짜(계절·해 높이용 — 진짜 날짜)에 게임 시각을 얹은 Date(하늘 계산용) */
export function onDate(base, time) {
  const d = new Date(base.getTime()); d.setHours(0, 0, 0, 0);
  const s = gameHour(time) * 3600; d.setHours(0, 0, Math.floor(s), Math.round((s % 1) * 1000)); return d;
}
/** 「n일 hh:mm」 같은 글에 쓰는 시·분 */
export const gameClockText = time => { const h = gameHour(time), hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`; };
