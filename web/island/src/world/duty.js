// 🧑‍🍳 당번(바리스타·은행원·당번 의사·시장 당번): 일하는 시간 동안 맡은 건물에 상주하고, 있는 만큼 품삯을 꼬박꼬박 받음(사용자 결정: "당번 - 일하는 시간동안 그 건물 상주 => 확실하게 품삯을 받을 수 있음").
//  · 일하는 시간 = 그 갈매미의 체질에 맞는 시간(chrono.js offHours가 아닌 때): 아침형은 낮, 야행성은 밤. 마을엔 시계로 정한 일하는 시간이 따로 없고
//    (일은 기력으로 돌고, 체질은 어긋난 시간에 더 지치게만 함) 그 "깨어 일하기 좋은 때"가 곧 근무 시간. 밤낮을 모르면(시험·시뮬) 늘 근무 시간.
//  · 근무 중(onShift): 근무 시간이고 · 아프지 않고 · 배고프지 않고(포만감 HUNGRY 이상) · 지치지 않음(기력 SLEEP_BELOW 초과). 그동안 맡은 건물 카운터 뒤에 있음.
//    먹기·잠·병·쓰러짐 때만 나가고 다시 돌아옴. 건물이 없어지거나 당번에서 풀리면 그만. 근무 시간 밖엔 원래 직업대로 삶.
//  · 근무하는 동안 원래 직업 일은 쉼(카드: "🌾 농부 쉼, ☕ 당번 중"). 맡은 공사가 있으면 내려놓음(다른 건축가가 이어 지음).
//  · 자리에서 기력은 걸을 때처럼 조금씩 닳음(POST_TIRE, 집 구경처럼 차오르지 않음): 근무가 길면 지쳐서 자러 감.
//  · 품삯: 자리에 있는 DUTY_PAY_SECS초마다 금고에서 품삯 한 번(World.payWage, 공사와 같은 값 = round(2 × 물가)). 금고가 모자라면 밀림(wageOwed).
//    예전의 잔·손님·환자마다 주던 품삯은 없앰(두 번 주지 않음). 손님이 내는 돈(코코아·진료비·약값)은 예전처럼 금고로.
//    DUTY_PAY_SECS = 60: famesim(FAMESIM_ECON, 당번 없음 = main과 같음, light·heavy × 씨앗 3 × 10일)에서 당번이 아닌 갈매미가 깨어 있는 1분에 번 돈은
//    heavy 2.04~2.39 · light 1.33~1.58, 여섯 판 가운데 값 약 1.8🪙(그때 물가 P 약 1.1 → 물가를 뺀 값 약 1.65🪙/분). 품삯은 round(2 × P)라
//    자리에 있는 1분에 2 / 1.65 ≈ 1.2번이면 맞먹지만, 당번은 먹으러 나가고 오가는 틈(깨어 있는 시간의 약 20%)엔 받지 않으므로 × 0.8 → 1분에 1번 = 60초.
//    → 근무 내내 자리에 있으면 깨어 있는 1분에 약 1.6~2.2🪙(물가 1~1.4)로 보통 일꾼만큼 벎(famesim FAMESIM_DUTY=1로 확인).
//    상인 B안에서 다시 맞춤 → 75초: famesim(FAMESIM_ECON + NOFILL + DUTY, light·heavy × 씨앗 3 × 20일, 당번 넷: 은행원·바리스타·당번 의사·시장 당번)에서
//    60초일 때 당번이 당번인 동안 깨어 있는 1분에 번 돈 heavy 2.54 · light 2.04, 당번이 아닌 갈매미 heavy 2.02 · light 1.65 → 1.26배 · 1.24배 ≈ 1.25배 더 받음.
//    품삯 간격을 60 × 1.25 = 75초로 늘리면 같아짐(갈매미마다 맞춘 값의 가운데도 heavy 70 · light 83초).
//  · 저장: 건물의 dutyT(다음 품삯까지 쌓인 자리 초, 0이면 안 씀). 예전 저장엔 없음 → 0
import { offHours, SLEEP_BELOW } from "../units/chrono.js";
import { HUNGRY } from "./jobs.js";

export const DUTY_PAY_SECS = 75;
/** 자리에서 닳는 기력(초당, mind.js 걷기와 같은 0.15) */
export const POST_TIRE = 0.15;
/** 당번 역할: 건물 칸 · 안에서 하는 일(insideAct) · 카드 글 */
export const DUTY_ROLES = {
  barista: { icon: "☕", name: "바리스타", act: "barista" },
  banker: { icon: "🏦", name: "은행원", act: "banker" },
  doctor: { icon: "🩺", name: "당번 의사", act: "doctor" },
  keeper: { icon: "🛒", name: "시장 당번", act: "keeper" },   // 상인 B안: 시장 창구(원자재 사기·집 팔기·소지품 사기). 없으면 손님이 스스로 창구를 씀
};
/** 근무 시간인가: 체질에 맞는 때(밤낮을 모르면 늘) */
export const inShiftHours = (u, world) => !offHours(u, world);
/** 몸이 근무할 수 있나(아프지·배고프지·지치지 않음) */
export const fitForShift = u => !u.sick && (u.full ?? 80) >= HUNGRY && (u.needs?.energy ?? 100) > SLEEP_BELOW;
/** 근무 중인가(역할이 있고 · 근무 시간이고 · 몸이 됨) */
export const onShift = (u, world, role) => !!role && fitForShift(u) && inShiftHours(u, world);
/** 품삯 시계 한 걸음: 쌓인 초 t에 dt를 더해 { t, pay(이번에 줄 품삯 수) } */
export function dutyClock(t, dt) {
  t = (t || 0) + dt; let pay = 0;
  while (t >= DUTY_PAY_SECS) { t -= DUTY_PAY_SECS; pay++; }
  return { t, pay };
}
/** 카드 직업 줄: 근무 중이면 "🌾 농부 쉼, ☕ 당번 중", 역할만 있으면 "🌾 농부, ☕ 바리스타", 없으면 직업 그대로 */
export function dutyJobLine(jobLine, role, working) {
  const r = DUTY_ROLES[role]; if (!r) return jobLine;
  return working ? `${jobLine} 쉼, ${r.icon} 당번 중` : `${jobLine}, ${r.icon} ${r.name}`;
}
