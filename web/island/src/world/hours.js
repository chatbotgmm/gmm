// 🕘 영업시간(2026-12-14 사용자 결정: "외부건물은 영업시간이라는걸 만들어"). 순수 계산(화면·three.js 모름)
//  · 시각은 world.hour(기기 시각 0~24 소수, main.js tickClock). 모르면(null: 시험·시뮬) 늘 엶 → 예전 동작 그대로
//  · 표에 없는 건물(집·작은 집·장식 등)은 늘 엶(시간과 상관없음). [여는 시, 닫는 시): 닫는 시 24 = 자정. 여는 시 > 닫는 시면 자정을 넘김
//  · 은행·시장·의원·종합병원도 낮에만(사용자 결정). 닫힌 동안: 은행·시장 거래(팔기·집 사기·대출)는 미룸 · 아픈 갈매미는 집이나 가까운 공공건물에서 쉼 ·
//    쓰러져도 병원에 실려 가지 않고 그 자리에서 잠. 이미 입원해 있던 환자(insideAct sick)는 밤에도 침대에 남음
//  · 늘 여는 곳(OPEN_ALWAYS): 저장고(공용 먹을 것 — 기기 시각이라 밤에 하는 플레이어 마을이 굶지 않게)
//  · 닫혀도 들어가는 때(World.mayEnter): 몸 녹이기(추운 밤 피난)·아파서 쉬기 · 자기 집 · 쓰러져 실려 옴. 그 밖엔 문 앞에서 돌아섬
//  · 닫는 시각이 되면 안에 있던 손님은 나옴(unitBrain Inside). 당번은 문 연 동안만 근무(World.onShiftNow)
//  · 저장 안 함(표에서 셈)
/** 영업시간 표(defId → [여는 시, 닫는 시)). 카페 7~24는 밤 나들이 표(nightLight.js NIGHT_SPOTS)가 그대로 씀 */
export const HOURS = {
  cafe: [7, 24],
  bakery: [6, 21],
  shop: [9, 22],
  post: [9, 19],
  library: [9, 22],
  bathhouse: [6, 24],
  stage: [10, 23],
  museum: [9, 21],
  aquarium: [9, 21],
  bank: [9, 18],          // 2026-12-14 사용자 결정: "은행, 의원, 일반병원, 시장도 낮에만"
  market: [8, 20],
  clinic: [9, 20],
  hospital: [9, 20],
};
/** 늘 여는 곳(표시용 — 표에 없으면 늘 엶) */
export const OPEN_ALWAYS = ["storehouse"];
/** 이 건물 종류가 이 시각에 열었나(hour가 null이면 늘 true) */
export function openAt(defId, hour) {
  const h = HOURS[defId]; if (!h || hour == null) return true;
  const [a, b] = h; return a <= b ? hour >= a && hour < b : hour >= a || hour < b;
}
/** 카드 한 줄: "🕘 7시~24시" · 늘 여는 곳 "🕘 24시간" · 시간과 상관없는 곳 "" */
export function hoursLine(defId) {
  const h = HOURS[defId]; if (h) return `🕘 ${h[0]}시~${h[1]}시`;
  return OPEN_ALWAYS.includes(defId) ? "🕘 24시간" : "";
}
/** 닫혀도 들어가는 일(몸 녹이기·아파서 쉬기 · 잠자리) */
export const AFTER_HOURS_OK = new Set(["warm", "sick", "sleep"]);
/** 밤 불빛을 켜도 되나: 문 닫은 공공건물은 끔(render/daylight.js hasPower · render/wallLanterns.js powered). 집·시간표 없는 건물·isOpen 없는 세계는 늘 켬 */
export const lightsOpen = (world, b) => world?.isOpen?.(b) ?? true;
