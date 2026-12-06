// 🙋 옆에서 거들기 한 판(미니게임 1단계: 🩺 병원 「숨결 맞추기」 · ♨️ 목욕탕 「탕 온도 맞추기」). 순수 계산만(숫자·판단). 굴림 없음.
//  설계: 미니게임 설계 검토 문서 3장(공통 뼈대)·4장(1단계) + 사용자 결정(2026-12-06).
//  · 들어가기: 들여다보기 머리 판 「🙋 내가 맡아 볼래요」 · 건물 카드 data-act="help". 나가기: 그만하기 · Esc · 문 · 시간 끝.
//    당번이 있어도 옆에서 거들 수 있음(사용자 결정). 그래서 "당번이 오면 교대"로 끝나는 길은 없음.
//  · 판 길이: 실제 초. 판 동안 마을 배속은 ×1로 묶음(shiftSteps) — 유료판 ×2·×3이어도. 일시정지는 없음(마을 긴장감은 그대로).
//    그래서 World.update의 dt(마을 초)로 판 시계를 세도 실제 시간과 같음.
//  · 손님은 실제 갈매미뿐(가짜를 만들지 않음). 0마리면 "준비하기"(침대 정리 · 물 데워 두기): 별은 1개까지.
//  · 손님 붙잡기: 판 동안 그 건물 안 손님은 SHIFT_HOLD_MAX초까지 나가지 않고 기다려 줌. 배고프면(HUNGRY 아래) 바로 놓아줌(먹으러 나감).
//  · 실패는 없음: 별 0개여도 "괜찮아요 ♪"와 작은 수고비. 벌은 없음.
//  · 보상(사용자 원문 "긴장감 해소용으로 하는거니까 돈으로 보상을 주자. 많이 주지는 말고"):
//    금고 돈(World.vaultBonus — 새로 찍는 돈, 곧바로 밀린 품삯부터 갚음. 이것은 의도된 효과).
//    한 판에 별 0~3 → SHIFT_PAY 2·4·6·8🪙, 마을 하루(실제 날짜 열쇠, World.petKey) SHIFT_DAY_CAP 36🪙까지.
//    물가 반영: 중앙은행이 켜진 섬은 scaleP(값 × 물가 P) — 품삯(round(2 × P))과 같은 길. 물가가 올라도 한 판의 몫이 품삯 한두 번 정도로 유지됨.
//    너무 짧은 판(SHIFT_PAY_MIN 15초 아래)은 수고비 없음(문 열고 닫기만 되풀이해 돈을 모으지 않게). 정도 없음.
//  · 정: 쓰다듬기 하루 상한(PET_BOND_DAILY)과 따로, 도와준 손님 갈매미마다 한 판에 SHIFT_BOND, 하루 SHIFT_BOND_DAILY 1.5까지.
//  · 저장: 판 상태는 저장하지 않음(닫히면 그냥 끝). 하루 상한 장부 shiftBook { day, coins, bond: { unitId: 오른 정 } }만 저장(예전 저장엔 없음 → 빈 장부).
import { BUILDINGS } from "../data/catalog.js";
import { scaleP } from "./monetary.js";
import { HUNGRY } from "./jobs.js";
import { BODY_NORMAL } from "./climate.js";

export const SHIFT_MIN_SECS = 30, SHIFT_MAX_SECS = 90;
export const SHIFT_PAY = [2, 4, 6, 8];          // 별 0~3개(물가 1 기준). 별 0개도 수고비 조금(벌 없음)
export const SHIFT_DAY_CAP = 36;                // 마을 하루 상한(물가 1 기준) — 별 3개 네 판 반쯤
export const SHIFT_PAY_MIN = 15;                // 이만큼(초) 해야 수고비·정이 나옴
export const SHIFT_BOND = 0.5, SHIFT_BOND_DAILY = 1.5;
export const SHIFT_HOLD_MAX = 30;               // 손님을 붙잡아 두는 최대 초(그 손님이 판 동안 이 건물에서 더 머문 시간)
export const PREP_STARS = 1;                    // 손님 없이 준비만 한 판의 별 상한

