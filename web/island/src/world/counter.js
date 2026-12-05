// 🛒🏦 시장·은행 창구(순수 규칙, node로 시험). 거래는 건물 안 카운터에서 함: 갈매미가 문까지 걸어와 안으로 들어가고(insideAct "deal"), 줄에 서서 차례를 기다린 뒤 거래하고 나감.
//  · 거래 종류(u.deal.kind)
//    시장: sell 원자재 팔기 · peddle 소지품 팔기 · house 집 사기(현금) · share 같이 살 집
//    은행: goods 상인 가공품 팔기 · fetch 건축가 자재 꺼내기 · save 예금 맡기기·찾기(u.saveDue, 날이 바뀔 때 은행이 정해 둔 몫) · loan 대출 받아 집 사기
//  · 창구 일꾼: 시장 = 안에 있는 상인(insideAct "merchant"·"process") · 은행 = 안에 있는 은행원(insideAct "banker", 플레이어가 은행 앱에서 정함)
//    일꾼이 안에 있으면 DEAL_SERVE_SECS마다 맨 앞 손님을 받음(dealServe). 없으면 맨 앞 손님이 COUNTER_SECS 동안 스스로 창구를 씀(예전과 같은 거래).
//    은행원이 정해져 있는데 아직 안 왔으면 BANKER_WAIT_MAX초까지 기다림(은행원은 손님이 오면 옴). 누구도 DEAL_MAX초보다 오래 기다리지 않음(멈춤 없음)
//  · 은행원: 바리스타·당번 의사와 같은 방식. 한 마리는 한 역할만. 저장은 은행 건물의 banker(unitId) 칸 하나(정했을 때만). 품삯: DEALS_PER_WAGE번 받을 때마다 금고에서(payWage)
//  · 거래 값·돈 흐름은 예전과 같음(World.sellToMarket·sellStash·buyHouse·moveIn·sellProcessed·takeFetch·bankSave). 돈은 옮겨 갈 뿐 새로 생기지 않음
import { UnitState } from "../data/types.js";

export const COUNTER_SECS = 2;        // 일꾼 없이 손님이 스스로 창구를 쓰는 시간(초)
export const DEAL_SERVE_SECS = 1.5;       // 일꾼이 손님 하나를 받는 시간(초)
export const BANKER_WAIT_MAX = 25;    // 은행원이 정해져 있을 때 오기를 기다리는 최대 시간(초, 카페 CAFE_WAIT_MAX와 같음). 넘으면 스스로
export const DEAL_MAX = 40;           // 누구도 이보다 오래 줄에 서 있지 않음(초)
export const DEALS_PER_WAGE = 3;      // 은행원이 이만큼 받을 때마다 품삯 한 번
export const SAVE_MIN = 3;            // 예금 맡기기·찾기는 이만큼 넘을 때만 은행에 감(잔돈 때문에 오가지 않게)
export const MARKET_DEALS = new Set(["sell", "peddle", "house", "share"]);
export const BANK_DEALS = new Set(["goods", "fetch", "save", "loan"]);

/** 이 건물의 창구 종류: "bank" | "market" | null */
export const counterKind = def => def?.bank ? "bank" : def?.market ? "market" : null;
/** 줄 선 손님(안에 있고 거래를 기다리는 갈매미), 먼저 온 순서 */
export const dealQueueOf = (units, b) => units.filter(u => u.insideBuildingId === b.id && u.deal).sort((a, c) => a.dealAt - c.dealAt || String(a.unitId).localeCompare(String(c.unitId)));
/** 이 건물로 거래하러 오는 중인 갈매미(길 위) */
const DEAL_GO = new Set([UnitState.GoBank, UnitState.GoFetch, UnitState.GoMarket]);
export const dealComingTo = (units, b) => units.filter(u => u.dealTo === b.id && !u.insideBuildingId && DEAL_GO.has(u.state));
/** 은행원이 일하러 갈·머물 까닭(난수 안 씀): 줄 · 오는 손님 */
export const bankNeedsBanker = (units, b) => dealQueueOf(units, b).length > 0 || dealComingTo(units, b).length > 0;
/** 정해진 은행원이 곧 창구에 올 수 있나(기다릴 까닭): 아프거나, 자기도 손님으로 줄에 섰거나, 자는 중이면 기다리지 않고 손님이 스스로 창구를 씀 */
export const bankerMayCome = d => !!d && !d.sick && !d.deal && d.insideAct !== "sleep";
/** 상인이 창구에 있나(시장 안에서 손님 기다림·다듬기) */
export const tendsMarket = (m, b) => !!m && !!b && m.insideBuildingId === b.id && (m.insideAct === "merchant" || m.insideAct === "process") && !m.sick;
/** 맨 앞 손님 차례인가: { go, by }. srv = 안에 있는 일꾼(없으면 null) · waitFor = 정해져 있지만 아직 안 온 일꾼이 있나 · front = 맨 앞 손님 · t = 지금 · at = 맨 앞이 된 시각 · T = 일꾼의 다음 받기까지 남은 초 */
export function frontTurn({ srv, waitFor, front, t, at, T }) {
  if (!front) return { go: false, by: null };
  if (t - front.dealAt >= DEAL_MAX) return { go: true, by: srv || null };
  if (srv) return { go: T <= 0, by: srv };
  if (waitFor && t - front.dealAt < BANKER_WAIT_MAX) return { go: false, by: null };
  return { go: t - at >= COUNTER_SECS, by: null };
}
/** 거래 종류 → 머리 아이콘 · 줄 말 · 짧은 이름(들여다보기·카드). 글에 가운뎃점·괄호 없음 */
export const DEAL_LOOK = {
  sell: { icon: "🪵", say: "🪵 재료 팔러 왔어요", label: "재료 팔러 줄 서는 중" },
  peddle: { icon: "🎒", say: "🎒 소지품 팔러 왔어요", label: "소지품 팔러 줄 서는 중" },
  house: { icon: "🏠", say: "🏠 집 사러 왔어요", label: "집 사러 줄 서는 중" },
  share: { icon: "🏡", say: "🏡 같이 살 집 구해요", label: "같이 살 집 구하러 줄 서는 중" },
  goods: { icon: "📦", say: "📦 가공품 팔러 왔어요", label: "가공품 팔러 줄 서는 중" },
  fetch: { icon: "🧱", say: "🧱 자재 찾으러 왔어요", label: "자재 찾으러 줄 서는 중" },
  save: { icon: "🪙", say: "🪙 예금하러 왔어요", label: "예금하러 줄 서는 중" },
  withdraw: { icon: "🪙", say: "🪙 예금 찾으러 왔어요", label: "예금 찾으러 줄 서는 중" },
  loan: { icon: "🏠", say: "🏠 대출 받으러 왔어요", label: "대출 받으러 줄 서는 중" },
};
/** 거래의 보기 이름(save는 맡기기·찾기로 나눔) */
export const dealLook = d => DEAL_LOOK[d?.kind === "save" && (d.n || 0) < 0 ? "withdraw" : d?.kind] || { icon: "🪙", say: "", label: "줄 서는 중" };
