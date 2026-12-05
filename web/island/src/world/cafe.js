// ☕ 카페 바리스타(카페 당번): 카운터 뒤에서 코코아를 파는 갈매미. 순수 규칙만 두고 World가 부름(node로 시험).
//  · 누가 바리스타가 되나: 당번 의사와 같은 방식 — 플레이어가 카페 카드의 「☕ 바리스타 정하기」에서 마을 갈매미 하나를 고름(world.setBarista).
//    직업(u.job)은 그대로(원래 일도 함). 한 마리는 한 카페만 맡고, 당번 의사와 겸하지 않음(하나를 맡으면 다른 하나는 풀림).
//    저장: 카페 건물의 barista(unitId) 칸 하나(당번 의사의 doctor와 같음, 비어 있으면 저장에 안 씀). 예전 저장엔 없음 → 바리스타 없음.
//  · 언제 카페에 가나: 카페에 손님이 줄 서 있거나 코코아를 사러 오는 갈매미가 있을 때만(난수 안 씀, 당번 의사처럼). 줄과 오는 손님이 없으면 나와서 원래 일을 함
//    (그냥 쉬는 손님만 있을 때도 붙어 있으면 famesim에서 바리스타가 하루의 절반 넘게 카페에 묶여 원래 일을 못 함).
//  · 손님: 바리스타가 정해져 있고 아프지 않으면 코코아 손님은 문에서 바로 사지 않고 카운터 줄에 섬(u.cafeWait = 줄 선 시각).
//    바리스타가 안에 있으면 SERVE_SECS마다 맨 앞 손님에게 한 잔(값은 예전과 같이 손님 돈 → 금고).
//    바리스타가 CAFE_WAIT_MAX초 안에 안 오면 예전처럼 손님이 스스로 사 마심(카페가 바리스타 없이도 예전대로 돎).
//    바리스타가 안에 있을 때 들른 손님(밤 나들이·그냥 들르기)도 밥값 두 번어치를 남기고 코코아 값이 있으면 한 잔 주문함.
//  · 품삯: 바리스타가 CUPS_PER_WAGE잔을 팔 때마다 금고에서 품삯(공사·의사와 같은 payWage, 금고가 모자라면 밀림). 돈은 옮겨 갈 뿐 새로 생기지 않음.
import { COCOA_PRICE } from "./climate.js";
import { spareOf } from "./bank.js";

export const SERVE_SECS = 2.5;       // 한 잔 내리는 시간(초)
export const CAFE_WAIT_MAX = 25;     // 바리스타를 기다리는 최대 시간(초). 넘으면 손님이 스스로 사 마심(예전 규칙)
export const CUPS_PER_WAGE = 2;      // 이만큼 팔 때마다 품삯 한 번

/** 줄 선 손님(안에 있고 cafeWait가 있는 갈매미), 먼저 선 순서 */
export const cafeQueueOf = (units, b) => units.filter(u => u.insideBuildingId === b.id && u.cafeWait != null).sort((a, c) => a.cafeWait - c.cafeWait || String(a.unitId).localeCompare(String(c.unitId)));
/** 바리스타가 아닌 안의 손님 */
export const cafeGuestsOf = (units, b, bar = null) => units.filter(u => u.insideBuildingId === b.id && u !== bar && u.insideAct !== "barista");
/** 이 카페로 코코아를 사러 오는 중인 갈매미 */
export const cocoaComingTo = (units, b) => units.filter(u => u.targetBuildingId === b.id && u.cocoa && !u.insideBuildingId);
/** 바리스타가 안에 있을 때 들른 손님도 한 잔 주문하나: 코코아 값 + 밥값 두 번어치(빚이 있으면 그날 몫도 남김, spareOf) */
export const wantsCup = (u, foodPrice) => spareOf(u) >= COCOA_PRICE + 2 * (foodPrice || 0);
/** 바리스타가 일하러 갈·머물 까닭(난수 안 씀): 줄 · 오는 코코아 손님 */
export function cafeNeedsBarista(units, b, bar) {
  return cafeQueueOf(units, b).length > 0 || cocoaComingTo(units, b).length > 0;
}
