// 저장고(겨울 대비)의 순수 계산: 역할 한 줄 · 오늘 기록(맡김·사 먹음·나눠 받음, 날이 바뀌면 0부터) · 겨울 버팀 날수.
//  쌓기·꺼내기 규칙은 World.stockFood · takeFood(economy.js GRANARY_BUY · GRANARY_MAX · RATION_FULL). 여기는 세기와 보여 줄 숫자만.
import { HUNGER_PER_SEC } from "./jobs.js";
import { FOOD_FULL } from "./economy.js";
import { SEASONS } from "./season.js";
import { NEWS_DAY_SECS } from "./news.js";

/** 저장고 카드·마을 앱이 같이 쓰는 역할 한 줄 */
export const GRANARY_ROLE = "겨울 먹을 것을 모아 두고, 공사 재료를 맡아 두고, 음식 값이 너무 오르내리지 않게 잡아 줘요";
const nat = v => Math.max(0, Math.floor(Number(v) || 0));
/** 저장에서 읽은 오늘 기록(예전 저장엔 없음 → 0) */
export const granaryLogFromSave = j => ({ day: nat(j?.day), stock: nat(j?.stock), buy: nat(j?.buy), free: nat(j?.free) });
/** 기록 하나 더함: kind = stock(맡긴 음식 개수) · buy(사 먹음) · free(나눠 받음). 날이 바뀌었으면 먼저 0으로 */
export function granaryTally(log, day, kind, n = 1) {
  if (log.day !== day) { log.day = day; log.stock = 0; log.buy = 0; log.free = 0; }
  log[kind] = (log[kind] || 0) + n; return log;
}
/** 오늘 기록(다른 날의 기록이면 0) */
export const granaryToday = (log, day) => log && log.day === day ? { stock: log.stock, buy: log.buy, free: log.free } : { stock: 0, buy: 0, free: 0 };
/** 겨울에 한 마리가 마을 하루(600초)에 먹는 음식 수 = 배고픔 초당 0.25 × 600초 × 겨울 1.25배 × 넓은 지도 배수 ÷ 음식 한 개 35.
 *  깨어 있는 갈매미 기준(자는 동안은 0.2배만 배고파서 실제로는 조금 덜 먹음 → 버팀 날수는 낮게 잡은 값) */
export const winterMealsPerDay = w => HUNGER_PER_SEC * NEWS_DAY_SECS * (SEASONS.winter.hunger || 1) * (w?.hungerScale ?? 1) / FOOD_FULL;
/** 지금 저장고만으로 지금 주민이 겨울에 며칠 먹는가(소수 한 자리). 주민이 없으면 null */
export function winterDaysOf(w) {
  const n = w?.units?.length || 0; if (!n) return null;
  return Math.floor((w.granary || 0) / (n * winterMealsPerDay(w)) * 10) / 10;
}

// ---- 겨울까지(실제 날짜: 계절은 기기 날짜를 따름 season.js) — 12월 1일(기상청 겨울 시작)까지 남은 날. 겨울(12~2월)이면 0
/** today: Date · season: 지금 계절(겨울이면 0) */
export function daysToWinter(today, season) {
  const d = today || new Date(), m = d.getMonth() + 1;
  return season === "winter" || m === 12 || m <= 2 ? 0 : Math.ceil((new Date(d.getFullYear(), 11, 1) - d) / 86400000);
}
/** 날짜 열쇠("2026-11-28") → 그날 낮 12시 Date(잘못된 열쇠면 null) */
export function dateOfKey(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || "")); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null;
}
/** 가을 알림을 띄울 날: 겨울까지 이 날 수 안쪽이면 하루 한 번 소식(World.setDay → "winterSoon") */
export const WINTER_HINT_DAYS = 14;

// ---- 공용 창고: 저장고 한 채마다 공사 재료 칸(b.mat). 마을 재료(world.res)의 일부가 그 저장고에 놓여 있는 것(은행 창고 몫 = res − 저장고들 몫)
export const MATS = ["wood", "stone", "iron"];
export const matSum = m => MATS.reduce((s, k) => s + (m?.[k] || 0), 0);
/** 저장에서 읽은 저장고 재료(예전 저장엔 없음 → 빈 칸) */
export const matFromSave = m => ({ wood: nat(m?.wood), stone: nat(m?.stone), iron: nat(m?.iron) });

// ---- 물가 안정: 음식 값이 싸면 저장고가 남는 음식을 사 모으고, 비싸지면 모은 음식을 정한 값에 풂(사 먹는 값이 그 위로 안 오름)
//  기준 값 n = 기본 음식 값(economy.js FOOD_PRICE 3) + 계절 덧값(겨울 +1). 값은 모두 물가 P를 곱하기 전 지수(화면엔 × P 해서 보임)
export const STAB_MODES = [{ v: 0, name: "끄기" }, { v: 1, name: "보통" }, { v: 2, name: "강하게" }];
export const STAB_DEFAULT = 1;
/** 저장에서 읽은 세기(예전 저장엔 없음 → 보통) */
export const stabFromSave = v => (v === 0 || v === 1 || v === 2 ? v : STAB_DEFAULT);
/** 풀기 시작하는 저장고 음식 수(이보다 적으면 겨울 몫으로 남김) */
export const STAB_MIN = 4;
/** 저장고 음식이 칸의 이 몫보다 적으면 값이 비싸도 사 모음(겨울 몫이 먼저) */
export const STAB_FLOOR = 0.5;
/** 세기 → { buy: 이 값 이하일 때만 사 모음, sell: 이 값보다 비싸지면 풂 }. 보통·강하게 모두 평소 값 n이 기준(풀 때 값만 다름: stabPrice).
 *  끄기 = 예전처럼 늘 사 모으고 풀지 않음.
 *  (검토: 예전 띠 보통 { buy n, cap n+1 }은 음식 값 지수가 2~5라 겨울(n 4 → cap 5)엔 풀 수가 없었고, 30일 × 6씨앗에서 푸는 때가 0~0.7%뿐.
 *   강하게 { buy n+1, cap n }은 n+1일 때 사 모으며 동시에 풀어 남는 음식을 빙빙 돌림) */
//  강하게는 계절 덧값 없는 한 해 평소 값 base(겨울에도 3)를 지킴: 겨울 덧값까지 모은 음식으로 눌러 저장고가 더 빨리 빔.
//  (검토: 띠를 둘 다 n으로 두었을 땐 강하게와 보통이 지수 n+2일 때만 달라 famesim 30일 × 6씨앗 숫자가 거의 같았음)
export function stabBand(mode, n, base = n) {
  return mode === 2 ? { buy: n, sell: Math.min(n, base) } : mode === 1 ? { buy: n, sell: n } : { buy: Infinity, sell: Infinity };
}
/** 풀 때 값(지수): 보통 = 지금 값보다 한 칸 싸게(평소 값 n 밑으로는 안 내림) · 강하게 = 한 해 평소 값 base */
export const stabPrice = (mode, n, idx0, base = n) => mode === 2 ? Math.min(n, base) : Math.max(n, idx0 - 1);
