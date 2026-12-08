// 인구 = 집 수(순수 계산: 난수·화면을 모름). 공식은행이 있는 섬(경제)에서는 다 지은 보통 집 자리 하나에 갈매미 한 마리까지만 🥚 소환할 수 있음.
//  · 소환은 언제나 🥚 기본 모습(evolve.js). 같은 모습이 여럿이어도 되고, 모습 수(9)에 묶이지 않음 → 상한은 집 자리와 성능 상한(maxGulls)뿐.
//  · 보통 집 = 전용 집이 아닌 집(작은 집·2층집·큰 집). 집마다 자리는 homeCap(2층집 = 2자리). 짓는 중인 집은 세지 않음.
//  · 자이언트로 변신해 '자이언트의 집'으로 이사한 갈매미는 보통 집 자리를 세지 않음(아직 이사 못 한 자이언트는 옛 집을 쓰니 보통으로 셈).
//  · 막히지 않게: 집을 짓는 건축가가 마을에 하나도 없으면 집 수와 상관없이 하나 부를 수 있음(rescue). 빈 집 없이 이 규칙으로 오는 갈매미는 언제나 건축가.
//  · 직업은 필요한 것부터(jobForSummon): 목수 → 건축가 → (먹을 것을 만드는 갈매미가 없으면) 농부 → (밭) 농부 → (낚시터) 낚시꾼 → 나무꾼·광부 → 가장 적은 직업.
//    첫 갈매미는 목수(사용자 결정 "첫 갈매미는 목수"): 새 섬엔 다 지은 작은 집이 있어 처음엔 집보다 시설(풍차·시장·밭)을 지을 목수가 먼저.
//    둘째 건축가는 빈 집이 없어도 위 구제 규칙으로 바로 부를 수 있음(새 섬: 집 1채 → 목수, 그다음 건축가).
//    먹을 것 먼저: 넓은 섬은 창고 음식 0 · 씨앗 없음으로 시작해서, 농부·낚시꾼이 없으면 음식이 하나도 안 생기고 모두 바닷가에서 쪼아 먹기로만 버팀.
//    예전엔 농부·낚시꾼이 다 지은 밭·낚시터가 있어야만 와서 셋째·넷째가 늘 나무꾼·광부였고, 밭을 지은 뒤에도 빈 집이 생겨 다음 소환이 될 때까지 음식 0.
//    농부가 있고 밭이 없으면 「밭」 소원(wishes.js)이 생길 수 있어 플레이어가 밭을 짓게 이끎. 이 규칙은 셋째 자리만이 아니라 언제든(예전 저장·손님이 주민이 될 때도) 먹을 것을 만드는 갈매미가 없으면 걸림.
//  · 공식은행이 없는 예전 섬(경제 없음): 집 수와 상관없이 UNGATED_CAP(9)마리까지.
//  · 상한(cap)은 소환의 상한. 반한 손님이 주민이 될 때만 별 조건에 주민 손님이 모자라면 상한 + 2까지 넘을 수 있음(guests.js SETTLE_OVER_CAP · settleCheck).
import { BUILDINGS } from "../data/catalog.js";
import { homeCap } from "./homes.js";
import { formOf } from "./evolve.js";

/** 전용 집이 있는 모습: { 모습 이름: 전용 집 건물 id } (자이언트 → giantHouse) */
export const SPECIAL_HOME = Object.fromEntries(Object.values(BUILDINGS).filter(d => d.house && d.forUnit).map(d => [d.forUnit, d.id]));
export const REASON_HOUSE = "집이 모자라요 — 집을 한 채 더 지으면 부를 수 있어요";
export const REASON_FULL = "마을이 꽉 찼어요";
/** 공식은행이 없는 예전 섬의 상한(예전엔 모습 수 9) · 성능 상한 기본값(화질 설정 quality.cfg.maxGulls가 덮어씀) */
export const UNGATED_CAP = 9, MAX_GULLS = 20;

const ordinaryHouses = done => done.filter(b => BUILDINGS[b.defId]?.house && !BUILDINGS[b.defId].forUnit);
/** 다 지은 보통 집 자리 수(전용 집 빼고, 2층집은 2자리) */
export const houseSlots = done => ordinaryHouses(done).reduce((s, b) => s + homeCap(b), 0);
/** 다 지은 보통 집 채 수(전용 집 빼고) */
export const houseCount = done => ordinaryHouses(done).length;
/** 전용 집에 사는가(자이언트가 자이언트의 집에) */
const inSpecial = (u, done) => { const id = SPECIAL_HOME[formOf(u)]; if (!id || !u.home) return false; const b = done?.find?.(x => x.id === u.home); return !!b && b.defId === id; };
/** 보통 갈매미 수(전용 집으로 이사한 갈매미 빼고) */
export const ordinaryGulls = (units, done = []) => units.filter(u => !inSpecial(u, done)).length;