/** 판 종류: 건물마다 이름 · 판 길이(실제 초) · 조작. 글에 가운뎃점·괄호 없음 */
export const SHIFT_KINDS = {
  clinic: { icon: "🩺", name: "숨결 맞추기", secs: 45, how: "숨결 방울이 가장 클 때 톡 눌러요", prep: "누운 환자가 없어요. 침대를 톡톡 정리해 둬요", guest: "환자" },
  bath: { icon: "♨️", name: "탕 온도 맞추기", secs: 60, how: "불 지피기를 꾹 누르면 물이 데워지고 떼면 식어요", prep: "손님이 없어요. 물을 알맞게 데워 둬요", guest: "손님" },
};
/** 이 건물에서 할 수 있는 판 종류(없으면 null) */
export const shiftKindOf = defId => BUILDINGS[defId]?.clinic ? "clinic" : defId === "bathhouse" ? "bath" : null;
/** 판 길이(초): 30~90 */
export const shiftSecs = kind => Math.max(SHIFT_MIN_SECS, Math.min(SHIFT_MAX_SECS, SHIFT_KINDS[kind]?.secs ?? 60));
/** 판 동안 마을 배속: 한 프레임 걸음 수를 1로 묶음 */
export const shiftSteps = (steps, run) => run ? 1 : steps;

/** 새 판(저장 안 함) */
export function newRun(kind, bId) {
  return { kind, bId, t: 0, secs: shiftSecs(kind), held: {}, guests: {}, prep: 0, taps: 0, good: 0, ok: 0, water: BATH_START, heat: false, bandT: 0, guestT: 0, prepT: 0, done: false };
}

// ---- 🩺 숨결 맞추기: 남은 회복 점수(sick.left)가 클수록 숨이 빠름 → 나아 갈수록 느긋해짐(숫자 없이 손끝으로)
export const BREATH_SLOW = 3.0, BREATH_FAST = 1.8;   // 한 번 숨 쉬는 초(다 나아 갈 때 · 막 걸렸을 때)
export const BEAT_GOOD = 0.85, BEAT_OK = 0.6, BEAT_GAP = 0.5;   // 방울 크기(0~1) 판정 · 같은 환자를 다시 누를 수 있는 간격(초)
export const CLINIC_GOAL = 8;                        // 한 판에 맞추면 좋은 숨 수(설계 6~8번)
/** 숨 한 번의 길이(초): left/max 비율이 클수록 짧음 */
export const breathPeriod = (left, max = 300) => BREATH_SLOW - (BREATH_SLOW - BREATH_FAST) * Math.max(0, Math.min(1, (left || 0) / (max || 1)));
/** 갈매미마다 숨 박자가 겹치지 않게 미는 몫(0~1, id 글자로) */
export const breathOffset = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 997; return h / 997; };
/** 방울 크기 0~1: 0에서 시작해 반 박자에 가장 큼 */
export const breathSize = (t, period, off = 0) => (1 - Math.cos(2 * Math.PI * (t / period + off))) / 2;
/** 누른 때의 판정: "good" | "ok" | "miss" */
export const judgeBeat = size => size >= BEAT_GOOD ? "good" : size >= BEAT_OK ? "ok" : "miss";

// ---- ♨️ 탕 온도 맞추기: 물 온도 하나, 갈매미마다 좋아하는 구간이 다름(체질 — 불씨는 뜨겁게, 그림자·물방울은 미지근하게)
export const BATH_MIN = 30, BATH_MAX = 50, BATH_START = 36;
export const BATH_HEAT = 3, BATH_COLD_TAP = 2;       // 꾹 누르는 동안 초당 오름 · 찬물 한 번에 내림
export const BATH_BAND = [40, 44];
export const BATH_BANDS = { "불씨": [43, 47], "그림자": [36, 40], "물방울": [37, 41], "자이언트": [41, 45] };
export const BATH_PREP_BAND = [38, 44];              // 손님이 없을 때 "알맞게 데워 둔" 물
export const BATH_WARM_MUL = 1.6;                    // 구간 안 손님의 몸 녹는 빠르기(목욕탕 warm 0.05 → 0.08)
export const BATH_HELPED = 3;                        // 구간 안에 이만큼(초) 있었던 손님 = 도와준 손님
/** 식는 빠르기(초당): 바깥이 추울수록 빨리 식음 */
export const bathCool = air => 0.8 + Math.max(0, 15 - (air ?? 15)) * 0.04;
/** 물 온도 한 걸음 */
export const stepWater = (T, heat, dt, air) => Math.max(BATH_MIN, Math.min(BATH_MAX, T + (heat ? BATH_HEAT : -bathCool(air)) * dt));
/** 이 갈매미가 좋아하는 구간 [아래, 위] — form은 EV.formOf(u) */
export const bathBand = form => BATH_BANDS[form] || BATH_BAND;
export const inBand = (T, band) => T >= band[0] && T <= band[1];
/** 몸 녹는 배수: 판 동안 구간 안에 있고 체온이 아직 보통 아래일 때만(그 밖엔 1 — 판이 없으면 늘 1) */
export const warmMul = (T, band, bodyT) => inBand(T, band) && (bodyT ?? BODY_NORMAL) < BODY_NORMAL ? BATH_WARM_MUL : 1;

