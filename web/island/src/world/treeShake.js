// 🌲 나무 흔들기(순수 계산: 화면을 모름, 난수는 받아서 씀 → tests/treeshake.test.js).
// 둘러보기 모드에서 다 자란 나무(나무·야자수)를 누르면 흔들리고, 가끔 장작·아주 드물게 솔방울·가끔 선물이 떨어져 내 주머니(world.items)로.
//  · 난수는 마을 난수(world.rnd)가 아닌 따로 굴리는 난수(world.shakeRnd)만 씀 → 흔들어도 갈매미·날씨·반짝이의 난수 순서가 그대로(시뮬은 같은 결과)
//  · 농사처럼 되지 않게: 방금 흔든 나무는 SHAKE_COOLDOWN초(실제 시간) 동안 살짝 흔들리기만 함 · 장작은 마을 하루에 SHAKE_WOOD_DAY개까지
//  · 장작(MATERIAL_ITEMS firewood)은 선물이 아니라 공사 재료: 배낭에서 「저장고에 넣기」로 저장고 공사 재료 칸(b.mat.wood)에 맡김(돈은 받지 않음 — 기부)
import { ITEMS, MATERIAL_ITEMS } from "../data/catalog.js";
import { sparkleKinds } from "./sparkles.js";

// ---- 고르기 쉬운 숫자(여기 한곳에)
export const SHAKE_WOOD_P = 0.35;       // 한 번 흔들 때 장작 1개가 떨어질 확률
export const SHAKE_CONE_P = 0.01;       // 솔방울(아주아주 드묾)
export const SHAKE_SNOWCONE = 0.1;      // 겨울엔 솔방울 열 번에 한 번쯤 눈꽃 솔방울
export const SHAKE_GIFT_P = 0.03;       // 가끔 선물(마을 반짝이 중 지금 계절 것: 엽서·벚꽃 가지·네잎클로버·도토리·고드름)
export const SHAKE_COOLDOWN = 20;       // 방금 흔든 나무는 실제 20초 동안 아무것도 안 떨어짐(살짝 흔들리기만)
export const SHAKE_WOOD_DAY = 8;        // 장작은 마을 하루(600초)에 8개까지
export const FIREWOOD_WOOD = 1;         // 장작 1개 = 저장고 나무 1개(나무꾼이 한 그루를 베면 나무 2개 남짓 → 흔들어 떨군 장작 하나는 1개)
export const FIREWOOD = "firewood";
export const SHAKE_CAP_LINE = "🪵 오늘은 장작을 넉넉히 모았어요";

/** 흔들기 난수의 씨앗: 섬 씨앗 + 마을 시간(반짝이 sparkleSeed와 같은 방식, 다른 수를 섞어 다른 순서) */
export const shakeSeed = (seed, time = 0) => ((+seed || 0) * 2654435761 + 4099 + Math.floor(+time || 0) * 69061) >>> 0;
/** 흔들 수 있는 나무인가: 다 자람(묘목 아님) · 베여 그루터기가 아님 · 치우지 않음 */
export const canShake = t => !!t && t.alive !== false && !(t.grow > 0) && !t.sapling && !t.removed;
/** 선물로 떨어질 수 있는 것: 지금 계절의 마을 낮 반짝이(이야기·도장 선물·보물·드문 모습·밤 반짝이·솔방울은 빼고) */
export const shakeGiftPool = season => sparkleKinds("village", season).filter(i => i.gift && i.id !== "pinecone" && !i.rareOf && !i.stampGift && !i.story);
/** 저장에서 읽은 흔들기 기록 { day 마을 날, wood 그날 주운 장작, gave 그날 저장고에 넣은 장작 } (예전 저장엔 없음 → 0) */
const shakeNat = v => Math.max(0, Math.floor(Number(v) || 0));
export const shakeFromSave = j => ({ day: shakeNat(j?.day), wood: shakeNat(j?.wood), gave: shakeNat(j?.gave) });
/** 오늘 기록(다른 날의 기록이면 0) */
export const shakeToday = (log, day) => log && log.day === day ? { wood: log.wood, gave: log.gave } : { wood: 0, gave: 0 };
/** 기록에 더함(날이 바뀌었으면 먼저 0으로) */
export function shakeTally(log, day, kind, n = 1) {
  if (log.day !== day) { log.day = day; log.wood = 0; log.gave = 0; }
  log[kind] = (log[kind] || 0) + n; return log;
}
/** 오늘 더 주울 수 있는 장작 수 */
export const woodLeft = (log, day) => Math.max(0, SHAKE_WOOD_DAY - shakeToday(log, day).wood);

/** 한 번 흔든 결과: { kind: "cone" | "gift" | "wood" | null, item: ITEMS·MATERIAL_ITEMS 줄 | null, capped: 장작이 나올 차례였는데 오늘 몫을 다 채움 }.
 *  난수를 kind에 한 번, 선물일 때 고르기에 한 번 더 씀. 띠: [0, 솔방울) [, +선물) [, +장작) 나머지는 없음 */
export function rollShake(rnd, { season = "summer", woodLeft: left = SHAKE_WOOD_DAY } = {}) {
  const r = rnd();
  if (r < SHAKE_CONE_P) {
    const snow = season === "winter" && r < SHAKE_CONE_P * SHAKE_SNOWCONE;
    return { kind: "cone", item: ITEMS.find(i => i.id === (snow ? "snowCone" : "pinecone")) || null, capped: false };
  }
  if (r < SHAKE_CONE_P + SHAKE_GIFT_P) {
    const pool = shakeGiftPool(season), k = rnd(); if (!pool.length) return { kind: null, item: null, capped: false };
    return { kind: "gift", item: pool[Math.floor(k * pool.length)], capped: false };
  }
  if (r < SHAKE_CONE_P + SHAKE_GIFT_P + SHAKE_WOOD_P) {
    if (left <= 0) return { kind: null, item: null, capped: true };
    return { kind: "wood", item: MATERIAL_ITEMS.find(i => i.id === FIREWOOD), capped: false };
  }
  return { kind: null, item: null, capped: false };
}
