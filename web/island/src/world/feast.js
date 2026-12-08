// 🎪 마을 잔치(보상 1단계 경제 코어, 설계 vrew/verdict.md + 2026-12-08 사용자 결정 1). 순수 계산만(월드·화면을 모름 → tests/feast.test.js).
//  월드 연결은 World.js(openFeast · feastInfo). 그림(노점·모닥불·밤 불꽃)은 3단계, 잔치 시트는 2단계.
//  · 열 수 있을 때: 중앙은행이 있고 · 금고가 멈춤선 위 · 마을 하루 한 번 · 그날 긴급 발행을 했으면 잠김
//  · 크기 S = min(금고 − 멈춤선, 40 × P × 마릿수). 멈춤선(World.rewardFloor) = max(띠 가운데, 품삯 몫 60 × P, 경고선 30, 갈매미 다섯 마리 전 새 섬은 처음 돈 300)
//  · 차림:
//    🎆 불꽃(fire): S가 모두 섬 밖으로(밤하늘로 사라지는 돈, 장부 fete)
//    🔥 모닥불(bonfire): S로 갈매미 가방의 원자재를 사서(금고 → 판 갈매미, 이동 · 장부 feast) 광장 모닥불에 태움(물건이 사라짐). 살 게 모자라면 덜 씀
//    섞음(mix, 기본): 절반은 모닥불, 나머지는 불꽃
//  · 🛍️ 장터(사용자 결정 2026-12-08 「외교 느낌」): 잔치 날 섬 밖 상인(손님·배·무역항·비행선 상인)이 광장에 노점을 엶.
//    갈매미가 주머니 여윳돈(20 × P를 넘는 몫)의 0.15를 노점에서 씀 → 그 돈은 상인과 함께 섬 밖으로(불꽃과 같은 빠짐길, 장부 stall · bank.stallOut).
//    금고로 가지 않음(설계서 41줄 「금고로 감」을 사용자 결정으로 바꿈)
//  글: 짧고 쉬운 말, 괄호와 가운뎃점 없음.

export const FEAST_PER = 40;          // 잔치 크기 상한: 40 × P × 마릿수
export const FEAST_KINDS = ["mix", "fire", "bonfire"];
export const FEAST_NAME = { mix: "섞음 잔치", fire: "불꽃 잔치", bonfire: "모닥불 잔치" };
export const STALL_SHARE = 0.15;      // 장터: 주머니 여윳돈 × 0.15
export const STALL_KEEP = 20;         // 장터: 주머니에 20 × P는 남김
/** 노점을 여는 섬 밖 상인 갈래(그림·소식용 차례, 돈 흐름과 상관없음). 섬에 있는 것부터: 비행선 승강장 → 무역 항구 → 배 손님 → 떠돌이 손님 */
export const STALL_VENDORS = ["airship", "port", "boat", "guest"];
export const FEAST_LOG = 10;          // 저장하는 잔치 기록 수

const fsNum = v => (Number.isFinite(+v) ? +v : 0);
/** 새 섬의 잔치 상태: day 마지막으로 연 마을 날 · n 연 횟수 · log 최근 잔치 [{ d, kind, fire, bonfire, raw, stall, vendor }] */
export const newFeast = () => ({ day: 0, n: 0, log: [] });
export function feastFromSave(j) {
  const f = newFeast(); if (!j || typeof j !== "object") return f;
  f.day = Math.max(0, Math.floor(fsNum(j.day))); f.n = Math.max(0, Math.floor(fsNum(j.n)));
  f.log = (Array.isArray(j.log) ? j.log : []).filter(e => e && FEAST_KINDS.includes(e.kind)).map(e => ({ d: Math.max(0, Math.floor(fsNum(e.d))), kind: e.kind,
    fire: Math.max(0, Math.round(fsNum(e.fire))), bonfire: Math.max(0, Math.round(fsNum(e.bonfire))), raw: Math.max(0, Math.round(fsNum(e.raw))), stall: Math.max(0, Math.round(fsNum(e.stall))),
    vendor: STALL_VENDORS.includes(e.vendor) ? e.vendor : "guest" })).slice(-FEAST_LOG);
  return f;
}
/** 잔치 크기 S: 금고 vault · 멈춤선 floor · 물가 P · 마릿수 n */
export const feastSize = (vault, floor, P = 1, n = 1) => Math.max(0, Math.min(Math.floor((vault || 0) - (floor || 0)), Math.round(FEAST_PER * (P > 0 ? P : 1) * Math.max(1, n))));
/** 장터에서 갈매미 하나가 쓰는 돈: floor((주머니 − 20P) × 0.15), 0 이상 */
export const stallSpend = (coins, P = 1) => Math.max(0, Math.floor(Math.max(0, (coins || 0) - STALL_KEEP * (P > 0 ? P : 1)) * STALL_SHARE));
/** 차림 → 모닥불에 쓸 예산 몫(나머지는 불꽃) */
export const bonfireShare = kind => (kind === "bonfire" ? 1 : kind === "fire" ? 0 : 0.5);
/** 열 수 있나 → { ok, why: null | "mon" 중앙은행 없음 | "today" 오늘 이미 | "print" 오늘 긴급 발행 | "low" 금고가 가운데 아래 | "kind" 모르는 차림 } */
export function feastCan({ mon = true, day = 0, lastDay = 0, emDay = 0, vault = 0, floor = 0, kind = "mix" } = {}) {
  if (!mon) return { ok: false, why: "mon" };
  if (!FEAST_KINDS.includes(kind)) return { ok: false, why: "kind" };
  if (lastDay && lastDay === day) return { ok: false, why: "today" };
  if (emDay && emDay === day) return { ok: false, why: "print" };
  if (!(vault - floor >= 1)) return { ok: false, why: "low" };
  return { ok: true, why: null };
}
export const FEAST_WHY = { mon: "중앙은행이 있어야 잔치를 열어요", today: "잔치는 마을 하루에 한 번이에요", print: "오늘은 긴급 발행을 해서 잔치를 쉬어요", low: "금고에 짓기와 품삯 몫을 남기고도 돈이 남을 때 열 수 있어요", kind: "그런 잔치는 없어요" };
/** 노점 상인 갈래: 섬에 있는 것(has = { airship, port, boat, guest }) 중 차례대로 첫째, 없으면 떠돌이 손님 */
export const stallVendor = (has = {}) => STALL_VENDORS.find(k => has[k]) || "guest";
