// 🍳 요리(간단판): 가방의 날것(음식·물고기)을 부엌에서 조리해 먹으면 같은 재료로 포만감이 더 큼. 순수 규칙만(월드·화면·월드 난수 모름).
//  · 요리 2종: 🍲 채소 수프(음식 → +56) · 🐟 생선구이(물고기 → +48) = 날것(35·30) × COOK_MULT 1.6
//    근거: 부엌까지 걷기(10~20초) + 조리 COOK_SECS 5초 ≈ 포만감 4~6을 씀 → ×1.6이면 한 끼 +18~21을 더 얻어 순이득 +12~17(요리가 「참으로」 이득).
//    ×2는 배고픔 35에서 먹으면 105로 OVERFULL 100(게으름)을 넘음 → 35 + 56 = 91로 둠. 그래도 넘칠 땐 날것(cookFits)
//  · 조리 장소: 내 집에 오븐 가구가 있으면 그 집 안 오븐 앞 · 다 지은 카페·베이커리(공용 부엌) 문 앞. 없으면 날것
//  · 똑똑함: 숨은 영리함 witOf(섬 씨앗 + 갈매미 id 해시, 저장 안 함·월드 난수 안 씀) ≥ SMART_AT(약 40 %) → 요리하면 더 든든한 걸 앎.
//    아닌 갈매미는 날것. 다만 누가 조리를 마칠 때 같은 곳(밖이면 밖, 집 안이면 그 집 안)의 곁(LEARN_R칸)에 있으면 배울 수 있음(u.cookKnow, 저장)
//    배우기는 갈매미마다 하루 한 번만 굴림(LEARN_P 5 %) — 문 앞이 붐벼도 하루 기회는 하나라 영리함의 구별이 몇 주는 남음
//  · 돈은 안 움직임(재료는 이미 가방에 있음) → 금고·주머니 장부 영향 없음
import { strHash } from "./evolve.js";
import { OVERFULL } from "./jobs.js";

export const COOK_MULT = 1.6, COOK_SECS = 5, COOK_MIN = 15, COOK_PATH_MAX = 30, COOK_COOL = 90;
export const SMART_AT = 0.6, LEARN_P = 0.05, LEARN_R = 3, LEARN_DAY_SECS = 600;
/** 날것 포만감(economy.js FOOD_FULL · FISH_FULL과 같은 값) → 요리 */
export const DISHES = Object.freeze({
  food: Object.freeze({ id: "soup", icon: "🍲", raw: 35, full: Math.round(35 * COOK_MULT) }),
  fish: Object.freeze({ id: "grill", icon: "🐟", raw: 30, full: Math.round(30 * COOK_MULT) }),
});
/** 공용 부엌이 되는 건물 */
export const KITCHEN_DEFS = new Set(["cafe", "bakery"]);

/** strHash(FNV-1a)의 윗자리는 끝 글자에 둔해서(u10~u19가 한꺼번에 같은 쪽) 섞어서 씀(murmur3 fmix32) → 0~1 */
const mix01 = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** 숨은 영리함 0~1(섬마다 다르게, 같은 갈매미는 늘 같은 값) */
export const witOf = (u, seed = 7) => mix01(strHash(`wit:${seed | 0}:${u?.unitId ?? u?.name ?? ""}`));
export const isSmart = (u, seed = 7) => witOf(u, seed) >= SMART_AT;
/** 요리를 아는가(타고난 영리함 또는 배움) */
export const knowsCook = (u, seed = 7) => !!u && (!!u.cookKnow || isSmart(u, seed));
/** 가방에서 조리할 날것: 음식 먼저, 없으면 물고기. 없으면 null */
export const rawPick = u => (u?.inv?.food > 0 ? "food" : u?.inv?.fish > 0 ? "fish" : null);
/** 지금 조리하면 너무 부르지 않은가(게으름 문턱 OVERFULL 안) */
export const cookFits = (u, k = rawPick(u)) => !!k && (u.full ?? 80) + DISHES[k].full <= OVERFULL;
/** 배우기 굴림(월드 난수 안 씀): 섬 씨앗·배우는 갈매미 id·마을 날짜 해시 → 갈매미마다 하루 한 번의 기회(그날 몇 번을 봐도 같은 결과) */
export const learnRoll = (learner, t = 0, seed = 7) => mix01(strHash(`learn:${seed | 0}:${learner?.unitId}:${Math.floor(t / LEARN_DAY_SECS)}`)) < LEARN_P;
/** 길 길이(칸): 다듬은 길 점 사이 거리 합 */
export function pathCells(u) {
  const p = u?.path; if (!p?.length) return 0;
  let s = Math.hypot(p[0][0] + 0.5 - u.x, p[0][1] + 0.5 - u.z);
  for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return s;
}
