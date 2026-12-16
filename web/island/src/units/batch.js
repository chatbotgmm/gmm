// 일 몰아 하기(사용자: "같은 동작 두 번 연속으로 왜 안 하지 · 나무를 캐러 갔을 때 넉넉히 캐 오고").
//  예전: 나무 한 그루·광석 하나·낚시 한 번이 끝날 때마다 모든 활동을 새로 뽑아서(unitBrain chooseNext) 나무꾼도 한 그루 베고
//   산책·헤엄으로 새기 쉬웠음(시뮬: 벌목 다음에 또 벌목 44.7%, 채광 다음에 또 채광 25.4%). 가방은 팔 차례가 뽑힐 때만 비움.
//  이제: 벌목·채광·낚시·밭일을 시작하면 이번 몫(모을 양 HAUL · 일 수 UNITS)을 정하고, 한 번 끝날 때마다 새로 뽑지 않고
//   잠깐 숨 고른 뒤(mind.js pauseSecs) 가장 가까운 같은 일로 이어 감(unitBrain batchStep). 몫을 다 채우면 바로 가져감
//   (원자재는 시장에 팔러, 음식은 저장고로 — 예전 규칙과 같은 조건, unitBrain bringBack).
//  급한 일(배고픔·병·추위·축제·이야기 모임·진료·맡은 공사)은 chooseNext에서 이것보다 먼저 봄. 그사이 다른 일을 했으면
//   몰아 하던 일은 그만둠(ready: 같은 일을 막 마쳤을 때만 이어 감 → 끊긴 일을 나중에 엉뚱하게 이어 가지 않게).
//  배움(M.learn)·성장(noteGrowth)·자원은 예전처럼 한 번 할 때마다만 셈 — 몰아 하기는 아무것도 더 주지 않음(두 번 세지 않게).
//  저장 안 함(u.batch · u.carry: 불러오면 없음 = 처음부터 고름. World.toJSON은 갈매미 칸을 하나하나 적어서 저절로 빠짐).
import * as E from "../world/economy.js";
import * as J from "../world/jobs.js";
import * as M from "./mind.js";
import * as CH from "./chrono.js";

/** 몰아 하는 일. 씨앗 줍기(forage)는 뺌: 씨앗을 그 자리에서 먹는 일이라 배고픔이 정함(몰아 하면 너무 불러 게을러짐) */
export const BATCH_KINDS = new Set(["chop", "mine", "fish", "farm"]);
/** 한 번에 하는 일 수(최대). 3그루면 걷기 한 번에 일 세 번: 나무 한 그루가 도끼질 3번(약 3초)이라 숲에서 10~20초쯤 이어서 일하는 모습.
 *  낚시·밭일은 한 번이 짧은 일(입질 기다림 3~7초 · 밭 한 칸)이라 하나 더 */
export const BATCH_UNITS = Object.freeze({ chop: 3, mine: 3, fish: 4, farm: 4 });
/** 제 특기(나무꾼의 벌목 등)면 일 수 +SKILL_EXTRA, 모을 양 SKILL_HAUL */
export const SKILL_EXTRA = 1;
/** 이번 몫으로 모을 양(가방에 새로 들어온 개수): 가방 한 짐 = 시장에 팔러 가는 개수(E.CARRY 6). 특기면 한 짐 반(9).
 *  가방 전체가 아니라 '이번에 모은 것'으로 셈: 시장이 없는 섬은 가방이 안 비어서, 가방 전체로 세면 몰아 하기가 늘 한 번으로 끝남.
 *  일반 나무꾼(나무 3개씩)은 3그루 = 9개, 다른 갈매미(2개씩)는 3그루 = 6개로 끝남. 낚시·밭일은 대개 일 수가 먼저 참 */
export const HAUL = E.CARRY, SKILL_HAUL = E.CARRY + 3;
/** 너무 부른(J.isLazy) 갈매미는 한 번만(예전처럼): 배불러 뒹굴 때라 몰아서 일하지 않음 */
export const LAZY_UNITS = 1;
/** 몰아 하지 않는 직업: 상인. 상인은 시장에서 원자재를 사들이고(돈) 가공해 은행에 파는 단 하나의 갈매미라,
 *  돕는 일(벌목·낚시)을 몇 번씩 이어 하면 그동안 가공·은행 심부름(chooseNext 경제 줄)이 밀려 제 돈이 마르고 밥을 못 삼.
 *  시뮬(시장 마을 6씨앗 × 3시간): 상인 아주 배고픈(포만감 12 아래) 시간 몫 예전 0.005 → 상인도 몰아 하면 0.139 → 상인은 빼면 0.007.
 *  그래서 상인의 돕는 일은 예전처럼 한 번씩 */
