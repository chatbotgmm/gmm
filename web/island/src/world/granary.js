// 저장고(겨울 대비)의 순수 계산: 역할 한 줄 · 오늘 기록(맡김·사 먹음·나눠 받음, 날이 바뀌면 0부터) · 겨울 버팀 날수.
//  쌓기·꺼내기 규칙은 World.stockFood · takeFood(economy.js GRANARY_BUY · GRANARY_MAX · RATION_FULL). 여기는 세기와 보여 줄 숫자만.
import { HUNGER_PER_SEC } from "./jobs.js";
import { FOOD_FULL } from "./economy.js";
import { SEASONS } from "./season.js";
import { NEWS_DAY_SECS } from "./news.js";

/** 저장고 카드·마을 앱이 같이 쓰는 역할 한 줄 */
export const GRANARY_ROLE = "농부와 어부가 남는 음식을 맡기고, 배고픈 갈매미가 사 먹어요. 돈이 없으면 나눠 받아요";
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