// ---- 붙잡기
/** 손님을 더 붙잡아도 되나: 배고프지 않고 SHIFT_HOLD_MAX초 안 */
export const holdOk = (heldSecs, full) => (full ?? 80) >= HUNGRY && (heldSecs || 0) < SHIFT_HOLD_MAX;

// ---- 점수
/** 별 0~3: score 0~1 */
export const starsOf = score => score >= 0.8 ? 3 : score >= 0.5 ? 2 : score >= 0.25 ? 1 : 0;
/** 판 점수(0~1)와 별. 손님이 없었으면(준비만) 별은 PREP_STARS까지 */
export function scoreRun(run) {
  const guests = Object.keys(run.guests).length; let score = 0;
  if (run.kind === "clinic") {
    if (guests) { const hit = run.good + 0.5 * run.ok; score = (run.taps ? hit / run.taps : 0) * Math.min(1, (run.good + run.ok) / CLINIC_GOAL); }
    else score = Math.min(1, run.prep / 6);
  } else if (run.kind === "bath") score = run.guestT > 0 ? run.bandT / run.guestT : run.t > 0 ? run.prepT / run.t : 0;
  const stars = guests ? starsOf(score) : Math.min(PREP_STARS, starsOf(score));
  return { score: Math.max(0, Math.min(1, score)), stars, guests };
}

// ---- 하루 장부(저장)
export const emptyBook = day => ({ day: day ?? null, coins: 0, bond: {} });
/** 날짜가 바뀌었으면 새 장부 */
export const bookFor = (book, day) => book && book.day === day ? book : emptyBook(day);
/** 저장에서 읽기(예전 저장엔 없음 → 빈 장부) */
export function bookFromSave(j) {
  if (!j || typeof j !== "object") return emptyBook(null);
  const bond = {}; for (const [k, v] of Object.entries(j.bond && typeof j.bond === "object" ? j.bond : {})) { const n = +v; if (n > 0) bond[k] = Math.min(SHIFT_BOND_DAILY, n); }
  return { day: typeof j.day === "string" || Number.isFinite(j.day) ? j.day : null, coins: Math.max(0, Math.floor(+j.coins || 0)), bond };
}
/** 오늘 더 받을 수 있는 돈(물가 P) */
export const payCap = (P = 1) => scaleP(SHIFT_DAY_CAP, P || 1);
export const payLeft = (book, P = 1) => Math.max(0, payCap(P) - (book?.coins || 0));
/** 이 판의 수고비: 별에 따라 · 물가 반영 · 오늘 남은 몫까지 · 짧은 판은 0 */
/** 별 수에 맞는 한 판 값(물가 반영, 하루 상한 전) */
export const payFor = (stars, P = 1) => scaleP(SHIFT_PAY[Math.max(0, Math.min(3, stars | 0))], P || 1);
export function shiftPay(stars, played, book, P = 1) {
  if (!(played >= SHIFT_PAY_MIN)) return 0;
  return Math.min(payFor(stars, P), payLeft(book, P));
}
/** 이 갈매미에게 오늘 더 오를 수 있는 정 */
export const bondLeft = (book, id) => Math.max(0, SHIFT_BOND_DAILY - (book?.bond?.[id] || 0));

/** 판 결과 한마디(별 수마다, 실패해도 다정하게). 글에 가운뎃점·괄호 없음 */
export const RESULT_SAY = ["괜찮아요 ♪ 와 줘서 고마워요", "고마워요 ♪ 손이 따뜻했어요", "잘했어요 ♪ 다들 편안해 보여요", "최고예요 ♪ 오늘의 일등 일손이에요"];