export const NO_BATCH_JOBS = new Set(["merchant"]);
/** 이 일로 얻는 것(가방 칸): 모을 양을 세는 데 씀. 희귀 물고기는 소지품(stash)으로 감 */
const BAG = { chop: ["wood"], mine: ["stone", "iron"], fish: ["fish"], farm: ["food"] };
/** 특기가 아닌 갈매미가 모으는 자재: (은행 창고 + 내 가방)이 J.HELP_STOCK에 차면 더 이어 하지 않음(돕는 일과 같은 상한: 돈을 끝없이 찍지 않게) */
const STOCK_OF = { chop: "wood", mine: "stone" };

/** 이 일로 모은 것의 지금 개수(가방 + 낚시면 소지품) */
export function bagOf(u, kind) {
  let n = 0; for (const k of BAG[kind] || []) n += u.inv?.[k] || 0;
  if (kind === "fish") for (const v of Object.values(u.stash || {})) n += v || 0;
  return n;
}
/** 이번 몫: { units 일 수, haul 모을 양 } */
export function goalOf(u, kind) {
  const skill = J.jobOf(u)?.skill === kind;
  // 이미 피곤하면(기력 M.TIRED 아래) 한 번만: 어차피 첫 일이 끝나면 step이 "tired"로 끝내는데, 몫을 여러 번으로 잡으면 "몇 그루 더 베자"고 해 놓고 한 그루 만에 쉬게 됨
  const units = J.isLazy(u) || (u.needs?.energy ?? 100) < M.TIRED ? LAZY_UNITS : BATCH_UNITS[kind] + (skill ? SKILL_EXTRA : 0);
  return { units, haul: skill ? SKILL_HAUL : HAUL, skill };
}
/** 일을 시작함(unitBrain startActivity가 시작에 성공한 뒤): 몰아 하는 일이고 맡은 공사가 없으면 새 몫을 정함.
 *  같은 일을 이어 가는 중이면 이번 한 번의 시작 개수만 적음. 새 몫을 정했으면(말풍선용) 그 몫을, 아니면 null */
export function begin(u, kind, world) {
  if (!BATCH_KINDS.has(kind) || u.committed || NO_BATCH_JOBS.has(u.job)) { u.batch = null; return null; }   // 공사 재료 모으기(gatherFor)는 공사 계획이 이어 감
  const now = bagOf(u, kind);
  if (u.batch && u.batch.kind === kind) { u.batch.mark = now; return null; }
  const g = goalOf(u, kind);
  u.batch = { kind, n: 0, units: g.units, goal: g.haul, skill: g.skill, haul: 0, mark: now, ready: false, t0: world?.time || 0 };
  return u.batch;
}
/** 새 몫의 시작 말풍선("나무 넉넉히 해 오자")을 띄울까: 몇 번 이어 하는 몫이고, 이 일로 모은 것을 가방에 한 짐(HAUL) 넘게 아직 들고 있지 않을 때만.
 *  시장이 없거나 상인 돈이 떨어진 섬에선 몫을 채워도 가져갈 데가 없어(homeFor·sell 실패) 같은 틱에 새 몫을 바로 시작함 →
 *  "나무 한 짐 다 했다"가 곧바로 "오늘은 한 짐 가득"에 덮이거나, 다 했다더니 또 '넉넉히 해 오자'고 하는 앞뒤 안 맞는 말이 됨(리뷰 시뮬: 시장 없는 섬 나무꾼) */
export const cheerStart = (u, b) => !!b && b.units > 1 && bagOf(u, b.kind) < HAUL;
/** 일 한 번을 잘 마침(unitBrain done, 배우기 전): 몰아 하던 그 일이면 한 번 셈 + 모은 양 + 이어 갈 수 있음. 다른 일을 마쳤으면 이어 가지 않음 */
export function unitDone(u) {
  u.carry = null;                                                                 // 팔러·저장고에 가던 짐은 거기서 내려놓음(그림 loadPack)
  const b = u.batch; if (!b) return;
  if (u.activity !== b.kind) { b.ready = false; return; }
  const now = bagOf(u, b.kind); b.haul += Math.max(0, now - b.mark); b.mark = now; b.n++; b.ready = true;
}
/** chooseNext가 다음 일을 고를 때(맨 처음, 한 번): 몰아 하던 몫을 갈매미에게서 떼어 내고 { go: "more", kind, batch } 이어 할 차례 ·
 *  { go: "end", kind, why, haul, n } 끝 · null 없음(또는 같은 일을 막 마친 게 아님 = 그사이 다른 일을 함 → 그만).
 *  "more"면 unitBrain batchGo가 급한 일을 다 본 뒤 batch를 다시 붙이고 같은 일을 시작함 → 급한 일이 먼저 시작되면 몫은 그대로 없어짐(끊긴 몫은 이어 가지 않음).
 *  why: "units" 일 수를 채움 · "full" 모을 양을 채움 · "tired" 피곤함(기력 M.TIRED 아래) · "stock" 마을 창고가 참(특기 아닌 갈매미) */