/** 다음 갈매미가 맡을 직업(순수). has: 마을에 있는 시설 { market, field, dock } */
export function jobForSummon(units, has = {}) {
  const n = job => units.filter(u => u.job === job).length;
  if (!n("carpenter")) return "carpenter";
  if (!n("builder")) return "builder";
  if (!n("farmer") && !n("fisher")) return has.dock && !has.field ? "fisher" : "farmer";   // 먹을 것을 만드는 갈매미가 없으면 먼저(밭·낚시터가 아직 없어도. 낚시터만 있으면 낚시꾼)
  if (has.field && !n("farmer")) return "farmer";
  if (has.dock && !n("fisher")) return "fisher";
  if (!n("lumberjack")) return "lumberjack";
  if (!n("miner")) return "miner";
  const all = ["builder", "carpenter", "lumberjack", "miner", "fisher", "farmer"].filter(j => j !== "farmer" || has.field);   // 상인은 없음(상인 B안: 원자재는 은행·시장 창구가 바로 삼)
  return all.reduce((best, j) => n(j) < n(best) ? j : best, "builder");
}
/** 🔄 당번에서 풀린 전직 갈매미(world/duty.js)가 새로 맡을 직업(순수, 난수 없음): 그 갈매미를 뺀 마을로 소환과 같은 차례(jobForSummon) */
export const jobAfterDuty = (u, units, has = {}) => jobForSummon(units.filter(o => o !== u), has);
/** 예전 저장의 상인 갈매미가 바꿔 맡을 직업(상인 B안, 순수): 상인을 뺀 갈매미 중 가장 적은 직업(건축가·목수는 빼고 — 이미 공사가 돌고 있으면 건축가가 모자라지 않음,
 *  다만 건축가나 목수가 하나도 없으면 그것부터). calling = 그 갈매미 모습의 천직(evolve.js formJob)이 일꾼 직업이면 그것. 같으면 나무꾼 → 광부 → 어부 → 농부 차례. has.field가 없으면 농부는 고르지 않음 */
export function jobForMerchant(units, has = {}, calling = null) {
  const rest = units.filter(u => u.job !== "merchant"), n = job => rest.filter(u => u.job === job).length;
  if (!n("carpenter")) return "carpenter";
  if (!n("builder")) return "builder";
  const all = ["lumberjack", "miner", "fisher", ...(has.field ? ["farmer"] : [])];
  if (all.includes(calling)) return calling;                                    // 모습의 천직이 일꾼 직업이면 그것(황금 = 광부: 옛 상인 황금이 천직을 잃지 않게)
  return all.reduce((best, j) => n(j) < n(best) ? j : best, all[0]);
}
/** 다 지은 건물들 → jobForSummon의 has */
export const placesOf = done => ({ market: done.some(b => BUILDINGS[b.defId]?.market), field: done.some(b => BUILDINGS[b.defId]?.field), dock: done.some(b => BUILDINGS[b.defId]?.dock) });

/** 소환 판단. units: 마을 갈매미 · done: 다 지은 건물들 · gated: 집 수 규칙을 쓰는 섬인가(공식은행이 있음) · maxGulls: 성능 상한 */
export function summonInfoFor(units, done, gated = true, maxGulls = MAX_GULLS) {
  const houses = houseSlots(done), homes = houseCount(done), gulls = ordinaryGulls(units, done), free = Math.max(0, houses - gulls);
  const cap = gated ? maxGulls : Math.min(maxGulls, UNGATED_CAP), room = Math.max(0, cap - units.length);
  const rescue = gated && !units.some(u => u.job === "builder");
  const count = Math.min(room, !gated ? room : Math.max(free, rescue ? 1 : 0));
  const can = count > 0, nextJob = !can ? null : rescue && free <= 0 ? "builder" : jobForSummon(units, placesOf(done));   // 빈 집 없이 구제로 오면 건축가(목수가 먼저인 차례라도 구제가 목수로 새지 않게)
  const needHouse = gated && !can && room > 0;
  const reason = can ? "" : !room ? `${REASON_FULL}. 갈매미 ${units.length}마리가 살아요` : `${REASON_HOUSE}. 지금 집 ${homes}채${homes !== houses ? `, 자리 ${houses}` : ""} · 갈매미 ${gulls}마리`;
  return { can, count, reason, houses, homes, gulls, free, left: room, cap, next: can ? "기본" : null, nextJob, candidates: can ? ["기본"] : [], needHouse, needGiantHouse: false, gated, rescue };
}