export function step(u, world) {
  u.carry = null;                                                                 // 팔러 가던 길이 done 없이 끊겼으면(길 막힘·포기) 등짐도 내림: 나중에 밥 사러 시장에 갈 때 옛 짐이 보이지 않게
  const b = u.batch; if (!b) return null;
  u.batch = null; if (!b.ready) return null;
  b.ready = false;
  const k = STOCK_OF[b.kind];
  const why = b.haul >= b.goal ? "full" : b.n >= b.units || (J.isLazy(u) && b.n >= LAZY_UNITS) ? "units"
    : (u.needs?.energy ?? 100) < M.TIRED && !CH.grinding(u) ? "tired"
    : !b.skill && k && (world?.res?.[k] || 0) + (u.inv?.[k] || 0) >= J.HELP_STOCK ? "stock" : null;
  return why ? { go: "end", kind: b.kind, why, haul: b.haul, n: b.n } : { go: "more", kind: b.kind, batch: b };
}
/** 끝난 몫을 가져갈 곳: 원자재(벌목·채광)는 시장("sell"), 음식(낚시·밭일)은 저장고("stock"). 예전 규칙과 같은 조건만:
 *  경제 섬 · 피곤하지 않음 · 맡은 공사 없음 · 원자재가 한 짐(E.CARRY) 이상 / 농부·어부가 먹을 것 FOOD_KEEP+5 이상(저장고 규칙). 갈 데가 없으면 null.
 *  실제로 갈 수 있는지(시장·상인 돈·저장고 자리·길)는 unitBrain startActivity가 봄 */
export function homeFor(u, kind, world) {
  if (!world?.economy || u.committed || (u.needs?.energy ?? 100) < M.TIRED) return null;
  if (kind === "chop" || kind === "mine") return E.total(E.rawOf(u)) >= E.CARRY ? "sell" : null;
  return E.isProducer(u) && world.granaryB?.() && E.meals(u) >= E.FOOD_KEEP + 5 && (world.granary || 0) < (world.granaryCap?.() ?? E.GRANARY_MAX) && (world.granaryCanBuy?.() ?? true) ? "stock" : null;
}
/** 등에 진 짐(그림 render/loadPack.js): 몰아 하는 중이면 이번에 모은 것, 팔러·저장고에 가는 중이면 가져가는 짐. 없으면 null */
export function packOf(u) {
  if (u.insideBuildingId || u.swimming || u.sailing) return null;
  if (u.batch && u.batch.haul > 0) return { kind: u.batch.kind, n: u.batch.haul };
  if (u.carry && (u.state === "GoMarket" || u.state === "GoBank")) return u.carry;   // 상인 B안: 은행 창구로 팔러 갈 때도 등짐
  return null;
}
/** 등짐 조각 수(1~PACK_MAX): 2개마다 하나 → 나무꾼 3그루면 3 → 5 → 5(최대) */
export const PACK_MAX = 5;
export const packPieces = n => (n > 0 ? Math.min(PACK_MAX, Math.ceil(n / 2)) : 0);

// ---- 말풍선(unitBrain이 chatter로 띄움: 같은 뜻은 갈매미마다 하루 3번까지)
export const START_SAY = {
  chop: ["나무 넉넉히 해 오자", "몇 그루 더 베자", "오늘은 한 짐 가득"],
  mine: ["돌 넉넉히 캐 오자", "한 짐 캐 가야지", "곡괭이 신난다"],
  fish: ["오늘은 여러 마리 낚자", "몇 번 더 던져 볼까", "느긋하게 낚아 보자"],
  farm: ["밭 한 바퀴 돌자", "밭일 몰아서 하자", "이랑마다 손봐야지"],
};
export const HOME_SAY = { sell: ["한 짐 가득, 팔러 가자", "무겁다, 얼른 팔자", "시장에 내다 팔자"], stock: ["저장고에 갖다 놓자", "넉넉하니 저장고로", "겨울 먹을 거 쌓자"] };
/** 가져갈 데가 없을 때(시장·저장고 없음 등) 몫을 다 채웠다는 말 */
export const DONE_SAY = { chop: "나무 한 짐 다 했다", mine: "돌 한 짐 다 캤다", fish: "많이 낚았다", farm: "밭일 끝" };
/** 숫자 말풍선(건설 모드): 가져가는 개수 */
export const homeNums = (to, kind, n) => `${E.ITEM_ICON[BAG[kind][0]]}${n} ${to === "sell" ? "시장으로" : "저장고로"}`;
